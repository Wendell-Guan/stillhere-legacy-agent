import pytest
from fastapi import HTTPException

from app.models.stillhere import (
    AgentProposalRecord,
    Asset,
    Contact,
    ProposalPayload,
    ProposalReviewRequest,
    Routine,
)
from app.services import agent_proposals
from app.services.actors import ActorContext


def _owner_actor(user_id: str = "owner_a") -> ActorContext:
    return ActorContext(
        actor_type="owner",
        actor_id=user_id,
        owner_user_id=user_id,
        auth_method="firebase_id_token",
        claims={"uid": user_id},
    )


def _contact_proposal(user_id: str = "owner_a", proposal_id: str = "proposal_contact") -> dict:
    return AgentProposalRecord(
        id=proposal_id,
        userId=user_id,
        source="demo_fixture",
        visibility="owner_private",
        proposalType="contact",
        title="Sibling helper",
        reviewPayload=ProposalPayload(
            contact=Contact(
                id="contact_sibling",
                name="Sibling helper",
                relationship="Sibling",
                roles=["family_member"],
            )
        ),
    ).model_dump(mode="json")


def _asset_proposal(user_id: str = "owner_a", proposal_id: str = "proposal_asset") -> dict:
    return AgentProposalRecord(
        id=proposal_id,
        userId=user_id,
        source="demo_fixture",
        visibility="owner_private",
        proposalType="asset",
        title="House documents",
        reviewPayload=ProposalPayload(
            asset=Asset(
                id="asset_house",
                type="Real Estate",
                title="House documents",
                status="Needs review",
            )
        ),
    ).model_dump(mode="json")


def _routine_proposal(user_id: str = "owner_a", proposal_id: str = "proposal_routine") -> dict:
    return AgentProposalRecord(
        id=proposal_id,
        userId=user_id,
        source="demo_fixture",
        visibility="owner_private",
        proposalType="routine",
        title="Annual birthday check-in",
        reviewPayload=ProposalPayload(
            routine=Routine(
                id="routine_birthday",
                title="Annual birthday check-in",
                recipient="Child",
                frequency="Annual",
                dateRule="Owner-confirmed birthday date",
            )
        ),
    ).model_dump(mode="json")


@pytest.mark.asyncio
async def test_pending_proposal_list_includes_recoverable_validation_failures(fake_db, monkeypatch):
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    ignored = _contact_proposal("owner_a", "proposal_ignored")
    ignored["status"] = "ignored"
    failed = _contact_proposal("owner_a", "proposal_failed")
    failed["status"] = "validation_failed"
    failed["validationReason"] = agent_proposals.SAFE_VALIDATION_REASON
    fake_db["agent_proposals"].documents.extend(
        [
            _contact_proposal("owner_a", "proposal_owner_a"),
            _contact_proposal("owner_b", "proposal_owner_b"),
            ignored,
            failed,
        ]
    )

    proposals = await agent_proposals.list_pending_proposals("owner_a")

    assert [proposal.id for proposal in proposals] == ["proposal_owner_a", "proposal_failed"]
    assert proposals[1].validationReason == agent_proposals.SAFE_VALIDATION_REASON


@pytest.mark.asyncio
async def test_confirm_contact_writes_formal_setup_and_state_only_audit(fake_db, monkeypatch):
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["agent_proposals"].documents.append(_contact_proposal())

    response = await agent_proposals.review_agent_proposal(
        actor=_owner_actor(),
        proposal_id="proposal_contact",
        request=ProposalReviewRequest(action="confirm"),
        request_id="req_confirm",
    )

    assert response.ok is True
    assert response.status == "confirmed"
    assert fake_db["contacts"].documents[0]["userId"] == "owner_a"
    assert fake_db["contacts"].documents[0]["id"] == "contact_sibling"
    actions = [doc["action"] for doc in fake_db["audit_logs"].documents]
    assert "agent.proposal.confirmed" in actions
    assert "agent.proposal.setup_written" in actions
    serialized = str(fake_db["audit_logs"].documents)
    assert "Sibling helper" not in serialized
    assert "raw transcript" not in serialized.lower()
    assert "password" not in serialized.lower()


@pytest.mark.asyncio
async def test_ignore_proposal_writes_no_formal_setup(fake_db, monkeypatch):
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["agent_proposals"].documents.append(_contact_proposal())

    response = await agent_proposals.review_agent_proposal(
        actor=_owner_actor(),
        proposal_id="proposal_contact",
        request=ProposalReviewRequest(action="ignore"),
        request_id="req_ignore",
    )

    assert response.status == "ignored"
    assert fake_db["contacts"].documents == []
    assert fake_db["agent_proposals"].documents[0]["status"] == "ignored"


