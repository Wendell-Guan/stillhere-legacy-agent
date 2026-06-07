import firebase_admin
from firebase_admin import auth
from fastapi import HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.config import get_settings

security = HTTPBearer(auto_error=False)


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
        # Verify signature, audience, expiration, etc.
        decoded_token = auth.verify_id_token(cred.credentials)
        return decoded_token
    except FirebaseAuthConfigError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Firebase authentication is not configured",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
