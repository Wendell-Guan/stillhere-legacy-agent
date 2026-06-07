---
phase: 03-mongodb-mcp-agent-memory-and-audit-evidence-chain
plan: "03"
subsystem: mcp-vector-evidence
tags: [mongodb-mcp, vector-search, runbook, evidence, pytest]

requires:
  - phase: 03-01
    provides: Redacted memory/proposal seed evidence and demo fixture
  - phase: 03-02
    provides: Proposal review state transitions, formal setup write gate, and audit evidence
provides:
  - Vector Search retrieval functions with deterministic fallback/skip evidence
  - MongoDB MCP query examples for memory, proposals, and audit state
  - Read-only query evidence script
  - Complete reviewer/developer runbook and backend documentation
  - User setup checklist for Atlas, Gemini, and MongoDB MCP
affects: [phase-03, mongodb-mcp, vector-search, backend-docs, reviewer-demo]

tech-stack:
  added: []
  patterns:
    - Retrieval evidence must report `ran`, `fallback`, or `skipped`
    - Audit logs are never vectorized
    - MCP query examples are read/reviewer evidence, not owner UI or formal setup write paths

key-files:
  created:
    - backend/tests/test_agent_memory_vector.py
    - backend/tests/test_agent_evidence_runbook.py
    - demos/mongodb-mcp/queries/memory_chunks.mongodb.js
    - demos/mongodb-mcp/queries/similar_proposals.mongodb.js
    - demos/mongodb-mcp/queries/audit_state_evidence.mongodb.js
    - demos/mongodb-mcp/scripts/query_evidence.py
    - .planning/phases/03-mongodb-mcp-agent-memory-and-audit-evidence-chain/03-03-USER-SETUP.md
  modified:
    - backend/app/services/agent_memory.py
    - backend/tests/conftest.py
    - backend/README.md
    - demos/mongodb-mcp/README.md

key-decisions:
  - "Local retrieval tests use deterministic fallback and do not require Atlas Vector Search or Gemini credentials."
  - "Audit logs are queryable as state evidence but are not used as vector memory."
  - "Phase 03 intentionally has no frontend demo page; owner confirmation cards remain future UI work."

patterns-established:
  - "Runbooks must state whether Vector Search ran, skipped, or used fallback."
  - "MCP evidence scripts are dry-run/read-only by default unless a seed script explicitly receives `--apply`."

requirements-completed:
  - DATA-02
  - DATA-05
  - AI-03
  - AI-04
  - AI-05
  - AI-06
  - SEC-05
  - OPS-04

duration: 5 min
completed: 2026-06-07
---

# Phase 03 Plan 03: Vector Search and MCP Evidence Package Summary

**Reviewer-visible MongoDB MCP evidence now includes Vector Search fallback, query examples, read-only inspection, and a complete runbook**

## Performance

- **Duration:** 5 min
- **Started:** 2026-06-07T23:44:09Z
- **Completed:** 2026-06-07T23:48:14Z
- **Tasks:** 3 completed
- **Files modified:** 10

## Accomplishments

- Added `find_related_memory` and `find_similar_proposals` retrieval evidence with `$vectorSearch` support and deterministic fallback/skip statuses.
- Added MongoDB query examples for redacted memory, similar pending proposals, and proposal audit state evidence.
- Added a read-only `query_evidence.py` script for reviewer inspection.
- Completed the MongoDB MCP runbook, backend README pointers, runbook regression tests, and external setup checklist.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add embedding and Vector Search retrieval with safe fallback** - `8c0d9ac` (feat)
2. **Task 2: Add MCP query examples and evidence query script** - `f902ab4` (feat)
3. **Task 3: Complete reviewer runbook, backend docs, and regression evidence tests** - `c039947` (docs)

**Plan metadata:** this summary commit

## Files Created/Modified

- `backend/app/services/agent_memory.py` - Retrieval evidence, deterministic embeddings, `$vectorSearch` pipeline, and fallback scoring.
- `backend/tests/conftest.py` - Fake aggregate cursor support for retrieval tests.
- `backend/tests/test_agent_memory_vector.py` - Vector fallback, skip, owner scope, and deterministic embedding tests.
- `demos/mongodb-mcp/queries/memory_chunks.mongodb.js` - Owner-scoped redacted memory query.
- `demos/mongodb-mcp/queries/similar_proposals.mongodb.js` - Owner-scoped similar pending proposal query.
- `demos/mongodb-mcp/queries/audit_state_evidence.mongodb.js` - State-only proposal audit query.
- `demos/mongodb-mcp/scripts/query_evidence.py` - Read-only evidence query helper.
- `demos/mongodb-mcp/README.md` - Complete reviewer/developer runbook.
- `backend/README.md` - Backend pointer to the MongoDB MCP evidence package and env vars.
- `backend/tests/test_agent_evidence_runbook.py` - Runbook regression tests.

## Verification

- `cd backend; python -m pytest tests/test_agent_evidence_runbook.py tests/test_agent_memory_vector.py tests/test_agent_proposal_review.py tests/test_agent_extraction.py tests/test_agent_memory.py tests/test_audit.py tests/test_actor_scope.py` - passed, 34 tests.
- `cd backend; python ..\demos\mongodb-mcp\scripts\seed_mcp_evidence.py --format text --user-id owner_demo` - passed, dry-run evidence printed.
- `cd backend; python ..\demos\mongodb-mcp\scripts\query_evidence.py --format text --user-id owner_demo` - passed, read-only evidence printed.
- `rg -n "MongoDB MCP|Vector Search|raw transcript is not persisted|confirm|modify|ignore" demos/mongodb-mcp/README.md` - matched reviewer evidence language.
- `rg -n "frontend demo" demos/mongodb-mcp/README.md` - matched no-frontend-demo boundary.

## Decisions Made

- Kept real Atlas Vector Search optional and evidence-driven; local behavior reports fallback or skipped rather than pretending vector evidence ran.
- Kept proposal similarity retrieval as deterministic fallback because proposal embeddings are not persisted yet.
- Documented MongoDB MCP as reviewer/developer evidence only, with least-privilege credentials and sensitive-log warnings.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

External configuration is documented in `03-03-USER-SETUP.md`:

- MongoDB Atlas URI/database and Vector Search index.
- Optional Gemini API key for real embedding/extraction paths.
- MongoDB MCP Server with least-privilege demo credentials.

## Next Phase Readiness

Phase 03 implementation is complete and ready for phase verification. The urgent Phase 03.1 frontend/backend interface synchronization work can use the documented proposal review endpoints and evidence semantics without adding MCP to the owner UI.

---
*Phase: 03-mongodb-mcp-agent-memory-and-audit-evidence-chain*
*Completed: 2026-06-07*
