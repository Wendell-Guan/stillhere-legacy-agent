import pytest

from app.services import agent_memory, agent_proposals
from app.services.agent_extraction import deterministic_fixture_extraction


@pytest.mark.asyncio
async def test_memory_and_proposal_persistence_is_owner_scoped_and_redacted(fake_db, monkeypatch):
    monkeypatch.setattr(agent_memory, "get_database", lambda: fake_db)
    monkeypatch.setattr(agent_proposals, "get_database", lambda: fake_db)
    raw_transcript = (
        "I want my sibling to help review house documents and I want an annual "
        "birthday routine for my child."
    )
    extraction = deterministic_fixture_extraction(raw_transcript)

    memory_records = await agent_memory.persist_memory_chunks(
        "owner_a",
        extraction,
        source="demo_fixture",
        visibility="reviewer_demo",
    )
    proposal_records = await agent_proposals.persist_agent_proposals(
        "owner_a",
        extraction,
        source="demo_fixture",
        visibility="reviewer_demo",
    )

    assert len(memory_records) == 3
    assert len(proposal_records) == 3
    assert {doc["userId"] for doc in fake_db["memory_chunks"].documents} == {"owner_a"}
    assert {doc["userId"] for doc in fake_db["agent_proposals"].documents} == {"owner_a"}
    assert {doc["status"] for doc in fake_db["agent_proposals"].documents} == {"pending"}
    assert {doc["proposalType"] for doc in fake_db["agent_proposals"].documents} == {
        "asset",
        "contact",
        "routine",
    }

    serialized = str(fake_db["memory_chunks"].documents + fake_db["agent_proposals"].documents).lower()
    assert raw_transcript.lower() not in serialized
    assert "password" not in serialized
    assert "passphrase" not in serialized
    assert "account number" not in serialized
    assert "private message body" not in serialized
    assert "123 maple street" not in serialized


@pytest.mark.asyncio
async def test_memory_persistence_writes_only_memory_chunks(fake_db, monkeypatch):
    monkeypatch.setattr(agent_memory, "get_database", lambda: fake_db)
    extraction = deterministic_fixture_extraction("Sibling can help with house documents.")

    await agent_memory.persist_memory_chunks("owner_memory", extraction)

    assert len(fake_db["memory_chunks"].documents) == 3
    assert fake_db["agent_proposals"].documents == []
