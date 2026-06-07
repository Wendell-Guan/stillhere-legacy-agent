from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from app.core.config import get_settings
from app.core.database import get_database
from app.models.stillhere import EvidenceSource, EvidenceVisibility, MemoryChunk, TranscriptExtraction


async def persist_memory_chunks(
    user_id: str,
    extraction: TranscriptExtraction,
    source: EvidenceSource = "demo_fixture",
    visibility: EvidenceVisibility = "owner_private",
) -> list[MemoryChunk]:
    db = get_database()
    settings = get_settings()
    now = datetime.now(timezone.utc)
    records: list[MemoryChunk] = []

    for draft in extraction.memories:
        record = MemoryChunk(
            id=f"memory_{uuid4().hex}",
            userId=user_id,
            source=source,
            visibility=visibility,
            summary=draft.summary,
            kind=draft.kind,
            metadata=dict(draft.metadata),
            embedding=[],
            embeddingModel="",
            redactionPolicyVersion=settings.stillhere_redaction_policy_version,
            createdAt=now,
        )
        await db["memory_chunks"].insert_one(record.model_dump(mode="json"))
        records.append(record)

    return records
