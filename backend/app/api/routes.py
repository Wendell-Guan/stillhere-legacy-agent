from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends

from app.core.database import get_database, ping_database
from app.models.stillhere import (
    APIModel,
    AuditLogRecord,
    CheckInCreate,
    CheckInRecord,
    LivenessCheckResponse,
    LivenessState,
    ReadinessReport,
    SnapshotSaveResponse,
    StillHereSnapshot,
)
from app.services.agent import run_onboarding_turn
from app.services.current_user import get_current_user_id
from app.services.liveness import (
    evaluate_liveness,
    load_liveness_state,
    recent_audit_logs,
    simulate_missed_checkin,
)
from app.services.readiness import build_readiness_report
from app.services.snapshot_store import load_snapshot, save_snapshot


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


class SimulateMissedCheckInRequest(APIModel):
    daysAgo: int = 4


@router.get("/health")
async def health() -> dict[str, object]:
    await ping_database()
    return {"ok": True, "database": "connected"}


@router.get("/api/me/bootstrap", response_model=StillHereSnapshot)
async def bootstrap(user_id: str = Depends(get_current_user_id)) -> StillHereSnapshot:
    return await load_snapshot(user_id)


@router.put("/api/onboarding/snapshot", response_model=SnapshotSaveResponse)
async def put_onboarding_snapshot(
    snapshot: StillHereSnapshot,
    user_id: str = Depends(get_current_user_id)
) -> SnapshotSaveResponse:
    counts = await save_snapshot(user_id, snapshot)
    saved_snapshot = await load_snapshot(user_id)

    return SnapshotSaveResponse(
        ok=True,
        userId=user_id,
        counts=counts,
        snapshot=saved_snapshot,
    )


@router.post("/api/check-ins", response_model=CheckInRecord)
async def create_check_in(
    payload: CheckInCreate,
    user_id: str = Depends(get_current_user_id)
) -> CheckInRecord:
    db = get_database()
    checked_in_at = payload.checkedInAt or datetime.now(timezone.utc)
    record = CheckInRecord(
        id=f"checkin_{uuid4().hex}",
        mood=payload.mood,
        note=payload.note,
        checkedInAt=checked_in_at,
    )
    document = record.model_dump(mode="json")
    document["userId"] = user_id
    document["createdAt"] = datetime.now(timezone.utc)

    await db["checkins"].insert_one(document)
    await db["users"].update_one(
        {"_id": user_id},
        {
            "$set": {
                "lastCheckInAt": checked_in_at,
                "updatedAt": datetime.now(timezone.utc),
            }
        },
    )

    return record


@router.get("/api/liveness/state", response_model=LivenessState)
async def get_liveness_state(
    user_id: str = Depends(get_current_user_id),
) -> LivenessState:
    return await load_liveness_state(user_id)


@router.post("/api/agent/liveness-check", response_model=LivenessCheckResponse)
async def run_liveness_check(
    user_id: str = Depends(get_current_user_id),
) -> LivenessCheckResponse:
    return await evaluate_liveness(user_id)


@router.post(
    "/api/agent/simulate-missed-checkin",
    response_model=LivenessCheckResponse,
)
async def run_simulated_missed_checkin(
    payload: SimulateMissedCheckInRequest,
    user_id: str = Depends(get_current_user_id),
) -> LivenessCheckResponse:
    return await simulate_missed_checkin(user_id, days_ago=payload.daysAgo)


@router.get("/api/audit/recent", response_model=list[AuditLogRecord])
async def get_recent_audit_logs(
    user_id: str = Depends(get_current_user_id),
) -> list[AuditLogRecord]:
    return await recent_audit_logs(user_id)


@router.post("/api/agent/onboarding-turn", response_model=AgentTurnResponse)
async def onboarding_turn(
    payload: AgentTurnRequest,
    user_id: str = Depends(get_current_user_id),
) -> AgentTurnResponse:
    snapshot = await load_snapshot(user_id)
    history = [{"role": m.role, "text": m.text} for m in payload.messages]

    reply, added = await run_onboarding_turn(history, snapshot)

    if added:
        await save_snapshot(user_id, snapshot)
        snapshot = await load_snapshot(user_id)

    return AgentTurnResponse(reply=reply, added=added, snapshot=snapshot)


@router.post("/api/agent/readiness-report", response_model=ReadinessReport)
async def create_readiness_report(user_id: str = Depends(get_current_user_id)) -> ReadinessReport:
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

    return report
