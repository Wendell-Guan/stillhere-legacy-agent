import base64
import json
import logging

import firebase_admin
from fastapi import HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from app.core.config import get_settings

security = HTTPBearer(auto_error=False)
logger = logging.getLogger(__name__)
FIREBASE_ID_TOKEN_CERTS_URL = (
    "https://www.googleapis.com/robot/v1/metadata/x509/"
    "securetoken@system.gserviceaccount.com"
)


class FirebaseAuthConfigError(RuntimeError):
    """Raised when protected Firebase auth cannot be initialized safely."""


def initialize_firebase():
    if firebase_admin._apps:
        return

    settings = get_settings()
    if not settings.firebase_project_id:
        raise FirebaseAuthConfigError("FIREBASE_PROJECT_ID is required")

    try:
        # Uses Application Default Credentials in Cloud Run/local gcloud auth.
        firebase_admin.initialize_app(options={"projectId": settings.firebase_project_id})
    except Exception as exc:
        raise FirebaseAuthConfigError("Firebase Admin could not initialize") from exc


def _decode_jwt_segment(segment: str) -> dict:
    padded = segment + "=" * (-len(segment) % 4)
    return json.loads(base64.urlsafe_b64decode(padded.encode("utf-8")))


def _decode_unverified_jwt(token: str) -> tuple[dict, dict]:
    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Firebase ID token must be a JWT")

    header = _decode_jwt_segment(parts[0])
    payload = _decode_jwt_segment(parts[1])
    return header, payload


def verify_firebase_id_token(token: str) -> dict:
    settings = get_settings()
    project_id = settings.firebase_project_id
    if not project_id:
        raise FirebaseAuthConfigError("FIREBASE_PROJECT_ID is required")

    header, payload = _decode_unverified_jwt(token)
    issuer = payload.get("iss")
    audience = payload.get("aud")
    subject = payload.get("sub")
    expected_issuer = f"https://securetoken.google.com/{project_id}"

    if not header.get("kid"):
        raise ValueError('Firebase ID token has no "kid" claim')
    if header.get("alg") != "RS256":
        raise ValueError("Firebase ID token must use RS256")
    if audience != project_id:
        raise ValueError("Firebase ID token audience does not match project")
    if issuer != expected_issuer:
        raise ValueError("Firebase ID token issuer does not match project")
    if not isinstance(subject, str) or not subject or len(subject) > 128:
        raise ValueError("Firebase ID token subject is invalid")

    verified_claims = google_id_token.verify_token(
        token,
        request=google_requests.Request(),
        audience=project_id,
        certs_url=FIREBASE_ID_TOKEN_CERTS_URL,
    )
    verified_claims["uid"] = verified_claims["sub"]
    return verified_claims


async def verify_firebase_token(
    cred: HTTPAuthorizationCredentials | None = Security(security)
) -> dict:
    """FastAPI dependency to verify Firebase ID tokens from the Authorization header."""
    if cred is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        initialize_firebase()
        decoded_token = verify_firebase_id_token(cred.credentials)
        return decoded_token
    except FirebaseAuthConfigError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Firebase authentication is not configured",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception as exc:
        logger.warning("Firebase token verification failed: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
