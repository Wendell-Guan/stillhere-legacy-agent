from __future__ import annotations

import hashlib
import math
from collections.abc import AsyncIterator
from datetime import datetime, timezone
from typing import Any, Literal
from uuid import uuid4

from app.core.config import get_settings
from app.core.database import get_database
from app.models.stillhere import EvidenceSource, EvidenceVisibility, MemoryChunk, TranscriptExtraction


RetrievalStatus = Literal["ran", "fallback", "skipped"]
VECTOR_SEARCH_SCORE_FIELD = "vectorScore"
DEFAULT_VECTOR_DIMENSIONS = 16


async def persist_memory_chunks(
    user_id: str,
    extraction: TranscriptExtraction,
    source: EvidenceSource = "demo_fixture",
    visibility: EvidenceVisibility = "owner_private",
) -> list[MemoryChunk]:
    db = get_database()
    settings = get_settings()
    now = datetime.now(timezone.utc)
    records: list[MemoryChunk] = []

    for draft in extraction.memories:
        record = MemoryChunk(
            id=f"memory_{uuid4().hex}",
            userId=user_id,
            source=source,
            visibility=visibility,
            summary=draft.summary,
            kind=draft.kind,
            metadata=dict(draft.metadata),
            embedding=[],
            embeddingModel="",
            redactionPolicyVersion=settings.stillhere_redaction_policy_version,
            createdAt=now,
        )
        await db["memory_chunks"].insert_one(record.model_dump(mode="json"))
        records.append(record)

    return records


async def find_related_memory(user_id: str, query: str, limit: int = 5) -> dict[str, Any]:
    settings = get_settings()
    try:
        db = get_database()
    except RuntimeError as exc:
        return _retrieval_evidence(
            status="skipped",
            query=query,
            index=settings.stillhere_vector_search_index,
            reason=str(exc),
            results=[],
        )

    if settings.gemini_api_key:
        query_vector = await embedding_for_text(query)
        try:
            results = await _run_memory_vector_search(db, user_id, query_vector, limit)
            return _retrieval_evidence(
                status="ran",
                query=query,
                index=settings.stillhere_vector_search_index,
                reason="vector_search",
                results=results,
            )
        except Exception as exc:
            fallback = await _fallback_related_memory(db, user_id, query, limit)
            return _retrieval_evidence(
                status="fallback",
                query=query,
                index=settings.stillhere_vector_search_index,
                reason=f"vector_search_unavailable: {type(exc).__name__}",
                results=fallback,
            )

    fallback = await _fallback_related_memory(db, user_id, query, limit)
    return _retrieval_evidence(
        status="fallback",
        query=query,
        index=settings.stillhere_vector_search_index,
        reason="gemini_api_key_not_configured",
        results=fallback,
    )


async def find_similar_proposals(
    user_id: str,
    proposal_type: str,
    query: str,
    limit: int = 5,
) -> dict[str, Any]:
    settings = get_settings()
    try:
        db = get_database()
    except RuntimeError as exc:
        return _retrieval_evidence(
            status="skipped",
            query=query,
            index=settings.stillhere_vector_search_index,
            reason=str(exc),
            results=[],
        )

    fallback = await _fallback_similar_proposals(db, user_id, proposal_type, query, limit)
    return _retrieval_evidence(
        status="fallback",
        query=query,
        index=settings.stillhere_vector_search_index,
        reason="proposal_embeddings_not_configured",
        results=fallback,
    )


async def embedding_for_text(text: str) -> list[float]:
    settings = get_settings()
    if not settings.gemini_api_key:
        return deterministic_embedding(text)

    try:
        from google import genai
    except ImportError:
        return deterministic_embedding(text)

    client = genai.Client(api_key=settings.gemini_api_key)
    response = client.models.embed_content(
        model=settings.stillhere_embedding_model,
        contents=[text],
    )
    embedding = response.embeddings[0].values
    return [float(value) for value in embedding]


