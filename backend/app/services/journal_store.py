from __future__ import annotations

from collections.abc import Sequence
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi import HTTPException, status
from pydantic import ValidationError

from app.core.config import get_settings
from app.core.database import get_database
from app.models.stillhere import (
    AgentProposalRecord,
    JournalDecision,
    JournalAnnotation,
    JournalEntryListItem,
    JournalEntryListResponse,
    JournalEntryRecord,
    JournalEntryResponse,
    JournalPendingAudio,
    JournalSaveRequest,
    JournalSourceMetadata,
    VoiceArtifactRecord,
)
from app.services import agent_proposals
from app.services.voice.storage import build_audio_storage


async def create_processing_entry(user_id: str, *, processing_id: str | None = None) -> JournalEntryRecord:
    db = get_database()
    now = datetime.now(timezone.utc)
    record = JournalEntryRecord(
        id=processing_id or f"journal_{uuid4().hex}",
        userId=user_id,
        status="processing",
        createdAt=now,
        updatedAt=now,
    )
    # Store datetimes as native datetime objects (BSON dates), not ISO strings.
    # mode="json" would serialize createdAt to a "...Z" string; on read Pydantic
    # parses that into a tz-aware datetime while seeded/BSON-date entries read back
    # tz-naive, which breaks the createdAt sort in list_journal_entries.
    await db["journal_entries"].insert_one(record.model_dump())
    return record


async def attach_pending_audio(
    user_id: str,
    entry_id: str,
    pending_audio: JournalPendingAudio,
) -> JournalEntryRecord:
    db = get_database()
    now = datetime.now(timezone.utc)
    await db["journal_entries"].update_one(
        {"userId": user_id, "id": entry_id},
        {"$set": {"pendingAudio": pending_audio.model_dump(), "updatedAt": now}},
    )
    return await get_journal_entry_record(user_id, entry_id)


async def clear_pending_audio(user_id: str, entry_id: str) -> JournalEntryRecord:
    db = get_database()
    await db["journal_entries"].update_one(
        {"userId": user_id, "id": entry_id},
        {"$unset": {"pendingAudio": ""}, "$set": {"updatedAt": datetime.now(timezone.utc)}},
    )
    return await get_journal_entry_record(user_id, entry_id)


async def mark_review_ready(
    user_id: str,
    entry_id: str,
    *,
    title: str,
    paragraphs: Sequence[Any],
    annotations: Sequence[Any],
    source: JournalSourceMetadata,
    proposal_ids: Sequence[str] = (),
) -> JournalEntryRecord:
    db = get_database()
    now = datetime.now(timezone.utc)
    await db["journal_entries"].update_one(
        {"userId": user_id, "id": entry_id},
        {
            "$set": {
                "status": "review_ready",
                "title": title,
                "paragraphs": [_dump_model(item) for item in paragraphs],
                "annotations": [_dump_model(item) for item in annotations],
                "source": source.model_dump(mode="json"),
                "proposalIds": list(proposal_ids),
                "failureCode": None,
                "updatedAt": now,
            }
        },
    )
    return await get_journal_entry_record(user_id, entry_id)


async def mark_failed(user_id: str, entry_id: str, *, failure_code: str) -> JournalEntryRecord:
    db = get_database()
    await db["journal_entries"].update_one(
        {"userId": user_id, "id": entry_id},
        {
            "$set": {
                "status": "failed",
                "failureCode": failure_code,
                "updatedAt": datetime.now(timezone.utc),
            },
            "$unset": {"pendingAudio": ""},
        },
    )
    return await get_journal_entry_record(user_id, entry_id, include_failed=True)


def _as_aware_utc(value: datetime) -> datetime:
    """Normalize to tz-aware UTC for safe comparison.

    Legacy documents may carry naive datetimes (BSON dates) alongside tz-aware
    ones parsed from ISO strings; mixing them in a sort raises TypeError.
    """
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


async def list_journal_entries(user_id: str) -> JournalEntryListResponse:
    db = get_database()
    cursor = db["journal_entries"].find({"userId": user_id, "status": "saved"})
    records = [
        JournalEntryRecord.model_validate(document)
        async for document in _aiter(cursor)
    ]
    records.sort(key=lambda record: _as_aware_utc(record.createdAt), reverse=True)
    return JournalEntryListResponse(
        userId=user_id,
        entries=[_to_list_item(record) for record in records],
    )


