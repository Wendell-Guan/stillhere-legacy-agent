"""Agent 2: Status Detection — Gemini-powered liveness state evaluator.

Runs periodically via scheduler. For each user, reads their activity summary
and uses Gemini function calling to decide whether the liveness state should
change. Automatically triggers Agent 3 when CONFIRMED_UNAVAILABLE is reached.
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
from datetime import datetime, timezone
from typing import Any

import httpx

from app.core.database import get_database
from app.services.activity_monitor import get_activity_summary

logger = logging.getLogger(__name__)

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
GCP_PROJECT = os.getenv("GOOGLE_CLOUD_PROJECT", "stillhere-498702")
VERTEX_URL = (
    f"https://aiplatform.googleapis.com/v1/projects/{GCP_PROJECT}"
    f"/locations/global/publishers/google/models/{GEMINI_MODEL}:generateContent"
)

# State transition rules (for Gemini context)
STATE_TRANSITION_GUIDE = """
Liveness state machine for StillHere. Transition rules:

ACTIVE           → CHECKIN_MISSED   : 3+ days without any activity
CHECKIN_MISSED   → AT_RISK          : 7+ days without any activity
AT_RISK          → UNRESPONSIVE     : 14+ days without any activity
UNRESPONSIVE     → VERIFYING        : 21+ days without activity AND no Google signals
VERIFYING        → CONFIRMED_UNAVAILABLE : 30+ days without activity, verification period elapsed
CONFIRMED_UNAVAILABLE → (triggers Agent 3 automatically, do not change further)
LEGACY_EXECUTION_READY → (terminal, do not change)

You may also transition BACK toward ACTIVE if recent activity is detected:
Any state → ACTIVE : if daysSinceLastActivity <= 1
Any state → CHECKIN_MISSED : if daysSinceLastActivity is 2-4 days and previously worse

Notes:
- Google signals (Calendar, Gmail activity) count as soft liveness indicators
- PAUSED means the user has asked to pause monitoring — do not change
- ARCHIVED means the account is closed — do not change
- If uncertain, prefer staying in current state over escalating
"""

AGENT_2_SYSTEM = f"""You are the StillHere Status Detection Agent. Your job is to evaluate
whether a user's liveness state should change based on their recent activity.

{STATE_TRANSITION_GUIDE}

You will receive an activity summary for a user. Analyze it carefully and call
the update_liveness_state function with your decision.

Be conservative — only escalate if the evidence clearly supports it.
Always include a human-readable reason explaining your decision.
"""

AGENT_2_TOOL: dict[str, Any] = {
    "functionDeclarations": [
        {
            "name": "update_liveness_state",
            "description": "Set the user's new liveness state after evaluating their activity.",
            "parameters": {
                "type": "object",
                "required": ["newState", "reason", "confidence"],
                "properties": {
                    "newState": {
                        "type": "string",
                        "enum": [
                            "ACTIVE", "CHECKIN_MISSED", "AT_RISK", "UNRESPONSIVE",
                            "VERIFYING", "CONFIRMED_UNAVAILABLE", "PAUSED",
                        ],
                        "description": "The new liveness state to set.",
                    },
                    "reason": {
                        "type": "string",
                        "description": "Human-readable explanation for this decision.",
                    },
                    "confidence": {
                        "type": "number",
                        "description": "Confidence in this decision, 0.0 to 1.0",
                    },
                    "noChange": {
                        "type": "boolean",
                        "description": "Set true if the state should NOT change.",
                    },
                },
            },
        }
    ]
}

# ADC token cache (shared with unlock.py pattern)
_adc_cache: dict = {}


def _get_adc_token_sync() -> str:
    import google.auth
    import google.auth.transport.requests
    from datetime import timedelta

    cached = _adc_cache.get("expiry")
    if cached and cached > datetime.now(timezone.utc) + timedelta(minutes=5):
        return _adc_cache["token"]

    creds, _ = google.auth.default(
        scopes=["https://www.googleapis.com/auth/cloud-platform"]
    )
    req = google.auth.transport.requests.Request()
    creds.refresh(req)
    _adc_cache["token"] = creds.token
    _adc_cache["expiry"] = (
        creds.expiry.replace(tzinfo=timezone.utc)
        if creds.expiry
        else datetime.now(timezone.utc) + __import__("datetime").timedelta(hours=1)
    )
    return creds.token  # type: ignore[return-value]


async def _call_gemini_agent2(summary: dict[str, Any]) -> dict[str, Any]:
    """Ask Gemini to evaluate a user's liveness state."""
    summary_text = json.dumps(summary, indent=2)
    body = {
        "systemInstruction": {"parts": [{"text": AGENT_2_SYSTEM}]},
        "contents": [
            {
                "role": "user",
                "parts": [{"text": f"Please evaluate this user's activity summary:\n\n{summary_text}"}],
            }
        ],
        "tools": [AGENT_2_TOOL],
        "toolConfig": {
            "functionCallingConfig": {
                "mode": "ANY",
                "allowedFunctionNames": ["update_liveness_state"],
            }
        },
    }

    token = await asyncio.get_event_loop().run_in_executor(None, _get_adc_token_sync)
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            VERTEX_URL,
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json=body,
        )
        resp.raise_for_status()
        data = resp.json()

    args: dict[str, Any] = {}
    try:
        parts = data["candidates"][0]["content"]["parts"]
        for part in parts:
            fc = part.get("functionCall", {})
            if fc.get("name") == "update_liveness_state":
                args = fc.get("args", {}) or {}
                break
    except (KeyError, IndexError):
        pass
    return args


