from datetime import datetime, timezone
from uuid import uuid4
import httpx

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile, HTTPException

from app.services.activity_monitor import get_activity_summary, record_activity

from app.core.config import get_settings
from app.core.database import get_database, ping_database
from app.models.stillhere import (
    APIModel,
    AccountDataResetResponse,
    CheckInCreate,
    CheckInRecord,
    AuditLogRecord,
    RecentCheckInsResponse,
    JournalCancelResponse,
    JournalDeleteResponse,
    JournalEntryListResponse,
    JournalEntryResponse,
    JournalProcessResponse,
    JournalSaveRequest,
    JournalSaveResponse,
    LivenessCheckResponse,
    LivenessState,
    PendingProposalListResponse,
    ProposalReviewRequest,
    ProposalReviewResponse,
    ReadinessReport,
    SnapshotSaveResponse,
    StillHereSnapshot,
)
from app.services.agent import run_onboarding_turn
from app.services import agent_proposals
from app.services.actors import ActorContext, require_owner_actor
from app.services.audit import record_audit_event, request_id_from_headers
from app.services.current_user import get_current_user_id
from app.services import journal_processing, journal_store
from app.services.liveness import (
    evaluate_liveness,
    load_liveness_state,
    recent_audit_logs,
    simulate_missed_checkin,
)
from app.services.readiness import build_readiness_report
from app.services.snapshot_store import load_snapshot, reset_owner_data, save_snapshot


router = APIRouter()


class AgentTurnMessage(APIModel):
    role: str
    text: str


class AgentTurnRequest(APIModel):
    messages: list[AgentTurnMessage]


class AgentTurnResponse(APIModel):
    reply: str
    added: dict[str, int]
    snapshot: StillHereSnapshot
    readyToReview: bool = False


class SimulateMissedCheckInRequest(APIModel):
    daysAgo: int = 4


@router.get("/health")
async def health() -> dict[str, object]:
    settings = get_settings()
    if not settings.is_mongo_configured:
        return {"ok": True, "database": "not_configured"}

    await ping_database()
    return {"ok": True, "database": "connected"}


@router.get("/api/me/bootstrap", response_model=StillHereSnapshot)
async def bootstrap(actor: ActorContext = Depends(require_owner_actor)) -> StillHereSnapshot:
    return await load_snapshot(actor.owner_user_id)


@router.delete("/api/me/account-data", response_model=AccountDataResetResponse)
async def delete_account_data(
    request: Request,
    actor: ActorContext = Depends(require_owner_actor),
) -> AccountDataResetResponse:
    user_id = actor.owner_user_id
    counts = await reset_owner_data(user_id)
    await record_audit_event(
        actor=actor,
        action="account_data.reset",
        route="/api/me/account-data",
        result="success",
        request_id=request_id_from_headers(request.headers),
        payload={"deletedCounts": counts},
    )

    return AccountDataResetResponse(ok=True, userId=user_id, counts=counts)


@router.put("/api/onboarding/snapshot", response_model=SnapshotSaveResponse)
async def put_onboarding_snapshot(
    request: Request,
    snapshot: StillHereSnapshot,
    actor: ActorContext = Depends(require_owner_actor)
) -> SnapshotSaveResponse:
    user_id = actor.owner_user_id
    counts = await save_snapshot(user_id, snapshot)
    saved_snapshot = await load_snapshot(user_id)
    await record_audit_event(
        actor=actor,
        action="snapshot.save",
        route="/api/onboarding/snapshot",
        result="success",
        request_id=request_id_from_headers(request.headers),
        payload=snapshot,
    )

    return SnapshotSaveResponse(
        ok=True,
        userId=user_id,
        counts=counts,
        snapshot=saved_snapshot,
    )


@router.post("/api/check-ins", response_model=CheckInRecord)
async def create_check_in(
    request: Request,
    payload: CheckInCreate,
    actor: ActorContext = Depends(require_owner_actor)
) -> CheckInRecord:
    user_id = actor.owner_user_id
    db = get_database()
    checked_in_at = payload.checkedInAt or datetime.now(timezone.utc)
    now = datetime.now(timezone.utc)
    record = CheckInRecord(
        id=f"checkin_{uuid4().hex}",
        mood=payload.mood,
        note=payload.note,
        checkedInAt=checked_in_at,
    )
    document = record.model_dump(mode="json")
    document["userId"] = user_id
    document["createdAt"] = now

    await db["checkins"].insert_one(document)
    await record_activity(user_id, "checkin", {"mood": payload.mood})
    await db["users"].update_one(
        {"_id": user_id},
        {
            "$set": {
                "lastCheckInAt": checked_in_at,
                "updatedAt": now,
            },
            "$setOnInsert": {
                "createdAt": now,
                "firebaseUid": user_id,
            },
        },
        upsert=True,
    )
    await record_audit_event(
        actor=actor,
        action="checkin.create",
        route="/api/check-ins",
        result="success",
        request_id=request_id_from_headers(request.headers),
        payload=payload,
    )

    return record


