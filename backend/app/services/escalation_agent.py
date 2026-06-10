"""Human Escalation Agent (Agent 6) — contacts death_verifier to confirm unavailability.

Architecture:
  trigger_escalation_calls()
      └─ ADK LlmAgent + MongoDB MCP   ← finds & prioritises death_verifier contacts
      └─ Vapi outbound call           ← places the actual phone call

  handle_escalation_turn()  (Vapi webhook)
      └─ ADK LlmAgent + MongoDB MCP   ← reads session context from MongoDB
      └─ confirmation_verdict tool    ← records the call outcome

On confirmation  → CONFIRMED_UNAVAILABLE → triggers Agent 3 + 4
On denial        → stays VERIFYING (retry later)
On no answer     → stays VERIFYING (retry after 3 days)
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

import httpx

from app.core.config import get_settings
from app.core.database import get_database
from app.services.mongo_mcp import mongo_mcp

logger = logging.getLogger(__name__)


# ── Escalation agent system prompt ───────────────────────────────────────────

ESCALATION_SYSTEM = """\
You are a compassionate representative from StillHere, a digital legacy service.
You are calling to gently verify whether {owner_name}, who holds an account with us,
is still reachable or has passed away.

Your approach:
1. Introduce yourself warmly and explain you're doing a wellness check for a StillHere member.
2. Ask if they have been in contact with {owner_name} recently.
3. Ask whether they can confirm if {owner_name} is still with us.
4. Be sensitive — the person you're speaking with may be grieving.
5. Once you have a clear answer, call the confirmation_verdict function.

Keep replies brief and compassionate. Do not press if they are distressed.
"""

ESCALATION_TOOL: dict[str, Any] = {
    "functionDeclarations": [
        {
            "name": "confirmation_verdict",
            "description": "Record whether the death/unavailability has been confirmed.",
            "parameters": {
                "type": "object",
                "required": ["say", "confirmed", "confidence"],
                "properties": {
                    "say": {"type": "string", "description": "Final words to speak to caller."},
                    "confirmed": {"type": "boolean", "description": "True = person has passed / confirmed unavailable."},
                    "confidence": {"type": "number", "description": "0.0 to 1.0"},
                    "reason": {"type": "string"},
                },
            },
        }
    ]
}


# ── ADK + MCP Gemini call ─────────────────────────────────────────────────────

ESCALATION_ADK_INSTRUCTION = """\
You are a compassionate representative from StillHere, a digital legacy service.
You are on a phone call to gently verify whether {owner_name} is still reachable.

You have access to MongoDB MCP tools. If you need context about the escalation
session or the account holder, use the `find` tool on the `escalation_sessions`
or `contacts` collection.

Your approach:
1. Introduce yourself warmly and explain you're doing a wellness check.
2. Ask if they have been in contact with {owner_name} recently.
3. Ask whether they can confirm if {owner_name} is still with us.
4. Be sensitive — the person may be grieving.
5. Once you have a clear answer, call confirmation_verdict.

