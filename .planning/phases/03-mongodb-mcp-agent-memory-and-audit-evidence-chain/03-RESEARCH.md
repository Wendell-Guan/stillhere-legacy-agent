# Phase 03: MongoDB MCP Agent Memory and Audit Evidence Chain - Research

**Researched:** 2026-06-07
**Status:** Complete

## Scope

Phase 03 needs a developer-runnable and hackathon-reviewer-legible evidence path showing that StillHere can use MongoDB MCP and MongoDB Atlas Vector Search for redacted agent memory and reviewable setup proposals. The product boundary is clear: elderly owners never operate MCP or database tooling. They only see simple suggestion cards later. MCP is agent/developer/reviewer-facing evidence, while FastAPI remains the final validation and durable-write gate.

## Framework And Tooling Choice

- Use **Google ADK + Gemini** for the AI-system contract because the project stack already selected Google ADK/Gemini and Google Cloud. ADK supports Python agents, tools, sessions, memory concepts, agent evaluation, and Phoenix tracing.
- Use **Gemini structured outputs** with Pydantic-compatible JSON schema for transcript fixture extraction. The extractor should produce redacted memory drafts and pending proposals, not free-form text.
- Keep structured extraction and tool/database writes as separate steps. Gemini structured output with tools is only supported by newer Gemini 3-series models; separating extraction from writes gives the MVP a safer, easier-to-test path.
- Use **Gemini embeddings** for memory/proposal embedding. Official Gemini docs list `gemini-embedding-2` as the latest embedding model and `gemini-embedding-001` as a text-only fallback.
- Use **MongoDB Atlas Vector Search** for related-memory and similar-proposal retrieval. `$vectorSearch` must be the first stage in the aggregation pipeline, and ANN search needs a tuned `numCandidates`.
- Use **MongoDB MCP Server** for reviewer/developer evidence: create/query/inspect collections, indexes, and vector-search-related data. MCP Server docs also warn that logs/exports can contain sensitive data, so demo scripts and runbooks must treat those artifacts as sensitive.

## Existing Code Findings

- `backend/app/core/database.py` already uses PyMongo Async and creates owner-scoped indexes for `agent_runs`, `audit_logs`, and `memory_chunks`.
- `backend/app/api/routes.py` already has owner-authenticated route patterns through `ActorContext` and `require_owner_actor`.
- `backend/app/services/audit.py` already redacts audit payload values by recording shape, sensitive field names, and counts rather than raw payload values.
- `backend/app/models/stillhere.py` already defines formal setup models for `Contact`, `Asset`, and `Routine`, which should be the validation anchor for confirmed proposals.
- `backend/tests/conftest.py` already has a fake async database with collection operations suitable for deterministic tests. It will need aggregate/index helpers if vector-search behavior is tested through fake collections.
- `backend/scripts/cleanup_demo_records.py` already establishes a dry-run-first, evidence-oriented script style that `demos/mongodb-mcp/scripts/` can mirror.

## Data Model Guidance

Add or extend models for:

- `MemoryChunk`: owner-scoped, redacted semantic memory with structured metadata and optional embedding.
- `AgentProposal`: pending or reviewed suggestion for `asset`, `contact`, or `routine`.
- `ProposalReviewAction`: confirm, edit-confirm, or ignore.
- `ExtractionRun` metadata: model, prompt version, schema version, redaction policy version, fixture hash, counts, and failure reason when blocked.

Every evidence record should carry:

- `userId`
- `source`
- `visibility`
- `schemaVersion`
- `redactionPolicyVersion`
- timestamps

Never store raw transcript text, private message bodies, addresses, passphrases, passwords, account details, or concrete document locations in memory, vector embeddings, proposals, audit records, traces, or demo exports.

## API And Workflow Guidance

Recommended backend flow:

1. Demo fixture is read from `demos/mongodb-mcp/fixtures/`.
2. Extraction service returns Pydantic-validated redacted memory/proposal drafts.
3. Redaction assertions run before persistence.
4. Memory/proposal evidence is persisted with owner scope.
5. Similar memory/proposal retrieval runs through Atlas Vector Search when configured, otherwise an explicit fallback/skip is reported.
6. Owner review endpoints list pending proposals and support confirm, edit-confirm, and ignore.
7. Confirmed proposals write formal setup records only through backend services and Pydantic models.
8. Audit state events record transition names and safety outcomes only.

## Vector Search Guidance

- Store embeddings on redacted summaries only.
- Use owner-scoped filters wherever the index supports filter fields.
- Use metadata filtering for proposal type/kind where useful.
- Runbook output must distinguish: `vector_search: ran`, `vector_search: skipped`, or `vector_search: fallback`.
- Local tests should not require Atlas Vector Search. Use deterministic fake embeddings and fallback tests by default.

## MCP Evidence Guidance

MCP should prove deeper MongoDB integration by showing:

- the collections and indexes used by agent memory/proposals;
- redacted memory/proposal records written or visible through MCP-compatible operations;
- query examples for pending proposals, related memory, similar proposals, and audit state evidence;
- expected permission boundaries, including that MCP demo credentials do not directly write formal setup collections.

`demos/mongodb-mcp/README.md` should be both runnable and reviewer-readable. It should explain the elderly-owner mental model in plain language and make clear that MCP is not an end-user operation.

## Evaluation Guidance

Use code-based evals first:

- Pydantic schema validation.
- Redaction assertions against fixture and output.
- owner-scope isolation tests.
- review gate tests proving formal setup writes only happen after confirm or edit-confirm.
- ignore action tests proving no formal setup write.
- duplicate warning tests.
- vector search fallback/skip tests.

Use human review for usefulness:

- Start with 12 fixtures, as specified in AI-SPEC.
- Product owner labels expected suggestions.
- Security/privacy reviewer labels forbidden content and redaction expectations.

Use Phoenix tracing as the default tracing target when ADK traces are implemented, but Phase 03 can use pytest artifacts and runbook evidence as the MVP proof if live tracing is not implemented yet.

## Plan Implications

- Plan 03-01 should create the thinnest runnable evidence slice: fixture, models, extraction/redaction service, memory/proposal persistence, and demo script/runbook skeleton.
- Plan 03-02 should add proposal review actions and formal setup writes through backend validation, with state-only audit evidence.
- Plan 03-03 should harden reviewer evidence with Vector Search/fallback, MCP query examples, regression tests, and final documentation.

## Sources

- Google ADK Python quickstart: https://adk.dev/get-started/python/
- Google ADK technical overview: https://adk.dev/get-started/about/
- Google ADK memory: https://adk.dev/sessions/memory/
- Google ADK function tools: https://adk.dev/tools/function-tools/
- Google ADK evaluation: https://adk.dev/evaluate/
- Google ADK Phoenix tracing: https://adk.dev/integrations/phoenix/
- Gemini structured output: https://ai.google.dev/gemini-api/docs/structured-output
- Gemini embeddings: https://ai.google.dev/gemini-api/docs/embeddings
- MongoDB MCP Server tools: https://www.mongodb.com/docs/mcp-server/tools/
- MongoDB MCP Server security best practices: https://www.mongodb.com/docs/mcp-server/security-best-practices/
- MongoDB Vector Search index docs: https://www.mongodb.com/docs/vector-search/index/vector-search-type/
- MongoDB Vector Search query docs: https://www.mongodb.com/docs/vector-search/query/aggregation-stages/vector-search-stage/

## RESEARCH COMPLETE