def deterministic_embedding(text: str, dimensions: int = DEFAULT_VECTOR_DIMENSIONS) -> list[float]:
    digest = hashlib.sha256(text.encode("utf-8")).digest()
    values = []
    for index in range(dimensions):
        byte = digest[index % len(digest)]
        values.append(round((byte / 255.0) * 2 - 1, 6))
    return values


async def _run_memory_vector_search(
    db: Any,
    user_id: str,
    query_vector: list[float],
    limit: int,
) -> list[dict[str, Any]]:
    settings = get_settings()
    pipeline = [
        {
            "$vectorSearch": {
                "index": settings.stillhere_vector_search_index,
                "path": "embedding",
                "queryVector": query_vector,
                "numCandidates": max(limit * 10, 10),
                "limit": limit,
                "filter": {"userId": user_id},
            }
        },
        {"$match": {"userId": user_id}},
        {
            "$project": {
                "_id": 0,
                "id": 1,
                "summary": 1,
                "kind": 1,
                "metadata": 1,
                "score": {"$meta": VECTOR_SEARCH_SCORE_FIELD},
            }
        },
    ]
    cursor = db["memory_chunks"].aggregate(pipeline)
    return [_memory_result(document, score=document.get("score", 1.0)) async for document in _aiter(cursor)]


async def _fallback_related_memory(
    db: Any,
    user_id: str,
    query: str,
    limit: int,
) -> list[dict[str, Any]]:
    cursor = db["memory_chunks"].find({"userId": user_id})
    scored = []
    async for document in _aiter(cursor):
        haystack = " ".join(
            [
                str(document.get("summary", "")),
                str(document.get("kind", "")),
                " ".join(str(value) for value in document.get("metadata", {}).values()),
            ]
        )
        score = _text_score(query, haystack)
        if score > 0:
            scored.append(_memory_result(document, score=score))
    return sorted(scored, key=lambda item: (-item["score"], item["id"]))[:limit]


async def _fallback_similar_proposals(
    db: Any,
    user_id: str,
    proposal_type: str,
    query: str,
    limit: int,
) -> list[dict[str, Any]]:
    cursor = db["agent_proposals"].find({"userId": user_id, "proposalType": proposal_type})
    scored = []
    async for document in _aiter(cursor):
        haystack = " ".join(
            [
                str(document.get("title", "")),
                str(document.get("status", "")),
                " ".join(str(value) for value in document.get("similarityHints", [])),
            ]
        )
        score = _text_score(query, haystack)
        if score > 0:
            scored.append(
                {
                    "id": str(document.get("id", "")),
                    "title": str(document.get("title", "")),
                    "proposalType": str(document.get("proposalType", "")),
                    "status": str(document.get("status", "")),
                    "score": score,
                }
            )
    return sorted(scored, key=lambda item: (-item["score"], item["id"]))[:limit]


def _memory_result(document: dict[str, Any], *, score: float) -> dict[str, Any]:
    return {
        "id": str(document.get("id", "")),
        "summary": str(document.get("summary", "")),
        "kind": str(document.get("kind", "")),
        "metadata": dict(document.get("metadata", {})),
        "score": round(float(score), 4),
    }


def _text_score(query: str, value: str) -> float:
    query_terms = set(_terms(query))
    value_terms = set(_terms(value))
    if not query_terms or not value_terms:
        return 0.0
    overlap = query_terms & value_terms
    return round(len(overlap) / math.sqrt(len(query_terms) * len(value_terms)), 4)


def _terms(value: str) -> list[str]:
    return [term for term in "".join(char.lower() if char.isalnum() else " " for char in value).split() if len(term) > 2]


def _retrieval_evidence(
    *,
    status: RetrievalStatus,
    query: str,
    index: str,
    reason: str,
    results: list[dict[str, Any]],
) -> dict[str, Any]:
    return {
        "status": status,
        "query": query,
        "index": index,
        "reason": reason,
        "count": len(results),
        "results": results,
    }


async def _aiter(cursor: Any) -> AsyncIterator[dict[str, Any]]:
    async for document in cursor:
        yield dict(document)