async def evaluate_user(user_id: str) -> dict[str, Any] | None:
    """
    Evaluate a single user's liveness state. Returns the result dict or None if no change.
    Called by the scheduler every cycle.
    """
    db = get_database()

    # Skip users in terminal / manually-managed states
    liveness_doc = await db["liveness_state"].find_one({"userId": user_id}) or {}
    current_state = liveness_doc.get("state", "ACTIVE")
    if current_state in ("CONFIRMED_UNAVAILABLE", "LEGACY_EXECUTION_READY", "EXECUTING",
                          "ESCALATED", "PAUSED", "ARCHIVED"):
        return None

    try:
        summary = await get_activity_summary(user_id)
        result = await _call_gemini_agent2(summary)
    except Exception as exc:
        logger.warning("Agent 2 Gemini error for %s: %s", user_id, exc)
        return None

    if not result or result.get("noChange"):
        return None

    new_state = result.get("newState", "")
    if not new_state or new_state == current_state:
        return None

    now = datetime.now(timezone.utc)
    reason = result.get("reason", "Automated status detection")
    confidence = float(result.get("confidence", 0.5))

    # Apply the state change
    await db["liveness_state"].update_one(
        {"userId": user_id},
        {
            "$set": {
                "state": new_state,
                "updatedAt": now,
                "lastEvaluatedAt": now,
            },
            "$setOnInsert": {"createdAt": now},
        },
        upsert=True,
    )

    # Audit log
    await db["audit_logs"].insert_one({
        "id": f"audit_agent2_{user_id}_{int(now.timestamp())}",
        "userId": user_id,
        "agentName": "StatusDetection",
        "eventType": "liveness_auto_transition",
        "summary": f"Auto: {current_state} → {new_state}. {reason}",
        "evidence": [f"daysSinceLastActivity={summary.get('daysSinceLastActivity')}",
                     f"checkinCount30d={summary.get('checkinCount30d')}",
                     f"confidence={confidence:.2f}"],
        "result": {"previousState": current_state, "nextState": new_state,
                   "reason": reason, "confidence": confidence},
        "createdAt": now,
    })

    logger.info("Agent 2: %s  %s → %s  (%.0f%%)", user_id, current_state, new_state, confidence * 100)

    # L2: CHECKIN_MISSED → gentle email to owner
    _escalated_states = ("CHECKIN_MISSED", "AT_RISK", "UNRESPONSIVE", "VERIFYING",
                         "CONFIRMED_UNAVAILABLE", "LEGACY_EXECUTION_READY")
    if new_state == "CHECKIN_MISSED" and current_state not in _escalated_states:
        try:
            from app.services.reminder_agent import send_l2_reminder
            asyncio.create_task(send_l2_reminder(user_id))
            logger.info("L2 email reminder queued for %s", user_id)
        except Exception as exc:
            logger.warning("L2 reminder failed for %s: %s", user_id, exc)

    # L3: AT_RISK → call + email the owner
    if new_state == "AT_RISK" and current_state not in ("AT_RISK", "UNRESPONSIVE", "VERIFYING",
                                                          "CONFIRMED_UNAVAILABLE", "LEGACY_EXECUTION_READY"):
        try:
            from app.services.reminder_agent import send_l3_reminder
            asyncio.create_task(send_l3_reminder(user_id))
            logger.info("L3 call+email reminder queued for %s", user_id)
        except Exception as exc:
            logger.warning("L3 reminder failed for %s: %s", user_id, exc)

    # L4: UNRESPONSIVE → contact emergency_contact
    if new_state == "UNRESPONSIVE" and current_state not in ("UNRESPONSIVE", "VERIFYING",
                                                               "CONFIRMED_UNAVAILABLE", "LEGACY_EXECUTION_READY"):
        try:
            from app.services.reminder_agent import send_l4_reminder
            asyncio.create_task(send_l4_reminder(user_id))
            logger.info("L4 emergency contact reminder queued for %s", user_id)
        except Exception as exc:
            logger.warning("L4 reminder failed for %s: %s", user_id, exc)

    # Trigger Human Escalation Agent when we just entered VERIFYING
    if new_state == "VERIFYING" and current_state != "VERIFYING":
        try:
            from app.services.escalation_agent import trigger_escalation_calls
            asyncio.create_task(trigger_escalation_calls(user_id))
            logger.info("Human Escalation (Agent 6) triggered for %s", user_id)
        except Exception as exc:
            logger.warning("Failed to trigger escalation for %s: %s", user_id, exc)

    # Trigger Agent 3 + Agent 4 if we just reached CONFIRMED_UNAVAILABLE
    if new_state == "CONFIRMED_UNAVAILABLE" and current_state != "CONFIRMED_UNAVAILABLE":
        try:
            from app.api.unlock import create_unlock_sessions_for_user
            from app.services.email_agent import send_legacy_emails_for_user
            asyncio.create_task(create_unlock_sessions_for_user(user_id))
            asyncio.create_task(send_legacy_emails_for_user(user_id))
            logger.info("Agent 3 + 4 triggered for %s", user_id)
        except Exception as exc:
            logger.warning("Failed to trigger agents for %s: %s", user_id, exc)

    return {"userId": user_id, "previousState": current_state, "newState": new_state, "reason": reason}


