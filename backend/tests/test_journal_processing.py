import asyncio
import logging
from datetime import datetime, timezone
from io import BytesIO

import pytest
from fastapi import HTTPException, UploadFile
from pydantic import ValidationError

from app.models.stillhere import AgentProposalRecord, Asset, Contact, JournalEntryRecord, JournalParagraph, Routine, StillHereSnapshot
from app.services.journal_ai.schemas import (
    JournalAiAnnotationDraft,
    JournalAiParagraph,
    JournalAiSetupProposalDraft,
    JournalAiSpan,
    JournalProcessingResult,
)
from app.services.actors import ActorContext
from app.services.journal_processing import (
    JournalAiDraftProcessor,
    JournalDraft,
    normalize_journal_processing_result,
    process_journal_recording,
    validate_journal_processing_result,
)
from app.services.voice.fakes import FakeSpeechToTextProvider
from app.services.voice.google_stt import GoogleSpeechToTextProvider
from app.services.voice.storage import FakeAudioStorage
from app.services.voice.types import TranscriptionRequest, TranscriptionResult


RAW_CANARY = "RAW_TRANSCRIPT_CANARY call David about the Seattle house"


class StubGoogleSpeechToTextProvider(GoogleSpeechToTextProvider):
    provider_name = "stub-google-stt"
    model = "stub-google-stt-model"

    def __init__(self, *, fail_sync: bool = False) -> None:
        self.fail_sync = fail_sync

    def _sync_recognize(self, request: TranscriptionRequest) -> TranscriptionResult:
        if self.fail_sync:
            raise RuntimeError("sync failed")
        return TranscriptionResult(
            text="sync transcript",
            provider=self.provider_name,
            model=self.model,
            language_code=request.language_codes[0],
        )

    def _batch_recognize(self, request: TranscriptionRequest) -> TranscriptionResult:
        return TranscriptionResult(
            text="batch transcript",
            provider=self.provider_name,
            model=self.model,
            language_code=request.language_codes[0],
        )


class PolishedDraftProcessor:
    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context=None,
    ):
        _ = owner_context
        assert owner_id == "owner_a"
        assert processing_id.startswith("journal_")
        assert transient_transcript == RAW_CANARY
        return JournalDraft(
            title="Family maintenance note",
            paragraphs=[
                JournalParagraph(
                    id="p1",
                    text="The owner wants a family maintenance reminder captured after review.",
                )
            ],
            processingModel="fake-journal-ai",
            promptVersion="phase04.test",
        )


class FailingDraftProcessor:
    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context=None,
    ):
        _ = owner_id, processing_id, transient_transcript, owner_context
        raise RuntimeError("processor_failed")


class NegatedLegalPhraseAiProcessor:
    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context: dict,
    ) -> JournalProcessingResult:
        _ = owner_id, processing_id, transient_transcript, owner_context
        return JournalProcessingResult(
            title="Legal boundary note",
            paragraphs=[JournalAiParagraph(id="p1", text="This journal note is not legally binding.")],
        )


class ValidAiResultProcessor:
    """Returns a valid JournalProcessingResult with one asset proposal for inline-proposal testing."""

    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context: dict,
    ) -> JournalProcessingResult:
        _ = owner_id, processing_id, transient_transcript, owner_context
        return _valid_ai_result()


class FlakyEmptyAiProcessor:
    def __init__(self) -> None:
        self.calls = 0

    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context: dict,
    ) -> JournalProcessingResult:
        _ = owner_id, processing_id, transient_transcript, owner_context
        self.calls += 1
        if self.calls == 1:
            raise RuntimeError("journal_ai_empty_response")
        return _valid_ai_result()


class EmptyAiProcessor:
    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context: dict,
    ) -> JournalProcessingResult:
        _ = owner_id, processing_id, transient_transcript, owner_context
        raise RuntimeError("journal_ai_empty_response")


class MatchedAssetAiProcessor:
    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context: dict,
    ) -> JournalProcessingResult:
        _ = owner_id, processing_id, transient_transcript
        assert owner_context["assets"][0]["id"] == "asset_existing_house"
        return _matched_asset_ai_result()


