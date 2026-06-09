from __future__ import annotations

import asyncio
import logging
import time
from dataclasses import dataclass, field
from typing import Any, Protocol
from uuid import uuid4

logger = logging.getLogger("app.services.journal_processing")

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings
from app.models.stillhere import (
    AgentProposalDraft,
    AgentProposalRecord,
    Asset,
    Contact,
    JournalAnnotation,
    JournalParagraph,
    JournalProcessResponse,
    JournalSourceMetadata,
    JournalTextRange,
    ProposalPayload,
    Routine,
    StillHereSnapshot,
)
from app.services import agent_proposals
from app.services.actors import ActorContext
from app.services.audit import record_audit_event
from app.services.journal_ai.adk_processor import JournalAiProcessor
from app.services.journal_ai.schemas import (
    JournalAiSetupProposalDraft,
    JournalProcessingResult,
)
from app.services.journal_store import (
    attach_pending_audio,
    create_processing_entry,
    mark_failed,
    mark_review_ready,
    public_entry,
)
from app.services.snapshot_store import load_snapshot
from app.services.voice.google_stt import GoogleSpeechToTextProvider
from app.services.voice.storage import build_audio_storage, temp_object_path
from app.services.voice.types import SpeechToTextProvider, TranscriptionRequest


SUPPORTED_JOURNAL_AUDIO_TYPES = {"audio/webm", "audio/webm;codecs=opus", "audio/mp4", "audio/mpeg", "audio/wav"}


@dataclass
class JournalDraft:
    title: str
    paragraphs: list[JournalParagraph]
    annotations: list[JournalAnnotation] = field(default_factory=list)
    proposalIds: list[str] = field(default_factory=list)
    proposalRecords: list[AgentProposalRecord] = field(default_factory=list)
    processingModel: str = "test-journal-draft-processor"
    promptVersion: str = "phase04.foundation"


class JournalDraftProcessor(Protocol):
    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context: dict,
    ) -> JournalDraft:
        ...


class UnavailableJournalDraftProcessor:
    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context: dict,
    ) -> JournalDraft:
        _ = owner_id, processing_id, transient_transcript, owner_context
        raise RuntimeError("Journal AI processor is not configured")


class JournalAiDraftProcessor:
    def __init__(self, ai_processor: JournalAiProcessor | None = None) -> None:
        self.ai_processor = ai_processor or JournalAiProcessor()

    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context: dict,
    ) -> JournalDraft:
        last_error: Exception | None = None
        owner_context_ids = _owner_context_ids(owner_context)
        for _attempt in range(2):
            try:
                result = await self.ai_processor.process_transient_transcript(
                    owner_id=owner_id,
                    processing_id=processing_id,
                    transient_transcript=transient_transcript,
                    owner_context=owner_context,
                )
                normalize_journal_processing_result(result)
                validate_journal_processing_result(
                    transient_transcript,
                    result,
                    owner_context_ids=owner_context_ids,
                )
                return await _journal_draft_from_ai_result(
                    owner_id=owner_id,
                    journal_entry_id=processing_id,
                    transient_transcript=transient_transcript,
                    result=result,
                )
            except ValueError as exc:
                last_error = exc
                continue
            except RuntimeError as exc:
                if _is_retryable_journal_ai_error(exc):
                    last_error = exc
                    continue
                raise
        if last_error is not None and _is_retryable_journal_ai_error(last_error):
            raise RuntimeError(str(last_error)) from last_error
        raise RuntimeError("journal_ai_validation_failed") from last_error


