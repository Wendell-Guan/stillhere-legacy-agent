from datetime import datetime, timedelta, timezone

import pytest

from app.models.stillhere import (
    JournalEntryRecord,
    JournalPendingAudio,
    JournalSourceMetadata,
    VoiceArtifactRecord,
)
from app.services import journal_store
from app.services.snapshot_store import reset_owner_data
from app.services.voice.storage import FakeAudioStorage, durable_object_path, temp_object_path


def _pending_audio(user_id: str = "owner_a", entry_id: str = "journal_1") -> dict:
    now = datetime.now(timezone.utc)
    return JournalPendingAudio(
        tempArtifactId="audio_1",
        objectPath=temp_object_path(user_id, entry_id, "audio_1"),
        generation="123",
        mimeType="audio/webm",
        durationMs=3000,
        sizeBytes=12,
        createdAt=now,
        expiresAt=now + timedelta(days=7),
    ).model_dump(mode="json")


def _journal_document(user_id: str = "owner_a", entry_id: str = "journal_1") -> dict:
    now = datetime.now(timezone.utc)
    return JournalEntryRecord(
        id=entry_id,
        userId=user_id,
        status="review_ready",
        title="Review note",
        source=JournalSourceMetadata(
            sttProvider="fake-stt",
            sttModel="fake",
            processingModel="fake-ai",
            promptVersion="phase04.test",
            redactionPolicyVersion="redaction.v1",
        ),
        pendingAudio=JournalPendingAudio.model_validate(_pending_audio(user_id, entry_id)),
        createdAt=now,
        updatedAt=now,
    ).model_dump(mode="json")


@pytest.mark.asyncio
async def test_fake_audio_storage_uploads_owner_scoped_temp_metadata():
    storage = FakeAudioStorage()

    pending = await storage.upload_temp_audio(
        user_id="owner_a",
        processing_id="processing_1",
        content=b"audio-bytes",
        mime_type="audio/webm",
        duration_ms=4500,
    )
    await storage.delete_object(pending.objectPath, generation=pending.generation)

    assert pending.tempArtifactId == "audio_1"
    assert pending.objectPath == "owners/owner_a/journal/tmp/processing_1/audio_1.webm"
    assert pending.generation == "100"
    assert pending.sizeBytes == len(b"audio-bytes")
    assert storage.deletes == [(pending.objectPath, "100")]


@pytest.mark.asyncio
async def test_cancel_uses_internal_pending_audio_and_clears_it(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    fake_db["journal_entries"].documents.append(_journal_document())
    storage = FakeAudioStorage()

    record = await journal_store.cancel_journal_entry("owner_a", "journal_1", audio_storage=storage)

    assert record.status == "deleted"
    assert storage.deletes == [("owners/owner_a/journal/tmp/journal_1/audio_1.webm", "123")]
    assert "pendingAudio" not in fake_db["journal_entries"].documents[0]


@pytest.mark.asyncio
async def test_delete_removes_temp_and_durable_artifacts(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    fake_db["journal_entries"].documents.append(_journal_document())
    fake_db["voice_artifacts"].documents.append(
        VoiceArtifactRecord(
            id="audio_2",
            userId="owner_a",
            journalEntryId="journal_1",
            objectPath=durable_object_path("owner_a", "journal_1", "audio_2"),
            generation="456",
            mimeType="audio/webm",
            durationMs=3000,
            sizeBytes=10,
            consentVersion="voice-consent.v1",
        ).model_dump(mode="json")
    )
    storage = FakeAudioStorage()

    deleted = await journal_store.delete_journal_entry("owner_a", "journal_1", audio_storage=storage)

    assert deleted is True
    assert ("owners/owner_a/journal/tmp/journal_1/audio_1.webm", "123") in storage.deletes
    assert ("owners/owner_a/journal/audio/journal_1/audio_2.webm", "456") in storage.deletes
    assert fake_db["voice_artifacts"].documents == []


@pytest.mark.asyncio
async def test_delete_without_audio_artifacts_does_not_require_storage(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    document = _journal_document()
    document.pop("pendingAudio")
    fake_db["journal_entries"].documents.append(document)

    deleted = await journal_store.delete_journal_entry("owner_a", "journal_1")

    assert deleted is True
    assert fake_db["journal_entries"].documents[0]["status"] == "deleted"


@pytest.mark.asyncio
async def test_account_reset_cleans_owner_journal_audio_and_metadata(fake_db, monkeypatch):
    from app.services import snapshot_store

    monkeypatch.setattr(snapshot_store, "get_database", lambda: fake_db)
    fake_db["journal_entries"].documents.extend(
        [
            _journal_document("owner_a", "journal_a"),
            _journal_document("owner_b", "journal_b"),
        ]
    )
    fake_db["voice_artifacts"].documents.extend(
        [
            VoiceArtifactRecord(
                id="audio_a",
                userId="owner_a",
                journalEntryId="journal_a",
                objectPath=durable_object_path("owner_a", "journal_a", "audio_a"),
                generation="888",
                mimeType="audio/webm",
                durationMs=1000,
                sizeBytes=8,
                consentVersion="voice-consent.v1",
            ).model_dump(mode="json"),
            VoiceArtifactRecord(
                id="audio_b",
                userId="owner_b",
                journalEntryId="journal_b",
                objectPath=durable_object_path("owner_b", "journal_b", "audio_b"),
                generation="999",
                mimeType="audio/webm",
                durationMs=1000,
                sizeBytes=8,
                consentVersion="voice-consent.v1",
            ).model_dump(mode="json"),
        ]
    )
    fake_db["agent_proposals"].documents.extend(
        [{"userId": "owner_a", "id": "proposal_a"}, {"userId": "owner_b", "id": "proposal_b"}]
    )
    fake_db["memory_chunks"].documents.extend(
        [{"userId": "owner_a", "id": "memory_a"}, {"userId": "owner_b", "id": "memory_b"}]
    )
    storage = FakeAudioStorage()

    counts = await reset_owner_data("owner_a", audio_storage=storage)

    assert counts["journal_entries"] == 1
    assert counts["voice_artifacts"] == 1
    assert counts["agent_proposals"] == 1
    assert counts["memory_chunks"] == 1
    assert ("owners/owner_a/journal/tmp/journal_a/audio_1.webm", "123") in storage.deletes
    assert ("owners/owner_a/journal/audio/journal_a/audio_a.webm", "888") in storage.deletes
    assert storage.owner_prefix_deletes == ["owners/owner_a/journal/"]
    assert fake_db["journal_entries"].documents[0]["userId"] == "owner_b"
    assert fake_db["voice_artifacts"].documents[0]["userId"] == "owner_b"