def _actor(user_id: str = "owner_a") -> ActorContext:
    return ActorContext(
        actor_type="owner",
        actor_id=user_id,
        owner_user_id=user_id,
        auth_method="firebase_id_token",
        claims={"uid": user_id},
    )


def _upload(content: bytes = b"audio") -> UploadFile:
    return UploadFile(filename="journal.webm", file=BytesIO(content))


def _transcription_request() -> TranscriptionRequest:
    return TranscriptionRequest(
        gcs_uri="gs://test-bucket/owners/owner_a/journal/tmp/journal_abc/audio_abc.webm",
        mime_type="audio/webm",
        language_codes=["en-US"],
        model="stub-google-stt-model",
        timeout_seconds=30,
        content=b"audio",
    )


def _valid_ai_result() -> JournalProcessingResult:
    text = "Please keep the house documents safe."
    return JournalProcessingResult(
        title="House documents",
        paragraphs=[JournalAiParagraph(id="p1", text=text)],
        annotations=[
            JournalAiAnnotationDraft(
                id="ann_asset",
                type="asset",
                label="house documents",
                range=JournalAiSpan(paragraphId="p1", start=16, end=31, quote="house documents"),
                proposalTempId="proposal_asset",
            )
        ],
        proposalDrafts=[
            JournalAiSetupProposalDraft(
                tempId="proposal_asset",
                kind="asset",
                title="House documents",
                annotationId="ann_asset",
                asset=Asset(id="asset_house_documents", title="House documents", type="Real Estate"),
            )
        ],
    )


def _matched_asset_ai_result(*, matched_record_id: str = "asset_existing_house") -> JournalProcessingResult:
    text = "Please keep the house documents safe."
    return JournalProcessingResult(
        title="House documents",
        paragraphs=[JournalAiParagraph(id="p1", text=text)],
        annotations=[
            JournalAiAnnotationDraft(
                id="ann_asset",
                type="asset",
                label="house documents",
                range=JournalAiSpan(paragraphId="p1", start=16, end=31, quote="house documents"),
                proposalTempId="proposal_asset",
            )
        ],
        proposalDrafts=[
            JournalAiSetupProposalDraft(
                tempId="proposal_asset",
                kind="asset",
                title="House documents",
                annotationId="ann_asset",
                resolution="match",
                matchedRecordId=matched_record_id,
                asset=Asset(id="asset_house_documents", title="House documents", type="Real Estate"),
            )
        ],
    )


@pytest.mark.asyncio
async def test_stt_path_sync_logged(caplog):
    provider = StubGoogleSpeechToTextProvider()

    with caplog.at_level(logging.INFO, logger="app.services.voice.google_stt"):
        result = await provider.transcribe_gcs_audio(_transcription_request())

    assert result.text == "sync transcript"
    assert any("path=sync" in record.message for record in caplog.records)


@pytest.mark.asyncio
async def test_stt_path_batch_fallback_logged(caplog):
    provider = StubGoogleSpeechToTextProvider(fail_sync=True)

    with caplog.at_level(logging.INFO, logger="app.services.voice.google_stt"):
        result = await provider.transcribe_gcs_audio(_transcription_request())

    assert result.text == "batch transcript"
    assert any("path=batch_fallback" in record.message for record in caplog.records)


@pytest.mark.asyncio
async def test_process_journal_recording_persists_polished_draft_not_raw_transcript(fake_db, monkeypatch):
    from app.services import journal_processing, journal_store

    monkeypatch.setenv("STILLHERE_AUDIO_BUCKET", "test-bucket")
    monkeypatch.setattr(journal_processing, "get_database", lambda: fake_db, raising=False)
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    storage = FakeAudioStorage()

    response = await process_journal_recording(
        actor=_actor(),
        upload_file=_upload(),
        duration_ms=1200,
        mime_type="audio/webm",
        request_id="req_process",
        stt_provider=FakeSpeechToTextProvider(text=RAW_CANARY),
        draft_processor=PolishedDraftProcessor(),
        audio_storage=storage,
    )

    assert response.ok is True
    assert response.entry.status == "review_ready"
    assert response.entry.source.rawTranscriptStored is False
    assert "pendingAudio" not in response.model_dump(mode="json")
    serialized_db = str(fake_db["journal_entries"].documents)
    serialized_audit = str(fake_db["audit_logs"].documents)
    assert RAW_CANARY not in serialized_db
    assert RAW_CANARY not in serialized_audit
    assert "pendingAudio" in fake_db["journal_entries"].documents[0]


