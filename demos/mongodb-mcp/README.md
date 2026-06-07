# MongoDB MCP Evidence Demo

This runbook is the Phase 03 reviewer/developer evidence package for StillHere. It shows how a safe fixture transcript becomes redacted MongoDB memory, pending setup proposals, owner-reviewed setup writes, state-only audit evidence, and Vector Search retrieval or explicit fallback output.

MongoDB MCP is not exposed to elderly owners. Owners should only see simple suggestion cards in the product later; MCP is a developer and reviewer evidence tool for inspecting database state, queries, indexes, and audit behavior.

There is no Phase 03 frontend demo page. The owner-facing confirmation-card UI belongs to a later frontend phase; this phase proves the backend and MongoDB evidence contract that UI can call.

## What This Demo Proves

- A non-sensitive fixture can produce owner-scoped `memory_chunks`.
- The same fixture can produce pending `agent_proposals` for assets, contacts, and routines.
- Raw transcript is not persisted in MongoDB evidence records.
- Formal setup records are written only after backend `confirm` or `edit_confirm` review actions.
- `ignore` never writes formal setup.
- Duplicate detection returns warnings without auto-merging or overwriting setup records.
- Audit logs contain state transitions and payload shape only, not private proposal values.
- Vector Search reports `ran`, `skipped`, or `fallback` so reviewers can tell exactly what happened.
- MongoDB MCP query examples cover memory, similar proposals, and audit state evidence.

## Local Commands

From the repository root:

```powershell
cd backend
python ..\demos\mongodb-mcp\scripts\seed_mcp_evidence.py --format text --user-id owner_demo
```

Expected dry-run output includes:

```text
mode: dry-run
userId: owner_demo
memory_chunks: planned=3
agent_proposals: planned=3
vector_search: not_configured
```

To write evidence to MongoDB, configure `MONGODB_URI` and `MONGODB_DB`, then add `--apply`:

```powershell
cd backend
python ..\demos\mongodb-mcp\scripts\seed_mcp_evidence.py --format json --user-id owner_demo --apply
```

Query evidence without mutating anything:

```powershell
cd backend
python ..\demos\mongodb-mcp\scripts\query_evidence.py --format text --user-id owner_demo
```

Run the backend evidence tests:

```powershell
cd backend
python -m pytest tests/test_agent_evidence_runbook.py tests/test_agent_memory_vector.py tests/test_agent_proposal_review.py tests/test_agent_extraction.py tests/test_agent_memory.py tests/test_audit.py tests/test_actor_scope.py
```

Inspect query examples through MongoDB MCP or a MongoDB shell:

```text
demos/mongodb-mcp/queries/memory_chunks.mongodb.js
demos/mongodb-mcp/queries/similar_proposals.mongodb.js
demos/mongodb-mcp/queries/audit_state_evidence.mongodb.js
```

## Fixture

`fixtures/transcript_house_birthday.json` uses placeholders:

- `sibling`
- `child`
- `house documents`

It avoids real addresses, account numbers, passwords, passphrases, private message bodies, and exact document locations.

## MCP Reviewer Role

MongoDB MCP can help a reviewer inspect the collections after seeding:

- `memory_chunks` should contain redacted summaries and metadata.
- `agent_proposals` should contain pending review drafts.
- `contacts`, `assets`, and `routines` should not be written by this first slice.

MCP credentials should be least-privilege demo credentials. Do not export MCP logs or query output that includes real owner data, connection strings, or secrets.

## Environment Variables

Required for backend operation:

| Name | Purpose |
|------|---------|
| `MONGODB_URI` | MongoDB Atlas connection string for the demo database. |
| `MONGODB_DB` | Database name, default `stillhere`. |

Optional AI and retrieval settings:

| Name | Purpose |
|------|---------|
| `GEMINI_API_KEY` | Enables optional Gemini extraction or embedding calls. Tests pass without it. |
| `STILLHERE_GEMINI_MODEL` | Extraction model alias, default `gemini-3.5-flash`. |
| `STILLHERE_EMBEDDING_MODEL` | Embedding model alias, default `gemini-embedding-2`. |
| `STILLHERE_VECTOR_SEARCH_INDEX` | Atlas Vector Search index name, default `stillhere_memory_vector_v1`. |
| `STILLHERE_AI_PROMPT_VERSION` | Prompt version stamped on evidence. |
| `STILLHERE_REDACTION_POLICY_VERSION` | Redaction policy version stamped on evidence. |

