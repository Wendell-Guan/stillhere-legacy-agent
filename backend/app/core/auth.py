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
    project_id = settings.firebase_project_id or "stillhere-mock"

    try:
        options = (
            {"projectId": project_id}
            if settings.firebase_project_id
            else None
        )
        # Uses Application Default Credentials in Cloud Run/local gcloud auth.
        firebase_admin.initialize_app(options=options)
    except Exception:
        # Fallback for local development if GCP credentials are not set
        # A dummy service account allows verifying ID tokens locally without key file
        from firebase_admin import credentials
        dummy_cert = {
            "type": "service_account",
            "project_id": project_id,
            "private_key_id": "dummy-key-id",
            "private_key": "-----BEGIN PRIVATE KEY-----\nMIIEvAIBADANBgkqhkiG9w0BAQEFAASCBKYwggSiAgEAAoIBAQC3\n-----END PRIVATE KEY-----\n",
            "client_email": "dummy@dummy.iam.gserviceaccount.com",
            "client_id": "dummy-client-id",
            "auth_uri": "https://accounts.google.com/o/oauth2/auth",
            "token_uri": "https://oauth2.googleapis.com/token",
            "auth_provider_x509_cert_url": "https://www.googleapis.com/oauth2/v1/certs",
            "client_x509_cert_url": f"https://www.googleapis.com/metadata/x509/dummy"
        }
        cred = credentials.Certificate(dummy_cert)
        firebase_admin.initialize_app(cred)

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