def test_owner_context_builder_excludes_sensitive_fields():
    from app.services import journal_processing

    snapshot = StillHereSnapshot(
        contacts=[
            Contact(
                id="contact_taylor",
                name="Taylor",
                relationship="Sibling",
                phone="+15551234567",
                email="taylor@example.com",
                whatsapp="+15557654321",
                note="Private family note",
            )
        ],
        assets=[
            Asset(
                id="asset_house",
                title="Seattle house",
                type="Real Estate",
                address="Seattle",
                documentsLocation="Safe code 1234",
                notes="Mortgage note",
                accessDetails="Vault PIN 9999",
            )
        ],
        routines=[
            Routine(
                id="routine_birthday",
                title="Birthday call",
                recipient="Taylor",
                recipientContactId="contact_taylor",
                actionMessage="Tell Taylor the private phrase.",
            )
        ],
    )

    owner_context = journal_processing._owner_context_from_snapshot(snapshot)
    serialized = str(owner_context)

    assert "Taylor" in serialized
    assert "Sibling" in serialized
    assert "Seattle house" in serialized
    assert "+15551234567" not in serialized
    assert "taylor@example.com" not in serialized
    assert "Private family note" not in serialized
    assert "Safe code 1234" not in serialized
    assert "Vault PIN 9999" not in serialized
    assert "Tell Taylor the private phrase." not in serialized


def test_validate_journal_processing_result_checks_resolution_integrity():
    missing_match = _matched_asset_ai_result(matched_record_id="")
    with pytest.raises(ValueError, match="match resolution requires matchedRecordId"):
        validate_journal_processing_result(
            "Please keep the house documents safe.",
            missing_match,
            owner_context_ids={"asset_existing_house"},
        )

    ambiguous_without_candidates = _matched_asset_ai_result()
    ambiguous_without_candidates.proposalDrafts[0].resolution = "ambiguous"
    ambiguous_without_candidates.proposalDrafts[0].matchedRecordId = None
    ambiguous_without_candidates.proposalDrafts[0].candidateIds = []
    with pytest.raises(ValueError, match="ambiguous resolution requires candidateIds"):
        validate_journal_processing_result(
            "Please keep the house documents safe.",
            ambiguous_without_candidates,
            owner_context_ids={"asset_existing_house"},
        )

    hallucinated_match = _matched_asset_ai_result(matched_record_id="asset_missing")
    with pytest.raises(ValueError, match="matchedRecordId not in owner context"):
        validate_journal_processing_result(
            "Please keep the house documents safe.",
            hallucinated_match,
            owner_context_ids={"asset_existing_house"},
        )


@pytest.mark.asyncio
async def test_process_journal_recording_precomputes_gcs_uri_from_upload_artifact(fake_db, monkeypatch):
    from app.services import journal_processing, journal_store

    monkeypatch.setenv("STILLHERE_AUDIO_BUCKET", "test-bucket")
    monkeypatch.setattr(journal_processing, "get_database", lambda: fake_db, raising=False)
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    storage = FakeAudioStorage()
    stt_provider = FakeSpeechToTextProvider(text=RAW_CANARY)

    response = await process_journal_recording(
        actor=_actor(),
        upload_file=_upload(),
        duration_ms=1200,
        mime_type="audio/webm",
        request_id="req_precompute_uri",
        stt_provider=stt_provider,
        draft_processor=PolishedDraftProcessor(),
        audio_storage=storage,
    )

    assert response.ok is True
    assert len(storage.uploads) == 1
    assert len(stt_provider.calls) == 1
    assert stt_provider.calls[0].gcs_uri == f"gs://test-bucket/{storage.uploads[0].objectPath}"
    assert storage.uploads[0].tempArtifactId in storage.uploads[0].objectPath


