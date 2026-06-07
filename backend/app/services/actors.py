from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import base64
import hashlib
import hmac
import json
from typing import Any, Literal

from fastapi import Depends, Header, HTTPException, Request, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.auth import verify_firebase_token
from app.core.config import get_settings
from app.core.database import get_database


ActorType = Literal["owner", "emergency_contact", "recipient", "service_job"]
AuthMethod = Literal[
    "firebase_id_token",
    "signed_verification_token",
    "signed_unlock_token",
    "internal_service_secret",
    "service_oidc",
]

scoped_security = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class ActorContext:
    actor_type: ActorType
    actor_id: str
    owner_user_id: str
    auth_method: AuthMethod
    claims: dict[str, Any] = field(default_factory=dict)


async def get_owner_actor(token_payload: dict = Depends(verify_firebase_token)) -> ActorContext:
    """Resolve a Firebase-authenticated owner actor and sync user metadata."""
    user_id = token_payload.get("uid")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

    email = token_payload.get("email")
    display_name = token_payload.get("name") or email or "Firebase User"
    db = get_database()
    now = datetime.now(timezone.utc)

    await db["users"].update_one(
        {"_id": user_id},
        {
            "$setOnInsert": {
                "_id": user_id,
                "firebaseUid": user_id,
                "authProvider": "firebase",
                "displayName": display_name,
                "email": email,
                "createdAt": now,
            },
            "$set": {"updatedAt": now},
        },
        upsert=True,
    )

    return ActorContext(
        actor_type="owner",
        actor_id=user_id,
        owner_user_id=user_id,
        auth_method="firebase_id_token",
        claims=_minimal_claims(token_payload, ["uid", "email", "name"]),
    )


async def require_owner_actor(actor: ActorContext = Depends(get_owner_actor)) -> ActorContext:
    if actor.actor_type != "owner":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Owner actor required")
    return actor


def create_scoped_actor_token(
    *,
    actor_type: Literal["emergency_contact", "recipient"],
    actor_id: str,
    owner_user_id: str,
    action: str,
    expires_at: datetime,
    secret: str | None = None,
) -> str:
    token_secret = secret if secret is not None else get_settings().actor_token_secret
    if not token_secret:
        raise PermissionError("actor token secret is not configured")

    payload = {
        "actor_type": actor_type,
        "actor_id": actor_id,
        "owner_user_id": owner_user_id,
        "action": action,
        "exp": int(expires_at.timestamp()),
    }
    encoded_payload = _b64encode(_canonical_json(payload))
    signature = _sign(encoded_payload, token_secret)
    return f"{encoded_payload}.{signature}"


def resolve_scoped_actor_token(
    token: str,
    *,
    expected_actor_type: Literal["emergency_contact", "recipient"],
    expected_action: str,
    secret: str | None = None,
) -> ActorContext:
    token_secret = secret if secret is not None else get_settings().actor_token_secret
    if not token_secret:
        raise PermissionError("actor token secret is not configured")

    try:
        encoded_payload, signature = token.split(".", 1)
    except ValueError as exc:
        raise PermissionError("scoped actor token is malformed") from exc

    expected_signature = _sign(encoded_payload, token_secret)
    if not hmac.compare_digest(signature, expected_signature):
        raise PermissionError("scoped actor token signature is invalid")

    try:
        payload = json.loads(_b64decode(encoded_payload).decode("utf-8"))
    except (ValueError, json.JSONDecodeError) as exc:
        raise PermissionError("scoped actor token payload is invalid") from exc

    if payload.get("actor_type") != expected_actor_type or payload.get("action") != expected_action:
        raise PermissionError("scoped actor token is not permitted for this action")

    if int(payload.get("exp", 0)) < int(datetime.now(timezone.utc).timestamp()):
        raise PermissionError("scoped actor token is expired")

    auth_method: AuthMethod = (
        "signed_verification_token"
        if expected_actor_type == "emergency_contact"
        else "signed_unlock_token"
    )
    return ActorContext(
        actor_type=expected_actor_type,
        actor_id=str(payload["actor_id"]),
        owner_user_id=str(payload["owner_user_id"]),
        auth_method=auth_method,
        claims={
            "action": str(payload["action"]),
            "exp": int(payload["exp"]),
        },
    )


