"""Gemini 3 onboarding agent: drives the legacy-collection conversation and
extracts structured items from each user turn via function calling.

Uses the Generative Language API (AI Studio key) over REST so we avoid SDK
version churn. The model is Gemini 3 (gemini-3.5-flash), satisfying the
hackathon's Gemini 3 requirement.
"""

from __future__ import annotations

import os
from typing import Any
from uuid import uuid4

import httpx

from app.models.stillhere import (
    Asset,
    BillSubscription,
    Contact,
    DigitalAccount,
    PersonalWish,
    StillHereSnapshot,
)


GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
GEMINI_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    f"{GEMINI_MODEL}:generateContent"
)

SYSTEM_PROMPT = """\
You are "StillHere", a warm, unhurried legacy companion for an older adult.
Goal: help the user record the people and things their family may need if the
user one day cannot tell them. Speak in simple, kind English, one short idea at
a time. Never rush. After every answer, briefly confirm what you captured, then
either ask "anything else in this area?" or move to the next area.

Hard rules:
- The user may skip ANY question. If they hesitate or say skip, accept warmly and move on.
- NEVER ask for or accept passwords, PINs, full card numbers, or crypto seed
  phrases. Only record that an account or clue EXISTS and where to find it.
- Capture only what the user says in their LATEST message. Do not invent details
  and do not re-capture items already saved.
- Keep each spoken reply under 2 sentences.

Ask topics in this priority, skipping empty ones:
1. Important people (emergency contact first, then family or recipients)
2. Important documents and where to find them (store these as assets)
3. Major assets (home, vehicle, bank, insurance, retirement)
4. Digital and crypto accounts (existence and access clue only)
5. Bills, loans, subscriptions to cancel or keep
6. Personal wishes (items or messages meant for someone specific)

On EVERY turn you MUST call the `capture` function. Put any new structured items
from the user's latest message into the matching arrays (leave arrays empty if
none), and put your short spoken reply in `say`. Set `topic_done` true when the
current area seems finished.
"""

# Function-calling schema (Gemini "tools"). Mirrors the backend snapshot model.
CAPTURE_TOOL: dict[str, Any] = {
    "functionDeclarations": [
        {
            "name": "capture",
            "description": "Record new legacy items from the user's latest message and the agent's reply.",
            "parameters": {
                "type": "object",
                "properties": {
                    "say": {
                        "type": "string",
                        "description": "Warm spoken reply, under 2 sentences.",
                    },
                    "topic_done": {"type": "boolean"},
                    "contacts": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "name": {"type": "string"},
                                "relationship": {"type": "string"},
                                "role": {
                                    "type": "string",
                                    "enum": [
                                        "family_member",
                                        "emergency_contact",
                                        "legacy_recipient",
                                        "death_verifier",
                                    ],
                                },
                                "phone": {"type": "string"},
                                "note": {"type": "string"},
                            },
                        },
                    },
                    "assets": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "type": {
                                    "type": "string",
                                    "enum": [
                                        "Real Estate",
                                        "Bank Account",
                                        "Crypto Wallet",
                                        "Vehicle",
                                        "Other",
                                    ],
                                },
                                "title": {"type": "string"},
                                "documentsLocation": {"type": "string"},
                                "notes": {"type": "string"},
                            },
                        },
                    },
                    "digitalAccounts": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "serviceName": {"type": "string"},
                                "recoveryInstructions": {"type": "string"},
                                "sensitivityLevel": {
                                    "type": "string",
                                    "enum": ["Low", "Medium", "High"],
                                },
                            },
                        },
                    },
                    "bills": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "serviceName": {"type": "string"},
                                "notes": {"type": "string"},
                                "status": {
                                    "type": "string",
                                    "enum": [
                                        "Active",
                                        "Review later",
                                        "Cancel after release",
                                    ],
                                },
                            },
                        },
                    },
                    "wishes": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "title": {"type": "string"},
                                "message": {"type": "string"},
                            },
                        },
                    },
                },
                "required": ["say"],
            },
        }
    ]
}


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


def _merge_into_snapshot(snapshot: StillHereSnapshot, args: dict[str, Any]) -> dict[str, int]:
    """Append captured items to the snapshot in place. Returns per-area counts."""
    added: dict[str, int] = {}

    for item in args.get("contacts", []) or []:
        role = item.get("role") or "family_member"
        snapshot.contacts.append(
            Contact(
                id=_new_id("contact"),
                name=item.get("name", ""),
                relationship=item.get("relationship", ""),
                phone=item.get("phone", ""),
                note=item.get("note", ""),
                roles=[role],
            )
        )
        added["contacts"] = added.get("contacts", 0) + 1

    for item in args.get("assets", []) or []:
        snapshot.assets.append(
            Asset(
                id=_new_id("asset"),
                type=item.get("type", "Other"),
                title=item.get("title", ""),
                documentsLocation=item.get("documentsLocation", ""),
                notes=item.get("notes", ""),
            )
        )
        added["assets"] = added.get("assets", 0) + 1

    for item in args.get("digitalAccounts", []) or []:
        snapshot.digitalAccounts.append(
            DigitalAccount(
                id=_new_id("digital"),
                serviceName=item.get("serviceName", ""),
                recoveryInstructions=item.get("recoveryInstructions", ""),
                sensitivityLevel=item.get("sensitivityLevel", "Medium"),
            )
        )
        added["digitalAccounts"] = added.get("digitalAccounts", 0) + 1

    for item in args.get("bills", []) or []:
        snapshot.bills.append(
            BillSubscription(
                id=_new_id("bill"),
                serviceName=item.get("serviceName", ""),
                notes=item.get("notes", ""),
                status=item.get("status", "Review later"),
            )
        )
        added["bills"] = added.get("bills", 0) + 1

    for item in args.get("wishes", []) or []:
        snapshot.wishes.append(
            PersonalWish(
                id=_new_id("wish"),
                title=item.get("title", ""),
                message=item.get("message", ""),
            )
        )
        added["wishes"] = added.get("wishes", 0) + 1

    return added


def _build_contents(history: list[dict[str, str]]) -> list[dict[str, Any]]:
    """history: [{role: 'user'|'agent', text: str}] -> Gemini contents."""
    contents: list[dict[str, Any]] = []
    for turn in history:
        role = "user" if turn.get("role") == "user" else "model"
        contents.append({"role": role, "parts": [{"text": turn.get("text", "")}]})
    return contents


async def run_onboarding_turn(
    history: list[dict[str, str]],
    snapshot: StillHereSnapshot,
) -> tuple[str, dict[str, int]]:
    """Run one conversation turn. Mutates snapshot with captured items.

    Returns (agent_reply_text, added_counts).
    """
    if not GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured")

    body = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": _build_contents(history),
        "tools": [CAPTURE_TOOL],
        "toolConfig": {"functionCallingConfig": {"mode": "ANY", "allowedFunctionNames": ["capture"]}},
    }

    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            GEMINI_URL,
            params={"key": GEMINI_API_KEY},
            json=body,
        )
        response.raise_for_status()
        data = response.json()

    # Extract the capture function call
    args: dict[str, Any] = {}
    try:
        parts = data["candidates"][0]["content"]["parts"]
        for part in parts:
            if "functionCall" in part and part["functionCall"].get("name") == "capture":
                args = part["functionCall"].get("args", {}) or {}
                break
    except (KeyError, IndexError):
        args = {}

    reply = args.get("say") or "Thank you for sharing. Shall we continue?"
    added = _merge_into_snapshot(snapshot, args)
    return reply, added