@pytest.mark.asyncio
async def test_process_journal_recording_starts_stt_before_upload_completes(fake_db, monkeypatch):
    from app.services import journal_processing, journal_store

    class BlockingAudioStorage(FakeAudioStorage):
        def __init__(self) -> None:
            super().__init__()
            self.stt_started = asyncio.Event()
            self.stt_started_before_upload_completed = False

        async def upload_temp_audio(self, **kwargs):
            await asyncio.wait_for(self.stt_started.wait(), timeout=1)
            return await super().upload_temp_audio(**kwargs)

    class OrderingSpeechToTextProvider(FakeSpeechToTextProvider):
        def __init__(self, *, storage: BlockingAudioStorage) -> None:
            super().__init__(text=RAW_CANARY)
            self.storage = storage

        async def transcribe_gcs_audio(self, request: TranscriptionRequest) -> TranscriptionResult:
            self.storage.stt_started_before_upload_completed = len(self.storage.uploads) == 0
            self.storage.stt_started.set()
            return await super().transcribe_gcs_audio(request)

    monkeypatch.setenv("STILLHERE_AUDIO_BUCKET", "test-bucket")
    monkeypatch.setattr(journal_processing, "get_database", lambda: fake_db, raising=False)
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    storage = BlockingAudioStorage()
    stt_provider = OrderingSpeechToTextProvider(storage=storage)

    response = await process_journal_recording(
        actor=_actor(),
        upload_file=_upload(),
        duration_ms=1200,
        mime_type="audio/webm",
        request_id="req_concurrent_upload",
        stt_provider=stt_provider,
        draft_processor=PolishedDraftProcessor(),
        audio_storage=storage,
    )

    assert response.ok is True
    assert storage.stt_started_before_upload_completed is True
    assert stt_provider.calls[0].gcs_uri == f"gs://test-bucket/{storage.uploads[0].objectPath}"


@pytest.mark.asyncio
async def test_process_journal_recording_propagates_matched_resolution(fake_db, monkeypatch):
    from app.services import journal_processing, journal_store, agent_proposals

    monkeypatch.setenv("STILLHERE_AUDIO_BUCKET", "test-bucket")
    monkeypatch.setattr(journal_processing, "get_database", lambda: fake_db, raising=False)
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["assets"].documents.append(
        {
            "userId": "owner_a",
            "id": "asset_existing_house",
            "title": "Seattle house",
            "type": "Real Estate",
            "address": "Seattle",
            "accessDetails": "Vault PIN 9999",
            "notes": "Private mortgage note",
        }
    )
    processor = JournalAiDraftProcessor(ai_processor=MatchedAssetAiProcessor())

    response = await process_journal_recording(
        actor=_actor(),
        upload_file=_upload(b"real audio content"),
        duration_ms=5000,
        mime_type="audio/webm",
        request_id="req_matched_resolution",
        stt_provider=FakeSpeechToTextProvider(text="Please keep the house documents safe."),
        draft_processor=processor,
        audio_storage=FakeAudioStorage(),
    )

    proposal = response.proposals[0]
    assert proposal.resolution == "match"
    assert proposal.matchedRecordId == "asset_existing_house"
    assert fake_db["agent_proposals"].documents[0]["resolution"] == "match"
    assert "Vault PIN 9999" not in str(fake_db["audit_logs"].documents)


@pytest.mark.asyncio
async def test_journal_ai_draft_processor_bypasses_semantic_validator_false_positive(fake_db, monkeypatch):
    from app.services import agent_proposals

    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    processor = JournalAiDraftProcessor(ai_processor=NegatedLegalPhraseAiProcessor())

    draft = await processor.process_transient_transcript(
        owner_id="owner_a",
        processing_id="journal_test",
        transient_transcript="Please note this is not legally binding.",
        owner_context={},
    )

    assert draft.title == "Legal boundary note"
    assert draft.paragraphs[0].text == "This journal note is not legally binding."
    assert draft.proposalIds == []


