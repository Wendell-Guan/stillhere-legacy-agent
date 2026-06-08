from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Protocol
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings
from app.models.stillhere import (
    JournalAnnotation,
    JournalParagraph,
    JournalProcessResponse,
    JournalSourceMetadata,
)
from app.services.actors import ActorContext
from app.services.audit import record_audit_event
from app.services.journal_store import (
    attach_pending_audio,
    create_processing_entry,
    mark_failed,
    mark_review_ready,
    public_entry,
)
from app.services.voice.google_stt import GoogleSpeechToTextProvider
from app.services.voice.storage import build_audio_storage
from app.services.voice.types import SpeechToTextProvider, TranscriptionRequest


SUPPORTED_JOURNAL_AUDIO_TYPES = {"audio/webm", "audio/webm;codecs=opus", "audio/mp4", "audio/mpeg", "audio/wav"}


@dataclass
class JournalDraft:
    title: str
    paragraphs: list[JournalParagraph]
    annotations: list[JournalAnnotation] = field(default_factory=list)
    proposalIds: list[str] = field(default_factory=list)
    processingModel: str = "test-journal-draft-processor"
    promptVersion: str = "phase04.foundation"


class JournalDraftProcessor(Protocol):
    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
    ) -> JournalDraft:
        ...


class UnavailableJournalDraftProcessor:
    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
    ) -> JournalDraft:
        _ = owner_id, processing_id, transient_transcript
        raise RuntimeError("Journal AI processor is not configured")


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
    storage = audio_storage or build_audio_storage()
    pending_audio = None
    try:
        pending_audio = await storage.upload_temp_audio(
            user_id=user_id,
            processing_id=processing_id,
            content=content,
            mime_type=normalized_mime,
            duration_ms=duration_ms,
        )
        await attach_pending_audio(user_id, entry.id, pending_audio)
        provider = stt_provider or build_stt_provider()
        transcript = await provider.transcribe_gcs_audio(
            TranscriptionRequest(
                gcs_uri=_gcs_uri_for_pending_audio(storage, pending_audio.objectPath),
                mime_type=normalized_mime,
                language_codes=settings.stillhere_speech_language_codes,
                model=getattr(provider, "model", settings.stillhere_speech_model),
                timeout_seconds=settings.journal_stt_timeout_seconds,
            )
        )
        transient_transcript = transcript.text.strip()
        if not transient_transcript:
            raise RuntimeError("empty_transcript")

        processor = draft_processor or build_journal_draft_processor()
        draft = await processor.process_transient_transcript(
            owner_id=user_id,
            processing_id=processing_id,
            transient_transcript=transient_transcript,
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
        return JournalProcessResponse(ok=True, userId=user_id, entry=public_entry(updated))
    except Exception as exc:
        if pending_audio is not None:
            try:
                await storage.delete_object(pending_audio.objectPath, generation=pending_audio.generation)
            except Exception:
                pass
        failed = await mark_failed(user_id, entry.id, failure_code=_error_code(exc))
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
            detail="StillHere could not process your audio. Please check your connection and try again.",
        ) from exc


def build_stt_provider() -> GoogleSpeechToTextProvider:
    return GoogleSpeechToTextProvider()


def build_journal_draft_processor() -> JournalDraftProcessor:
    return UnavailableJournalDraftProcessor()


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
    if "empty_transcript" in message:
        return "empty_transcript"
    return exc.__class__.__name__.lower()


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
