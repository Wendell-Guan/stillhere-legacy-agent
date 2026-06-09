from datetime import datetime, timezone

import pytest
from fastapi import HTTPException

from app.models.stillhere import (
    Asset,
    Contact,
    JournalAnnotation,
    JournalEntryRecord,
    JournalParagraph,
    JournalSaveRequest,
    JournalSourceMetadata,
    JournalTextRange,
    ProposalReviewRequest,
)
from app.services import agent_proposals, journal_store
from app.services.actors import ActorContext
from app.services.journal_ai.schemas import (
    JournalAiAnnotationDraft,
    JournalAiParagraph,
    JournalAiRoutineProposalDraft,
    JournalAiSetupProposalDraft,
    JournalAiSpan,
    JournalProcessingResult,
)
from app.services.journal_processing import JournalAiDraftProcessor
from app.services.voice.storage import FakeAudioStorage


class FakeAiProcessor:
    async def process_transient_transcript(self, *, owner_id, processing_id, transient_transcript, owner_context):
        _ = owner_id, processing_id, transient_transcript, owner_context
        text = "Keep the house documents organized. Call Taylor every birthday."
        return JournalProcessingResult(
            title="House and birthday plan",
            paragraphs=[JournalAiParagraph(id="p1", text=text)],
            annotations=[
                JournalAiAnnotationDraft(
                    id="ann_asset",
                    type="asset",
                    label="house documents",
                    range=JournalAiSpan(paragraphId="p1", start=9, end=24, quote="house documents"),
                    proposalTempId="proposal_asset",
                ),
                JournalAiAnnotationDraft(
                    id="ann_routine",
                    type="routine",
                    label="birthday call",
                    range=JournalAiSpan(paragraphId="p1", start=36, end=62, quote="Call Taylor every birthday"),
                    proposalTempId="proposal_routine",
                ),
            ],
            proposalDrafts=[
                JournalAiSetupProposalDraft(
                    tempId="proposal_asset",
                    kind="asset",
                    title="House documents",
                    annotationId="ann_asset",
                    asset=Asset(
                        id="asset_house_documents",
                        type="Real Estate",
                        title="House documents",
                        status="Needs review",
                    ),
                ),
                JournalAiSetupProposalDraft(
                    tempId="proposal_routine",
                    kind="routine",
                    title="Annual birthday call",
                    annotationId="ann_routine",
                    routine=JournalAiRoutineProposalDraft(
                        title="Annual birthday call",
                        recipient="Taylor",
                        recipientContactId="contact_taylor",
                        frequency="Annual",
                        dateRule="Taylor's birthday",
                        channel="Voice Call",
                        actionMessage="Tell Taylor I am proud of them.",
                        useVoiceClone=False,
                        status="Draft",
                    ),
                ),
            ],
        )


def _owner_actor(user_id: str = "owner_a") -> ActorContext:
    return ActorContext(
        actor_type="owner",
        actor_id=user_id,
        owner_user_id=user_id,
        auth_method="firebase_id_token",
        claims={"uid": user_id},
    )


def _source() -> JournalSourceMetadata:
    return JournalSourceMetadata(
        sttProvider="fake-stt",
        sttModel="fake",
        processingModel="fake-ai",
        promptVersion="phase04.test",
        redactionPolicyVersion="redaction.v1",
    )


def _proposal_doc(
    *,
    proposal_id: str,
    user_id: str = "owner_a",
    proposal_type: str = "asset",
    review_payload: dict | None = None,
    now: datetime | None = None,
) -> dict:
    now = now or datetime.now(timezone.utc)
    return {
        "id": proposal_id,
        "userId": user_id,
        "source": "voice_journal",
        "visibility": "owner_private",
        "proposalType": proposal_type,
        "title": "Generated setup",
        "reviewPayload": review_payload
        or {"asset": {"id": "asset_generated", "title": "House", "type": "Real Estate"}},
        "confidence": 0.8,
        "similarityHints": [],
        "redactionNotes": [],
        "status": "pending",
        "schemaVersion": "agent_proposal.v1",
        "redactionPolicyVersion": "redaction.v1",
        "createdAt": now,
        "updatedAt": now,
        "sourceRecordId": "journal_1",
        "sourceAnnotationId": "ann_asset",
    }


