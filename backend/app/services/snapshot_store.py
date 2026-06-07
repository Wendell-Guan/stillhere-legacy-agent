from datetime import datetime, timezone
from typing import Any

from app.core.database import get_database
from app.models.stillhere import (
    Asset,
    BillSubscription,
    Contact,
    DigitalAccount,
    PersonalWish,
    ProfileSettings,
    Routine,
    StillHereSnapshot,
)
from app.services.current_user import public_doc


ENTITY_COLLECTIONS: dict[str, tuple[str, type[Any]]] = {
    "contacts": ("contacts", Contact),
    "assets": ("assets", Asset),
    "bills": ("bills_subscriptions", BillSubscription),
    "digitalAccounts": ("digital_accounts", DigitalAccount),
    "wishes": ("wishes", PersonalWish),
    "routines": ("routines", Routine),
}

OWNER_DATA_COLLECTIONS = [
    *[collection_name for collection_name, _ in ENTITY_COLLECTIONS.values()],
    "profile_settings",
    "checkins",
    "agent_runs",
    "audit_logs",
]


def _deleted_count(result: object) -> int:
    return int(getattr(result, "deleted_count", 0))


async def load_snapshot(user_id: str) -> StillHereSnapshot:
    db = get_database()
    payload: dict[str, Any] = {}

    for field_name, (collection_name, _) in ENTITY_COLLECTIONS.items():
        cursor = db[collection_name].find({"userId": user_id})
        documents = [public_doc(document) async for document in cursor]
        payload[field_name] = documents

    settings_doc = await db["profile_settings"].find_one({"userId": user_id})
    payload["settings"] = (
        public_doc(settings_doc) if settings_doc else ProfileSettings().model_dump(mode="json")
    )

    return StillHereSnapshot.model_validate(payload)


async def save_snapshot(user_id: str, snapshot: StillHereSnapshot) -> dict[str, int]:
    db = get_database()
    now = datetime.now(timezone.utc)
    counts: dict[str, int] = {}

    for field_name, (collection_name, _) in ENTITY_COLLECTIONS.items():
        items = getattr(snapshot, field_name)
        incoming_ids = [item.id for item in items]

        await db[collection_name].delete_many(
            {"userId": user_id, "id": {"$nin": incoming_ids}}
        )

        for item in items:
            document = item.model_dump(mode="json")
            document["userId"] = user_id
            document["updatedAt"] = now
            await db[collection_name].update_one(
                {"userId": user_id, "id": item.id},
                {
                    "$set": document,
                    "$setOnInsert": {"createdAt": now},
                },
                upsert=True,
            )

        counts[field_name] = len(items)

    settings_document = snapshot.settings.model_dump(mode="json")
    settings_document["userId"] = user_id
    settings_document["updatedAt"] = now
    await db["profile_settings"].update_one(
        {"userId": user_id},
        {
            "$set": settings_document,
            "$setOnInsert": {"createdAt": now},
        },
        upsert=True,
    )
    counts["settings"] = 1

    return counts


async def reset_owner_data(user_id: str) -> dict[str, int]:
    db = get_database()
    counts: dict[str, int] = {}

    for collection_name in OWNER_DATA_COLLECTIONS:
        result = await db[collection_name].delete_many({"userId": user_id})
        counts[collection_name] = _deleted_count(result)

    result = await db["users"].delete_many({"_id": user_id})
    counts["users"] = _deleted_count(result)

    return counts

