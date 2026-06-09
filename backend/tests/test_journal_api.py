from datetime import datetime, timedelta, timezone

from app.models.stillhere import (
    JournalEntryRecord,
    JournalParagraph,
    JournalPendingAudio,
    JournalSourceMetadata,
)
from app.services.journal_processing import JournalDraft
from app.services.voice.fakes import FakeSpeechToTextProvider
from app.services.voice.storage import FakeAudioStorage


RAW_CANARY = "RAW_TRANSCRIPT_CANARY from API upload"


class ApiDraftProcessor:
    async def process_transient_transcript(
        self,
        *,
        owner_id: str,
        processing_id: str,
        transient_transcript: str,
        owner_context=None,
    ):
        _ = processing_id, owner_context
        assert owner_id == "owner_a"
        assert transient_transcript == RAW_CANARY
        return JournalDraft(
            title="Reviewed journal note",
            paragraphs=[JournalParagraph(id="p1", text="A reviewed note for the owner.")],
            processingModel="fake-journal-ai",
            promptVersion="phase04.test",
        )


def _pending_audio(user_id: str, entry_id: str) -> JournalPendingAudio:
    now = datetime.now(timezone.utc)
    return JournalPendingAudio(
        tempArtifactId="audio_1",
        objectPath=f"owners/{user_id}/journal/tmp/{entry_id}/audio_1.webm",
        generation="777",
        mimeType="audio/webm",
        durationMs=1000,
        sizeBytes=5,
        createdAt=now,
        expiresAt=now + timedelta(days=7),
    )


def _journal_doc(user_id: str, entry_id: str, status: str = "review_ready") -> dict:
    now = datetime.now(timezone.utc)
    return JournalEntryRecord(
        id=entry_id,
        userId=user_id,
        status=status,
        title=f"{user_id} note",
        paragraphs=[JournalParagraph(id="p1", text=f"Polished note for {user_id}.")],
        source=JournalSourceMetadata(
            sttProvider="fake-stt",
            sttModel="fake",
            processingModel="fake-ai",
            promptVersion="phase04.test",
            redactionPolicyVersion="redaction.v1",
        ),
        pendingAudio=_pending_audio(user_id, entry_id),
        createdAt=now,
        updatedAt=now,
        savedAt=now if status == "saved" else None,
    ).model_dump(mode="json")


def test_journal_routes_require_owner_auth(client):
    response = client.get("/api/journal/entries")

    assert response.status_code == 401
    assert response.json()["detail"] == "Missing bearer token"


def test_local_frontend_origins_are_allowed_for_journal_preflight(client):
    for origin in ("http://localhost:3000", "http://127.0.0.1:3000"):
        response = client.options(
            "/api/journal/entries/process",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization,content-type",
            },
        )

        assert response.status_code == 200
        assert response.headers["access-control-allow-origin"] == origin


def test_process_journal_route_uses_fake_providers_without_raw_leakage(
    client,
    fake_db,
    firebase_tokens,
    monkeypatch,
):
    from app.services import journal_processing

    firebase_tokens["owner-a-token"] = {"uid": "owner_a", "email": "a@example.com"}
    storage = FakeAudioStorage()
    monkeypatch.setenv("STILLHERE_AUDIO_BUCKET", "test-bucket")
    monkeypatch.setattr(journal_processing, "build_audio_storage", lambda: storage)
    monkeypatch.setattr(
        journal_processing,
        "build_stt_provider",
        lambda: FakeSpeechToTextProvider(text=RAW_CANARY),
    )
    monkeypatch.setattr(journal_processing, "build_journal_draft_processor", lambda: ApiDraftProcessor())

    response = client.post(
        "/api/journal/entries/process",
        data={"durationMs": "1200", "mimeType": "audio/webm"},
        files={"audio": ("journal.webm", b"audio", "audio/webm")},
        headers={"Authorization": "Bearer owner-a-token", "X-Request-ID": "req_journal"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["entry"]["status"] == "review_ready"
    assert body["entry"]["source"]["rawTranscriptStored"] is False
    assert "pendingAudio" not in response.text
    assert RAW_CANARY not in str(fake_db["journal_entries"].documents)
    assert RAW_CANARY not in str(fake_db["audit_logs"].documents)
    assert fake_db["journal_entries"].documents[0]["pendingAudio"]["objectPath"].startswith(
        "owners/owner_a/journal/tmp/"
    )


def test_process_journal_configuration_error_keeps_cors_header(
    client,
    fake_db,
    firebase_tokens,
    monkeypatch,
):
    from app.services import journal_processing

    firebase_tokens["owner-a-token"] = {"uid": "owner_a", "email": "a@example.com"}
    monkeypatch.setattr(
        journal_processing,
        "build_audio_storage",
        lambda: (_ for _ in ()).throw(RuntimeError("STILLHERE_AUDIO_BUCKET is not configured")),
    )

    response = client.post(
        "/api/journal/entries/process",
        data={"durationMs": "1200", "mimeType": "audio/webm"},
        files={"audio": ("journal.webm", b"audio", "audio/webm")},
        headers={
            "Authorization": "Bearer owner-a-token",
            "Origin": "http://localhost:3000",
            "X-Request-ID": "req_journal_config_fail",
        },
    )

    assert response.status_code == 503
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"
    assert response.json()["detail"] == (
        "Journal voice processing is not configured. "
        "Please verify Google STT, GCS, Gemini, and ADK setup."
    )
    assert fake_db["journal_entries"].documents[0]["status"] == "failed"


def test_list_read_cancel_delete_are_owner_scoped_and_hide_pending_audio(
    client,
    fake_db,
    firebase_tokens,
    monkeypatch,
):
    from app.services import journal_store

    firebase_tokens["owner-a-token"] = {"uid": "owner_a", "email": "a@example.com"}
    firebase_tokens["owner-b-token"] = {"uid": "owner_b", "email": "b@example.com"}
    fake_db["journal_entries"].documents.extend(
        [
            _journal_doc("owner_a", "journal_a"),
            _journal_doc("owner_a", "journal_a_saved", status="saved"),
            _journal_doc("owner_a", "journal_a_failed", status="failed"),
            _journal_doc("owner_b", "journal_b"),
        ]
    )
    storage = FakeAudioStorage()
    monkeypatch.setattr(journal_store, "build_audio_storage", lambda: storage)

    list_response = client.get(
        "/api/journal/entries",
        headers={"Authorization": "Bearer owner-a-token"},
    )
    read_response = client.get(
        "/api/journal/entries/journal_a",
        headers={"Authorization": "Bearer owner-a-token"},
    )
    cross_read_response = client.get(
        "/api/journal/entries/journal_a",
        headers={"Authorization": "Bearer owner-b-token"},
    )
    cancel_response = client.post(
        "/api/journal/entries/journal_a/cancel",
        headers={"Authorization": "Bearer owner-a-token", "X-Request-ID": "req_cancel"},
    )
    delete_response = client.delete(
        "/api/journal/entries/journal_b",
        headers={"Authorization": "Bearer owner-b-token"},
    )

    assert list_response.status_code == 200
    assert [entry["id"] for entry in list_response.json()["entries"]] == ["journal_a_saved"]
    assert "pendingAudio" not in list_response.text
    assert read_response.status_code == 200
    assert "pendingAudio" not in read_response.text
    assert cross_read_response.status_code == 404
    assert cancel_response.status_code == 200
    assert delete_response.status_code == 200
    assert storage.deletes == [
        ("owners/owner_a/journal/tmp/journal_a/audio_1.webm", "777"),
        ("owners/owner_b/journal/tmp/journal_b/audio_1.webm", "777"),
    ]