async def get_journal_entry(user_id: str, entry_id: str) -> JournalEntryResponse:
    return _to_response(await get_journal_entry_record(user_id, entry_id))


async def get_journal_entry_record(
    user_id: str,
    entry_id: str,
    *,
    include_failed: bool = False,
    include_deleted: bool = False,
) -> JournalEntryRecord:
    db = get_database()
    document = await db["journal_entries"].find_one({"userId": user_id, "id": entry_id})
    if document is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Journal entry not found")
    record = JournalEntryRecord.model_validate(document)
    if record.status == "deleted" and not include_deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Journal entry not found")
    if record.status == "failed" and not include_failed:
        return record
    return record


async def cancel_journal_entry(user_id: str, entry_id: str, *, audio_storage: Any | None = None) -> JournalEntryRecord:
    record = await get_journal_entry_record(user_id, entry_id, include_failed=True)
    await _cleanup_pending_audio(record, audio_storage=audio_storage)
    db = get_database()
    await db["journal_entries"].update_one(
        {"userId": user_id, "id": entry_id},
        {
            "$set": {"status": "deleted", "updatedAt": datetime.now(timezone.utc)},
            "$unset": {"pendingAudio": ""},
        },
    )
    return await get_journal_entry_record(user_id, entry_id, include_deleted=True)


async def delete_journal_entry(user_id: str, entry_id: str, *, audio_storage: Any | None = None) -> bool:
    record = await get_journal_entry_record(user_id, entry_id, include_failed=True)
    await _cleanup_pending_audio(record, audio_storage=audio_storage)
    await _cleanup_durable_audio(user_id, entry_id, audio_storage=audio_storage)
    db = get_database()
    await db["journal_entries"].update_one(
        {"userId": user_id, "id": entry_id},
        {
            "$set": {"status": "deleted", "updatedAt": datetime.now(timezone.utc)},
            "$unset": {"pendingAudio": ""},
        },
    )
    return True


async def save_journal_entry(
    user_id: str,
    entry_id: str,
    request: JournalSaveRequest,
    *,
    audio_storage: Any | None = None,
    return_warnings: bool = False,
) -> JournalEntryRecord | tuple[JournalEntryRecord, list[str]]:
    record = await get_journal_entry_record(user_id, entry_id)
    if record.status != "review_ready":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Journal entry is not ready to save.")

    await _validate_journal_decisions(user_id, request.decisions)
    warnings = await _apply_journal_decisions(user_id, request.decisions)

    source = record.source
    if request.retainAudioForVoiceCloneCandidate:
        if request.voiceCloneConsentVersion != get_settings().stillhere_voice_consent_version:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Voice consent version is not current.")
        if record.pendingAudio is None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="No retained audio is available.")
        storage = audio_storage or build_audio_storage()
        durable = await storage.promote_temp_audio_to_durable(
            user_id=user_id,
            journal_entry_id=entry_id,
            pending_audio=record.pendingAudio,
            consent_version=request.voiceCloneConsentVersion,
        )
        artifact = VoiceArtifactRecord(
            id=durable.artifactId,
            userId=user_id,
            journalEntryId=entry_id,
            objectPath=durable.objectPath,
            generation=durable.generation,
            mimeType=durable.mimeType,
            durationMs=durable.durationMs,
            sizeBytes=durable.sizeBytes,
            consentVersion=durable.consentVersion,
            createdAt=durable.createdAt,
        )
        await get_database()["voice_artifacts"].update_one(
            {"userId": user_id, "id": artifact.id},
            {
                "$set": artifact.model_dump(),
                "$setOnInsert": {"createdAt": artifact.createdAt},
            },
            upsert=True,
        )
        if source is not None:
            source.audioArtifactId = artifact.id
    else:
        await _cleanup_pending_audio(record, audio_storage=audio_storage)

    db = get_database()
    now = datetime.now(timezone.utc)
    set_doc: dict[str, Any] = {
        "status": "saved",
        "savedAt": now,
        "updatedAt": now,
    }
    if source is not None:
        set_doc["source"] = source.model_dump(mode="json")
    await db["journal_entries"].update_one(
        {"userId": user_id, "id": entry_id},
        {"$set": set_doc, "$unset": {"pendingAudio": ""}},
    )
    saved = await get_journal_entry_record(user_id, entry_id)
    if return_warnings:
        return saved, warnings
    return saved


