from app.services.actors import ActorContext
from app.services.audit import build_audit_event, record_actor_failure, summarize_payload


def _sensitive_snapshot_payload() -> dict:
    return {
        "contacts": [
            {
                "id": "contact_1",
                "name": "Trusted Person",
                "relationship": "Friend",
                "roles": ["legacy_recipient"],
            }
        ],
        "assets": [
            {
                "id": "asset_1",
                "type": "Bank Account",
                "title": "Checking",
                "accessDetails": "vault code 1234",
                "notes": "private asset note",
            }
        ],
        "bills": [],
        "digitalAccounts": [],
        "wishes": [
            {
                "id": "wish_1",
                "title": "Letter",
                "recipientContactId": "contact_1",
                "message": "private wish message",
            }
        ],
        "routines": [
            {
                "id": "routine_1",
                "title": "Birthday",
                "recipient": "Trusted Person",
                "actionMessage": "private routine message",
            }
        ],
        "settings": {
            "secretPassphrase": "family phrase",
            "agentPersonaMode": "first",
            "language": "English (US)",
        },
    }


def test_snapshot_save_creates_redacted_audit_event(client, fake_db, firebase_tokens):
    firebase_tokens["owner-a-token"] = {
        "uid": "owner_a",
        "email": "a@example.com",
        "name": "Owner A",
    }
    payload = _sensitive_snapshot_payload()

    response = client.put(
        "/api/onboarding/snapshot",
        json=payload,
        headers={
            "Authorization": "Bearer owner-a-token",
            "X-Request-ID": "req_snapshot",
        },
    )

    assert response.status_code == 200
    audit_doc = fake_db["audit_logs"].documents[-1]
    assert audit_doc["userId"] == "owner_a"
    assert audit_doc["actorType"] == "owner"
    assert audit_doc["actorIdHash"].startswith("sha256:")
    assert audit_doc["action"] == "snapshot.save"
    assert audit_doc["route"] == "/api/onboarding/snapshot"
    assert audit_doc["result"] == "success"
    assert audit_doc["requestId"] == "req_snapshot"
    assert "secretPassphrase" in audit_doc["payloadSummary"]["sensitiveFieldNames"]
    assert "accessDetails" in audit_doc["payloadSummary"]["sensitiveFieldNames"]
    assert "message" in audit_doc["payloadSummary"]["sensitiveFieldNames"]
    serialized = str(audit_doc)
    assert "family phrase" not in serialized
    assert "vault code 1234" not in serialized
    assert "private wish message" not in serialized
    assert "private routine message" not in serialized


def test_check_in_and_readiness_create_audit_events(client, fake_db, firebase_tokens):
    firebase_tokens["owner-a-token"] = {
        "uid": "owner_a",
        "email": "a@example.com",
        "name": "Owner A",
    }

    check_in_response = client.post(
        "/api/check-ins",
        json={"mood": "grateful", "note": "private check-in note"},
        headers={
            "Authorization": "Bearer owner-a-token",
            "X-Request-ID": "req_checkin",
        },
    )
    readiness_response = client.post(
        "/api/agent/readiness-report",
        headers={
            "Authorization": "Bearer owner-a-token",
            "X-Request-ID": "req_readiness",
        },
    )

    assert check_in_response.status_code == 200
    assert readiness_response.status_code == 200
    actions = [doc["action"] for doc in fake_db["audit_logs"].documents]
    assert "checkin.create" in actions
    assert "agent.readiness_report" in actions
    serialized = str(fake_db["audit_logs"].documents)
    assert "private check-in note" not in serialized


