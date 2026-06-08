import pytest

from app.models.stillhere import AgentProposalDraft, Asset, MemoryDraft, ProposalPayload, TranscriptExtraction
from app.services.agent_extraction import assert_redacted_extraction, deterministic_fixture_extraction


def test_deterministic_fixture_extraction_produces_memory_and_proposals(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    transcript = (
        "I want my sibling to help review house documents and I want an annual "
        "birthday routine for my child."
    )

    extraction = deterministic_fixture_extraction(transcript)

    assert {memory.kind for memory in extraction.memories} == {
        "asset_context",
        "contact_context",
        "routine_context",
    }
    assert {proposal.proposalType for proposal in extraction.proposals} == {
        "asset",
        "contact",
        "routine",
    }
    assert extraction.model == "deterministic-fixture"


def test_redaction_check_rejects_forbidden_values():
    extraction = TranscriptExtraction(
        memories=[MemoryDraft(kind="asset_context", summary="The password is blue.")],
        proposals=[],
    )

    with pytest.raises(ValueError, match="forbidden marker"):
        assert_redacted_extraction("safe transcript", extraction)


def test_redaction_check_allows_safe_schema_field_names():
    extraction = TranscriptExtraction(
        memories=[MemoryDraft(kind="asset_context", summary="Owner mentioned house documents.")],
        proposals=[
            AgentProposalDraft(
                proposalType="asset",
                title="House documents",
                reviewPayload=ProposalPayload(
                    asset=Asset(
                        id="asset_house",
                        title="House documents",
                        address="",
                        documentsLocation="",
                    )
                ),
            )
        ],
    )

    assert_redacted_extraction(
        "Owner said: house documents are important, and the schema has fields.",
        extraction,
    )


def test_redaction_check_rejects_concrete_street_address():
    extraction = TranscriptExtraction(
        memories=[MemoryDraft(kind="asset_context", summary="Documents are at 123 Maple Street.")],
        proposals=[],
    )

    with pytest.raises(ValueError, match="street address"):
        assert_redacted_extraction("safe transcript", extraction)