async def get_emergency_contact_actor(
    request: Request,
    cred: HTTPAuthorizationCredentials | None = Security(scoped_security),
) -> ActorContext:
    if cred is None:
        await _record_actor_failure_safely(
            actor_type="emergency_contact",
            action="verify-contact",
            route=request.url.path,
            request=request,
            reason="missing scoped actor token",
            auth_method="signed_verification_token",
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing scoped actor token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        return resolve_scoped_actor_token(
            cred.credentials,
            expected_actor_type="emergency_contact",
            expected_action="verify-contact",
        )
    except PermissionError as exc:
        await _record_actor_failure_safely(
            actor_type="emergency_contact",
            action="verify-contact",
            route=request.url.path,
            request=request,
            reason=str(exc),
            actor_id=cred.credentials,
            auth_method="signed_verification_token",
        )
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


async def get_recipient_actor(
    request: Request,
    cred: HTTPAuthorizationCredentials | None = Security(scoped_security),
) -> ActorContext:
    if cred is None:
        await _record_actor_failure_safely(
            actor_type="recipient",
            action="unlock",
            route=request.url.path,
            request=request,
            reason="missing scoped actor token",
            auth_method="signed_unlock_token",
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing scoped actor token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        return resolve_scoped_actor_token(
            cred.credentials,
            expected_actor_type="recipient",
            expected_action="unlock",
        )
    except PermissionError as exc:
        await _record_actor_failure_safely(
            actor_type="recipient",
            action="unlock",
            route=request.url.path,
            request=request,
            reason=str(exc),
            actor_id=cred.credentials,
            auth_method="signed_unlock_token",
        )
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


def resolve_service_job_secret(provided_secret: str | None) -> ActorContext:
    settings = get_settings()
    if not settings.service_job_secret:
        raise PermissionError("service job credential is not configured")

    if not provided_secret or not hmac.compare_digest(provided_secret, settings.service_job_secret):
        raise PermissionError("service job credential is invalid")

    return ActorContext(
        actor_type="service_job",
        actor_id="service_job",
        owner_user_id="system",
        auth_method="internal_service_secret",
        claims={"credential": "configured"},
    )


async def get_service_job_actor(
    request: Request,
    x_stillhere_service_secret: str | None = Header(
        default=None,
        alias="X-StillHere-Service-Secret",
    ),
) -> ActorContext:
    try:
        return resolve_service_job_secret(x_stillhere_service_secret)
    except PermissionError as exc:
        await _record_actor_failure_safely(
            actor_type="service_job",
            action="service-job",
            route=request.url.path,
            request=request,
            reason=str(exc),
            actor_id=x_stillhere_service_secret or "missing",
            owner_user_id="system",
            auth_method="internal_service_secret",
        )
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc


async def _record_actor_failure_safely(
    *,
    actor_type: str,
    action: str,
    route: str,
    request: Request,
    reason: str,
    actor_id: str = "unknown",
    owner_user_id: str = "unknown",
    auth_method: str = "unknown",
) -> None:
    from app.services.audit import record_actor_failure, request_id_from_headers

    try:
        await record_actor_failure(
            actor_type=actor_type,
            actor_id=actor_id,
            owner_user_id=owner_user_id,
            auth_method=auth_method,
            action=action,
            route=route,
            request_id=request_id_from_headers(request.headers),
            reason=reason,
        )
    except RuntimeError:
        return


def _minimal_claims(payload: dict[str, Any], keys: list[str]) -> dict[str, Any]:
    return {key: payload[key] for key in keys if key in payload and payload[key] is not None}


def _canonical_json(payload: dict[str, Any]) -> bytes:
    return json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")


def _b64encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(f"{encoded}{padding}".encode("ascii"))


def _sign(encoded_payload: str, secret: str) -> str:
    digest = hmac.new(secret.encode("utf-8"), encoded_payload.encode("ascii"), hashlib.sha256).digest()
    return _b64encode(digest)