@pytest.mark.asyncio
async def test_journal_ai_draft_processor_retries_empty_ai_response(fake_db, monkeypatch):
    from app.services import agent_proposals

    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    ai_processor = FlakyEmptyAiProcessor()
    processor = JournalAiDraftProcessor(ai_processor=ai_processor)

    draft = await processor.process_transient_transcript(
        owner_id="owner_a",
        processing_id="journal_retry",
        transient_transcript="Please keep the house documents safe.",
        owner_context={},
    )

    assert ai_processor.calls == 2
    assert draft.title == "House documents"
    assert len(draft.proposalRecords) == 1


@pytest.mark.asyncio
async def test_processing_failure_deletes_temp_audio_and_marks_failed(fake_db, monkeypatch):
    from app.services import journal_processing, journal_store

    monkeypatch.setenv("STILLHERE_AUDIO_BUCKET", "test-bucket")
    monkeypatch.setattr(journal_processing, "get_database", lambda: fake_db, raising=False)
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    storage = FakeAudioStorage()

    with pytest.raises(HTTPException) as exc:
        await process_journal_recording(
            actor=_actor(),
            upload_file=_upload(),
            duration_ms=1200,
            mime_type="audio/webm",
            request_id="req_process_fail",
            stt_provider=FakeSpeechToTextProvider(text=RAW_CANARY),
            draft_processor=FailingDraftProcessor(),
            audio_storage=storage,
        )

    assert exc.value.status_code == 503
    assert len(storage.deletes) == 1
    deleted_path, deleted_generation = storage.deletes[0]
    assert deleted_path.startswith("owners/owner_a/journal/tmp/journal_")
    assert deleted_path == storage.uploads[0].objectPath
    assert storage.uploads[0].tempArtifactId.startswith("audio_")
    assert deleted_generation == "100"
    document = fake_db["journal_entries"].documents[0]
    assert document["status"] == "failed"
    assert "pendingAudio" not in document
    assert RAW_CANARY not in str(fake_db["journal_entries"].documents)
    assert RAW_CANARY not in str(fake_db["audit_logs"].documents)


@pytest.mark.asyncio
async def test_fake_audio_storage_accepts_caller_supplied_temp_artifact_id():
    storage = FakeAudioStorage()

    pending = await storage.upload_temp_audio(
        user_id="owner_a",
        processing_id="journal_abc",
        content=b"audio",
        mime_type="audio/webm",
        duration_ms=1200,
        artifact_id="audio_abc",
    )

    assert pending.tempArtifactId == "audio_abc"
    assert pending.objectPath.endswith("/audio_abc.webm")


@pytest.mark.asyncio
async def test_processing_configuration_failure_marks_failed_and_returns_public_503(fake_db, monkeypatch):
    from app.services import journal_processing, journal_store

    monkeypatch.setattr(journal_processing, "get_database", lambda: fake_db, raising=False)
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    monkeypatch.setattr(
        journal_processing,
        "build_audio_storage",
        lambda: (_ for _ in ()).throw(RuntimeError("STILLHERE_AUDIO_BUCKET is not configured")),
    )

    with pytest.raises(HTTPException) as exc:
        await process_journal_recording(
            actor=_actor(),
            upload_file=_upload(),
            duration_ms=1200,
            mime_type="audio/webm",
            request_id="req_process_config_fail",
            stt_provider=FakeSpeechToTextProvider(text=RAW_CANARY),
            draft_processor=PolishedDraftProcessor(),
        )

    assert exc.value.status_code == 503
    assert exc.value.detail == (
        "Journal voice processing is not configured. "
        "Please verify Google STT, GCS, Gemini, and ADK setup."
    )
    document = fake_db["journal_entries"].documents[0]
    assert document["status"] == "failed"
    assert document["failureCode"] == "provider_not_configured"
    assert "pendingAudio" not in document
    assert "STILLHERE_AUDIO_BUCKET" not in str(fake_db["audit_logs"].documents)