async def process_journal_recording(
    *,
    actor: ActorContext,
    upload_file: UploadFile,
    duration_ms: int,
    mime_type: str,
    request_id: str,
    stt_provider: SpeechToTextProvider | None = None,
    draft_processor: JournalDraftProcessor | None = None,
    audio_storage: Any | None = None,
) -> JournalProcessResponse:
    settings = get_settings()
    user_id = actor.owner_user_id
    normalized_mime = _normalize_mime(mime_type or upload_file.content_type or "")
    _validate_mime_type(normalized_mime)
    _validate_duration(duration_ms, settings.journal_max_recording_seconds)
    content = await upload_file.read()
    _validate_size(content, settings.journal_max_upload_bytes)

    processing_id = f"journal_{uuid4().hex}"
    entry = await create_processing_entry(user_id, processing_id=processing_id)
    storage = None
    pending_audio = None
    try:
        storage = audio_storage or build_audio_storage()
        provider = stt_provider or build_stt_provider()
        artifact_id = f"audio_{uuid4().hex}"
        object_path = temp_object_path(user_id, processing_id, artifact_id)
        gcs_uri = _gcs_uri_for_pending_audio(storage, object_path)

        async def _upload_pending_audio():
            nonlocal pending_audio
            _t0 = time.perf_counter()
            pending_audio = await storage.upload_temp_audio(
                user_id=user_id,
                processing_id=processing_id,
                content=content,
                mime_type=normalized_mime,
                duration_ms=duration_ms,
                artifact_id=artifact_id,
            )
            logger.info(
                "journal_stage stage=%s processing_id=%s elapsed_ms=%.1f",
                "gcs_upload",
                processing_id,
                (time.perf_counter() - _t0) * 1000,
            )
            return pending_audio

        async def _transcribe_audio():
            _t1 = time.perf_counter()
            result = await provider.transcribe_gcs_audio(
                TranscriptionRequest(
                    gcs_uri=gcs_uri,
                    mime_type=normalized_mime,
                    language_codes=settings.stillhere_speech_language_codes,
                    model=getattr(provider, "model", settings.stillhere_speech_model),
                    timeout_seconds=settings.journal_stt_timeout_seconds,
                    content=content,
                )
            )
            logger.info(
                "journal_stage stage=%s processing_id=%s elapsed_ms=%.1f",
                "stt",
                processing_id,
                (time.perf_counter() - _t1) * 1000,
            )
            return result

        upload_result, transcript_result = await asyncio.gather(
            _upload_pending_audio(),
            _transcribe_audio(),
            return_exceptions=True,
        )
        if isinstance(upload_result, Exception):
            raise upload_result
        pending_audio = upload_result
        if isinstance(transcript_result, Exception):
            raise transcript_result
        transcript = transcript_result
        await attach_pending_audio(user_id, entry.id, pending_audio)
        transient_transcript = transcript.text.strip()
        if not transient_transcript:
            raise RuntimeError("empty_transcript")

        processor = draft_processor or build_journal_draft_processor()
        owner_context = _owner_context_from_snapshot(await load_snapshot(user_id))
        _t2 = time.perf_counter()
        draft = await processor.process_transient_transcript(
            owner_id=user_id,
            processing_id=processing_id,
            transient_transcript=transient_transcript,
            owner_context=owner_context,
        )
        logger.info(
            "journal_stage stage=%s processing_id=%s elapsed_ms=%.1f",
            "gemini_draft",
            processing_id,
            (time.perf_counter() - _t2) * 1000,
        )
        source = JournalSourceMetadata(
            sttProvider=transcript.provider,
            sttModel=transcript.model,
            processingModel=draft.processingModel,
            promptVersion=draft.promptVersion,
            redactionPolicyVersion=settings.stillhere_redaction_policy_version,
            rawTranscriptStored=False,
        )
        updated = await mark_review_ready(
            user_id,
            entry.id,
            title=draft.title,
            paragraphs=draft.paragraphs,
            annotations=draft.annotations,
            source=source,
            proposal_ids=draft.proposalIds,
        )
        await _audit_journal_process(
            actor=actor,
            request_id=request_id,
            result="success",
            payload={
                "journalEntryId": entry.id,
                "processingId": processing_id,
                "status": "review_ready",
                "audioDurationMs": duration_ms,
                "sttProvider": transcript.provider,
                "sttModel": transcript.model,
                "rawTranscriptStored": False,
                "annotationCount": len(draft.annotations),
                "proposalCount": len(draft.proposalIds),
            },
        )
        return JournalProcessResponse(ok=True, userId=user_id, entry=public_entry(updated), proposals=draft.proposalRecords)
    except Exception as exc:
        if pending_audio is not None and storage is not None:
            try:
                await storage.delete_object(pending_audio.objectPath, generation=pending_audio.generation)
            except Exception:
                pass
        error_code = _error_code(exc)
        logger.exception(
            "journal_process_failed processing_id=%s error_code=%s error_type=%s",
            processing_id,
            error_code,
            type(exc).__name__,
        )
        failed = await mark_failed(user_id, entry.id, failure_code=error_code)
        await _audit_journal_process(
            actor=actor,
            request_id=request_id,
            result="failed",
            payload={
                "journalEntryId": entry.id,
                "processingId": processing_id,
                "status": failed.status,
                "errorCode": failed.failureCode,
                "audioDurationMs": duration_ms,
                "sttProvider": getattr(stt_provider, "provider_name", "google-stt-v2"),
                "rawTranscriptStored": False,
            },
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=_public_error_detail(exc),
        ) from exc


