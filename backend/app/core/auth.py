import firebase_admin
from firebase_admin import auth
from fastapi import HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.config import get_settings

security = HTTPBearer(auto_error=False)

def initialize_firebase():
    if firebase_admin._apps:
        return

    settings = get_settings()
    options = (
        {"projectId": settings.firebase_project_id}
        if settings.firebase_project_id
        else None
    )

    # Uses Application Default Credentials in Cloud Run/local gcloud auth.
    firebase_admin.initialize_app(options=options)

async def verify_firebase_token(
    cred: HTTPAuthorizationCredentials | None = Security(security)
) -> dict:
    """FastAPI dependency to verify Firebase ID tokens from the Authorization header."""
    settings = get_settings()

    if settings.app_env == "development" and not settings.firebase_project_id:
        return {
            "uid": settings.demo_user_id,
            "email": "demo@example.com",
            "name": "Demo User"
        }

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
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired credentials: {str(e)}",
            headers={"WWW-Authenticate": "Bearer"},
        )