@pytest.mark.asyncio
async def test_empty_transcript_returns_microphone_hint(fake_db, monkeypatch):
    from app.services import journal_processing, journal_store

    monkeypatch.setenv("STILLHERE_AUDIO_BUCKET", "test-bucket")
    monkeypatch.setattr(journal_processing, "get_database", lambda: fake_db, raising=False)
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    storage = FakeAudioStorage()

    with pytest.raises(HTTPException) as exc:
        await process_journal_recording(
            actor=_actor(),
            upload_file=_upload(),
            duration_ms=1200,
            mime_type="audio/webm",
            request_id="req_empty_transcript",
            stt_provider=FakeSpeechToTextProvider(text="   "),
            draft_processor=PolishedDraftProcessor(),
            audio_storage=storage,
        )

    assert exc.value.status_code == 503
    assert exc.value.detail == (
        "StillHere did not detect speech in that recording. "
        "Please check your microphone and try again."
    )
    assert len(storage.deletes) == 1
    document = fake_db["journal_entries"].documents[0]
    assert document["status"] == "failed"
    assert document["failureCode"] == "empty_transcript"


@pytest.mark.asyncio
async def test_journal_ai_empty_response_records_specific_failure_code(fake_db, monkeypatch):
    from app.services import journal_processing, journal_store

    monkeypatch.setenv("STILLHERE_AUDIO_BUCKET", "test-bucket")
    monkeypatch.setattr(journal_processing, "get_database", lambda: fake_db, raising=False)
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    storage = FakeAudioStorage()

    with pytest.raises(HTTPException) as exc:
        await process_journal_recording(
            actor=_actor(),
            upload_file=_upload(),
            duration_ms=1200,
            mime_type="audio/webm",
            request_id="req_empty_ai",
            stt_provider=FakeSpeechToTextProvider(text=RAW_CANARY),
            draft_processor=JournalAiDraftProcessor(ai_processor=EmptyAiProcessor()),
            audio_storage=storage,
        )

    assert exc.value.status_code == 503
    assert exc.value.detail == (
        "StillHere could not get a complete AI draft for that recording. "
        "Please retry the journal entry."
    )
    document = fake_db["journal_entries"].documents[0]
    assert document["status"] == "failed"
    assert document["failureCode"] == "journal_ai_empty_response"


@pytest.mark.asyncio
async def test_invalid_audio_inputs_fail_before_persistence(fake_db):
    with pytest.raises(HTTPException) as exc:
        await process_journal_recording(
            actor=_actor(),
            upload_file=_upload(),
            duration_ms=1200,
            mime_type="video/mp4",
            request_id="req_bad_mime",
            stt_provider=FakeSpeechToTextProvider(text="safe"),
            draft_processor=PolishedDraftProcessor(),
            audio_storage=FakeAudioStorage(),
        )

    assert exc.value.status_code == 400
    assert fake_db["journal_entries"].documents == []


def test_journal_ai_schema_rejects_extra_hidden_reasoning_fields():
    with pytest.raises(ValidationError):
        JournalProcessingResult.model_validate(
            {
                "title": "Bad output",
                "paragraphs": [{"id": "p1", "text": "Safe text"}],
                "hiddenReasoning": "do not persist this",
            }
        )


def test_journal_ai_output_state_can_be_recovered_from_adk_session_state():
    from app.services.journal_ai.adk_processor import _coerce_journal_processing_result

    result = _valid_ai_result()

    assert _coerce_journal_processing_result(result.model_dump()).title == result.title
    assert _coerce_journal_processing_result(result.model_dump_json()).title == result.title
    assert _coerce_journal_processing_result("   ") is None


def test_journal_ai_validation_rejects_bad_span_missing_refs_and_forbidden_claims():
    result = _valid_ai_result()
    result.annotations[0].range.end = 999
    with pytest.raises(ValueError, match="out of bounds"):
        validate_journal_processing_result("transient owner speech", result)

    result = _valid_ai_result()
    result.proposalDrafts[0].annotationId = "missing_annotation"
    with pytest.raises(ValueError, match="missing annotation"):
        validate_journal_processing_result("transient owner speech", result)

    result = _valid_ai_result()
    result.paragraphs[0].text = "This is legally binding and replaces your will."
    result.annotations = []
    result.proposalDrafts = []
    with pytest.raises(ValueError, match="forbidden journal claim"):
        validate_journal_processing_result("transient owner speech", result)