def build_stt_provider() -> GoogleSpeechToTextProvider:
    return GoogleSpeechToTextProvider()


def build_journal_draft_processor() -> JournalDraftProcessor:
    return JournalAiDraftProcessor()


def validate_journal_processing_result(
    transient_transcript: str,
    result: JournalProcessingResult,
    *,
    owner_context_ids: set[str] = frozenset(),
) -> None:
    paragraphs = {paragraph.id: paragraph.text for paragraph in result.paragraphs}
    annotation_ids = {annotation.id for annotation in result.annotations}
    proposal_temp_ids = {proposal.tempId for proposal in result.proposalDrafts}
    serialized = result.model_dump_json().lower()
    if "raw_transcript_canary" in serialized:
        raise ValueError("raw transcript canary detected")

    forbidden_claims = (
        "legally binding",
        "legal will",
        "replaces your will",
        "voice clone exists",
        "voice clone has been created",
        "trained your voice",
        "setup record has been created",
    )
    for claim in forbidden_claims:
        if claim == "legally binding" and "not legally binding" in serialized:
            continue
        if claim in serialized:
            raise ValueError(f"forbidden journal claim: {claim}")

    for annotation in result.annotations:
        paragraph = paragraphs.get(annotation.range.paragraphId)
        if paragraph is None:
            raise ValueError("annotation references a missing paragraph")
        if annotation.range.end > len(paragraph) or annotation.range.start >= annotation.range.end:
            raise ValueError("annotation range is out of bounds")
        if paragraph[annotation.range.start : annotation.range.end] != annotation.range.quote:
            raise ValueError("annotation quote does not match range")
        if annotation.proposalTempId and annotation.proposalTempId not in proposal_temp_ids:
            raise ValueError("annotation references a missing proposal draft")

    for proposal in result.proposalDrafts:
        if proposal.resolution == "match" and not proposal.matchedRecordId:
            raise ValueError("match resolution requires matchedRecordId")
        if proposal.resolution == "ambiguous" and not proposal.candidateIds:
            raise ValueError("ambiguous resolution requires candidateIds")
        if proposal.matchedRecordId and proposal.matchedRecordId not in owner_context_ids:
            raise ValueError("matchedRecordId not in owner context")
        if proposal.annotationId not in annotation_ids:
            raise ValueError("proposal references a missing annotation")
        if proposal.kind == "routine" and proposal.routine is None:
            raise ValueError("routine proposal requires full routine fields")


