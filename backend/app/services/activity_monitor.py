"""Agent 5: Activity Monitor — records user activity events and summarizes for Agent 2."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from app.core.database import get_database


# ── Event recording ───────────────────────────────────────────────────────────

async def record_activity(user_id: str, event_type: str, metadata: dict | None = None) -> None:
    """Record a user activity event. Called by API routes on meaningful user actions."""
    if not user_id or user_id == "demo_user":
        # Still record for demo_user so the scheduler can evaluate it
        pass
    db = get_database()
    await db["activity_events"].insert_one({
        "id": f"evt_{uuid4().hex[:12]}",
        "userId": user_id,
        "eventType": event_type,  # "checkin" | "journal" | "login" | "onboarding" | "wish_update"
        "metadata": metadata or {},
        "createdAt": datetime.now(timezone.utc),
    })


# ── Activity summary for Agent 2 ──────────────────────────────────────────────

async def get_activity_summary(user_id: str) -> dict[str, Any]:
    """
    Aggregate recent activity signals for Agent 2 to evaluate.
    Returns a structured dict describing the user's engagement over time.
    """
    db = get_database()
    now = datetime.now(timezone.utc)

    # Last check-in
    last_checkin = await db["checkins"].find_one(
        {"userId": user_id},
        sort=[("checkedInAt", -1)],
    )
    last_checkin_at: datetime | None = last_checkin.get("checkedInAt") if last_checkin else None

    # Check-in count last 30 days
    from datetime import timedelta
    cutoff_30 = now - timedelta(days=30)
    checkin_count_30d = await db["checkins"].count_documents({
        "userId": user_id,
        "checkedInAt": {"$gte": cutoff_30},
    })

    # Last journal entry
    last_journal = await db["journal_entries"].find_one(
        {"userId": user_id},
        sort=[("createdAt", -1)],
    )
    last_journal_at: datetime | None = last_journal.get("createdAt") if last_journal else None

    # Last activity event
    last_event = await db["activity_events"].find_one(
        {"userId": user_id},
        sort=[("createdAt", -1)],
    )
    last_event_at: datetime | None = last_event.get("createdAt") if last_event else None
    last_event_type: str = last_event.get("eventType", "") if last_event else ""

    # Google signals (external liveness indicators)
    google_signals = await db["liveness_signals"].find(
        {"userId": user_id}
    ).sort("syncedAt", -1).limit(5).to_list(5)
    recent_google_signal_at: datetime | None = (
        google_signals[0].get("syncedAt") if google_signals else None
    )

    # Current liveness state
    liveness_doc = await db["liveness_state"].find_one({"userId": user_id}) or {}
    current_state: str = liveness_doc.get("state", "ACTIVE")
    state_updated_at: datetime | None = liveness_doc.get("updatedAt")

    # Days since last meaningful activity
    def _ensure_tz(dt: datetime) -> datetime:
        return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt

    candidates = [_ensure_tz(t) for t in [last_checkin_at, last_journal_at, last_event_at] if t]
    most_recent_activity = max(candidates) if candidates else None
    days_silent = (
        (now - most_recent_activity).days if most_recent_activity else 9999
    )

    return {
        "userId": user_id,
        "currentState": current_state,
        "stateUpdatedAt": state_updated_at.isoformat() if state_updated_at else None,
        "daysSinceLastActivity": days_silent,
        "lastCheckinAt": last_checkin_at.isoformat() if last_checkin_at else None,
        "checkinCount30d": checkin_count_30d,
        "lastJournalAt": last_journal_at.isoformat() if last_journal_at else None,
        "lastEventType": last_event_type,
        "hasRecentGoogleSignals": bool(recent_google_signal_at),
        "recentGoogleSignalAt": recent_google_signal_at.isoformat() if recent_google_signal_at else None,
        "googleSignalCount": len(google_signals),
        "evaluatedAt": now.isoformat(),
    }
