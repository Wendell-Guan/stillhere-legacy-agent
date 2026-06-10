import httpx
import pytest

from app.models.stillhere import Contact, StillHereSnapshot
from app.services.agent import OnboardingTurnResult, _merge_into_snapshot


class _FakeGeminiResponse:
    def __init__(
        self,
        status_code: int,
        payload: dict | None = None,
        text: str = "provider unavailable",
    ) -> None:
        self.status_code = status_code
        self._payload = payload or {}
        self.text = text
        self.request = httpx.Request("POST", "https://example.test/generateContent")

    def raise_for_status(self) -> None:
        if self.status_code >= 400:
            raise httpx.HTTPStatusError(
                "provider error",
                request=self.request,
                response=self,
            )

    def json(self) -> dict:
        return self._payload


class _FakeAsyncClient:
    responses: list[_FakeGeminiResponse] = []
    post_count = 0

    def __init__(self, *args, **kwargs) -> None:
        pass

    async def __aenter__(self) -> "_FakeAsyncClient":
        return self

    async def __aexit__(self, *args) -> None:
        return None

    async def post(self, *args, **kwargs) -> _FakeGeminiResponse:
        type(self).post_count += 1
        item = type(self).responses.pop(0)
        if isinstance(item, Exception):
            raise item
        return item


def _successful_capture_response(reply: str) -> _FakeGeminiResponse:
    return _FakeGeminiResponse(
        200,
        {
            "candidates": [
                {
                    "content": {
                        "parts": [
                            {
                                "functionCall": {
                                    "name": "capture",
                                    "args": {
                                        "say": reply,
                                        "contacts": [],
                                        "assets": [],
                                        "digitalAccounts": [],
                                        "bills": [],
                                        "wishes": [],
                                    },
                                }
                            }
                        ]
                    }
                }
            ]
        },
    )


def test_contact_followup_phone_merges_into_existing_contact():
    snapshot = StillHereSnapshot(
        contacts=[
            Contact(
                id="contact_james",
                name="James",
                relationship="son",
                roles=["family_member"],
            )
        ]
    )

    result = _merge_into_snapshot(snapshot, {"contacts": [{"phone": "1,2,3,4,5,6,7,8,9,0."}]})

    assert result.added == {}
    assert result.changed == {"contacts": 1}
    assert len(snapshot.contacts) == 1
    assert snapshot.contacts[0].phone == "1,2,3,4,5,6,7,8,9,0."


def test_same_named_contact_merges_new_detail_without_duplicate():
    snapshot = StillHereSnapshot(
        contacts=[
            Contact(
                id="contact_james",
                name="James",
                relationship="son",
                roles=["family_member"],
            )
        ]
    )

    result = _merge_into_snapshot(
        snapshot,
        {
            "contacts": [
                {
                    "name": "James",
                    "relationship": "son",
                    "phone": "1234567890",
                    "role": "legacy_recipient",
                }
            ]
        },
    )

    assert result.added == {}
    assert result.changed == {"contacts": 1}
    assert len(snapshot.contacts) == 1
    assert snapshot.contacts[0].phone == "1234567890"
    assert snapshot.contacts[0].roles == ["family_member", "legacy_recipient"]


def test_different_named_contact_is_added():
    snapshot = StillHereSnapshot(
        contacts=[
            Contact(
                id="contact_james",
                name="James",
                relationship="son",
                roles=["family_member"],
            )
        ]
    )

    result = _merge_into_snapshot(
        snapshot,
        {"contacts": [{"name": "Anna", "relationship": "sister"}]},
    )

    assert result.added == {"contacts": 1}
    assert result.changed == {}
    assert [contact.name for contact in snapshot.contacts] == ["James", "Anna"]


def test_generic_family_transition_does_not_create_phantom_contact():
    snapshot = StillHereSnapshot(
        contacts=[
            Contact(
                id="contact_james",
                name="James",
                relationship="son",
                roles=["family_member"],
            )
        ]
    )

    result = _merge_into_snapshot(
        snapshot,
        {
            "contacts": [
                {"name": "they", "relationship": "family", "role": "family"},
                {"name": "", "relationship": "family", "role": "family_member"},
            ]
        },
    )

    assert result.added == {}
    assert result.changed == {}
    assert len(snapshot.contacts) == 1
    assert snapshot.contacts[0].name == "James"


def test_capture_sanitizes_model_enum_drift_during_topic_transition():
    snapshot = StillHereSnapshot()

    result = _merge_into_snapshot(
        snapshot,
        {
            "assets": [
                {
                    "type": "Insurance",
                    "title": "Insurance papers",
                    "documentsLocation": "Safe",
                },
                {
                    "type": "Document",
                    "title": "Will",
                    "documentsLocation": "Desk drawer",
                },
            ],
            "digitalAccounts": [
                {
                    "serviceName": "Google",
                    "recoveryInstructions": "Recovery clue only",
                    "sensitivityLevel": "Sensitive",
                }
            ],
            "bills": [
                {
                    "serviceName": "Phone bill",
                    "notes": "Review later",
                    "status": "review later",
                }
            ],
        },
    )

    assert result.added == {"assets": 2, "digitalAccounts": 1, "bills": 1}
    assert [asset.type for asset in snapshot.assets] == ["Other", "Other"]
    assert snapshot.digitalAccounts[0].sensitivityLevel == "High"
    assert snapshot.bills[0].status == "Review later"


