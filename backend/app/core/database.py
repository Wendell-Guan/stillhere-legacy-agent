from collections.abc import Awaitable
from datetime import timezone
from inspect import isawaitable
from typing import Any

from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import get_settings


_client: AsyncMongoClient[dict[str, Any]] | None = None


def get_mongo_client() -> AsyncMongoClient[dict[str, Any]]:
    global _client

    settings = get_settings()
    if not settings.is_mongo_configured:
        raise RuntimeError("MONGODB_URI is not configured")

    if _client is None:
        # tz_aware so every datetime read back from Mongo is tz-aware UTC. The
        # backend always writes UTC (datetime.now(timezone.utc)); without this the
        # driver returns naive datetimes, which mix badly with any tz-aware value
        # (e.g. an ISO string parsed by Pydantic) in comparisons/sorts, and
        # serialize to offset-less ISO strings the frontend misreads as local time.
        _client = AsyncMongoClient(settings.mongodb_uri, tz_aware=True, tzinfo=timezone.utc)

    return _client


def get_database() -> AsyncDatabase[dict[str, Any]]:
    settings = get_settings()
    return get_mongo_client()[settings.mongodb_db]


async def ping_database() -> dict[str, Any]:
    db = get_database()
    return await db.command("ping")


async def close_mongo_client() -> None:
    global _client

    if _client is None:
        return

    maybe_awaitable: Awaitable[None] | None = _client.close()
    if isawaitable(maybe_awaitable):
        await maybe_awaitable

    _client = None


async def ensure_indexes() -> None:
    db = get_database()
    scoped_collections = [
        "contacts",
        "assets",
        "bills_subscriptions",
        "digital_accounts",
        "wishes",
        "routines",
        "checkins",
        "agent_runs",
        "audit_logs",
        "notification_attempts",
        "memory_chunks",
        "agent_proposals",
        "journal_entries",
        "voice_artifacts",
    ]

    for name in scoped_collections:
        await db[name].create_index([("userId", 1)])

    for name in [
        "contacts",
        "assets",
        "bills_subscriptions",
        "digital_accounts",
        "wishes",
        "routines",
        "journal_entries",
        "voice_artifacts",
    ]:
        await db[name].create_index([("userId", 1), ("id", 1)], unique=True)

    await db["users"].create_index([("firebaseUid", 1)], unique=True, sparse=True)
    await db["profile_settings"].create_index([("userId", 1)], unique=True)
    
    # Drop existing non-unique index if it exists to avoid IndexKeySpecsConflict
    try:
        await db["liveness_state"].drop_index("userId_1")
    except Exception:
        pass
        
    await db["liveness_state"].create_index([("userId", 1)], unique=True)
    await db["checkins"].create_index([("userId", 1), ("checkedInAt", -1)])
    await db["audit_logs"].create_index([("userId", 1), ("createdAt", -1)])
    await db["audit_logs"].create_index([("requestId", 1)])
    await db["audit_logs"].create_index([("actorType", 1), ("createdAt", -1)])
    await db["memory_chunks"].create_index([("userId", 1), ("createdAt", -1)])
    await db["memory_chunks"].create_index([("userId", 1), ("kind", 1)])
    await db["agent_proposals"].create_index([("userId", 1), ("status", 1), ("createdAt", -1)])
    await db["agent_proposals"].create_index([("userId", 1), ("proposalType", 1)])
    await db["agent_proposals"].create_index([("userId", 1), ("source", 1)])
    await db["agent_proposals"].create_index([("userId", 1), ("sourceRecordId", 1)])
    await db["journal_entries"].create_index([("userId", 1), ("createdAt", -1)])
    await db["journal_entries"].create_index([("userId", 1), ("status", 1)])
    await db["voice_artifacts"].create_index([("userId", 1), ("createdAt", -1)])
    await db["voice_artifacts"].create_index([("userId", 1), ("journalEntryId", 1)])
