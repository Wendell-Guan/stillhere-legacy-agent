from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import asdict, is_dataclass
from datetime import datetime, timezone
import hashlib
from typing import Any, Protocol
from uuid import uuid4

from app.core.database import get_database


SENSITIVE_FIELD_NAMES = {
    "accessDetails",
    "actionMessage",
    "cancelInstructions",
    "documentsLocation",
    "message",
    "notes",
    "audioObjectPath",
    "displayLabel",
    "generation",
    "gcsUri",
    "objectPath",
    "paragraphs",
    "pendingAudio",
    "polishedDraft",
    "privateMessage",
    "recoveryInstructions",
    "rawTranscript",
    "secretPassphrase",
    "sourceExcerpt",
    "tempArtifactId",
    "transcript",
    "unlockPhrase",
}


class AuditActor(Protocol):
    actor_type: str
    actor_id: str
    owner_user_id: str
    auth_method: str
    claims: dict[str, Any]


async def record_audit_event(
    *,
    actor: AuditActor,
    action: str,
    route: str,
    result: str,
    request_id: str | None = None,
    payload: Any | None = None,
    reason: str | None = None,
) -> dict[str, Any]:
    document = build_audit_event(
        actor=actor,
        action=action,
        route=route,
        result=result,
        request_id=request_id,
        payload=payload,
        reason=reason,
    )
    db = get_database()
    await db["audit_logs"].insert_one(document)
    return document


async def record_actor_failure(
    *,
    actor_type: str,
    action: str,
    route: str,
    result: str = "denied",
    request_id: str | None = None,
    actor_id: str = "unknown",
    owner_user_id: str = "unknown",
    auth_method: str = "unknown",
    payload: Any | None = None,
    reason: str | None = None,
) -> dict[str, Any]:
    actor = _FailureActor(
        actor_type=actor_type,
        actor_id=actor_id,
        owner_user_id=owner_user_id,
        auth_method=auth_method,
        claims={},
    )
    return await record_audit_event(
        actor=actor,
        action=action,
        route=route,
        result=result,
        request_id=request_id,
        payload=payload,
        reason=reason,
    )


def build_audit_event(
    *,
    actor: AuditActor,
    action: str,
    route: str,
    result: str,
    request_id: str | None = None,
    payload: Any | None = None,
    reason: str | None = None,
) -> dict[str, Any]:
    document: dict[str, Any] = {
        "userId": actor.owner_user_id,
        "actorType": actor.actor_type,
        "actorIdHash": hash_actor_id(actor.actor_id),
        "authMethod": actor.auth_method,
        "action": action,
        "route": route,
        "result": result,
        "requestId": request_id or f"req_{uuid4().hex}",
        "createdAt": datetime.now(timezone.utc),
        "payloadSummary": summarize_payload(payload),
    }
    if reason:
        document["reason"] = _bounded_reason(reason)
    return document


def summarize_payload(payload: Any | None) -> dict[str, Any]:
    summary = {
        "topLevelFields": [],
        "fieldNames": [],
        "sensitiveFieldNames": [],
        "listCounts": {},
    }
    if payload is None:
        return summary

    normalized = _normalize(payload)
    top_level_fields: set[str] = set()
    field_names: set[str] = set()
    sensitive_field_names: set[str] = set()
    list_counts: dict[str, int] = {}

    if isinstance(normalized, Mapping):
        top_level_fields.update(str(key) for key in normalized.keys())

    _collect_payload_shape(
        normalized,
        field_names=field_names,
        sensitive_field_names=sensitive_field_names,
        list_counts=list_counts,
    )

    summary["topLevelFields"] = sorted(top_level_fields)
    summary["fieldNames"] = sorted(field_names)
    summary["sensitiveFieldNames"] = sorted(sensitive_field_names)
    summary["listCounts"] = dict(sorted(list_counts.items()))
    return summary


def hash_actor_id(actor_id: str) -> str:
    digest = hashlib.sha256(actor_id.encode("utf-8")).hexdigest()
    return f"sha256:{digest[:24]}"


def request_id_from_headers(headers: Mapping[str, str]) -> str:
    return headers.get("x-request-id") or headers.get("X-Request-ID") or f"req_{uuid4().hex}"


class _FailureActor:
    def __init__(
        self,
        *,
        actor_type: str,
        actor_id: str,
        owner_user_id: str,
        auth_method: str,
        claims: dict[str, Any],
    ) -> None:
        self.actor_type = actor_type
        self.actor_id = actor_id
        self.owner_user_id = owner_user_id
        self.auth_method = auth_method
        self.claims = claims


def _normalize(payload: Any) -> Any:
    if hasattr(payload, "model_dump"):
        return payload.model_dump(mode="json")
    if is_dataclass(payload):
        return asdict(payload)
    return payload


def _collect_payload_shape(
    value: Any,
    *,
    field_names: set[str],
    sensitive_field_names: set[str],
    list_counts: dict[str, int],
    path: str = "",
) -> None:
    value = _normalize(value)
    if isinstance(value, Mapping):
        for key, child in value.items():
            key_name = str(key)
            child_path = f"{path}.{key_name}" if path else key_name
            field_names.add(key_name)
            if key_name in SENSITIVE_FIELD_NAMES:
                sensitive_field_names.add(key_name)
            _collect_payload_shape(
                child,
                field_names=field_names,
                sensitive_field_names=sensitive_field_names,
                list_counts=list_counts,
                path=child_path,
            )
        return

    if isinstance(value, Sequence) and not isinstance(value, str | bytes | bytearray):
        if path:
            list_counts[path] = len(value)
        for item in value:
            _collect_payload_shape(
                item,
                field_names=field_names,
                sensitive_field_names=sensitive_field_names,
                list_counts=list_counts,
                path=path,
            )


def _bounded_reason(reason: str) -> str:
    clean = " ".join(reason.split())
    return clean[:160]
