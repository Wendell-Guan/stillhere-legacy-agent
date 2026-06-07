import pytest


PROTECTED_REQUESTS = [
    ("GET", "/api/me/bootstrap", None),
    ("DELETE", "/api/me/account-data", None),
    (
        "PUT",
        "/api/onboarding/snapshot",
        {
            "contacts": [],
            "assets": [],
            "bills": [],
            "digitalAccounts": [],
            "wishes": [],
            "routines": [],
            "settings": {},
        },
    ),
    ("POST", "/api/check-ins", {"mood": "calm", "note": "auth test"}),
    ("POST", "/api/agent/readiness-report", None),
]


@pytest.mark.parametrize(("method", "path", "json_body"), PROTECTED_REQUESTS)
def test_protected_routes_reject_missing_bearer_token(client, fake_db, method, path, json_body):
    response = client.request(method, path, json=json_body)

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert "demo_user" not in response.text
    assert not fake_db["users"].operations


def test_invalid_firebase_token_is_rejected(client, monkeypatch):
    from app.core import auth as auth_module
    from app.core.config import get_settings

    monkeypatch.setenv("FIREBASE_PROJECT_ID", "stillhere-test")
    get_settings.cache_clear()
    monkeypatch.setattr(auth_module, "initialize_firebase", lambda: None)

    def raise_invalid_token(token: str) -> dict:
        raise ValueError("expired")

    monkeypatch.setattr(auth_module.auth, "verify_id_token", raise_invalid_token)

    response = client.get(
        "/api/me/bootstrap",
        headers={"Authorization": "Bearer expired-token"},
    )

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert "expired" not in response.text
    assert "demo_user" not in response.text


def test_valid_firebase_token_allows_protected_bootstrap(client, monkeypatch):
    from app.core import auth as auth_module
    from app.core.config import get_settings

    monkeypatch.setenv("FIREBASE_PROJECT_ID", "stillhere-test")
    get_settings.cache_clear()
    monkeypatch.setattr(auth_module, "initialize_firebase", lambda: None)
    monkeypatch.setattr(
        auth_module.auth,
        "verify_id_token",
        lambda token: {
            "uid": "firebase_user_123",
            "email": "owner@example.com",
            "name": "Owner",
        },
    )

    response = client.get(
        "/api/me/bootstrap",
        headers={"Authorization": "Bearer valid-token"},
    )

    assert response.status_code == 200
    assert response.json()["contacts"] == []
    assert "demo_user" not in response.text


def test_missing_firebase_config_fails_closed(client, fake_db):
    response = client.get(
        "/api/me/bootstrap",
        headers={"Authorization": "Bearer any-token"},
    )

    assert response.status_code == 401
    assert "Firebase authentication is not configured" in response.text
    assert "demo_user" not in response.text
    assert not fake_db["users"].operations


def test_health_remains_public(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"ok": True, "database": "not_configured"}
