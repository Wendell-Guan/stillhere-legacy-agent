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
    VoiceArtifactRecord,
)
from app.services.current_user import public_doc
from app.services.voice.storage import build_audio_storage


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
    "memory_chunks",
    "agent_proposals",
    "journal_entries",
    "voice_artifacts",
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


async def reset_owner_data(user_id: str, audio_storage: Any | None = None) -> dict[str, int]:
    db = get_database()
    counts: dict[str, int] = {}
    counts.update(await _cleanup_owner_journal_audio(user_id, audio_storage=audio_storage))

    for collection_name in OWNER_DATA_COLLECTIONS:
        result = await db[collection_name].delete_many({"userId": user_id})
        counts[collection_name] = _deleted_count(result)

    result = await db["users"].delete_many({"_id": user_id})
    counts["users"] = _deleted_count(result)

    return counts


async def _cleanup_owner_journal_audio(user_id: str, audio_storage: Any | None = None) -> dict[str, int]:
    db = get_database()
    counts = {
        "journal_audio_temp_deleted": 0,
        "journal_audio_durable_deleted": 0,
        "journal_audio_prefix_deleted": 0,
        "journal_audio_cleanup_errors": 0,
    }
    journal_docs = [document async for document in db["journal_entries"].find({"userId": user_id})]
    artifact_docs = [document async for document in db["voice_artifacts"].find({"userId": user_id})]
    if not journal_docs and not artifact_docs:
        return counts

    try:
        storage = audio_storage or build_audio_storage()
    except RuntimeError:
        counts["journal_audio_cleanup_errors"] += len(journal_docs) + len(artifact_docs)
        return counts

    for document in journal_docs:
        pending_audio = document.get("pendingAudio") or {}
        object_path = pending_audio.get("objectPath")
        if not object_path:
            continue
        try:
            await storage.delete_object(object_path, generation=pending_audio.get("generation"))
            counts["journal_audio_temp_deleted"] += 1
        except Exception:
            counts["journal_audio_cleanup_errors"] += 1

    for document in artifact_docs:
        try:
            artifact = VoiceArtifactRecord.model_validate(document)
            await storage.delete_object(artifact.objectPath, generation=artifact.generation)
            counts["journal_audio_durable_deleted"] += 1
        except Exception:
            counts["journal_audio_cleanup_errors"] += 1

    try:
        counts["journal_audio_prefix_deleted"] = await storage.delete_objects_for_owner(user_id)
    except Exception:
        counts["journal_audio_cleanup_errors"] += 1

    return counts

