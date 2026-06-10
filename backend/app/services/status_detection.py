"""Agent 2: Status Detection — ADK agent powered by MongoDB MCP Server.

Architecture:
  Scheduler calls evaluate_user(user_id)
      └─ ADK Runner
            ├─ LlmAgent (Gemini)       ← decides on liveness state
            ├─ McpToolset              ← mongodb-mcp-server (reads activity data)
            └─ update_liveness_state() ← custom Python tool (writes result to DB)

Gemini reads the user's check-ins, activity events, and current liveness
state DIRECTLY from MongoDB via MCP tools — no pre-computed summaries needed.
"""
from __future__ import annotations

import asyncio
import logging
import os
from datetime import datetime, timezone
from typing import Any

from app.core.database import get_database
from app.services.liveness import (
    deescalate_only_fallback,
    deterministic_liveness_recommendation,
)
from app.services.mongo_mcp import mongo_mcp

logger = logging.getLogger(__name__)

# ── State transition guide for Gemini ─────────────────────────────────────────

STATE_TRANSITION_GUIDE = """
Liveness state machine for StillHere:

The `deterministic_liveness` tool computes a recommended state from the user's
check-in cadence and their configured check-in frequency (checkInFrequencyDays).
Treat its `recommendedState` as a STRONG PRIOR for the soft states:

  ACTIVE → CHECKIN_MISSED → AT_RISK → UNRESPONSIVE

Only deviate from the deterministic recommendation when you have explicit
countervailing evidence — for example recent Google/app activity signals
(`liveness_signals`, `activity_events`) showing the user is alive despite missed
check-ins (de-escalate) — and always say why.

Further escalation is conservative and human-gated:
  UNRESPONSIVE → VERIFYING : only after sustained unresponsiveness with NO soft
                             activity signals; this triggers human verification.
  VERIFYING and beyond     : do NOT set here — handled by the verification /
                             escalation flow.

Reverse transitions (user is active again):
  Any soft state → ACTIVE : a fresh check-in within the expected window.

Rules:
- PAUSED / ARCHIVED / CONFIRMED_UNAVAILABLE / LEGACY_EXECUTION_READY / EXECUTING
  / ESCALATED: do NOT change.
- If uncertain, prefer staying in the current state over escalating.
- Respect the user's checkInFrequencyDays — never use fixed absolute day counts.
"""

AGENT_2_INSTRUCTION = f"""You are the StillHere Status Detection Agent (Agent 2).
Your job: decide whether a user's liveness state should change, using the
deterministic liveness recommendation as a strong prior and soft activity
signals as countervailing evidence.

{STATE_TRANSITION_GUIDE}

Steps:
1. Call the `deterministic_liveness` tool to get the recommended state, risk
   level, missed windows, and the user's checkInFrequencyDays. This is your
   strong prior.
2. Use the `find` MCP tool to read the user's current liveness state from the
   `liveness_state` collection (filter: {{"userId": <userId>}}).
3. Use `find` on `checkins` (sort by checkedInAt desc, limit 5) to confirm recent
   check-ins, and on `activity_events` and `liveness_signals` for soft activity
   signals (Google Calendar, Gmail, Fit, etc.).
4. Decide the next state: default to the deterministic `recommendedState`; only
   deviate with explicit countervailing evidence, and explain why.
5. Call update_liveness_state with your decision.

Be conservative — only escalate if evidence clearly supports it.
Always provide a human-readable reason.
"""