@router.get("/api/check-ins/recent", response_model=RecentCheckInsResponse)
async def get_recent_check_ins(
    limit: int = 14,
    actor: ActorContext = Depends(require_owner_actor),
) -> RecentCheckInsResponse:
    db = get_database()
    cursor = db["checkins"].find(
        {"userId": actor.owner_user_id},
        {"_id": 0, "id": 1, "mood": 1, "note": 1, "checkedInAt": 1},
    ).sort("checkedInAt", -1).limit(limit)
    docs = await cursor.to_list(length=limit)
    records = [CheckInRecord(**doc) for doc in docs]
    return RecentCheckInsResponse(userId=actor.owner_user_id, records=records)


@router.get("/api/liveness/state", response_model=LivenessState)
async def get_liveness_state(
    actor: ActorContext = Depends(require_owner_actor),
) -> LivenessState:
    return await load_liveness_state(actor.owner_user_id)


@router.post("/api/agent/liveness-check", response_model=LivenessCheckResponse)
async def trigger_liveness_check(
    actor: ActorContext = Depends(require_owner_actor),
) -> LivenessCheckResponse:
    return await evaluate_liveness(actor.owner_user_id)


@router.post("/api/agent/simulate-missed-checkin", response_model=LivenessCheckResponse)
async def trigger_simulate_missed_checkin(
    payload: SimulateMissedCheckInRequest,
    actor: ActorContext = Depends(require_owner_actor),
) -> LivenessCheckResponse:
    return await simulate_missed_checkin(actor.owner_user_id, days_ago=payload.daysAgo)


@router.get("/api/audit/recent", response_model=list[AuditLogRecord])
async def get_recent_audit_logs(
    limit: int = 20,
    actor: ActorContext = Depends(require_owner_actor),
) -> list[AuditLogRecord]:
    return await recent_audit_logs(actor.owner_user_id, limit=limit)


@router.post("/api/agent/onboarding-turn", response_model=AgentTurnResponse)
async def onboarding_turn(
    payload: AgentTurnRequest,
    user_id: str = Depends(get_current_user_id),
) -> AgentTurnResponse:
    snapshot = await load_snapshot(user_id)
    history = [{"role": m.role, "text": m.text} for m in payload.messages]

    try:
        result = await run_onboarding_turn(history, snapshot)
    except httpx.HTTPStatusError as e:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini API returned error {e.response.status_code}: {e.response.text}"
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to process onboarding turn: {str(e)}"
        )

    if result.added or result.changed:
        await save_snapshot(user_id, snapshot)
        snapshot = await load_snapshot(user_id)

    return AgentTurnResponse(
        reply=result.reply,
        added=result.added,
        snapshot=snapshot,
        readyToReview=result.ready_to_review,
    )
@router.get("/api/journal/entries", response_model=JournalEntryListResponse)
async def get_journal_entries(
    actor: ActorContext = Depends(require_owner_actor),
) -> JournalEntryListResponse:
    return await journal_store.list_journal_entries(actor.owner_user_id)


@router.post("/api/journal/entries/process", response_model=JournalProcessResponse)
async def process_journal_entry(
    request: Request,
    durationMs: int = Form(...),
    mimeType: str = Form(...),
    audio: UploadFile = File(...),
    actor: ActorContext = Depends(require_owner_actor),
) -> JournalProcessResponse:
    return await journal_processing.process_journal_recording(
        actor=actor,
        upload_file=audio,
        duration_ms=durationMs,
        mime_type=mimeType,
        request_id=request_id_from_headers(request.headers),
    )


@router.get("/api/journal/entries/{entry_id}", response_model=JournalEntryResponse)
async def get_journal_entry(
    entry_id: str,
    actor: ActorContext = Depends(require_owner_actor),
) -> JournalEntryResponse:
    return await journal_store.get_journal_entry(actor.owner_user_id, entry_id)


@router.post("/api/journal/entries/{entry_id}/save", response_model=JournalSaveResponse)
async def save_journal_entry(
    entry_id: str,
    payload: JournalSaveRequest,
    request: Request,
    actor: ActorContext = Depends(require_owner_actor),
) -> JournalSaveResponse:
    record, warnings = await journal_store.save_journal_entry(
        actor.owner_user_id,
        entry_id,
        payload,
        return_warnings=True,
    )
    await record_audit_event(
        actor=actor,
        action="journal.save",
        route="/api/journal/entries/{entry_id}/save",
        result="success",
        request_id=request_id_from_headers(request.headers),
        payload={
            "journalEntryId": entry_id,
            "proposalCount": len(record.proposalIds),
            "appliedDecisions": len(payload.decisions),
            "warningCount": len(warnings),
            "status": record.status,
            "rawTranscriptStored": False,
        },
    )
    return JournalSaveResponse(
        ok=True,
        userId=actor.owner_user_id,
        entry=journal_store.public_entry(record),
        warnings=warnings,
    )