async def update_annotation_from_proposal_review(
    user_id: str,
    source_record_id: str | None,
    source_annotation_id: str | None,
    proposal_id: str,
    proposal_status: str,
    setup_record_id: str | None,
    target_route: str | None,
) -> None:
    if not source_record_id or not source_annotation_id:
        return
    record = await get_journal_entry_record(user_id, source_record_id, include_failed=True)
    annotations: list[JournalAnnotation] = []
    for annotation in record.annotations:
        if annotation.id == source_annotation_id:
            annotation.status = _annotation_status_for_proposal(proposal_status)
            annotation.proposalId = proposal_id
            annotation.setupRecordId = setup_record_id
            annotation.targetRoute = target_route
        annotations.append(annotation)
    await get_database()["journal_entries"].update_one(
        {"userId": user_id, "id": source_record_id},
        {
            "$set": {
                "annotations": [annotation.model_dump(mode="json") for annotation in annotations],
                "updatedAt": datetime.now(timezone.utc),
            }
        },
    )


def public_entry(record: JournalEntryRecord) -> JournalEntryResponse:
    return _to_response(record)


async def _cleanup_pending_audio(record: JournalEntryRecord, *, audio_storage: Any | None = None) -> bool:
    if record.pendingAudio is None:
        return False
    storage = audio_storage or build_audio_storage()
    await storage.delete_object(record.pendingAudio.objectPath, generation=record.pendingAudio.generation)
    await clear_pending_audio(record.userId, record.id)
    return True


async def _cleanup_durable_audio(user_id: str, entry_id: str, *, audio_storage: Any | None = None) -> int:
    db = get_database()
    cursor = db["voice_artifacts"].find({"userId": user_id, "journalEntryId": entry_id})
    artifacts = [VoiceArtifactRecord.model_validate(document) async for document in _aiter(cursor)]
    if not artifacts:
        return 0
    storage = audio_storage or build_audio_storage()
    for artifact in artifacts:
        await storage.delete_object(artifact.objectPath, generation=artifact.generation)
    result = await db["voice_artifacts"].delete_many({"userId": user_id, "journalEntryId": entry_id})
    return int(getattr(result, "deleted_count", 0))


async def _apply_journal_decisions(user_id: str, decisions: Sequence[JournalDecision]) -> list[str]:
    warnings: list[str] = []
    for decision in decisions:
        warning = await _apply_journal_decision(user_id, decision)
        if warning:
            warnings.append(warning)
    return warnings


async def _validate_journal_decisions(user_id: str, decisions: Sequence[JournalDecision]) -> None:
    for decision in decisions:
        if decision.action == "ignore":
            continue
        proposal = await _load_decision_proposal(user_id, decision.proposalId)
        if proposal is None:
            continue
        review_payload = decision.editedPayload or proposal.reviewPayload
        try:
            agent_proposals._validated_setup_item(proposal.proposalType, review_payload)
        except (ValueError, ValidationError) as exc:
            await _mark_decision_validation_failed(user_id, proposal)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Review the highlighted suggestion, save your edits, or ignore it before saving.",
            ) from exc


