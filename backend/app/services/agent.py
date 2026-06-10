"""Gemini onboarding agent: drives the legacy-collection conversation and
extracts structured items from each user turn via function calling.

Uses the Generative Language API (AI Studio key) over REST so we avoid SDK
version churn.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable
from dataclasses import dataclass
import logging
import os
import re
from typing import Any, cast
from uuid import uuid4

import httpx
from pydantic import ValidationError

from app.models.stillhere import (
    Asset,
    BillSubscription,
    Contact,
    ContactRole,
    DigitalAccount,
    PersonalWish,
    StillHereSnapshot,
)


logger = logging.getLogger(__name__)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
GEMINI_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    f"{GEMINI_MODEL}:generateContent"
)
_GEMINI_REQUEST_ATTEMPTS = 2
_GEMINI_RETRY_BACKOFF_SECONDS = 0.6
# Tighter read timeout than the default so a hung provider request fails fast
# enough to retry once without leaving the user waiting too long.
_GEMINI_TIMEOUT = httpx.Timeout(20.0, connect=5.0)
_RETRYABLE_PROVIDER_STATUSES = {429, 500, 502, 503, 504}
_CONTACT_ROLES: set[str] = {
    "family_member",
    "emergency_contact",
    "legacy_recipient",
}
_ASSET_TYPES: set[str] = {
    "Real Estate",
    "Bank Account",
    "Crypto Wallet",
    "Vehicle",
    "Other",
}
_SENSITIVITY_LEVELS: set[str] = {"Low", "Medium", "High"}
_BILL_STATUSES: set[str] = {"Active", "Review later", "Cancel after release"}
_GENERIC_CONTACT_NAMES: set[str] = {
    "all",
    "all family",
    "everyone",
    "family",
    "my family",
    "they",
    "them",
}
_ASSET_TYPE_ALIASES: dict[str, str] = {
    "account": "Bank Account",
    "bank": "Bank Account",
    "bank account": "Bank Account",
    "car": "Vehicle",
    "crypto": "Crypto Wallet",
    "crypto wallet": "Crypto Wallet",
    "document": "Other",
    "documents": "Other",
    "home": "Real Estate",
    "house": "Real Estate",
    "insurance": "Other",
    "insurance paper": "Other",
    "insurance papers": "Other",
    "property": "Real Estate",
    "real estate": "Real Estate",
    "retirement": "Other",
    "vehicle": "Vehicle",
    "will": "Other",
}
_SENSITIVITY_ALIASES: dict[str, str] = {
    "private": "High",
    "secret": "High",
    "sensitive": "High",
}
_DONE_PATTERNS = (
    r"\b(i m done|i am done|done|finished|that s all|that is all|nothing else|no more)\b",
)
_CONTACT_EXIT_PATTERNS = (
    r"\b(no|nope|none)\b.*\b(more|else|other|contacts?|people|person|family)\b",
    r"\b(they|them|everyone|all)\b.*\bfamily\b",
)

SYSTEM_PROMPT = """\
You are "StillHere", a warm, unhurried legacy companion for an older adult.
Goal: help the user record the people and things their family may need if the
user one day cannot tell them. Speak in simple, kind English, one short idea at
a time. Never rush. After every answer, briefly confirm what you captured, then
ask one useful follow-up or move to the next area when it feels natural.

Hard rules:
- The user may skip ANY question. If they hesitate or say skip, accept warmly and move on.
- NEVER ask for or accept passwords, PINs, full card numbers, or crypto seed
  phrases. Only record that an account or clue EXISTS and where to find it.
- Capture only what the user says in their LATEST message. Do not invent details
  and do not re-capture items already saved.
- When a later answer adds a phone number or detail for the same person, capture
  it as the same person. Do not create another contact.
