"""Vapi API client — outbound call initiation."""
from __future__ import annotations

import httpx

from app.core.config import get_settings

VAPI_BASE = "https://api.vapi.ai"


async def create_outbound_call(
    *,
    customer_phone: str,
    customer_name: str,
    user_id: str,
    contact_id: str,
    session_id: str,
) -> dict:
    settings = get_settings()
    if not settings.vapi_api_key:
        raise RuntimeError("VAPI_API_KEY is not configured")

    first_name = customer_name.split()[0] if customer_name else "there"
    first_message = (
        f"Hello {first_name}, this is StillHere calling. "
        f"We have an important message that may have been left for you by a loved one. "
        f"I'll need to verify your identity before I can share it. "
        f"Could you confirm your full name and your relationship to the account holder?"
    )

    payload = {
        "assistantId": settings.vapi_assistant_id,
        "phoneNumberId": settings.vapi_phone_number_id,
        "assistantOverrides": {
            "firstMessage": first_message,
            "endCallPhrases": ["goodbye.", "goodbye!", "take care. goodbye", "this concludes"],
        },
        "customer": {
            "number": customer_phone,
            "name": customer_name,
        },
        "metadata": {
            "userId": user_id,
            "contactId": contact_id,
            "sessionId": session_id,
        },
    }

    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.post(
            f"{VAPI_BASE}/call/phone",
            headers={"Authorization": f"Bearer {settings.vapi_api_key}"},
            json=payload,
        )
        resp.raise_for_status()
        return resp.json()


async def create_voice_note_call(
    *,
    customer_phone: str,
    customer_name: str,
    audio_url: str,
    user_id: str,
    contact_id: str,
    routine_id: str,
) -> dict:
    """Outbound call that opens by playing the owner's own recorded voice.

    Vapi can't play audio mid-call (TTS only), but firstMessage accepts a URL
    to a containerized audio file — so the recording IS the first message.
    """
    settings = get_settings()
    if not settings.vapi_api_key:
        raise RuntimeError("VAPI_API_KEY is not configured")

    payload = {
        "assistantId": settings.vapi_assistant_id,
        "phoneNumberId": settings.vapi_phone_number_id,
        "assistantOverrides": {
            "firstMessage": audio_url,
            "endCallPhrases": ["goodbye.", "goodbye!", "take care. goodbye", "this concludes"],
        },
        "customer": {
            "number": customer_phone,
            "name": customer_name,
        },
        "metadata": {
            "userId": user_id,
            "contactId": contact_id,
            "routineId": routine_id,
            "voiceNoteCall": True,
        },
    }

    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.post(
            f"{VAPI_BASE}/call/phone",
            headers={"Authorization": f"Bearer {settings.vapi_api_key}"},
            json=payload,
        )
        resp.raise_for_status()
        return resp.json()