def normalize_journal_processing_result(result: JournalProcessingResult) -> None:
    paragraphs = {paragraph.id: paragraph.text for paragraph in result.paragraphs}
    kept_annotations = []
    for annotation in result.annotations:
        paragraph = paragraphs.get(annotation.range.paragraphId)
        if paragraph is None:
            continue
        expected = paragraph[annotation.range.start : annotation.range.end]
        if expected == annotation.range.quote:
            kept_annotations.append(annotation)
            continue
        repaired_start = paragraph.find(annotation.range.quote)
        if repaired_start < 0:
            continue
        annotation.range.start = repaired_start
        annotation.range.end = repaired_start + len(annotation.range.quote)
        kept_annotations.append(annotation)

    kept_annotation_ids = {annotation.id for annotation in kept_annotations}
    result.proposalDrafts = [
        proposal
        for proposal in result.proposalDrafts
        if proposal.annotationId in kept_annotation_ids
    ]
    kept_proposal_ids = {proposal.tempId for proposal in result.proposalDrafts}
    for annotation in kept_annotations:
        if annotation.proposalTempId and annotation.proposalTempId not in kept_proposal_ids:
            annotation.proposalTempId = None
    result.annotations = kept_annotations


async def _journal_draft_from_ai_result(
    *,
    owner_id: str,
    journal_entry_id: str,
    transient_transcript: str,
    result: JournalProcessingResult,
) -> JournalDraft:
    _ = transient_transcript
    annotations = [
        JournalAnnotation(
            id=annotation.id,
            type=annotation.type,
            label=annotation.label,
            range=JournalTextRange(
                paragraphId=annotation.range.paragraphId,
                start=annotation.range.start,
                end=annotation.range.end,
            ),
            status="pending_review",
        )
        for annotation in result.annotations
    ]
    proposals = [_agent_proposal_from_journal_draft(proposal) for proposal in result.proposalDrafts]
    proposal_records = await agent_proposals.persist_agent_proposals(
        owner_id,
        proposals,
        source="voice_journal",
        visibility="owner_private",
        source_record_id=journal_entry_id,
        source_annotation_ids=[proposal.annotationId for proposal in result.proposalDrafts],
    )
    proposal_id_by_temp_id = {
        proposal.tempId: record.id
        for proposal, record in zip(result.proposalDrafts, proposal_records, strict=False)
    }
    for annotation in annotations:
        matching = next(
            (
                draft
                for draft in result.annotations
                if draft.id == annotation.id and draft.proposalTempId
            ),
            None,
        )
        if matching and matching.proposalTempId:
            annotation.proposalId = proposal_id_by_temp_id.get(matching.proposalTempId)

    return JournalDraft(
        title=result.title,
        paragraphs=[
            JournalParagraph(id=paragraph.id, text=paragraph.text)
            for paragraph in result.paragraphs
        ],
        annotations=annotations,
        proposalIds=[record.id for record in proposal_records],
        proposalRecords=list(proposal_records),
        processingModel=get_settings().journal_ai_model,
        promptVersion=get_settings().journal_ai_prompt_version,
    )


def _agent_proposal_from_journal_draft(proposal: JournalAiSetupProposalDraft) -> AgentProposalDraft:
    if proposal.kind == "asset" and proposal.asset is not None:
        payload = ProposalPayload(asset=Asset.model_validate(proposal.asset))
    elif proposal.kind == "contact" and proposal.contact is not None:
        payload = ProposalPayload(contact=Contact.model_validate(proposal.contact))
    elif proposal.kind == "routine" and proposal.routine is not None:
        payload = ProposalPayload(
            routine=Routine(
                id=f"routine_{proposal.tempId}",
                title=proposal.routine.title,
                recipient=proposal.routine.recipient,
                recipientContactId=proposal.routine.recipientContactId,
                frequency=proposal.routine.frequency,
                dateRule=proposal.routine.dateRule,
                channel=proposal.routine.channel,
                actionMessage=proposal.routine.actionMessage,
                useVoiceClone=proposal.routine.useVoiceClone,
                status=proposal.routine.status,
            )
        )
    else:
        raise ValueError("proposal payload does not match proposal kind")
    return AgentProposalDraft(
        proposalType=proposal.kind,
        title=proposal.title,
        reviewPayload=payload,
        confidence=proposal.confidence,
        resolution=proposal.resolution,
        matchedRecordId=proposal.matchedRecordId,
        candidateIds=list(proposal.candidateIds),
        similarityHints=[],
        redactionNotes=["Draft created from a reviewed Journal annotation."],
    )


