"""Agent 5: Activity Monitor — records ALL user activity events and summarizes for Agent 2.

Event sources:
  - API middleware: every authenticated request → "app_activity" (throttled to 1/hour)
  - check-in route: "checkin"
  - journal save:   "journal"
  - login endpoint: "login"
  - onboarding:     "onboarding"
  - wish update:    "wish_update"
  - page view:      "page_view"  (from frontend beacon)
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import uuid4

from app.core.database import get_database

# In-memory throttle: {user_id: last_recorded_at}
# Prevents flooding MongoDB when user loads a page that fires 10 API calls
_throttle: dict[str, datetime] = {}
THROTTLE_SECONDS = 300  # record at most once per 5 minutes per user for app_activity


# ── Event recording ───────────────────────────────────────────────────────────

async def record_activity(
    user_id: str,
    event_type: str,
    metadata: dict | None = None,
    throttle: bool = False,
) -> bool:
    """
    Record a user activity event.

    Args:
        user_id:    Firebase UID or "demo_user"
        event_type: "checkin" | "journal" | "login" | "app_activity" | "page_view" | etc.
        metadata:   Optional extra context
        throttle:   If True, skip recording if same user recorded recently (for high-freq events)

    Returns True if event was recorded, False if throttled/skipped.
    """
    if not user_id:
        return False

    now = datetime.now(timezone.utc)

    if throttle:
        last = _throttle.get(user_id)
        if last and (now - last).total_seconds() < THROTTLE_SECONDS:
            return False
        _throttle[user_id] = now

    db = get_database()
    await db["activity_events"].insert_one({
        "id": f"evt_{uuid4().hex[:12]}",
        "userId": user_id,
        "eventType": event_type,
        "metadata": metadata or {},
        "createdAt": now,
    })
    return True


# ── Activity summary for Agent 2 ──────────────────────────────────────────────

async def get_activity_summary(user_id: str) -> dict[str, Any]:
    """
    Aggregate ALL activity signals for Agent 2 to evaluate.
    Returns a structured dict describing the user's engagement over time.
    """
    db = get_database()
    now = datetime.now(timezone.utc)

    def _ensure_dt(val: Any) -> datetime | None:
        if val is None:
            return None
        if isinstance(val, str):
            dt_str = val.replace("Z", "+00:00") if val.endswith("Z") else val
            try:
                dt = datetime.fromisoformat(dt_str)
                return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt
            except ValueError:
                return None
        if isinstance(val, datetime):
            return val.replace(tzinfo=timezone.utc) if val.tzinfo is None else val
        return None

    # Last check-in
    last_checkin = await db["checkins"].find_one(
        {"userId": user_id}, sort=[("checkedInAt", -1)]
    )
    last_checkin_at = _ensure_dt(last_checkin.get("checkedInAt")) if last_checkin else None

    # Check-in count last 30 days
    cutoff_30 = now - timedelta(days=30)
    checkin_count_30d = await db["checkins"].count_documents({
        "userId": user_id,
        "checkedInAt": {"$gte": cutoff_30},
    })

    # Last journal entry
    last_journal = await db["journal_entries"].find_one(
        {"userId": user_id}, sort=[("createdAt", -1)]
    )
    last_journal_at = _ensure_dt(last_journal.get("createdAt")) if last_journal else None

    # Last activity event (any type)
    last_event = await db["activity_events"].find_one(
        {"userId": user_id}, sort=[("createdAt", -1)]
    )
    last_event_at = _ensure_dt(last_event.get("createdAt")) if last_event else None
    last_event_type: str = last_event.get("eventType", "") if last_event else ""

    # Activity breakdown last 7 days
    cutoff_7 = now - timedelta(days=7)
    events_7d = await db["activity_events"].count_documents({
        "userId": user_id,
        "createdAt": {"$gte": cutoff_7},
    })
    logins_7d = await db["activity_events"].count_documents({
        "userId": user_id,
        "eventType": "login",
        "createdAt": {"$gte": cutoff_7},
    })

    # Last login specifically
    last_login = await db["activity_events"].find_one(
        {"userId": user_id, "eventType": "login"}, sort=[("createdAt", -1)]
    )
    last_login_at = _ensure_dt(last_login.get("createdAt")) if last_login else None

    # Google signals (external liveness indicators)
    google_signals = await db["liveness_signals"].find(
        {"userId": user_id}
    ).sort("syncedAt", -1).limit(5).to_list(5)
    recent_google_signal_at = _ensure_dt(google_signals[0].get("syncedAt")) if google_signals else None

    # Current liveness state
    liveness_doc = await db["liveness_state"].find_one({"userId": user_id}) or {}
    current_state: str = liveness_doc.get("state", "ACTIVE")
    state_updated_at = _ensure_dt(liveness_doc.get("updatedAt"))

    # Days since last meaningful activity (any source)
    candidates = [
        t for t in [last_checkin_at, last_journal_at, last_event_at, last_login_at] if t
    ]
    most_recent_activity = max(candidates) if candidates else None
    days_silent = (now - most_recent_activity).days if most_recent_activity else 9999

    return {
        "userId": user_id,
        "currentState": current_state,
        "stateUpdatedAt": state_updated_at.isoformat() if state_updated_at else None,
        "daysSinceLastActivity": days_silent,
        "lastCheckinAt": last_checkin_at.isoformat() if last_checkin_at else None,
        "checkinCount30d": checkin_count_30d,
        "lastJournalAt": last_journal_at.isoformat() if last_journal_at else None,
        "lastLoginAt": last_login_at.isoformat() if last_login_at else None,
        "loginsLast7Days": logins_7d,
        "appEventsLast7Days": events_7d,
        "lastEventType": last_event_type,
        "hasRecentGoogleSignals": bool(recent_google_signal_at),
        "recentGoogleSignalAt": recent_google_signal_at.isoformat() if recent_google_signal_at else None,
        "googleSignalCount": len(google_signals),
        "evaluatedAt": now.isoformat(),
    }
