from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, Request

from app.core.config import get_settings
from app.core.database import get_database, ping_database
from app.models.stillhere import (
    AccountDataResetResponse,
    CheckInCreate,
    CheckInRecord,
    PendingProposalListResponse,
    ProposalReviewRequest,
    ProposalReviewResponse,
    ReadinessReport,
    SnapshotSaveResponse,
    StillHereSnapshot,
)
from app.services import agent_proposals
from app.services.actors import ActorContext, require_owner_actor
from app.services.audit import record_audit_event, request_id_from_headers
from app.services.readiness import build_readiness_report
from app.services.snapshot_store import load_snapshot, reset_owner_data, save_snapshot


router = APIRouter()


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