def _journal_doc_with_proposals(proposal_ids: list[str], *, status: str = "review_ready") -> dict:
    now = datetime.now(timezone.utc)
    return JournalEntryRecord(
        id="journal_1",
        userId="owner_a",
        status=status,
        title="Proposal bearing note",
        paragraphs=[JournalParagraph(id="p1", text="A polished note.")],
        annotations=[],
        source=_source(),
        proposalIds=proposal_ids,
        createdAt=now,
        updatedAt=now,
    ).model_dump(mode="json")


@pytest.mark.asyncio
async def test_journal_ai_draft_creates_source_linked_agent_proposals(fake_db, monkeypatch):
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    processor = JournalAiDraftProcessor(FakeAiProcessor())

    draft = await processor.process_transient_transcript(
        owner_id="owner_a",
        processing_id="journal_1",
        transient_transcript="owner said a supported but transient transcript",
        owner_context={},
    )

    proposals = fake_db["agent_proposals"].documents
    assert len(proposals) == 2
    assert {proposal["source"] for proposal in proposals} == {"voice_journal"}
    assert {proposal["sourceRecordId"] for proposal in proposals} == {"journal_1"}
    assert {proposal["sourceAnnotationId"] for proposal in proposals} == {"ann_asset", "ann_routine"}
    assert {annotation.proposalId for annotation in draft.annotations} == {
        proposals[0]["id"],
        proposals[1]["id"],
    }
    assert "transient transcript" not in str(proposals)


@pytest.mark.asyncio
async def test_proposal_review_updates_linked_journal_annotation(fake_db, monkeypatch):
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    processor = JournalAiDraftProcessor(FakeAiProcessor())
    draft = await processor.process_transient_transcript(
        owner_id="owner_a",
        processing_id="journal_1",
        transient_transcript="transient only",
        owner_context={},
    )
    now = datetime.now(timezone.utc)
    fake_db["journal_entries"].documents.append(
        JournalEntryRecord(
            id="journal_1",
            userId="owner_a",
            status="review_ready",
            title=draft.title,
            paragraphs=draft.paragraphs,
            annotations=draft.annotations,
            source=_source(),
            proposalIds=draft.proposalIds,
            createdAt=now,
            updatedAt=now,
        ).model_dump(mode="json")
    )
    routine_proposal = next(
        proposal for proposal in fake_db["agent_proposals"].documents if proposal["proposalType"] == "routine"
    )

    response = await agent_proposals.review_agent_proposal(
        actor=_owner_actor(),
        proposal_id=routine_proposal["id"],
        request=ProposalReviewRequest(action="confirm"),
        request_id="req_review",
    )

    assert response.status == "confirmed"
    assert fake_db["routines"].documents[0]["title"] == "Annual birthday call"
    assert fake_db["routines"].documents[0]["recipientContactId"] == "contact_taylor"
    updated_annotation = next(
        annotation
        for annotation in fake_db["journal_entries"].documents[0]["annotations"]
        if annotation["id"] == "ann_routine"
    )
    assert updated_annotation["status"] == "confirmed"
    assert updated_annotation["setupRecordId"] == "routine_proposal_routine"
    assert updated_annotation["targetRoute"] == "/profile/plan/routines"