def test_journal_ai_normalization_repairs_or_drops_bad_annotations():
    result = _valid_ai_result()
    result.annotations[0].range.start = 0
    result.annotations[0].range.end = 5

    normalize_journal_processing_result(result)
    validate_journal_processing_result("transient owner speech", result)

    assert result.annotations[0].range.start == 16
    assert result.annotations[0].range.end == 31
    assert len(result.proposalDrafts) == 1

    result = _valid_ai_result()
    result.annotations[0].range.quote = "not in paragraph"

    normalize_journal_processing_result(result)

    assert result.annotations == []
    assert result.proposalDrafts == []


def test_journal_ai_validation_allows_faithful_short_journal_draft():
    transcript = "I want my family to know that I love them and I am proud of them."
    result = JournalProcessingResult(
        title="Message to family",
        paragraphs=[JournalAiParagraph(id="p1", text=transcript)],
    )

    validate_journal_processing_result(transcript, result)


def test_journal_ai_validation_rejects_raw_transcript_canary():
    transcript = "RAW_TRANSCRIPT_CANARY with enough words to detect a full echo"
    result = JournalProcessingResult(
        title="Canary",
        paragraphs=[JournalAiParagraph(id="p1", text=transcript)],
    )

    with pytest.raises(ValueError, match="raw transcript canary"):
        validate_journal_processing_result(transcript, result)


@pytest.mark.asyncio
async def test_process_journal_recording_returns_inline_proposals(fake_db, monkeypatch):
    from app.services import journal_processing, journal_store, agent_proposals

    monkeypatch.setenv("STILLHERE_AUDIO_BUCKET", "test-bucket")
    monkeypatch.setattr(journal_processing, "get_database", lambda: fake_db, raising=False)
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    storage = FakeAudioStorage()

    processor = JournalAiDraftProcessor(ai_processor=ValidAiResultProcessor())

    response = await process_journal_recording(
        actor=_actor(),
        upload_file=_upload(b"real audio content"),
        duration_ms=5000,
        mime_type="audio/webm",
        request_id="req_inline_proposals",
        stt_provider=FakeSpeechToTextProvider(text="Please keep the house documents safe."),
        draft_processor=processor,
        audio_storage=storage,
    )

    assert response.ok is True
    assert response.entry.status == "review_ready"
    assert len(response.proposals) >= 1
    for proposal in response.proposals:
        assert isinstance(proposal, AgentProposalRecord)
        assert proposal.sourceRecordId == response.entry.id


@pytest.mark.asyncio
async def test_create_processing_entry_persists_native_datetimes(fake_db, monkeypatch):
    """Entries must store createdAt/updatedAt as datetimes, not ISO strings.

    Storing them as "...Z" strings (model_dump(mode="json")) made them read back
    tz-aware while seeded BSON-date rows read back tz-naive — the mix crashed the
    createdAt sort in list_journal_entries.
    """
    from app.services import journal_store

    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)

    await journal_store.create_processing_entry("owner_a", processing_id="journal_native")

    document = fake_db["journal_entries"].documents[0]
    assert isinstance(document["createdAt"], datetime)
    assert isinstance(document["updatedAt"], datetime)


@pytest.mark.asyncio
async def test_list_journal_entries_tolerates_mixed_tz_createdat(fake_db, monkeypatch):
    """list must not 500 when saved entries mix tz-aware and tz-naive createdAt."""
    from app.services import journal_store

    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)

    naive = JournalEntryRecord(
        id="journal_naive",
        userId="owner_a",
        status="saved",
        createdAt=datetime(2026, 6, 1, 12, 0, 0),
        updatedAt=datetime(2026, 6, 1, 12, 0, 0),
    )
    aware = JournalEntryRecord(
        id="journal_aware",
        userId="owner_a",
        status="saved",
        createdAt=datetime(2026, 6, 2, 12, 0, 0, tzinfo=timezone.utc),
        updatedAt=datetime(2026, 6, 2, 12, 0, 0, tzinfo=timezone.utc),
    )
    fake_db["journal_entries"].documents.append(naive.model_dump())
    fake_db["journal_entries"].documents.append(aware.model_dump())

    response = await journal_store.list_journal_entries("owner_a")

    # newest-first, and crucially: no TypeError from comparing naive vs aware
    assert [entry.id for entry in response.entries] == ["journal_aware", "journal_naive"]