@router.post("/api/journal/entries/{entry_id}/cancel", response_model=JournalCancelResponse)
async def cancel_journal_entry(
    entry_id: str,
    request: Request,
    actor: ActorContext = Depends(require_owner_actor),
) -> JournalCancelResponse:
    record = await journal_store.cancel_journal_entry(actor.owner_user_id, entry_id)
    await record_audit_event(
        actor=actor,
        action="journal.cancel",
        route="/api/journal/entries/{entry_id}/cancel",
        result="success",
        request_id=request_id_from_headers(request.headers),
        payload={
            "journalEntryId": entry_id,
            "status": record.status,
            "rawTranscriptStored": False,
        },
    )
    return JournalCancelResponse(
        ok=True,
        userId=actor.owner_user_id,
        journalEntryId=entry_id,
        status=record.status,
    )


@router.delete("/api/journal/entries/{entry_id}", response_model=JournalDeleteResponse)
async def delete_journal_entry(
    entry_id: str,
    request: Request,
    actor: ActorContext = Depends(require_owner_actor),
) -> JournalDeleteResponse:
    deleted = await journal_store.delete_journal_entry(actor.owner_user_id, entry_id)
    await record_audit_event(
        actor=actor,
        action="journal.delete",
        route="/api/journal/entries/{entry_id}",
        result="success",
        request_id=request_id_from_headers(request.headers),
        payload={
            "journalEntryId": entry_id,
            "deleted": deleted,
            "rawTranscriptStored": False,
        },
    )
    return JournalDeleteResponse(
        ok=True,
        userId=actor.owner_user_id,
        journalEntryId=entry_id,
        deleted=deleted,
    )


@router.post("/api/agent/readiness-report", response_model=ReadinessReport)
async def create_readiness_report(
    request: Request,
    actor: ActorContext = Depends(require_owner_actor),
) -> ReadinessReport:
    user_id = actor.owner_user_id
    snapshot = await load_snapshot(user_id)
    report = build_readiness_report(user_id, snapshot)

    db = get_database()
    await db["agent_runs"].insert_one(
        {
            "userId": user_id,
            "type": "readiness_report",
            "result": report.model_dump(mode="json"),
            "createdAt": datetime.now(timezone.utc),
        }
    )
    await record_audit_event(
        actor=actor,
        action="agent.readiness_report",
        route="/api/agent/readiness-report",
        result="success",
        request_id=request_id_from_headers(request.headers),
        payload={
            "missingItems": [item.code for item in report.missingItems],
            "riskCount": len(report.risks),
            "nextActionCount": len(report.nextActions),
        },
    )

    return report


@router.get("/api/agent/proposals", response_model=PendingProposalListResponse)
async def get_agent_proposals(
    actor: ActorContext = Depends(require_owner_actor),
) -> PendingProposalListResponse:
    proposals = await agent_proposals.list_pending_proposals(actor.owner_user_id)
    return PendingProposalListResponse(userId=actor.owner_user_id, proposals=proposals)


@router.post("/api/agent/proposals/{proposal_id}/review", response_model=ProposalReviewResponse)
async def review_agent_proposal(
    proposal_id: str,
    payload: ProposalReviewRequest,
    request: Request,
    actor: ActorContext = Depends(require_owner_actor),
) -> ProposalReviewResponse:
    return await agent_proposals.review_agent_proposal(
        actor=actor,
        proposal_id=proposal_id,
        request=payload,
        request_id=request_id_from_headers(request.headers),
    )


# ── Agent 5: Activity beacon ──────────────────────────────────────────────────

class ActivityPingRequest(APIModel):
    eventType: str = "app_activity"   # "login" | "page_view" | "app_activity"
    page: str = ""

@router.post("/api/activity/ping")
async def activity_ping(
    payload: ActivityPingRequest,
    actor: ActorContext = Depends(require_owner_actor),
) -> dict:
    """Lightweight beacon called by the frontend on login and page navigation."""
    throttle = payload.eventType == "app_activity"
    recorded = await record_activity(
        actor.owner_user_id,
        payload.eventType,
        {"page": payload.page} if payload.page else {},
        throttle=throttle,
    )
    return {"ok": True, "recorded": recorded}


@router.get("/api/activity/summary")
async def activity_summary(
    actor: ActorContext = Depends(require_owner_actor),
) -> dict:
    """Return the engagement summary for the authenticated owner."""
    return await get_activity_summary(actor.owner_user_id)
