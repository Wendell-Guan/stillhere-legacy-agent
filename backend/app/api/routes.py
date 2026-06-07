from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends

from app.core.config import get_settings
from app.core.database import get_database, ping_database
from app.models.stillhere import (
    CheckInCreate,
    CheckInRecord,
    ReadinessReport,
    SnapshotSaveResponse,
    StillHereSnapshot,
)
from app.services.actors import ActorContext, require_owner_actor
from app.services.readiness import build_readiness_report
from app.services.snapshot_store import load_snapshot, save_snapshot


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


@router.put("/api/onboarding/snapshot", response_model=SnapshotSaveResponse)
async def put_onboarding_snapshot(
    snapshot: StillHereSnapshot,
    actor: ActorContext = Depends(require_owner_actor)
) -> SnapshotSaveResponse:
    user_id = actor.owner_user_id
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
    actor: ActorContext = Depends(require_owner_actor)
) -> CheckInRecord:
    user_id = actor.owner_user_id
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


@router.post("/api/agent/readiness-report", response_model=ReadinessReport)
async def create_readiness_report(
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

    return report