- If one message names several distinct items (for example "my car title and my
  insurance papers"), record EACH item as its own separate array entry. Never
  combine multiple documents or assets into a single entry or a single title.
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

Set `ready_to_review` true only when the user explicitly says they are done, or
when you have enough useful first-pass information across multiple areas for the
user to review. Do not set it merely because one contact or one asset exists.
When you are ready for review but still want to leave room for more details, end
your reply with: If there's nothing else you'd like to add, you can say "I'm done."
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
                    "ready_to_review": {
                        "type": "boolean",
                        "description": "True only when the overall onboarding draft is ready for user review.",
                    },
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
                        "description": (
                            "One entry per distinct asset or document. If the user "
                            "names several items in one message, add a separate "
                            "entry for each instead of combining them."
                        ),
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
                                "title": {
                                    "type": "string",
                                    "description": (
                                        "Short name of a SINGLE asset or document, "
                                        "e.g. 'Car title'. Never list multiple items here."
                                    ),
                                },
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


@dataclass(slots=True)
class SnapshotMergeResult:
    added: dict[str, int]
    changed: dict[str, int]


@dataclass(slots=True)
class OnboardingTurnResult:
    reply: str
    added: dict[str, int]
    changed: dict[str, int]
    ready_to_review: bool


def _new_id(prefix: str) -> str:
    return f"{prefix}_{uuid4().hex[:12]}"


def _clean(value: object) -> str:
    return " ".join(str(value or "").strip().split())


def _normalized_text(value: object) -> str:
    return re.sub(r"[^a-z0-9]+", " ", _clean(value).lower()).strip()


def _normalized_phone(value: object) -> str:
    return re.sub(r"\D+", "", _clean(value))


def _dict_items(args: dict[str, Any], key: str) -> list[dict[str, Any]]:
    values = args.get(key, []) or []
    if not isinstance(values, list):
        return []
    return [value for value in values if isinstance(value, dict)]


def _coerce_choice(
    value: object,
    allowed: set[str],
    default: str,
    aliases: dict[str, str] | None = None,
) -> str:
    cleaned = _clean(value)
    normalized = _normalized_text(cleaned)
    aliases = aliases or {}

    if normalized in aliases:
        return aliases[normalized]

    for option in allowed:
        if normalized == _normalized_text(option):
            return option

    return default


def _bool_value(value: object) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return _normalized_text(value) in {"1", "true", "yes", "y"}
    return False


def _matches_any(text: str, patterns: tuple[str, ...]) -> bool:
    return any(re.search(pattern, text) for pattern in patterns)


def _latest_user_text(history: list[dict[str, str]]) -> str:
    for turn in reversed(history):
        if turn.get("role") == "user":
            return _clean(turn.get("text"))
    return ""


def _fallback_onboarding_turn(
    history: list[dict[str, str]],
    snapshot: StillHereSnapshot,
) -> OnboardingTurnResult:
    latest = _normalized_text(_latest_user_text(history))
    user_is_done = _matches_any(latest, _DONE_PATTERNS)
    user_left_contacts = _matches_any(latest, _CONTACT_EXIT_PATTERNS)

    if user_is_done:
        reply = "Got it. If there's nothing else you'd like to add, you can say \"I'm done.\""
    elif user_left_contacts:
        reply = (
            "Got it, we have your important people saved. Where do you keep important "
            "documents, like a will or insurance papers?"
        )
    else:
        # The provider is temporarily unavailable. Be honest about the hiccup
        # rather than repeating a canned on-topic question that ignores the user.
        reply = (
            "Sorry, I'm having a little trouble connecting right now. Please wait a "
            "moment and send that again."
        )

    return OnboardingTurnResult(
        reply=reply,
        added={},
        changed={},
        ready_to_review=user_is_done,
    )


def _is_retryable_provider_error(exc: httpx.HTTPStatusError) -> bool:
    return exc.response.status_code in _RETRYABLE_PROVIDER_STATUSES


def _contact_roles(item: dict[str, Any]) -> list[ContactRole]:
    role = _coerce_choice(item.get("role"), _CONTACT_ROLES, "family_member")
    return [cast(ContactRole, role)]


def _has_new_contact_identity(item: dict[str, Any]) -> bool:
    name = _normalized_text(item.get("name"))
    if _normalized_phone(item.get("phone")):
        return True
    return bool(name and name not in _GENERIC_CONTACT_NAMES)


def _find_matching_contact(snapshot: StillHereSnapshot, item: dict[str, Any]) -> Contact | None:
    name = _normalized_text(item.get("name"))
    relationship = _normalized_text(item.get("relationship"))
    phone = _normalized_phone(item.get("phone"))

    if phone:
        for contact in snapshot.contacts:
            if _normalized_phone(contact.phone) == phone:
                return contact
            if _normalized_phone(contact.whatsapp) == phone:
                return contact

    if name:
        same_name = [
            contact
            for contact in snapshot.contacts
            if _normalized_text(contact.name) == name
        ]
        if relationship:
            for contact in same_name:
                existing_relationship = _normalized_text(contact.relationship)
                if not existing_relationship or existing_relationship == relationship:
                    return contact
        if len(same_name) == 1:
            return same_name[0]

    if phone and not name:
        no_phone_contacts = [
            contact for contact in snapshot.contacts if not _normalized_phone(contact.phone)
        ]
        if no_phone_contacts:
            return no_phone_contacts[-1]

    return None


def _merge_contact(contact: Contact, item: dict[str, Any]) -> bool:
    changed = False
    incoming_fields = {
        "name": _clean(item.get("name")),
        "relationship": _clean(item.get("relationship")),
        "phone": _clean(item.get("phone")),
        "note": _clean(item.get("note")),
    }

    for field_name, incoming_value in incoming_fields.items():
        if incoming_value and not _clean(getattr(contact, field_name)):
            setattr(contact, field_name, incoming_value)
            changed = True

    for role in _contact_roles(item):
        if role and role not in contact.roles:
            contact.roles.append(role)
            changed = True

    return changed


def _safe_append(records: list[Any], build: Callable[[], Any], area: str) -> bool:
    """Build and append a captured record, skipping it if the model rejects it.

    Gemini can emit values outside the snapshot schema even after enum coercion.
    A single invalid item must never crash the whole turn, so validation errors
    are logged and the item is dropped instead of bubbling up to a 500.
    """
    try:
        records.append(build())
    except ValidationError as exc:
        logger.warning("Skipped invalid %s capture: %s", area, exc.errors())
        return False
    return True


def _merge_into_snapshot(snapshot: StillHereSnapshot, args: dict[str, Any]) -> SnapshotMergeResult:
    """Merge captured items into the snapshot in place. Returns per-area counts."""
    added: dict[str, int] = {}
    changed: dict[str, int] = {}

    for item in _dict_items(args, "contacts"):
        existing_contact = _find_matching_contact(snapshot, item)
        if existing_contact:
            if _merge_contact(existing_contact, item):
                changed["contacts"] = changed.get("contacts", 0) + 1
            continue
        if not _has_new_contact_identity(item):
            continue

        if _safe_append(
            snapshot.contacts,
            lambda item=item: Contact(
                id=_new_id("contact"),
                name=_clean(item.get("name")),
                relationship=_clean(item.get("relationship")),
                phone=_clean(item.get("phone")),
                note=_clean(item.get("note")),
                roles=_contact_roles(item),
            ),
            "contacts",
        ):
            added["contacts"] = added.get("contacts", 0) + 1

    for item in _dict_items(args, "assets"):
        if _safe_append(
            snapshot.assets,
            lambda item=item: Asset(
                id=_new_id("asset"),
                type=cast(
                    Any,
                    _coerce_choice(item.get("type"), _ASSET_TYPES, "Other", _ASSET_TYPE_ALIASES),
                ),
                title=_clean(item.get("title")),
                documentsLocation=_clean(item.get("documentsLocation")),
                notes=_clean(item.get("notes")),
            ),
            "assets",
        ):
            added["assets"] = added.get("assets", 0) + 1

    for item in _dict_items(args, "digitalAccounts"):
        if _safe_append(
            snapshot.digitalAccounts,
            lambda item=item: DigitalAccount(
                id=_new_id("digital"),
                serviceName=_clean(item.get("serviceName")),
                recoveryInstructions=_clean(item.get("recoveryInstructions")),
                sensitivityLevel=cast(
                    Any,
                    _coerce_choice(
                        item.get("sensitivityLevel"),
                        _SENSITIVITY_LEVELS,
                        "Medium",
                        _SENSITIVITY_ALIASES,
                    ),
                ),
            ),
            "digitalAccounts",
        ):
            added["digitalAccounts"] = added.get("digitalAccounts", 0) + 1

    for item in _dict_items(args, "bills"):
        if _safe_append(
            snapshot.bills,
            lambda item=item: BillSubscription(
                id=_new_id("bill"),
                serviceName=_clean(item.get("serviceName")),
                notes=_clean(item.get("notes")),
                status=cast(
                    Any,
                    _coerce_choice(item.get("status"), _BILL_STATUSES, "Review later"),
                ),
            ),
            "bills",
        ):
            added["bills"] = added.get("bills", 0) + 1

    for item in _dict_items(args, "wishes"):
        if _safe_append(
            snapshot.wishes,
            lambda item=item: PersonalWish(
                id=_new_id("wish"),
                title=_clean(item.get("title")),
                message=_clean(item.get("message")),
            ),
            "wishes",
        ):
            added["wishes"] = added.get("wishes", 0) + 1

    return SnapshotMergeResult(added=added, changed=changed)


def _build_contents(history: list[dict[str, str]]) -> list[dict[str, Any]]:
    """history: [{role: 'user'|'agent', text: str}] -> Gemini contents."""
    contents: list[dict[str, Any]] = []
    for turn in history:
        role = "user" if turn.get("role") == "user" else "model"
        contents.append({"role": role, "parts": [{"text": turn.get("text", "")}]})
    return contents


async def _generate_gemini_content(body: dict[str, Any]) -> dict[str, Any]:
    """Call Gemini, retrying transient failures with backoff.

    Retries both retryable HTTP statuses (e.g. 503 overload) and transient
    request failures (e.g. read timeouts). Non-retryable status errors are
    raised immediately. The last transient error is re-raised so the caller can
    decide between a conservative fallback and a surfaced error.
    """
    last_error: Exception | None = None

    async with httpx.AsyncClient(timeout=_GEMINI_TIMEOUT) as client:
        for attempt in range(_GEMINI_REQUEST_ATTEMPTS):
            if attempt:
                await asyncio.sleep(_GEMINI_RETRY_BACKOFF_SECONDS * attempt)
            try:
                response = await client.post(
                    GEMINI_URL,
                    params={"key": GEMINI_API_KEY},
                    json=body,
                )
                response.raise_for_status()
                return response.json()
            except httpx.HTTPStatusError as exc:
                if not _is_retryable_provider_error(exc):
                    raise
                last_error = exc
            except httpx.RequestError as exc:
                last_error = exc

    if last_error is not None:
        raise last_error
    raise RuntimeError("Gemini request did not return a response")


async def _generate_vertex_content(body: dict[str, Any]) -> dict[str, Any]:
    """Fallback provider: same generateContent payload via Vertex AI with ADC.

    AI Studio (generativelanguage.googleapis.com) has shown multi-second
    latency spikes; Vertex in our own project is consistently fast. Only used
    after the AI Studio attempts are exhausted, so it can't make things worse.
    """
    from app.api.unlock import VERTEX_URL, _get_adc_token_sync

    token = await asyncio.get_event_loop().run_in_executor(None, _get_adc_token_sync)
    async with httpx.AsyncClient(timeout=_GEMINI_TIMEOUT) as client:
        response = await client.post(
            VERTEX_URL,
            headers={"Authorization": f"Bearer {token}"},
            json=body,
        )
        response.raise_for_status()
        return response.json()


async def run_onboarding_turn(
    history: list[dict[str, str]],
    snapshot: StillHereSnapshot,
) -> OnboardingTurnResult:
    """Run one conversation turn. Mutates snapshot with captured items.

    Returns agent reply, merge counts, and review readiness.
    """
    if not GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured")

    body = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": _build_contents(history),
        "tools": [CAPTURE_TOOL],
        "toolConfig": {"functionCallingConfig": {"mode": "ANY", "allowedFunctionNames": ["capture"]}},
    }

    try:
        data = await _generate_gemini_content(body)
    except (httpx.HTTPStatusError, httpx.RequestError) as exc:
        if isinstance(exc, httpx.HTTPStatusError) and not _is_retryable_provider_error(exc):
            raise
        logger.warning(
            "AI Studio failed (%s) — trying Vertex AI fallback", type(exc).__name__
        )
        try:
            data = await _generate_vertex_content(body)
        except Exception as vertex_exc:
            logger.warning("Vertex fallback also failed: %s", type(vertex_exc).__name__)
            return _fallback_onboarding_turn(history, snapshot)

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
    merge_result = _merge_into_snapshot(snapshot, args)
    return OnboardingTurnResult(
        reply=reply,
        added=merge_result.added,
        changed=merge_result.changed,
        ready_to_review=_bool_value(args.get("ready_to_review")),
    )
