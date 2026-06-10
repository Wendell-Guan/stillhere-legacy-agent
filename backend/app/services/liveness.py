from datetime import datetime, timedelta, timezone
from math import floor
from typing import Any
from uuid import uuid4

from app.core.database import get_database
from app.models.stillhere import (
    AuditLogRecord,
    LivenessRiskLevel,
    LivenessState,
    LivenessStateValue,
    ProfileSettings,
)
from app.services.current_user import public_doc


LIVENESS_AGENT_NAME = "LivenessAgent"


def _agent_doc(document: dict) -> dict:
    cleaned = dict(document)
    cleaned.pop("_id", None)
    return cleaned


def _as_string_list(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []

    return [item for item in value if isinstance(item, str)]


def _public_audit_record(document: dict) -> AuditLogRecord:
    cleaned = _agent_doc(document)
    result = cleaned.get("result")
    if isinstance(result, dict):
        normalized_result = result
    else:
        normalized_result = {
            "result": result or "",
            "action": cleaned.get("action") or cleaned.get("eventType") or "audit_event",
            "route": cleaned.get("route") or "",
        }

    summary = cleaned.get("summary")
    if not isinstance(summary, str) or not summary:
        action = cleaned.get("action") or cleaned.get("eventType") or "audit_event"
        status = cleaned.get("result") if isinstance(cleaned.get("result"), str) else "recorded"
        summary = f"StillHere recorded {action}: {status}."

    return AuditLogRecord(
        id=str(cleaned.get("id") or cleaned.get("requestId") or f"audit_{uuid4().hex}"),
        userId=str(cleaned.get("userId") or "unknown"),
        agentName=str(cleaned.get("agentName") or cleaned.get("actorType") or "StillHereAudit"),
        eventType=str(cleaned.get("eventType") or cleaned.get("action") or "audit_event"),
        summary=summary,
        evidence=_as_string_list(cleaned.get("evidence")),
        result=normalized_result,
        createdAt=_as_utc(cleaned.get("createdAt")) or datetime.now(timezone.utc),
    )


def _as_utc(value: datetime | str | None) -> datetime | None:
    if value is None:
        return None

    if isinstance(value, str):
        value = datetime.fromisoformat(value.replace("Z", "+00:00"))

    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value.astimezone(timezone.utc)


def _state_for_missed_windows(
    missed_windows: int,
) -> tuple[LivenessStateValue, LivenessRiskLevel, str]:
    if missed_windows <= 0:
        return "ACTIVE", "none", "none"

    if missed_windows == 1:
        return "CHECKIN_MISSED", "low", "send_gentle_reminder"

    if missed_windows <= 3:
        return "AT_RISK", "medium", "send_strong_reminder"

    return "UNRESPONSIVE", "high", "request_emergency_contact_confirmation"


async def load_liveness_state(user_id: str) -> LivenessState:
    """Read-only view of the user's liveness state.

    Returns the stored state if present, otherwise a freshly computed but
    UNSAVED deterministic snapshot. Performs no writes — Gemini
    (``status_detection.evaluate_user``) is the sole authoritative writer of
    ``liveness_state``.
    """
    db = get_database()
    state_doc = await db["liveness_state"].find_one({"userId": user_id})

    if state_doc:
        return LivenessState.model_validate(_agent_doc(state_doc))

    state, _ = await _compute_liveness_state(user_id)
    return state


async def recent_audit_logs(user_id: str, limit: int = 20) -> list[AuditLogRecord]:
    db = get_database()
    cursor = (
        db["audit_logs"]
        .find({"userId": user_id})
        .sort("createdAt", -1)
        .limit(max(1, min(limit, 100)))
    )
    return [_public_audit_record(document) async for document in cursor]


async def deterministic_liveness_recommendation(user_id: str) -> dict[str, Any]:
    """Write-free deterministic liveness recommendation used as a strong prior.

    Computes the recommended soft state (ACTIVE / CHECKIN_MISSED / AT_RISK /
    UNRESPONSIVE) purely from check-in cadence and the user's configured
    ``checkInFrequencyDays``. Performs NO writes — Gemini
    (``status_detection.evaluate_user``) is the sole authoritative writer of
    ``liveness_state``. Exposed to the status-detection agent as an ADK tool.
    """
    liveness_state, _ = await _compute_liveness_state(user_id)
    return {
        "recommendedState": liveness_state.state,
        "riskLevel": liveness_state.riskLevel,
        "missedWindows": liveness_state.missedWindows,
        "checkInFrequencyDays": liveness_state.checkInFrequencyDays,
        "lastCheckInAt": (
            liveness_state.lastCheckInAt.isoformat()
            if liveness_state.lastCheckInAt
            else None
        ),
        "nextExpectedCheckInAt": (
            liveness_state.nextExpectedCheckInAt.isoformat()
            if liveness_state.nextExpectedCheckInAt
            else None
        ),
        "evidence": list(liveness_state.evidence),
    }


async def insert_backdated_checkin(user_id: str, *, days_ago: int = 4) -> datetime:
    """Insert a backdated check-in baseline (admin/demo driver).

    Writes only the check-in and the user's ``lastCheckInAt``; it does NOT
    evaluate liveness. The caller (admin simulate endpoint) triggers Gemini's
    ``evaluate_user`` so the sole authoritative writer produces the resulting
    state. Returns the simulated check-in timestamp.
    """
    db = get_database()
    now = datetime.now(timezone.utc)
    simulated_check_in_at = now - timedelta(days=max(1, min(days_ago, 365)))

    await db["checkins"].insert_one(
        {
            "id": f"checkin_{uuid4().hex}",
            "userId": user_id,
            "mood": "tired",
            "note": "Simulated missed check-in baseline (admin demo driver).",
            "checkedInAt": simulated_check_in_at,
            "createdAt": now,
        }
    )
    await db["users"].update_one(
        {"_id": user_id},
        {"$set": {"lastCheckInAt": simulated_check_in_at, "updatedAt": now}},
        upsert=True,
    )
    return simulated_check_in_at


async def _compute_liveness_state(
    user_id: str,
    *,
    now: datetime | None = None,
) -> tuple[LivenessState, LivenessStateValue]:
    db = get_database()
    evaluated_at = now or datetime.now(timezone.utc)

    previous_doc = await db["liveness_state"].find_one({"userId": user_id})
    previous_state: LivenessStateValue = (
        previous_doc.get("state", "ACTIVE") if previous_doc else "ACTIVE"
    )

    user_doc = await db["users"].find_one({"_id": user_id})
    settings_doc = await db["profile_settings"].find_one({"userId": user_id})
    settings = ProfileSettings.model_validate(
        public_doc(settings_doc) if settings_doc else {}
    )
    check_in_frequency_days = max(1, settings.checkInFrequencyDays)

    last_check_in_at = _as_utc(user_doc.get("lastCheckInAt") if user_doc else None)
    if last_check_in_at is None:
        latest_checkin = await db["checkins"].find_one(
            {"userId": user_id},
            sort=[("checkedInAt", -1)],
        )
        last_check_in_at = _as_utc(
            latest_checkin.get("checkedInAt") if latest_checkin else None
        )

    evidence: list[str] = []
    if last_check_in_at is None:
        missed_windows = 0
        next_expected_check_in_at = None
        evidence.append("No check-in has been recorded yet.")
    else:
        expected_window = timedelta(days=check_in_frequency_days)
        next_expected_check_in_at = last_check_in_at + expected_window
        overdue_for = evaluated_at - next_expected_check_in_at
        missed_windows = (
            max(0, floor(overdue_for / expected_window) + 1)
            if overdue_for.total_seconds() > 0
            else 0
        )
        evidence.append(
            f"Last check-in was at {last_check_in_at.isoformat()}."
        )
        evidence.append(
            f"Expected check-in frequency is every {check_in_frequency_days} day(s)."
        )
        if missed_windows > 0:
            evidence.append(f"Missed {missed_windows} expected check-in window(s).")

    state, risk_level, next_action = _state_for_missed_windows(missed_windows)
    if state == "ACTIVE":
        evidence.append("User is within the expected check-in window.")

    liveness_state = LivenessState(
        userId=user_id,
        state=state,
        riskLevel=risk_level,
        lastCheckInAt=last_check_in_at,
        checkInFrequencyDays=check_in_frequency_days,
        missedWindows=missed_windows,
        nextExpectedCheckInAt=next_expected_check_in_at,
        recommendedNextAction=next_action,
        evidence=evidence,
        lastEvaluatedAt=evaluated_at,
        updatedAt=evaluated_at,
    )

    return liveness_state, previous_state


async def _save_liveness_state(liveness_state: LivenessState) -> None:
    db = get_database()
    await db["liveness_state"].update_one(
        {"userId": liveness_state.userId},
        {
            "$set": liveness_state.model_dump(),
            "$setOnInsert": {"createdAt": liveness_state.updatedAt},
        },
        upsert=True,
    )


SOFT_ESCALATED_STATES: set[LivenessStateValue] = {
    "CHECKIN_MISSED",
    "AT_RISK",
    "UNRESPONSIVE",
}


async def deescalate_only_fallback(
    user_id: str,
    *,
    now: datetime | None = None,
) -> dict[str, Any] | None:
    """Deterministic de-escalate-only fallback for when Gemini/MCP is unavailable.

    Gemini (``status_detection.evaluate_user``) is the sole authoritative writer
    of ``liveness_state``. When it cannot run, this fallback NEVER auto-escalates.
    It only resets a *soft* escalated state (CHECKIN_MISSED / AT_RISK /
    UNRESPONSIVE) back to ACTIVE when a fresh check-in puts the user within their
    expected window, so a returning user is never stranded in an escalated state
    during an outage. VERIFYING and terminal states are left untouched
    (human-gated).

    Returns a transition dict when it writes ACTIVE, otherwise None.
    """
    db = get_database()
    state_doc = await db["liveness_state"].find_one({"userId": user_id})
    if not state_doc:
        return None

    previous_state: LivenessStateValue = state_doc.get("state", "ACTIVE")
    if previous_state not in SOFT_ESCALATED_STATES:
        return None

    liveness_state, _ = await _compute_liveness_state(user_id, now=now)
    if liveness_state.state != "ACTIVE":
        return None

    await _save_liveness_state(liveness_state)

    audit = AuditLogRecord(
        id=f"audit_{uuid4().hex}",
        userId=user_id,
        agentName=LIVENESS_AGENT_NAME,
        eventType="liveness_deescalate_fallback",
        summary=(
            f"Deterministic fallback de-escalated {previous_state} -> ACTIVE "
            f"(Gemini unavailable; fresh check-in within window)."
        ),
        evidence=liveness_state.evidence,
        result={
            "previousState": previous_state,
            "nextState": "ACTIVE",
            "riskLevel": liveness_state.riskLevel,
            "missedWindows": liveness_state.missedWindows,
            "source": "deescalate_only_fallback",
        },
        createdAt=liveness_state.lastEvaluatedAt,
    )
    await db["audit_logs"].insert_one(audit.model_dump())

    return {
        "userId": user_id,
        "previousState": previous_state,
        "newState": "ACTIVE",
        "reason": "deterministic de-escalate-only fallback (Gemini unavailable)",
    }
