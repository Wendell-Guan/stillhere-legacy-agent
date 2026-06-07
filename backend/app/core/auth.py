import os
import firebase_admin
from firebase_admin import credentials, auth
from fastapi import HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.core.config import get_settings

security = HTTPBearer()

def initialize_firebase():
    if firebase_admin._apps:
        return

    settings = get_settings()
    project_id = settings.firebase_project_id or "stillhere-mock"

    try:
        # Try initializing with default credentials (works in GCP/Cloud Run)
        firebase_admin.initialize_app()
    except Exception as e:
        # Fallback for local development if GCP credentials are not set
        # A dummy service account allows verifying ID tokens locally without key file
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

# Initialize Firebase on module load
initialize_firebase()

async def verify_firebase_token(
    cred: HTTPAuthorizationCredentials = Security(security)
) -> dict:
    """FastAPI dependency to verify Firebase ID tokens from the Authorization header."""
    token = cred.credentials
    settings = get_settings()

    # For testing when project is in development mode and no token is passed,
    # or if we want to allow demo user fallback when settings are unconfigured
    if settings.app_env == "development" and not settings.firebase_project_id:
        return {
            "uid": settings.demo_user_id,
            "email": "demo@example.com",
            "name": "Demo User"
        }

    try:
        # Verify signature, audience, expiration, etc.
        decoded_token = auth.verify_id_token(token)
        return decoded_token
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired credentials: {str(e)}",
            headers={"WWW-Authenticate": "Bearer"},
        )
