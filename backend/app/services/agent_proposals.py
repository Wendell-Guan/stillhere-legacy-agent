from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from app.core.config import get_settings
from app.core.database import get_database
from app.models.stillhere import (
    AgentProposalRecord,
    EvidenceSource,
    EvidenceVisibility,
    TranscriptExtraction,
)


async def persist_agent_proposals(
    user_id: str,
    extraction: TranscriptExtraction,
    source: EvidenceSource = "demo_fixture",
    visibility: EvidenceVisibility = "owner_private",
) -> list[AgentProposalRecord]:
    db = get_database()
    settings = get_settings()
    now = datetime.now(timezone.utc)
    records: list[AgentProposalRecord] = []

    for draft in extraction.proposals:
        record = AgentProposalRecord(
            id=f"proposal_{uuid4().hex}",
            userId=user_id,
            source=source,
            visibility=visibility,
            proposalType=draft.proposalType,
            title=draft.title,
            reviewPayload=draft.reviewPayload,
            confidence=draft.confidence,
            similarityHints=list(draft.similarityHints),
            redactionNotes=list(draft.redactionNotes),
            status="pending",
            redactionPolicyVersion=settings.stillhere_redaction_policy_version,
            createdAt=now,
            updatedAt=now,
        )
        await db["agent_proposals"].insert_one(record.model_dump(mode="json"))
        records.append(record)

    return records
