"""Human Escalation Agent — contacts death_verifier to confirm unavailability.

Triggered when Agent 2 transitions user to VERIFYING state.
Calls the designated death_verifier contact via Vapi and asks them to
confirm whether the account holder has passed away / is confirmed unavailable.

On confirmation  → CONFIRMED_UNAVAILABLE → triggers Agent 3 + 4
On denial        → back to UNRESPONSIVE (re-check later)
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

logger = logging.getLogger(__name__)

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
GCP_PROJECT = os.getenv("GOOGLE_CLOUD_PROJECT", "stillhere-498702")
VERTEX_URL = (
    f"https://aiplatform.googleapis.com/v1/projects/{GCP_PROJECT}"
    f"/locations/global/publishers/google/models/{GEMINI_MODEL}:generateContent"
)

_adc_cache: dict = {}

def _get_adc_token_sync() -> str:
    import google.auth, google.auth.transport.requests
    from datetime import timedelta
    cached = _adc_cache.get("expiry")
    if cached and cached > datetime.now(timezone.utc) + timedelta(minutes=5):
        return _adc_cache["token"]
    creds, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
    req = google.auth.transport.requests.Request()
    creds.refresh(req)
    _adc_cache["token"] = creds.token
    _adc_cache["expiry"] = (
        creds.expiry.replace(tzinfo=timezone.utc) if creds.expiry
        else datetime.now(timezone.utc) + timedelta(hours=1)
    )
    return creds.token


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


# ── Gemini call ───────────────────────────────────────────────────────────────

async def _call_escalation_agent(
    messages: list[dict], owner_name: str
) -> dict[str, Any]:
    system = ESCALATION_SYSTEM.format(owner_name=owner_name)
    contents = []
    for m in messages:
        role = "user" if m.get("role") == "user" else "model"
        text = m.get("content") or m.get("message") or ""
        if text:
            contents.append({"role": role, "parts": [{"text": text}]})

    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": contents,
        "tools": [ESCALATION_TOOL],
        "toolConfig": {"functionCallingConfig": {"mode": "ANY", "allowedFunctionNames": ["confirmation_verdict"]}},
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
            if fc.get("name") == "confirmation_verdict":
                args = fc.get("args", {}) or {}
                break
    except (KeyError, IndexError):
        pass
    return args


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

async def trigger_escalation_calls(user_id: str) -> list[dict]:
    """
    Called when Agent 2 sets state → VERIFYING.
    Finds all death_verifier contacts and initiates Vapi outbound calls.
    """
    settings = get_settings()
    if not settings.vapi_api_key:
        logger.warning("VAPI not configured — skipping escalation calls")
        return []

    db = get_database()
    now = datetime.now(timezone.utc)

    user_doc = await db["users"].find_one({"_id": user_id}) or {}
    owner_name = (user_doc.get("displayName") or "the account holder").split()[0]

    verifiers = await db["contacts"].find(
        {"userId": user_id, "roles": "death_verifier"}
    ).to_list(10)

    if not verifiers:
        logger.info("No death_verifier contacts for user %s", user_id)
        return []

    results = []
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
                                "url": f"{os.getenv('NGROK_URL', 'https://c957-67-170-62-147.ngrok-free.app')}/api/escalation/vapi-turn",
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