async def evaluate_user(user_id: str) -> dict[str, Any] | None:
    """
    Evaluate a single user's liveness state via ADK + MongoDB MCP.
    Returns transition dict or None if no change.
    """
    from google.adk.agents import LlmAgent
    from google.adk.agents.run_config import RunConfig
    from google.adk.runners import Runner
    from google.adk.sessions import InMemorySessionService
    from google.genai import types
    from app.core.config import get_settings

    db = get_database()

    # Skip terminal states without starting a subprocess
    liveness_doc = await db["liveness_state"].find_one({"userId": user_id}) or {}
    current_state = liveness_doc.get("state", "ACTIVE")
    if current_state in ("CONFIRMED_UNAVAILABLE", "LEGACY_EXECUTION_READY", "EXECUTING",
                         "ESCALATED", "PAUSED", "ARCHIVED"):
        return None

    # Shared result captured by the custom tool closure
    _result: dict[str, Any] = {}

    def update_liveness_state(
        newState: str,
        reason: str,
        confidence: float,
        noChange: bool = False,
    ) -> str:
        """Record the agent's liveness state decision."""
        _result.update({
            "newState": newState,
            "reason": reason,
            "confidence": confidence,
            "noChange": noChange,
        })
        return f"Decision recorded: {newState} (confidence={confidence:.2f})"

    async def deterministic_liveness() -> dict[str, Any]:
        """Deterministic liveness recommendation (strong prior). Read-only — performs no writes."""
        return await deterministic_liveness_recommendation(user_id)

    settings = get_settings()

    try:
        async with mongo_mcp() as mcp:
            agent = LlmAgent(
                name="status_detection_agent",
                model=settings.stillhere_gemini_model or "gemini-2.0-flash",
                description="Evaluates user liveness state from MongoDB activity data.",
                instruction=AGENT_2_INSTRUCTION,
                tools=[mcp, deterministic_liveness, update_liveness_state],
            )

            session_service = InMemorySessionService()
            session_id = f"status_{user_id}_{int(datetime.now(timezone.utc).timestamp())}"
            await session_service.create_session(
                app_name="stillhere_status",
                user_id=user_id,
                session_id=session_id,
            )
            runner = Runner(
                agent=agent,
                app_name="stillhere_status",
                session_service=session_service,
            )

            prompt = (
                f'Evaluate the liveness state for userId="{user_id}" '
                f'in the MongoDB database "{settings.mongodb_db}". '
                f'The current state is "{current_state}". '
                f"Query check-ins and activity events, then call update_liveness_state."
            )

            async for event in runner.run_async(
                user_id=user_id,
                session_id=session_id,
                new_message=types.Content(role="user", parts=[types.Part(text=prompt)]),
                # MCP tool round-trips (find on liveness_state / checkins /
                # activity_events / liveness_signals) each consume a call; 12 was
                # too tight once the MCP server actually loads, causing Gemini to
                # hit the limit before calling update_liveness_state. 30 leaves
                # budget for the MCP queries AND the final decision.
                run_config=RunConfig(max_llm_calls=30),
            ):
                pass  # We capture state via the tool closure

    except Exception as exc:
        logger.warning(
            "Agent 2 (ADK/MCP) error for %s: %s — trying de-escalate-only fallback",
            user_id, exc,
        )
        try:
            return await deescalate_only_fallback(user_id)
        except Exception as fb_exc:
            logger.warning("De-escalate-only fallback failed for %s: %s", user_id, fb_exc)
            return None

    if not _result or _result.get("noChange"):
        return None

    new_state = _result.get("newState", "")
    if not new_state or new_state == current_state:
        return None

    now = datetime.now(timezone.utc)
    reason = _result.get("reason", "Automated status detection")
    confidence = float(_result.get("confidence", 0.5))

    # Write state change to MongoDB (keep motor for transactional writes)
    await db["liveness_state"].update_one(
        {"userId": user_id},
        {"$set": {"state": new_state, "updatedAt": now, "lastEvaluatedAt": now},
         "$setOnInsert": {"createdAt": now}},
        upsert=True,
    )
    await db["audit_logs"].insert_one({
        "id": f"audit_agent2_{user_id}_{int(now.timestamp())}",
        "userId": user_id,
        "agentName": "StatusDetection",
        "eventType": "liveness_auto_transition",
        "summary": f"MCP+ADK auto: {current_state} → {new_state}. {reason}",
        "evidence": [f"confidence={confidence:.2f}", "source=mongodb_mcp"],
        "result": {"previousState": current_state, "nextState": new_state,
                   "reason": reason, "confidence": confidence},
        "createdAt": now,
    })
    logger.info("Agent 2: %s  %s → %s  (%.0f%%)", user_id, current_state, new_state, confidence * 100)

    # ── L2 / L3 / L4 reminders ────────────────────────────────────────────────
    _escalated = ("CHECKIN_MISSED", "AT_RISK", "UNRESPONSIVE", "VERIFYING",
                  "CONFIRMED_UNAVAILABLE", "LEGACY_EXECUTION_READY")

    if new_state == "CHECKIN_MISSED" and current_state not in _escalated:
        try:
            from app.services.reminder_agent import send_l2_reminder
            asyncio.create_task(send_l2_reminder(user_id))
        except Exception as exc:
            logger.warning("L2 reminder failed for %s: %s", user_id, exc)

    if new_state == "AT_RISK" and current_state not in ("AT_RISK",) + _escalated[2:]:
        try:
            from app.services.reminder_agent import send_l3_reminder
            asyncio.create_task(send_l3_reminder(user_id))
        except Exception as exc:
            logger.warning("L3 reminder failed for %s: %s", user_id, exc)

    if new_state == "UNRESPONSIVE" and current_state not in ("UNRESPONSIVE",) + _escalated[3:]:
        try:
            from app.services.reminder_agent import send_l4_reminder
            asyncio.create_task(send_l4_reminder(user_id))
        except Exception as exc:
            logger.warning("L4 reminder failed for %s: %s", user_id, exc)

    # ── L5: Human Escalation ──────────────────────────────────────────────────
    if new_state == "VERIFYING" and current_state != "VERIFYING":
        try:
            from app.services.escalation_agent import trigger_escalation_calls
            asyncio.create_task(trigger_escalation_calls(user_id))
        except Exception as exc:
            logger.warning("Failed to trigger escalation for %s: %s", user_id, exc)

    # ── L6: Legacy Delivery ───────────────────────────────────────────────────
    if new_state == "CONFIRMED_UNAVAILABLE" and current_state != "CONFIRMED_UNAVAILABLE":
        try:
            from app.api.unlock import create_unlock_sessions_for_user
            from app.services.email_agent import send_legacy_emails_for_user
            asyncio.create_task(create_unlock_sessions_for_user(user_id))
            asyncio.create_task(send_legacy_emails_for_user(user_id))
        except Exception as exc:
            logger.warning("Failed to trigger agents for %s: %s", user_id, exc)

    return {"userId": user_id, "previousState": current_state,
            "newState": new_state, "reason": reason}


async def run_detection_cycle() -> list[dict[str, Any]]:
    """Evaluate all active users. Called by the scheduler."""
    db = get_database()
    skip_states = ["CONFIRMED_UNAVAILABLE", "LEGACY_EXECUTION_READY",
                   "EXECUTING", "ESCALATED", "PAUSED", "ARCHIVED"]
    liveness_docs = await db["liveness_state"].aggregate([
        {"$match": {"state": {"$nin": skip_states}}},
        {"$project": {"userId": 1}},
    ]).to_list(500)
    active_ids = [d["userId"] for d in liveness_docs]
    all_ids = [str(d["_id"]) async for d in db["users"].find({}, {"_id": 1})]
    known_ids = {d["userId"] for d in liveness_docs}
    user_ids = active_ids + [uid for uid in all_ids if uid not in known_ids]

    results = []
    for user_id in user_ids:
        result = await evaluate_user(user_id)
        if result:
            results.append(result)

    logger.info("Agent 2 cycle: %d users, %d transitions", len(user_ids), len(results))
    return results
