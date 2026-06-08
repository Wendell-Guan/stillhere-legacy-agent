from io import BytesIO

import pytest
from fastapi import HTTPException, UploadFile

from app.models.stillhere import JournalParagraph
from app.services.actors import ActorContext
from app.services.journal_processing import JournalDraft, process_journal_recording
from app.services.voice.fakes import FakeSpeechToTextProvider
from app.services.voice.storage import FakeAudioStorage


RAW_CANARY = "RAW_TRANSCRIPT_CANARY call David about the Seattle house"


class PolishedDraftProcessor:
    async def process_transient_transcript(self, *, owner_id: str, processing_id: str, transient_transcript: str):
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
    async def process_transient_transcript(self, *, owner_id: str, processing_id: str, transient_transcript: str):
        _ = owner_id, processing_id, transient_transcript
        raise RuntimeError("processor_failed")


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
    assert deleted_path.endswith("/audio_1.webm")
    assert deleted_generation == "100"
    document = fake_db["journal_entries"].documents[0]
    assert document["status"] == "failed"
    assert "pendingAudio" not in document
    assert RAW_CANARY not in str(fake_db["journal_entries"].documents)
    assert RAW_CANARY not in str(fake_db["audit_logs"].documents)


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
