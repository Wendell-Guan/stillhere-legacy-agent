from datetime import datetime, timedelta, timezone


def _blank_snapshot() -> dict:
    return {
        "contacts": [],
        "assets": [],
        "bills": [],
        "digitalAccounts": [],
        "wishes": [],
        "routines": [],
        "settings": {},
    }


def test_owner_bootstrap_reads_only_token_subject(client, fake_db, firebase_tokens):
    firebase_tokens["owner-a-token"] = {
        "uid": "owner_a",
        "email": "a@example.com",
        "name": "Owner A",
    }
    fake_db["contacts"].documents.append(
        {
            "userId": "owner_b",
            "id": "contact_b",
            "name": "Owner B Contact",
            "relationship": "Sibling",
            "roles": ["family_member"],
        }
    )
    fake_db["profile_settings"].documents.append(
        {
            "userId": "owner_b",
            "secretPassphrase": "owner-b-secret",
            "agentPersonaMode": "first",
            "language": "English (US)",
            "dailyReminderEnabled": True,
            "checkInFrequencyDays": 1,
            "emergencyVerifyAfterDays": 7,
            "billingApiQuotaStatus": "Active",
            "voiceCloneConsent": False,
        }
    )

    response = client.get(
        "/api/me/bootstrap",
        headers={"Authorization": "Bearer owner-a-token"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["contacts"] == []
    assert body["settings"]["secretPassphrase"] == ""
    assert "Owner B Contact" not in response.text
    assert "owner-b-secret" not in response.text
    assert fake_db["contacts"].operations[-1] == ("find", {"userId": "owner_a"})


def test_new_owner_bootstrap_returns_blank_snapshot_with_safe_settings(
    client,
    firebase_tokens,
):
    firebase_tokens["new-owner-token"] = {
        "uid": "new_owner",
        "email": "new@example.com",
        "name": "New Owner",
    }

    response = client.get(
        "/api/me/bootstrap",
        headers={"Authorization": "Bearer new-owner-token"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["contacts"] == []
    assert body["assets"] == []
    assert body["bills"] == []
    assert body["digitalAccounts"] == []
    assert body["wishes"] == []
    assert body["routines"] == []
    assert body["settings"]["secretPassphrase"] == ""
    assert "demo" not in response.text.lower()
    assert "red fox" not in response.text.lower()


def test_owner_snapshot_save_ignores_client_user_id_and_preserves_other_owner(
    client,
    fake_db,
    firebase_tokens,
):
    firebase_tokens["owner-a-token"] = {
        "uid": "owner_a",
        "email": "a@example.com",
        "name": "Owner A",
    }
    fake_db["contacts"].documents.append(
        {
            "userId": "owner_b",
            "id": "shared_contact",
            "name": "Owner B Contact",
            "relationship": "Sibling",
            "roles": ["family_member"],
        }
    )
    payload = _blank_snapshot()
    payload["userId"] = "owner_b"
    payload["contacts"] = [
        {
            "id": "shared_contact",
            "name": "Owner A Contact",
            "relationship": "Friend",
            "roles": ["emergency_contact"],
        }
    ]

    response = client.put(
        "/api/onboarding/snapshot",
        json=payload,
        headers={"Authorization": "Bearer owner-a-token"},
    )

    assert response.status_code == 200
    assert response.json()["userId"] == "owner_a"
    owner_b_docs = [doc for doc in fake_db["contacts"].documents if doc["userId"] == "owner_b"]
    owner_a_docs = [doc for doc in fake_db["contacts"].documents if doc["userId"] == "owner_a"]
    assert owner_b_docs == [
        {
            "userId": "owner_b",
            "id": "shared_contact",
            "name": "Owner B Contact",
            "relationship": "Sibling",
            "roles": ["family_member"],
        }
    ]
    assert owner_a_docs[0]["name"] == "Owner A Contact"
    delete_ops = [op for op in fake_db["contacts"].operations if op[0] == "delete_many"]
    assert delete_ops[-1][1]["userId"] == "owner_a"


def test_owner_check_in_uses_token_subject_not_body_user_id(client, fake_db, firebase_tokens):
    firebase_tokens["owner-a-token"] = {
        "uid": "owner_a",
        "email": "a@example.com",
        "name": "Owner A",
    }

    response = client.post(
        "/api/check-ins",
        json={"mood": "calm", "note": "scoped", "userId": "owner_b"},
        headers={"Authorization": "Bearer owner-a-token"},
    )

    assert response.status_code == 200
    assert fake_db["checkins"].documents[0]["userId"] == "owner_a"
    assert fake_db["users"].operations[-1][1]["query"] == {"_id": "owner_a"}


def test_readiness_report_uses_token_subject(client, fake_db, firebase_tokens):
    firebase_tokens["owner-a-token"] = {
        "uid": "owner_a",
        "email": "a@example.com",
        "name": "Owner A",
    }
    fake_db["contacts"].documents.append(
        {
            "userId": "owner_b",
            "id": "contact_b",
            "name": "Owner B Contact",
            "relationship": "Sibling",
            "roles": ["legacy_recipient"],
        }
    )

    response = client.post(
        "/api/agent/readiness-report",
        headers={"Authorization": "Bearer owner-a-token"},
    )

    assert response.status_code == 200
    assert response.json()["userId"] == "owner_a"
    assert fake_db["agent_runs"].documents[0]["userId"] == "owner_a"


def test_four_actor_classes_have_scoped_permission_paths(monkeypatch):
    from app.core.config import get_settings
    from app.services.actors import (
        ActorContext,
        create_scoped_actor_token,
        resolve_scoped_actor_token,
        resolve_service_job_secret,
    )

    monkeypatch.setenv("ACTOR_TOKEN_SECRET", "test-actor-secret")
    monkeypatch.setenv("SERVICE_JOB_SECRET", "test-service-secret")
    get_settings.cache_clear()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)

    contact_token = create_scoped_actor_token(
        actor_type="emergency_contact",
        actor_id="contact_123",
        owner_user_id="owner_a",
        action="verify-contact",
        expires_at=expires_at,
    )
    recipient_token = create_scoped_actor_token(
        actor_type="recipient",
        actor_id="recipient_123",
        owner_user_id="owner_a",
        action="unlock",
        expires_at=expires_at,
    )

    owner_actor = ActorContext(
        actor_type="owner",
        actor_id="owner_a",
        owner_user_id="owner_a",
        auth_method="firebase_id_token",
        claims={"uid": "owner_a"},
    )
    emergency_actor = resolve_scoped_actor_token(
        contact_token,
        expected_actor_type="emergency_contact",
        expected_action="verify-contact",
    )
    recipient_actor = resolve_scoped_actor_token(
        recipient_token,
        expected_actor_type="recipient",
        expected_action="unlock",
    )
    service_actor = resolve_service_job_secret("test-service-secret")

    assert owner_actor.actor_type == "owner"
    assert emergency_actor.owner_user_id == "owner_a"
    assert recipient_actor.actor_type == "recipient"
    assert service_actor.actor_type == "service_job"


def test_scoped_actor_tokens_deny_wrong_action_and_missing_service_secret(monkeypatch):
    from app.core.config import get_settings
    from app.services.actors import (
        create_scoped_actor_token,
        resolve_scoped_actor_token,
        resolve_service_job_secret,
    )

    monkeypatch.setenv("ACTOR_TOKEN_SECRET", "test-actor-secret")
    monkeypatch.delenv("SERVICE_JOB_SECRET", raising=False)
    get_settings.cache_clear()
    token = create_scoped_actor_token(
        actor_type="recipient",
        actor_id="recipient_123",
        owner_user_id="owner_a",
        action="unlock",
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=5),
    )

    try:
        resolve_scoped_actor_token(
            token,
            expected_actor_type="recipient",
            expected_action="verify-contact",
        )
    except PermissionError as exc:
        assert "not permitted" in str(exc)
    else:
        raise AssertionError("wrong scoped token action should be denied")

    try:
        resolve_service_job_secret("test-service-secret")
    except PermissionError as exc:
        assert "not configured" in str(exc)
    else:
        raise AssertionError("service actor should be denied without configured credential")