def test_actor_failure_audit_is_redacted(fake_db, monkeypatch):
    from app.services import audit as audit_module

    monkeypatch.setattr(audit_module, "get_database", lambda: fake_db)

    import anyio

    async def run_failure_audit() -> None:
        await record_actor_failure(
            actor_type="recipient",
            actor_id="recipient_123",
            owner_user_id="owner_a",
            auth_method="signed_unlock_token",
            action="unlock",
            route="/api/recipient/unlock",
            request_id="req_denied",
            reason="wrong action private phrase should not be copied",
            payload={"message": "private body", "secretPassphrase": "family phrase"},
        )

    anyio.run(run_failure_audit)

    audit_doc = fake_db["audit_logs"].documents[-1]
    assert audit_doc["result"] == "denied"
    assert audit_doc["actorType"] == "recipient"
    assert audit_doc["userId"] == "owner_a"
    assert audit_doc["requestId"] == "req_denied"
    assert "message" in audit_doc["payloadSummary"]["sensitiveFieldNames"]
    assert "secretPassphrase" in audit_doc["payloadSummary"]["sensitiveFieldNames"]
    serialized = str(audit_doc)
    assert "private body" not in serialized
    assert "family phrase" not in serialized


def test_audit_summary_records_shape_not_sensitive_values():
    payload = _sensitive_snapshot_payload()

    summary = summarize_payload(payload)

    assert summary["listCounts"]["contacts"] == 1
    assert summary["listCounts"]["assets"] == 1
    assert summary["listCounts"]["wishes"] == 1
    assert "secretPassphrase" in summary["fieldNames"]
    assert "accessDetails" in summary["sensitiveFieldNames"]
    assert "message" in summary["sensitiveFieldNames"]
    serialized = str(summary)
    assert "family phrase" not in serialized
    assert "vault code 1234" not in serialized
    assert "private wish message" not in serialized


def test_journal_sensitive_fields_are_shape_only():
    canary = "RAW_TRANSCRIPT_CANARY private transcript"
    object_path = "owners/owner_a/journal/tmp/audio.webm"
    payload = {
        "journalEntryId": "journal_1",
        "polishedDraft": "private polished draft",
        "displayLabel": "private highlighted label",
        "transcript": canary,
        "rawTranscript": canary,
        "pendingAudio": {
            "tempArtifactId": "tmp_private_audio",
            "audioObjectPath": object_path,
            "objectPath": object_path,
            "generation": "123",
            "gcsUri": "gs://stillhere-audio/owners/owner_a/journal/tmp/audio.webm",
        },
        "paragraphs": [{"text": "private polished draft"}],
        "annotations": [{"sourceExcerpt": "private source excerpt"}],
    }

    summary = summarize_payload(payload)

    assert "polishedDraft" in summary["sensitiveFieldNames"]
    assert "paragraphs" in summary["sensitiveFieldNames"]
    assert "displayLabel" in summary["sensitiveFieldNames"]
    assert "transcript" in summary["sensitiveFieldNames"]
    assert "rawTranscript" in summary["sensitiveFieldNames"]
    assert "pendingAudio" in summary["sensitiveFieldNames"]
    assert "tempArtifactId" in summary["sensitiveFieldNames"]
    assert "audioObjectPath" in summary["sensitiveFieldNames"]
    assert "objectPath" in summary["sensitiveFieldNames"]
    assert "generation" in summary["sensitiveFieldNames"]
    assert "gcsUri" in summary["sensitiveFieldNames"]
    assert "sourceExcerpt" in summary["sensitiveFieldNames"]
    assert "paragraphs" in summary["sensitiveFieldNames"]
    serialized = str(summary)
    assert "RAW_TRANSCRIPT_CANARY" not in serialized
    assert "owners/owner_a" not in serialized
    assert "tmp_private_audio" not in serialized
    assert "gs://stillhere-audio" not in serialized
    assert "private polished draft" not in serialized
    assert "private highlighted label" not in serialized
    assert "private source excerpt" not in serialized


def test_build_audit_event_hashes_actor_id_and_bounds_reason():
    actor = ActorContext(
        actor_type="owner",
        actor_id="owner_a",
        owner_user_id="owner_a",
        auth_method="firebase_id_token",
        claims={"uid": "owner_a"},
    )

    event = build_audit_event(
        actor=actor,
        action="snapshot.save",
        route="/api/onboarding/snapshot",
        result="success",
        request_id="req_hash",
        payload={"secretPassphrase": "family phrase"},
        reason="x" * 300,
    )

    assert event["actorIdHash"].startswith("sha256:")
    assert event["actorIdHash"] != "owner_a"
    assert len(event["reason"]) == 160
    assert "family phrase" not in str(event)
