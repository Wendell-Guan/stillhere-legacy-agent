from datetime import datetime, timezone
from typing import Any

from fastapi import Depends
from app.core.config import get_settings
from app.core.database import get_database
from app.core.auth import verify_firebase_token


async def get_current_user_id(
    token_payload: dict = Depends(verify_firebase_token)
) -> str:
    """Resolve Firebase user ID and sync user metadata in MongoDB."""
    user_id = token_payload["uid"]
    email = token_payload.get("email")
    display_name = token_payload.get("name") or email or "Firebase User"
    db = get_database()

    await db["users"].update_one(
        {"_id": user_id},
        {
            "$setOnInsert": {
                "_id": user_id,
                "authProvider": "firebase",
                "displayName": display_name,
                "email": email,
                "createdAt": datetime.now(timezone.utc),
            },
            "$set": {"updatedAt": datetime.now(timezone.utc)},
        },
        upsert=True,
    )

    return user_id


def public_doc(document: dict[str, Any]) -> dict[str, Any]:
    cleaned = dict(document)
    cleaned.pop("_id", None)
    cleaned.pop("userId", None)
    cleaned.pop("createdAt", None)
    cleaned.pop("updatedAt", None)
    return cleaned