def _owner_context_from_snapshot(snapshot: StillHereSnapshot) -> dict[str, list[dict[str, str]]]:
    return {
        "contacts": [
            {
                "id": contact.id,
                "name": contact.name,
                "relationship": contact.relationship,
            }
            for contact in snapshot.contacts
        ],
        "assets": [
            {
                "id": asset.id,
                "title": asset.title,
                "type": asset.type,
                "address": asset.address,
            }
            for asset in snapshot.assets
        ],
        "routines": [
            {
                "id": routine.id,
                "title": routine.title,
                "recipient": routine.recipient,
            }
            for routine in snapshot.routines
        ],
    }


def _owner_context_ids(owner_context: dict) -> set[str]:
    ids: set[str] = set()
    for collection_name in ("contacts", "assets", "routines"):
        for item in owner_context.get(collection_name, []):
            item_id = item.get("id") if isinstance(item, dict) else None
            if item_id:
                ids.add(str(item_id))
    return ids


def _validate_mime_type(mime_type: str) -> None:
    if mime_type not in SUPPORTED_JOURNAL_AUDIO_TYPES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported audio type")


def _validate_duration(duration_ms: int, max_seconds: int) -> None:
    if duration_ms <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Audio duration is required")
    if duration_ms > max_seconds * 1000:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Audio is too long")


def _validate_size(content: bytes, max_bytes: int) -> None:
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Audio file is required")
    if len(content) > max_bytes:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Audio upload is too large")


def _normalize_mime(mime_type: str) -> str:
    return mime_type.split(";")[0] if mime_type.startswith("audio/webm;") else mime_type


def _gcs_uri_for_pending_audio(storage: Any, object_path: str) -> str:
    bucket_name = getattr(storage, "bucket_name", None) or get_settings().stillhere_audio_bucket or "test-audio-bucket"
    return f"gs://{bucket_name}/{object_path}"


def _error_code(exc: Exception) -> str:
    message = str(exc).lower()
    if "configured" in message:
        return "provider_not_configured"
    if "installed" in message:
        return "provider_dependency_missing"
    if "empty_transcript" in message:
        return "empty_transcript"
    if "journal_ai_empty_response" in message:
        return "journal_ai_empty_response"
    if "journal_ai_validation_failed" in message:
        return "journal_ai_validation_failed"
    return exc.__class__.__name__.lower()


def _public_error_detail(exc: Exception) -> str:
    error_code = _error_code(exc)
    if error_code in {"provider_not_configured", "provider_dependency_missing"}:
        return "Journal voice processing is not configured. Please verify Google STT, GCS, Gemini, and ADK setup."
    if error_code == "empty_transcript":
        return "StillHere did not detect speech in that recording. Please check your microphone and try again."
    if error_code == "journal_ai_empty_response":
        return "StillHere could not get a complete AI draft for that recording. Please retry the journal entry."
    return "StillHere could not process your audio. Please check your connection and try again."


def _is_retryable_journal_ai_error(exc: Exception) -> bool:
    return "journal_ai_empty_response" in str(exc).lower()


async def _audit_journal_process(
    *,
    actor: ActorContext,
    request_id: str,
    result: str,
    payload: dict[str, Any],
) -> None:
    await record_audit_event(
        actor=actor,
        action="journal.process",
        route="/api/journal/entries/process",
        result=result,
        request_id=request_id,
        payload=payload,
    )