@pytest.mark.asyncio
async def test_journal_save_gate_blocks_unresolved_proposals_and_allows_ignored(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    now = datetime.now(timezone.utc)
    fake_db["journal_entries"].documents.append(
        JournalEntryRecord(
            id="journal_1",
            userId="owner_a",
            status="review_ready",
            title="Proposal bearing note",
            paragraphs=[JournalParagraph(id="p1", text="A polished note.")],
            annotations=[
                JournalAnnotation(
                    id="ann_asset",
                    type="asset",
                    label="house",
                    range=JournalTextRange(paragraphId="p1", start=2, end=10),
                    proposalId="proposal_1",
                )
            ],
            source=_source(),
            proposalIds=["proposal_1"],
            createdAt=now,
            updatedAt=now,
        ).model_dump(mode="json")
    )
    fake_db["agent_proposals"].documents.append(
        {
            "id": "proposal_1",
            "userId": "owner_a",
            "source": "voice_journal",
            "visibility": "owner_private",
            "proposalType": "asset",
            "title": "House",
            "reviewPayload": {"asset": {"id": "asset_1", "title": "House", "type": "Real Estate"}},
            "confidence": 0.8,
            "similarityHints": [],
            "redactionNotes": [],
            "status": "pending",
            "schemaVersion": "agent_proposal.v1",
            "redactionPolicyVersion": "redaction.v1",
            "createdAt": now,
            "updatedAt": now,
            "sourceRecordId": "journal_1",
            "sourceAnnotationId": "ann_asset",
        }
    )

    saved = await journal_store.save_journal_entry(
        "owner_a",
        "journal_1",
        JournalSaveRequest(),
        audio_storage=FakeAudioStorage(),
    )

    assert saved.status == "saved"


@pytest.mark.asyncio
async def test_journal_save_still_blocks_entries_that_are_not_review_ready(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    now = datetime.now(timezone.utc)
    fake_db["journal_entries"].documents.append(
        JournalEntryRecord(
            id="journal_processing",
            userId="owner_a",
            status="processing",
            title="Processing note",
            paragraphs=[JournalParagraph(id="p1", text="A polished note.")],
            source=_source(),
            createdAt=now,
            updatedAt=now,
        ).model_dump(mode="json")
    )

    with pytest.raises(HTTPException) as exc:
        await journal_store.save_journal_entry(
            "owner_a",
            "journal_processing",
            JournalSaveRequest(),
            audio_storage=FakeAudioStorage(),
        )

    assert exc.value.status_code == 409
    assert exc.value.detail == "Journal entry is not ready to save."


@pytest.mark.asyncio
async def test_no_proposal_journal_entry_saves_directly(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    now = datetime.now(timezone.utc)
    fake_db["journal_entries"].documents.append(
        JournalEntryRecord(
            id="journal_no_proposals",
            userId="owner_a",
            status="review_ready",
            title="No proposal note",
            paragraphs=[JournalParagraph(id="p1", text="Just a personal reflection.")],
            source=_source(),
            createdAt=now,
            updatedAt=now,
        ).model_dump(mode="json")
    )

    saved = await journal_store.save_journal_entry(
        "owner_a",
        "journal_no_proposals",
        JournalSaveRequest(),
        audio_storage=FakeAudioStorage(),
    )

    assert saved.status == "saved"


@pytest.mark.asyncio
async def test_journal_save_add_decision_creates_setup_record(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["journal_entries"].documents.append(_journal_doc_with_proposals(["proposal_contact"]))
    fake_db["agent_proposals"].documents.append(
        _proposal_doc(
            proposal_id="proposal_contact",
            proposal_type="contact",
            review_payload={
                "contact": {
                    "id": "contact_taylor",
                    "name": "Taylor",
                    "relationship": "Sibling",
                }
            },
        )
    )

    saved = await journal_store.save_journal_entry(
        "owner_a",
        "journal_1",
        JournalSaveRequest(decisions=[{"proposalId": "proposal_contact", "action": "add"}]),
        audio_storage=FakeAudioStorage(),
    )

    assert saved.status == "saved"
    assert fake_db["contacts"].documents[0]["id"] == "contact_taylor"
    assert fake_db["contacts"].documents[0]["name"] == "Taylor"
    assert fake_db["agent_proposals"].documents[0]["status"] == "confirmed"


@pytest.mark.asyncio
async def test_journal_save_invalid_decision_marks_proposal_recoverable(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["journal_entries"].documents.append(_journal_doc_with_proposals(["proposal_contact"]))
    fake_db["agent_proposals"].documents.append(
        _proposal_doc(
            proposal_id="proposal_contact",
            proposal_type="contact",
            review_payload={"contact": {"id": "contact_taylor", "name": "Taylor"}},
        )
    )

    with pytest.raises(HTTPException) as exc:
        await journal_store.save_journal_entry(
            "owner_a",
            "journal_1",
            JournalSaveRequest(
                decisions=[
                    {
                        "proposalId": "proposal_contact",
                        "action": "add",
                        "editedPayload": {
                            "routine": {"id": "routine_wrong", "title": "Wrong"}
                        },
                    }
                ]
            ),
            audio_storage=FakeAudioStorage(),
        )

    assert exc.value.status_code == 409
    assert "Review the highlighted suggestion" in exc.value.detail
    assert fake_db["journal_entries"].documents[0]["status"] == "review_ready"
    assert fake_db["contacts"].documents == []
    proposal = fake_db["agent_proposals"].documents[0]
    assert proposal["status"] == "validation_failed"
    assert proposal["validationReason"] == agent_proposals.SAFE_VALIDATION_REASON

    saved = await journal_store.save_journal_entry(
        "owner_a",
        "journal_1",
        JournalSaveRequest(
            decisions=[
                {
                    "proposalId": "proposal_contact",
                    "action": "add",
                    "editedPayload": {
                        "contact": {
                            "id": "contact_taylor",
                            "name": "Taylor",
                            "relationship": "Sibling",
                        }
                    },
                }
            ]
        ),
        audio_storage=FakeAudioStorage(),
    )

    assert saved.status == "saved"
    assert fake_db["contacts"].documents[0]["id"] == "contact_taylor"
    assert fake_db["agent_proposals"].documents[0]["status"] == "edit_confirmed"
    assert "validationReason" not in fake_db["agent_proposals"].documents[0]


@pytest.mark.asyncio
async def test_journal_save_update_decision_modifies_existing_record(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["journal_entries"].documents.append(_journal_doc_with_proposals(["proposal_asset"]))
    fake_db["assets"].documents.append(
        {
            "userId": "owner_a",
            "id": "asset_existing",
            "title": "Old title",
            "type": "Real Estate",
            "address": "Old address",
        }
    )
    fake_db["agent_proposals"].documents.append(_proposal_doc(proposal_id="proposal_asset"))

    saved = await journal_store.save_journal_entry(
        "owner_a",
        "journal_1",
        JournalSaveRequest(
            decisions=[
                {
                    "proposalId": "proposal_asset",
                    "action": "update",
                    "targetRecordId": "asset_existing",
                    "editedPayload": {
                        "asset": {
                            "id": "asset_existing",
                            "title": "Updated house",
                            "type": "Real Estate",
                            "address": "Seattle",
                        }
                    },
                }
            ]
        ),
        audio_storage=FakeAudioStorage(),
    )

    assert saved.status == "saved"
    assert fake_db["assets"].documents[0]["title"] == "Updated house"
    assert fake_db["assets"].documents[0]["address"] == "Seattle"
    assert fake_db["agent_proposals"].documents[0]["status"] == "edit_confirmed"


@pytest.mark.asyncio
async def test_journal_save_update_missing_target_warns_and_adds(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["journal_entries"].documents.append(_journal_doc_with_proposals(["proposal_asset"]))
    fake_db["agent_proposals"].documents.append(_proposal_doc(proposal_id="proposal_asset"))

    saved, warnings = await journal_store.save_journal_entry(
        "owner_a",
        "journal_1",
        JournalSaveRequest(
            decisions=[
                {
                    "proposalId": "proposal_asset",
                    "action": "update",
                    "targetRecordId": "asset_missing",
                }
            ]
        ),
        audio_storage=FakeAudioStorage(),
        return_warnings=True,
    )

    assert saved.status == "saved"
    assert warnings == ["Target asset_missing was unavailable; added a new asset instead."]
    assert fake_db["assets"].documents[0]["id"] == "asset_generated"


@pytest.mark.asyncio
async def test_journal_save_ignore_decision_writes_no_setup_record(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["journal_entries"].documents.append(_journal_doc_with_proposals(["proposal_contact"]))
    fake_db["agent_proposals"].documents.append(
        _proposal_doc(
            proposal_id="proposal_contact",
            proposal_type="contact",
            review_payload={"contact": {"id": "contact_taylor", "name": "Taylor"}},
        )
    )

    saved = await journal_store.save_journal_entry(
        "owner_a",
        "journal_1",
        JournalSaveRequest(decisions=[{"proposalId": "proposal_contact", "action": "ignore"}]),
        audio_storage=FakeAudioStorage(),
    )

    assert saved.status == "saved"
    assert fake_db["agent_proposals"].documents[0]["status"] == "ignored"
    assert fake_db["contacts"].documents == []


@pytest.mark.asyncio
async def test_journal_save_without_decisions_writes_no_setup_records(fake_db, monkeypatch):
    monkeypatch.setattr(journal_store, "get_database", lambda: fake_db)
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    fake_db["journal_entries"].documents.append(_journal_doc_with_proposals(["proposal_contact"]))
    fake_db["agent_proposals"].documents.append(
        _proposal_doc(
            proposal_id="proposal_contact",
            proposal_type="contact",
            review_payload={"contact": {"id": "contact_taylor", "name": "Taylor"}},
        )
    )

    saved = await journal_store.save_journal_entry(
        "owner_a",
        "journal_1",
        JournalSaveRequest(),
        audio_storage=FakeAudioStorage(),
    )

    assert saved.status == "saved"
    assert fake_db["contacts"].documents == []
    assert fake_db["agent_proposals"].documents[0]["status"] == "pending"