@pytest.mark.asyncio
async def test_edit_confirm_writes_edited_payload(fake_db, monkeypatch):
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["agent_proposals"].documents.append(_contact_proposal())
    edited = ProposalPayload(
        contact=Contact(
            id="contact_sibling_edited",
            name="Edited sibling helper",
            relationship="Sibling",
            roles=["emergency_contact"],
        )
    )

    response = await agent_proposals.review_agent_proposal(
        actor=_owner_actor(),
        proposal_id="proposal_contact",
        request=ProposalReviewRequest(action="edit_confirm", editedPayload=edited),
        request_id="req_edit",
    )

    assert response.status == "edit_confirmed"
    assert fake_db["contacts"].documents[0]["id"] == "contact_sibling_edited"
    assert fake_db["contacts"].documents[0]["name"] == "Edited sibling helper"


@pytest.mark.asyncio
async def test_confirm_asset_and_routine_write_formal_setup(fake_db, monkeypatch):
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["agent_proposals"].documents.extend([_asset_proposal(), _routine_proposal()])

    asset_response = await agent_proposals.review_agent_proposal(
        actor=_owner_actor(),
        proposal_id="proposal_asset",
        request=ProposalReviewRequest(action="confirm"),
        request_id="req_asset",
    )
    routine_response = await agent_proposals.review_agent_proposal(
        actor=_owner_actor(),
        proposal_id="proposal_routine",
        request=ProposalReviewRequest(action="confirm"),
        request_id="req_routine",
    )

    assert asset_response.setupCollection == "assets"
    assert routine_response.setupCollection == "routines"
    assert fake_db["assets"].documents[0]["id"] == "asset_house"
    assert fake_db["routines"].documents[0]["id"] == "routine_birthday"


@pytest.mark.asyncio
async def test_duplicate_warning_does_not_auto_merge(fake_db, monkeypatch):
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["contacts"].documents.append(
        {
            "userId": "owner_a",
            "id": "existing_contact",
            "name": "Sibling helper",
            "relationship": "Sibling",
            "roles": ["family_member"],
        }
    )
    fake_db["agent_proposals"].documents.append(_contact_proposal())

    response = await agent_proposals.review_agent_proposal(
        actor=_owner_actor(),
        proposal_id="proposal_contact",
        request=ProposalReviewRequest(action="confirm"),
        request_id="req_duplicate",
    )

    assert response.warnings == ["Similar contact setup already exists."]
    assert {doc["id"] for doc in fake_db["contacts"].documents} == {
        "existing_contact",
        "contact_sibling",
    }


@pytest.mark.asyncio
async def test_owner_b_cannot_review_owner_a_proposal(fake_db, monkeypatch):
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["agent_proposals"].documents.append(_contact_proposal("owner_a", "proposal_owner_a"))

    with pytest.raises(HTTPException) as exc:
        await agent_proposals.review_agent_proposal(
            actor=_owner_actor("owner_b"),
            proposal_id="proposal_owner_a",
            request=ProposalReviewRequest(action="confirm"),
            request_id="req_cross_owner",
        )

    assert exc.value.status_code == 404
    assert fake_db["contacts"].documents == []


@pytest.mark.asyncio
async def test_invalid_payload_sets_validation_failed_and_writes_no_setup(fake_db, monkeypatch):
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    proposal = _contact_proposal()
    proposal["reviewPayload"] = {"routine": Routine(id="routine_wrong", title="Wrong").model_dump(mode="json")}
    fake_db["agent_proposals"].documents.append(proposal)

    response = await agent_proposals.review_agent_proposal(
        actor=_owner_actor(),
        proposal_id="proposal_contact",
        request=ProposalReviewRequest(action="confirm"),
        request_id="req_invalid",
    )

    assert response.ok is False
    assert response.status == "validation_failed"
    assert response.warnings == [agent_proposals.SAFE_VALIDATION_REASON]
    assert response.proposal is not None
    assert response.proposal.validationReason == agent_proposals.SAFE_VALIDATION_REASON
    assert (
        fake_db["agent_proposals"].documents[0]["validationReason"]
        == agent_proposals.SAFE_VALIDATION_REASON
    )
    assert fake_db["contacts"].documents == []


@pytest.mark.asyncio
async def test_validation_failed_proposal_can_be_edited_and_confirmed(fake_db, monkeypatch):
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    proposal = _contact_proposal()
    proposal["status"] = "validation_failed"
    proposal["validationReason"] = agent_proposals.SAFE_VALIDATION_REASON
    proposal["reviewPayload"] = {
        "routine": Routine(id="routine_wrong", title="Wrong").model_dump(mode="json")
    }
    fake_db["agent_proposals"].documents.append(proposal)

    response = await agent_proposals.review_agent_proposal(
        actor=_owner_actor(),
        proposal_id="proposal_contact",
        request=ProposalReviewRequest(
            action="edit_confirm",
            editedPayload=ProposalPayload(
                contact=Contact(
                    id="contact_fixed",
                    name="Fixed contact",
                    relationship="Sibling",
                )
            ),
        ),
        request_id="req_retry",
    )

    assert response.ok is True
    assert response.status == "edit_confirmed"
    assert response.proposal is not None
    assert response.proposal.validationReason is None
    assert "validationReason" not in fake_db["agent_proposals"].documents[0]
    assert fake_db["contacts"].documents[0]["id"] == "contact_fixed"