async def run_detection_cycle() -> list[dict[str, Any]]:
    """Evaluate all active users. Called by the scheduler."""
    db = get_database()

    # Find all users not in terminal states
    skip_states = ["CONFIRMED_UNAVAILABLE", "LEGACY_EXECUTION_READY",
                   "EXECUTING", "ESCALATED", "PAUSED", "ARCHIVED"]
    pipeline = [
        {"$match": {"state": {"$nin": skip_states}}},
        {"$project": {"userId": 1}},
    ]
    liveness_docs = await db["liveness_state"].aggregate(pipeline).to_list(500)
    active_user_ids = [d["userId"] for d in liveness_docs]

    # Also include users with no liveness record yet (implicitly ACTIVE)
    all_user_ids_cursor = db["users"].find({}, {"_id": 1})
    all_user_ids = [str(d["_id"]) async for d in all_user_ids_cursor]
    known_ids = {d["userId"] for d in liveness_docs}
    new_ids = [uid for uid in all_user_ids if uid not in known_ids]

    user_ids = active_user_ids + new_ids

    results = []
    for user_id in user_ids:
        result = await evaluate_user(user_id)
        if result:
            results.append(result)

    logger.info("Agent 2 cycle complete: %d users evaluated, %d transitions", len(user_ids), len(results))
    return results