No secrets should be committed. Use local environment variables, Secret Manager, or Cloud Run secret bindings.

## Vector Search Status

The backend retrieval evidence uses explicit status values:

- `ran`: Atlas Vector Search was attempted and returned owner-scoped results.
- `fallback`: Vector Search or proposal embeddings were not available, so deterministic owner-scoped text/metadata matching was used.
- `skipped`: MongoDB was not configured or the retrieval step could not safely run.

Audit logs are not vectorized. Audit history is state evidence, not semantic memory.

## MongoDB MCP Permission Boundary

MongoDB MCP should use least-privilege demo credentials. For Phase 03, the reviewer account should inspect or seed evidence collections such as `memory_chunks`, `agent_proposals`, and `audit_logs`. It should not be the normal path for writing formal `contacts`, `assets`, or `routines`.

Formal setup writes are backend-owned. They require owner-scoped API review actions and Pydantic validation.

MCP logs, exports, screenshots, and query output can contain sensitive connection or query metadata. Treat them as local sensitive artifacts. Do not publish connection strings, access tokens, private owner ids, or raw transcript data.

## Owner Review Model

Elderly owners should see simple cards, not MongoDB MCP. A future UI card can ask the owner to confirm / modify / ignore each suggestion:

- `confirm` accepts the proposal as-is and lets the backend validate before writing formal setup.
- `modify` edits key fields, then submits an `edit_confirm` action for backend validation and setup write.
- `ignore` dismisses the suggestion and never writes formal setup.

This backend slice implements the confirm / modify / ignore semantics for those cards. Duplicate detection returns warnings, but it does not auto-merge or overwrite an existing setup item without owner confirmation.

## Expected Outputs

Seed dry-run:

```text
mode: dry-run
userId: owner_demo
memory_chunks: planned=3
agent_proposals: planned=3
proposal_status: pending
raw transcript is not persisted
```

Query read-only:

```text
mode: read-only
userId: owner_demo
database: not_configured
```

If MongoDB is configured, `database` prints the configured database name and collection counts instead.

Backend tests:

```text
tests/test_agent_extraction.py
tests/test_agent_memory.py
tests/test_agent_memory_vector.py
tests/test_agent_proposal_review.py
tests/test_audit.py
tests/test_actor_scope.py
```

The evidence is acceptable when tests pass and every output remains owner-scoped and redacted.

## Phase 03 Decision Mapping

- D-01/D-04: The seed path creates MongoDB-visible evidence beyond the readiness report.
- D-02/D-03: The fixture is non-sensitive and raw transcript text is not persisted.
- D-05/D-06/D-07: One fixture creates memory and proposals for asset, contact, and routine setup.
- D-10/D-16/D-17: Evidence is owner-scoped with `userId`, `source`, and `visibility`; owners do not use MCP.
- D-18/D-19: Audit events record proposal state transitions without raw transcript or private payload values.
- D-20/D-21/D-22: This runbook, tests, query examples, redaction assertions, and Vector Search fallback/skip behavior make the evidence reviewer-legible.
- D-23: This directory contains the MongoDB MCP runbook, fixture, seed script, query script, and query examples.
- D-24: No frontend demo page is added in Phase 03.

## Success Criteria Mapping

| Phase 03 success criterion | Evidence artifact |
|----------------------------|-------------------|
| Agent memory/audit path beyond direct driver persistence | `demos/mongodb-mcp/scripts/seed_mcp_evidence.py`, `memory_chunks.mongodb.js`, `audit_state_evidence.mongodb.js` |
| Owner-scoped redacted memory separate from secrets | `backend/tests/test_agent_extraction.py`, `backend/tests/test_agent_memory.py`, `memory_chunks` query example |
| Proposal review before durable setup write | `backend/tests/test_agent_proposal_review.py`, `/api/agent/proposals/{proposal_id}/review` |
| Reviewer-visible MongoDB behavior | This runbook, query examples, `query_evidence.py`, and backend test output |