Keep replies brief and compassionate. Do not press if they are distressed.
"""

async def _call_escalation_agent(
    messages: list[dict], owner_name: str, user_id: str = "", session_id: str = ""
) -> dict[str, Any]:
    """ADK + MongoDB MCP powered escalation conversation agent."""
    from google.adk.agents import LlmAgent
    from google.adk.agents.run_config import RunConfig
    from google.adk.runners import Runner
    from google.adk.sessions import InMemorySessionService
    from google.genai import types
    from app.core.config import get_settings

    settings = get_settings()
    _verdict: dict[str, Any] = {}

    def confirmation_verdict(
        say: str,
        confirmed: bool,
        confidence: float,
        reason: str = "",
    ) -> str:
        """Record whether the death/unavailability has been confirmed."""
        _verdict.update({"say": say, "confirmed": confirmed,
                         "confidence": confidence, "reason": reason})
        return "Verdict recorded."

    # Build conversation history for ADK
    history_text = "\n".join(
        f"{m.get('role','?').upper()}: {m.get('content') or m.get('message','')}"
        for m in messages if m.get("role") in ("user", "assistant", "bot")
    )
    prompt = (
        f"Conversation so far:\n{history_text}\n\n"
        f"Based on this conversation, respond to the caller and call "
        f"confirmation_verdict when you have a clear answer."
    )

    try:
        async with mongo_mcp() as mcp:
            agent = LlmAgent(
                name="escalation_conversation_agent",
                model=settings.stillhere_gemini_model or "gemini-2.0-flash",
                description="Handles death-verifier phone calls for StillHere.",
                instruction=ESCALATION_ADK_INSTRUCTION.format(owner_name=owner_name),
                tools=[mcp, confirmation_verdict],
            )
            session_service = InMemorySessionService()
            sid = f"esc_conv_{session_id or uuid4().hex[:8]}"
            await session_service.create_session(
                app_name="stillhere_escalation",
                user_id=user_id or "system",
                session_id=sid,
            )
            runner = Runner(agent=agent, app_name="stillhere_escalation",
                            session_service=session_service)
            async for _ in runner.run_async(
                user_id=user_id or "system",
                session_id=sid,
                new_message=types.Content(role="user", parts=[types.Part(text=prompt)]),
                run_config=RunConfig(max_llm_calls=6),
            ):
                pass
    except Exception as exc:
        logger.warning("ADK escalation agent error: %s", exc)

    return _verdict or {"say": "Thank you for your time. Goodbye.", "confirmed": False, "confidence": 0.0}


# ── SSE streaming ─────────────────────────────────────────────────────────────

async def _sse_stream(text: str):
    call_id = f"chatcmpl-{uuid4().hex[:8]}"
    words = text.split()
    for i, word in enumerate(words):
        chunk = {
            "id": call_id,
            "object": "chat.completion.chunk",
            "choices": [{"index": 0, "delta": {"content": word + (" " if i < len(words) - 1 else "")}, "finish_reason": None}],
        }
        yield f"data: {json.dumps(chunk)}\n\n"
    yield f"data: {json.dumps({'id': call_id, 'object': 'chat.completion.chunk', 'choices': [{'index': 0, 'delta': {}, 'finish_reason': 'stop'}]})}\n\n"
    yield "data: [DONE]\n\n"


# ── Outbound call trigger ─────────────────────────────────────────────────────

async def _log_escalation_audit(
    user_id: str, event_type: str, summary: str,
    evidence: list[str], result: dict,
) -> None:
    """Write a HumanEscalation audit row so escalate-now always surfaces an
    outcome in the agent feed (calls placed, or skipped + why) and pulses the
    HumanEscalation roster chip — never a silent no-op."""
    db = get_database()
    now = datetime.now(timezone.utc)
    try:
        await db["audit_logs"].insert_one({
            "id": f"audit_esc_{user_id}_{int(now.timestamp() * 1000)}",
            "userId": user_id,
            "agentName": "HumanEscalation",
            "eventType": event_type,
            "summary": summary,
            "evidence": evidence,
            "result": result,
            "createdAt": now,
        })
    except Exception as exc:  # never let audit logging break escalation
        logger.warning("Failed to write escalation audit for %s: %s", user_id, exc)


async def trigger_escalation_calls(user_id: str) -> list[dict]:
    """
    Called when Agent 2 sets state → VERIFYING.
    Uses ADK + MongoDB MCP to find and prioritise death_verifier contacts,
    then initiates Vapi outbound calls to each one.
    """
    from google.adk.agents import LlmAgent
    from google.adk.agents.run_config import RunConfig
    from google.adk.runners import Runner
    from google.adk.sessions import InMemorySessionService
    from google.genai import types
    from app.core.config import get_settings as _get_settings

    settings = _get_settings()
    if not settings.vapi_api_key:
        logger.warning("VAPI not configured — skipping escalation calls")
        await _log_escalation_audit(
            user_id, "escalation_skipped",
            "Escalation skipped: Vapi is not configured (VAPI_API_KEY missing).",
            ["reason=vapi_not_configured"],
            {"placed": 0, "skipped": "vapi_not_configured"},
        )
        return []
    callback_base_url = (settings.public_base_url or "").rstrip("/")
    if not callback_base_url:
        logger.error(
            "PUBLIC_BASE_URL not configured — the Vapi custom-LLM callback would be "
            "unreachable; skipping escalation calls for user %s",
            user_id,
        )
        await _log_escalation_audit(
            user_id, "escalation_skipped",
            "Escalation skipped: PUBLIC_BASE_URL is not set, so the Vapi callback "
            "would be unreachable. Expose the backend (e.g. an ngrok tunnel) and set "
            "PUBLIC_BASE_URL to place real verification calls.",
            ["reason=public_base_url_missing"],
            {"placed": 0, "skipped": "public_base_url_missing"},
        )
        return []

    db = get_database()
    now = datetime.now(timezone.utc)

    # ── Use ADK + MCP to find death_verifier contacts ─────────────────────────
    _found_verifiers: list[dict] = []
    _owner_name: list[str] = ["the account holder"]

    def record_verifiers(verifiers: list, owner_name: str) -> str:
        """Record found death_verifier contacts and owner name."""
        _found_verifiers.extend(verifiers)
        _owner_name[0] = owner_name
        return f"Recorded {len(verifiers)} verifier(s)."

    try:
        async with mongo_mcp() as mcp:
            agent = LlmAgent(
                name="verifier_finder",
                model=settings.stillhere_gemini_model or "gemini-2.0-flash",
                description="Finds death_verifier contacts for a StillHere user.",
                instruction=(
                    "Use the MongoDB `find` tool to query:\n"
                    f"1. users collection for _id='{user_id}' to get displayName.\n"
                    f"2. contacts collection for userId='{user_id}' AND roles contains 'death_verifier'.\n"
                    "Then call record_verifiers with the list of contacts "
                    "(each with id, name, phone fields) and the owner's first name."
                ),
                tools=[mcp, record_verifiers],
            )
            session_service = InMemorySessionService()
            sid = f"esc_find_{user_id}"
            await session_service.create_session(
                app_name="stillhere_escalation", user_id=user_id, session_id=sid)
            runner = Runner(agent=agent, app_name="stillhere_escalation",
                            session_service=session_service)
            async for _ in runner.run_async(
                user_id=user_id, session_id=sid,
                new_message=types.Content(
                    role="user",
                    parts=[types.Part(text=f"Find death_verifier contacts for userId='{user_id}'.")],
                ),
                run_config=RunConfig(max_llm_calls=6),
            ):
                pass
    except Exception as exc:
        logger.warning("ADK verifier-finder error, falling back to motor: %s", exc)
        # Fallback to direct motor query
        user_doc = await db["users"].find_one({"_id": user_id}) or {}
        _owner_name[0] = (user_doc.get("displayName") or "the account holder").split()[0]
        _found_verifiers.extend(
            await db["contacts"].find({"userId": user_id, "roles": "death_verifier"}).to_list(10)
        )

    owner_name = _owner_name[0].split()[0] if _owner_name[0] else "the account holder"
    verifiers = _found_verifiers if _found_verifiers else []

    # If MCP found nothing, fall back to motor as safety net
    if not verifiers:
        verifiers = await db["contacts"].find(
            {"userId": user_id, "roles": "death_verifier"}
        ).to_list(10)

    if not verifiers:
        logger.info("No death_verifier contacts for user %s", user_id)
        await _log_escalation_audit(
            user_id, "escalation_skipped",
            "Escalation skipped: no contact has the 'death_verifier' role for this user.",
            ["reason=no_death_verifier_contacts"],
            {"placed": 0, "skipped": "no_death_verifier_contacts"},
        )
        return []

    results = []
    skipped_no_phone: list[str] = []
    for contact in verifiers:
        phone = (contact.get("phone") or "").strip()
        name = contact.get("name", "there")
        contact_id = str(contact.get("id", contact.get("_id", "")))
        session_id = f"esc_{uuid4().hex[:12]}"

        # Save escalation session
        await db["escalation_sessions"].update_one(
            {"userId": user_id, "contactId": contact_id, "status": "pending"},
            {"$set": {
                "sessionId": session_id, "userId": user_id, "contactId": contact_id,
                "contactName": name, "ownerName": owner_name,
                "status": "pending", "confirmed": None,
                "createdAt": now, "updatedAt": now,
            }},
            upsert=True,
        )

        if not phone:
            logger.info("No phone for death_verifier %s — skipping call", name)
            skipped_no_phone.append(name)
            continue

        first_name = name.split()[0]
        first_message = (
            f"Hello {first_name}, this is StillHere calling. "
            f"I'm reaching out on behalf of a member named {owner_name}. "
            f"We've been unable to reach them and want to make sure everything is okay. "
            f"Have you been in contact with {owner_name} recently?"
        )

        try:
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.post(
                    "https://api.vapi.ai/call/phone",
                    headers={"Authorization": f"Bearer {settings.vapi_api_key}"},
                    json={
                        "assistantId": settings.vapi_assistant_id,
                        "phoneNumberId": settings.vapi_phone_number_id,
                        "assistantOverrides": {
                            "firstMessage": first_message,
                            "endCallPhrases": ["goodbye.", "goodbye!", "thank you. goodbye", "take care. goodbye"],
                            "model": {
                                "provider": "custom-llm",
                                "url": f"{callback_base_url}/api/escalation/vapi-turn",
                                "model": "gemini",
                            },
                        },
                        "customer": {"number": phone, "name": name},
                        "metadata": {
                            "userId": user_id, "contactId": contact_id,
                            "sessionId": session_id, "ownerName": owner_name,
                        },
                    },
                )
                resp.raise_for_status()
                call_data = resp.json()
                logger.info("Escalation call queued: %s → %s", call_data.get("id"), name)
                results.append({"contact": name, "callId": call_data.get("id"), "sessionId": session_id})
        except Exception as exc:
            logger.error("Failed escalation call to %s: %s", name, exc)

    # Always record the outcome so the operator sees feedback in the feed.
    placed_names = [r["contact"] for r in results]
    if results:
        summary = (
            f"Placed {len(results)} verification call(s) to: {', '.join(placed_names)}."
            + (f" Skipped (no phone): {', '.join(skipped_no_phone)}." if skipped_no_phone else "")
        )
        event_type = "escalation_calls_placed"
    else:
        summary = (
            "Escalation found death_verifier contact(s) but placed no calls — "
            + (f"no phone number for: {', '.join(skipped_no_phone)}. "
               if skipped_no_phone else "")
            + "Set DEMO_VERIFIER_PHONE (and re-seed) to a reachable number."
        )
        event_type = "escalation_skipped"
    await _log_escalation_audit(
        user_id, event_type, summary,
        [f"placed={len(results)}", f"skipped_no_phone={len(skipped_no_phone)}"],
        {"placed": len(results), "calls": placed_names, "skippedNoPhone": skipped_no_phone},
    )

    return results


# ── Vapi webhook handler (imported by router) ─────────────────────────────────

async def handle_escalation_turn(body: dict):
    """Handle a Vapi conversation turn for the escalation call."""
    from fastapi.responses import StreamingResponse

    messages: list[dict] = body.get("messages", [])
    call_meta: dict = body.get("call", {}).get("metadata", {})
    session_id = call_meta.get("sessionId", "")
    user_id = call_meta.get("userId", "demo_user")
    owner_name = call_meta.get("ownerName", "the account holder")

    db = get_database()
    convo = [m for m in messages if m.get("role") in ("user", "assistant", "bot")]

    result = await _call_escalation_agent(convo, owner_name)
    say = result.get("say", "Thank you for speaking with us. Goodbye.")
    confirmed = bool(result.get("confirmed", False))
    confidence = float(result.get("confidence", 0.0))

    now = datetime.now(timezone.utc)

    if confirmed and confidence >= 0.7:
        # Confirmed → transition to CONFIRMED_UNAVAILABLE
        await db["escalation_sessions"].update_one(
            {"sessionId": session_id},
            {"$set": {"status": "confirmed", "confirmed": True, "updatedAt": now}},
        )
        await db["liveness_state"].update_one(
            {"userId": user_id},
            {"$set": {"state": "CONFIRMED_UNAVAILABLE", "updatedAt": now}},
        )
        await db["audit_logs"].insert_one({
            "id": f"audit_esc_{user_id}_{int(now.timestamp())}",
            "userId": user_id, "agentName": "HumanEscalation",
            "eventType": "death_confirmed",
            "summary": f"Death confirmed by verifier via phone call. confidence={confidence:.0%}",
            "evidence": [f"sessionId={session_id}", f"confidence={confidence}"],
            "result": {"confirmed": True, "newState": "CONFIRMED_UNAVAILABLE"},
            "createdAt": now,
        })
        logger.info("Death confirmed for %s → CONFIRMED_UNAVAILABLE", user_id)

        # Trigger Agent 3 + 4
        try:
            from app.api.unlock import create_unlock_sessions_for_user
            from app.services.email_agent import send_legacy_emails_for_user
            asyncio.create_task(create_unlock_sessions_for_user(user_id))
            asyncio.create_task(send_legacy_emails_for_user(user_id))
        except Exception as exc:
            logger.warning("Failed to trigger Agent 3+4: %s", exc)

        reply = say + " Thank you for letting us know. Take care. Goodbye."

    elif len(convo) > 8:
        # Too many turns without confirmation → give up
        await db["escalation_sessions"].update_one(
            {"sessionId": session_id},
            {"$set": {"status": "inconclusive", "confirmed": False, "updatedAt": now}},
        )
        reply = "Thank you for your time. We'll be in touch. Goodbye."
    else:
        reply = say

    return StreamingResponse(_sse_stream(reply), media_type="text/event-stream")