def test_capture_skips_invalid_item_without_crashing_turn(monkeypatch):
    """An item the coercion layer cannot rescue is dropped, not raised as a 500."""
    from app.services import agent as agent_module

    real_asset = agent_module.Asset

    def flaky_asset(**kwargs):
        if kwargs.get("title") == "boom":
            # Simulate residual Gemini drift slipping past enum coercion.
            real_asset(type="TOTALLY_INVALID")
        return real_asset(**kwargs)

    monkeypatch.setattr(agent_module, "Asset", flaky_asset)

    snapshot = StillHereSnapshot()
    result = _merge_into_snapshot(
        snapshot,
        {
            "assets": [
                {"type": "Other", "title": "boom"},
                {"type": "Other", "title": "keep me"},
            ]
        },
    )

    assert result.added == {"assets": 1}
    assert [asset.title for asset in snapshot.assets] == ["keep me"]


@pytest.mark.asyncio
async def test_onboarding_turn_retries_retryable_provider_error_then_succeeds(monkeypatch):
    from app.services import agent as agent_module

    monkeypatch.setattr(agent_module, "GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(agent_module, "_GEMINI_RETRY_BACKOFF_SECONDS", 0)
    monkeypatch.setattr(agent_module.httpx, "AsyncClient", _FakeAsyncClient)
    _FakeAsyncClient.post_count = 0
    _FakeAsyncClient.responses = [
        _FakeGeminiResponse(503),
        _successful_capture_response("Recovered after a retry."),
    ]

    result = await agent_module.run_onboarding_turn(
        [{"role": "user", "text": "My son James"}],
        StillHereSnapshot(),
    )

    assert _FakeAsyncClient.post_count == 2
    assert result.reply == "Recovered after a retry."
    assert result.added == {}
    assert result.changed == {}


@pytest.mark.asyncio
async def test_onboarding_turn_retries_read_timeout_then_succeeds(monkeypatch):
    from app.services import agent as agent_module

    monkeypatch.setattr(agent_module, "GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(agent_module, "_GEMINI_RETRY_BACKOFF_SECONDS", 0)
    monkeypatch.setattr(agent_module.httpx, "AsyncClient", _FakeAsyncClient)
    _FakeAsyncClient.post_count = 0
    _FakeAsyncClient.responses = [
        httpx.ReadTimeout("timeout", request=httpx.Request("POST", "https://example.test")),
        _successful_capture_response("Recovered after a timeout."),
    ]

    result = await agent_module.run_onboarding_turn(
        [{"role": "user", "text": "My son James"}],
        StillHereSnapshot(),
    )

    assert _FakeAsyncClient.post_count == 2
    assert result.reply == "Recovered after a timeout."


@pytest.mark.asyncio
async def test_onboarding_turn_falls_back_after_retryable_provider_failure(monkeypatch):
    from app.api import unlock as unlock_module
    from app.services import agent as agent_module

    monkeypatch.setattr(agent_module, "GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(agent_module, "_GEMINI_RETRY_BACKOFF_SECONDS", 0)
    monkeypatch.setattr(agent_module.httpx, "AsyncClient", _FakeAsyncClient)
    # Stub ADC so the Vertex fallback is exercised deterministically regardless of
    # whether the environment has Application Default Credentials. Without this the
    # test passes in no-ADC CI (token fetch raises before any POST → 2 posts) but
    # fails on a developer machine with ADC (token succeeds → Vertex POSTs → 3 posts).
    monkeypatch.setattr(unlock_module, "_get_adc_token_sync", lambda: "fake-adc-token")
    _FakeAsyncClient.post_count = 0
    # 2 AI Studio attempts (retryable) exhaust retries, then 1 Vertex fallback POST
    # also fails → deterministic fallback.
    _FakeAsyncClient.responses = [
        _FakeGeminiResponse(502),
        _FakeGeminiResponse(503),
        _FakeGeminiResponse(500),
    ]
    snapshot = StillHereSnapshot(
        contacts=[
            Contact(
                id="contact_james",
                name="James",
                relationship="son",
                roles=["family_member"],
            )
        ]
    )

    result = await agent_module.run_onboarding_turn(
        [{"role": "user", "text": "No, they are all my family"}],
        snapshot,
    )

    assert _FakeAsyncClient.post_count == 3
    assert "important people saved" in result.reply
    assert "important documents" in result.reply
    assert result.added == {}
    assert result.changed == {}
    assert result.ready_to_review is False


def test_onboarding_turn_persists_changed_snapshot(client, fake_db, firebase_tokens, monkeypatch):
    from app.api import routes

    firebase_tokens["valid-token"] = {"uid": "owner_a"}
    fake_db["contacts"].documents.append(
        {
            "userId": "owner_a",
            "id": "contact_james",
            "name": "James",
            "relationship": "son",
            "note": "",
            "phone": "",
            "email": "",
            "whatsapp": "",
            "roles": ["family_member"],
            "verified": False,
        }
    )

    async def fake_run_onboarding_turn(history, snapshot):
        snapshot.contacts[0].phone = "1234567890"
        return OnboardingTurnResult(
            reply="I've saved James's phone number.",
            added={},
            changed={"contacts": 1},
            ready_to_review=False,
        )

    monkeypatch.setattr(routes, "run_onboarding_turn", fake_run_onboarding_turn)

    response = client.post(
        "/api/agent/onboarding-turn",
        headers={"Authorization": "Bearer valid-token"},
        json={"messages": [{"role": "user", "text": "His number is 1234567890"}]},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["readyToReview"] is False
    assert body["snapshot"]["contacts"][0]["phone"] == "1234567890"
    assert len(fake_db["contacts"].documents) == 1
