import pytest

from app.services import agent_memory


@pytest.mark.asyncio
async def test_related_memory_fallback_is_owner_scoped(fake_db, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setattr(agent_memory, "get_database", lambda: fake_db)
    fake_db["memory_chunks"].documents.extend(
        [
            {
                "id": "memory_a",
                "userId": "owner_a",
                "summary": "Annual birthday routine for child",
                "kind": "routine_context",
                "metadata": {"topic": "birthday"},
            },
            {
                "id": "memory_b",
                "userId": "owner_b",
                "summary": "Annual birthday routine for child",
                "kind": "routine_context",
                "metadata": {"topic": "birthday"},
            },
        ]
    )

    evidence = await agent_memory.find_related_memory("owner_a", "child birthday", limit=5)

    assert evidence["status"] == "fallback"
    assert evidence["reason"] == "gemini_api_key_not_configured"
    assert [item["id"] for item in evidence["results"]] == ["memory_a"]
    assert fake_db["audit_logs"].operations == []


@pytest.mark.asyncio
async def test_similar_proposals_fallback_filters_owner_and_type(fake_db, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setattr(agent_memory, "get_database", lambda: fake_db)
    fake_db["agent_proposals"].documents.extend(
        [
            {
                "id": "proposal_a",
                "userId": "owner_a",
                "proposalType": "routine",
                "title": "Annual birthday check-in",
                "status": "pending",
                "similarityHints": ["birthday", "child"],
            },
            {
                "id": "proposal_asset",
                "userId": "owner_a",
                "proposalType": "asset",
                "title": "House documents",
                "status": "pending",
                "similarityHints": ["house"],
            },
            {
                "id": "proposal_b",
                "userId": "owner_b",
                "proposalType": "routine",
                "title": "Annual birthday check-in",
                "status": "pending",
                "similarityHints": ["birthday", "child"],
            },
        ]
    )

    evidence = await agent_memory.find_similar_proposals(
        "owner_a",
        "routine",
        "birthday child",
        limit=5,
    )

    assert evidence["status"] == "fallback"
    assert evidence["reason"] == "proposal_embeddings_not_configured"
    assert [item["id"] for item in evidence["results"]] == ["proposal_a"]
    assert fake_db["audit_logs"].operations == []


@pytest.mark.asyncio
async def test_retrieval_skips_when_database_is_not_configured(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    def raise_unconfigured():
        raise RuntimeError("MONGODB_URI is not configured")

    monkeypatch.setattr(agent_memory, "get_database", raise_unconfigured)

    evidence = await agent_memory.find_related_memory("owner_a", "birthday", limit=5)

    assert evidence["status"] == "skipped"
    assert evidence["reason"] == "MONGODB_URI is not configured"


def test_deterministic_embedding_is_stable():
    first = agent_memory.deterministic_embedding("house documents")
    second = agent_memory.deterministic_embedding("house documents")

    assert first == second
    assert len(first) == agent_memory.DEFAULT_VECTOR_DIMENSIONS
