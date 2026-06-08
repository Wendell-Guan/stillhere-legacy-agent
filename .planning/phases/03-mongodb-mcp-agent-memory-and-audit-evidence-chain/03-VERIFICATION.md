---
phase: 03-mongodb-mcp-agent-memory-and-audit-evidence-chain
status: passed
verified: 2026-06-07
requirements:
  - DATA-02
  - DATA-05
  - AI-03
  - AI-04
  - AI-05
  - AI-06
  - SEC-05
  - OPS-04
---

# Phase 03 Verification: MongoDB MCP Agent Memory and Audit Evidence Chain

## Result

PASSED

Phase 03 delivers a runnable MongoDB-backed evidence chain for redacted agent memory, pending agent proposals, owner review actions, state-only audit evidence, Vector Search or explicit fallback retrieval, and reviewer-facing MongoDB MCP runbook artifacts. MongoDB MCP remains a developer/reviewer inspection tool and is not exposed to elderly owners.

## Automated Checks

| Check | Result | Evidence |
|-------|--------|----------|
| Plan completion | Passed | `gsd-sdk query phase-plan-index "03"` reported 3 plans, 3 summaries, and 0 incomplete plans. |
| Backend Phase 03 tests | Passed | `cd backend; python -m pytest tests/test_agent_evidence_runbook.py tests/test_agent_memory_vector.py tests/test_agent_proposal_review.py tests/test_agent_extraction.py tests/test_agent_memory.py tests/test_audit.py tests/test_actor_scope.py` completed 34/34 tests. |
| Evidence seed dry-run | Passed | `cd backend; python ..\demos\mongodb-mcp\scripts\seed_mcp_evidence.py --format text --user-id owner_demo` printed planned memory/proposal counts, `vector_search: not_configured`, and `raw transcript is not persisted`. |
| Evidence query read-only | Passed | `cd backend; python ..\demos\mongodb-mcp\scripts\query_evidence.py --format text --user-id owner_demo` printed read-only counts for `memory_chunks`, `agent_proposals`, and `audit_logs`. |
| Runbook evidence language | Passed | `rg -n "MongoDB MCP|Vector Search|raw transcript is not persisted|confirm|modify|ignore" demos/mongodb-mcp/README.md` matched reviewer evidence language. |
| No frontend demo boundary | Passed | `rg -n "frontend demo" demos/mongodb-mcp/README.md` documents no Phase 03 frontend demo; `git log --name-only --pretty=format: 1bf1049^..HEAD | rg "^frontend/"` returned no matches. |
| Fixture secret search | Passed | `rg -n "password|passphrase|secret" demos/mongodb-mcp/fixtures/transcript_house_birthday.json` returned no matches. |
| Owner-scoped proposal API | Passed | `rg -n "/api/agent/proposals|require_owner_actor" backend/app/api/routes.py` shows proposal list/review routes depend on owner actor auth. |
| Schema drift | Passed | `gsd-sdk query verify.schema-drift "03"` reported `drift_detected: false`. |
| Codebase drift | Passed | `gsd-sdk query verify.codebase-drift "03"` skipped with `reason: no-structure-md` and `action_required: false`. |

## Requirement Coverage

| Requirement | Status | Verification |
|-------------|--------|--------------|
| DATA-02 | Passed | Agent evidence writes and query helpers use owner-scoped MongoDB collections: `memory_chunks`, `agent_proposals`, and `audit_logs`. |
| DATA-05 | Passed | Proposal creation, shown, confirm/edit-confirm/ignore, validation failure, and setup-written transitions create state-only audit evidence without raw private payloads. |
| AI-03 | Passed | `agent_extraction.py` supports deterministic extraction and optional Gemini structured extraction for approved transcript content. |
| AI-04 | Passed | The fixture extraction produces reviewable asset, contact, and routine proposals from natural language content. |
| AI-05 | Passed | Backend proposal review supports `confirm`, `edit_confirm`, and `ignore`; formal setup writes happen only after backend validation. |
| AI-06 | Passed | `agent_memory.py` supports non-secret memory summaries, optional embeddings, Atlas `$vectorSearch`, and deterministic fallback/skip evidence without vectorizing audit logs. |
| SEC-05 | Passed | Tests and runbooks assert raw transcript, secret-like values, private messages, concrete addresses, and exact document locations are not persisted or embedded. |
| OPS-04 | Passed | `backend/README.md` and `demos/mongodb-mcp/README.md` document env vars, commands, Atlas Vector Search, Gemini, and MongoDB MCP setup boundaries. |

## Phase Success Criteria

| Criterion | Status | Evidence |
|-----------|--------|----------|
| MongoDB MCP / agent evidence goes beyond direct driver writes | Passed | `demos/mongodb-mcp` includes fixture, seed script, read-only query script, query examples, and runbook for MCP inspection. |
| Raw transcript is not persisted | Passed | Redaction assertions, dry-run output, fixture search, and tests cover raw transcript and secret-like leakage. |
| Pending proposals require owner review before durable setup writes | Passed | Proposal review service and tests cover confirm, edit-confirm, ignore, validation failure, duplicate warnings, and owner scoping. |
| Audit evidence records state transitions safely | Passed | Audit tests and proposal review tests cover state-only action/status summaries without private values. |
| Vector Search or explicit fallback is visible | Passed | Retrieval tests and runbook language cover `ran`, `fallback`, and `skipped`; local tests pass without Atlas or Gemini credentials. |
| No owner-facing MCP complexity leaks into the product UX | Passed | Runbook states elderly owners should see simple cards; Phase 03 adds no frontend demo page. |

## Security Notes

- MongoDB MCP credentials should be least-privilege reviewer/demo credentials and should not be the normal path for formal setup writes.
- MCP logs, exports, screenshots, and query output are treated as sensitive local artifacts.
- Audit logs are queryable as state evidence but are not vectorized.
- External Atlas Vector Search and Gemini configuration are optional for local deterministic tests.

## Operator Follow-Up

These are environment-dependent checks, not local automated gate failures:

- Configure `MONGODB_URI`, `MONGODB_DB`, `GEMINI_API_KEY`, and `STILLHERE_VECTOR_SEARCH_INDEX` as documented in `03-03-USER-SETUP.md`.
- Create the Atlas Vector Search index on `memory_chunks` with owner-scoped filter fields where supported.
- Configure MongoDB MCP Server with least-privilege demo credentials before reviewer inspection.
- After setup, run the seed script with `--apply` in a non-production demo database and then run the read-only query script.

## Conclusion

Phase 03 is complete. The backend now has a safe, reviewer-legible MongoDB MCP evidence package for agent memory and proposal review, while the future owner UI can remain a simple confirm/modify/ignore card flow.
