from app.models.stillhere import Contact, StillHereSnapshot
from app.services.agent import OnboardingTurnResult, _merge_into_snapshot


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