async def _apply_journal_decision(user_id: str, decision: JournalDecision) -> str | None:
    db = get_database()
    proposal = await _load_decision_proposal(user_id, decision.proposalId)
    if proposal is None:
        return f"Proposal {decision.proposalId} was unavailable; skipped decision."

    if decision.action == "ignore":
        updated = await agent_proposals._set_proposal_status(proposal, "ignored")
        await update_annotation_from_proposal_review(
            user_id,
            updated.sourceRecordId,
            updated.sourceAnnotationId,
            updated.id,
            updated.status,
            None,
            None,
        )
        return None

    review_payload = decision.editedPayload or proposal.reviewPayload
    collection_name, setup_item = agent_proposals._validated_setup_item(proposal.proposalType, review_payload)
    collection = db[collection_name]
    now = datetime.now(timezone.utc)
    proposal_status = "edit_confirmed" if decision.editedPayload is not None else "confirmed"
    setup_record_id = setup_item.id
    warning: str | None = None

    if decision.action == "update":
        existing = await collection.find_one({"userId": user_id, "id": decision.targetRecordId})
        if existing is None:
            warning = f"Target {decision.targetRecordId} was unavailable; added a new {proposal.proposalType} instead."
            await _upsert_setup_item(user_id, collection_name, setup_item, now=now)
        else:
            setup_record_id = decision.targetRecordId or setup_item.id
            update_doc = setup_item.model_dump(mode="json", exclude_unset=True)
            update_doc["id"] = setup_record_id
            update_doc["userId"] = user_id
            update_doc["updatedAt"] = now
            await collection.update_one(
                {"userId": user_id, "id": setup_record_id},
                {"$set": update_doc},
            )
    else:
        await _upsert_setup_item(user_id, collection_name, setup_item, now=now)

    duplicate_warnings = await agent_proposals._duplicate_warnings(
        user_id=user_id,
        proposal_id=proposal.id,
        proposal_type=proposal.proposalType,
        setup_item=setup_item,
    )
    updated = await agent_proposals._set_proposal_status(
        proposal,
        proposal_status,
        {
            "setupCollection": collection_name,
            "setupRecordId": setup_record_id,
            "warnings": duplicate_warnings,
        },
    )
    await update_annotation_from_proposal_review(
        user_id,
        updated.sourceRecordId,
        updated.sourceAnnotationId,
        updated.id,
        updated.status,
        setup_record_id,
        agent_proposals._target_route_for_type(proposal.proposalType),
    )
    return warning


async def _load_decision_proposal(user_id: str, proposal_id: str) -> AgentProposalRecord | None:
    document = await get_database()["agent_proposals"].find_one({"userId": user_id, "id": proposal_id})
    if document is None:
        return None
    return AgentProposalRecord.model_validate(document)


async def _mark_decision_validation_failed(user_id: str, proposal: AgentProposalRecord) -> None:
    updated = await agent_proposals._set_proposal_status(
        proposal,
        "validation_failed",
        {"validationReason": agent_proposals.SAFE_VALIDATION_REASON},
    )
    await update_annotation_from_proposal_review(
        user_id,
        updated.sourceRecordId,
        updated.sourceAnnotationId,
        updated.id,
        updated.status,
        None,
        None,
    )


async def _upsert_setup_item(user_id: str, collection_name: str, setup_item: Any, *, now: datetime) -> None:
    document = setup_item.model_dump(mode="json")
    document["userId"] = user_id
    document["updatedAt"] = now
    await get_database()[collection_name].update_one(
        {"userId": user_id, "id": setup_item.id},
        {
            "$set": document,
            "$setOnInsert": {"createdAt": now},
        },
        upsert=True,
    )


def _to_response(record: JournalEntryRecord) -> JournalEntryResponse:
    return JournalEntryResponse.model_validate(record.model_dump(exclude={"pendingAudio", "userId"}, mode="json"))


def _to_list_item(record: JournalEntryRecord) -> JournalEntryListItem:
    text = " ".join(paragraph.text for paragraph in record.paragraphs)
    return JournalEntryListItem(
        id=record.id,
        status=record.status,
        title=record.title,
        excerpt=text[:180],
        annotationCount=len(record.annotations),
        proposalCount=len(record.proposalIds),
        createdAt=record.createdAt,
        updatedAt=record.updatedAt,
        savedAt=record.savedAt,
    )


def _dump_model(value: Any) -> dict[str, Any]:
    if hasattr(value, "model_dump"):
        return value.model_dump(mode="json")
    return dict(value)


def _annotation_status_for_proposal(proposal_status: str):
    if proposal_status == "confirmed":
        return "confirmed"
    if proposal_status == "edit_confirmed":
        return "edit_confirmed"
    if proposal_status == "ignored":
        return "ignored"
    return "pending_review"


async def _aiter(cursor: Any):
    async for document in cursor:
        yield dict(document)
