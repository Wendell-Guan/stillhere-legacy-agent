---
phase: 03-mongodb-mcp-agent-memory-and-audit-evidence-chain
plan: "01"
subsystem: ai-evidence-data
tags: [mongodb, mcp, gemini, redaction, agent-memory]

requires:
  - phase: 02
    provides: Owner-scoped backend data, actor isolation, and redacted audit logging
provides:
  - Optional Google ADK and Gemini dependency/config baseline
  - Owner-scoped `memory_chunks` and `agent_proposals` evidence models and indexes
  - Deterministic transcript extraction with redaction assertions
  - Dry-run-first MongoDB MCP evidence seed demo
affects: [phase-03, backend-ai, mongodb-mcp, agent-memory, proposal-review]

tech-stack:
  added:
    - google-adk
    - google-genai
  patterns:
    - AI extraction services must run locally through deterministic fixture fallback when Gemini credentials are absent
    - Evidence persistence stores redacted owner-scoped records separate from formal setup collections
    - Demo scripts emit dry-run evidence and require explicit `--apply` before MongoDB writes

key-files:
  created:
    - backend/app/services/agent_extraction.py
    - backend/app/services/agent_memory.py
    - backend/app/services/agent_proposals.py
    - backend/tests/test_agent_extraction.py
    - backend/tests/test_agent_memory.py
    - demos/mongodb-mcp/README.md
    - demos/mongodb-mcp/fixtures/transcript_house_birthday.json
    - demos/mongodb-mcp/scripts/seed_mcp_evidence.py
  modified:
    - backend/requirements.txt
    - backend/app/core/config.py
    - backend/app/core/database.py
    - backend/app/models/stillhere.py

key-decisions:
  - "Gemini/ADK dependencies are optional runtime capabilities; local Phase 03 tests use deterministic fixture extraction by default."
  - "Raw transcript text is rejected before evidence persistence, and safe schema field names such as address are allowed only as empty/non-sensitive fields."
  - "MCP evidence is reviewer/developer-facing only; elderly owners are not exposed to MCP operations."

patterns-established:
  - "Agent evidence records carry userId, source, visibility, schemaVersion, and redactionPolicyVersion."
  - "Phase demo scripts mirror cleanup tooling: dry-run first, explicit apply, count/id evidence output."

requirements-completed:
  - DATA-02
  - DATA-05
  - AI-03
  - AI-04
  - AI-06
  - SEC-05
  - OPS-04

duration: 8 min
completed: 2026-06-07
---

# Phase 03 Plan 01: MongoDB MCP Evidence Skeleton Summary

**Redacted transcript extraction now seeds owner-scoped MongoDB memory and pending proposal evidence with a dry-run MCP reviewer path**

## Performance

- **Duration:** 8 min
- **Started:** 2026-06-07T23:26:31Z
- **Completed:** 2026-06-07T23:31:34Z
- **Tasks:** 3 completed
- **Files modified:** 12

## Accomplishments

- Added AI configuration, optional ADK/Gemini dependencies, MongoDB evidence indexes, and Pydantic models for memory/proposal evidence.
- Implemented deterministic fixture extraction, redaction assertions, `memory_chunks` persistence, and pending `agent_proposals` persistence.
- Added a top-level `demos/mongodb-mcp` runbook, safe fixture, and dry-run-first seed script for reviewer evidence.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add AI evidence models, settings, and MongoDB indexes** - `1bf1049` (feat)
2. **Task 2: Implement redacted transcript extraction and evidence persistence services** - `93a7910` (feat)
3. **Task 3: Add runnable MCP evidence fixture, seed script, and runbook skeleton** - `c186f77` (feat)

**Plan metadata:** this summary commit

## Files Created/Modified

- `backend/requirements.txt` - Adds optional `google-adk` and `google-genai` dependencies.
- `backend/app/core/config.py` - Adds Gemini, prompt, redaction policy, and Vector Search settings.
- `backend/app/core/database.py` - Adds `agent_proposals` scoping and evidence collection indexes.
- `backend/app/models/stillhere.py` - Adds memory, proposal, extraction, and reset response models.
- `backend/app/services/agent_extraction.py` - Deterministic fixture extraction, optional Gemini path, and redaction checks.
- `backend/app/services/agent_memory.py` - Redacted `memory_chunks` persistence.
- `backend/app/services/agent_proposals.py` - Pending `agent_proposals` persistence.
- `backend/tests/test_agent_extraction.py` - Extraction and redaction regression tests.
- `backend/tests/test_agent_memory.py` - Owner-scoped evidence persistence tests.
- `demos/mongodb-mcp/README.md` - Reviewer/developer runbook and owner boundary explanation.
- `demos/mongodb-mcp/fixtures/transcript_house_birthday.json` - Non-sensitive fixture transcript.
- `demos/mongodb-mcp/scripts/seed_mcp_evidence.py` - Dry-run-first evidence seed CLI.

## Verification

- `cd backend; python -m pytest tests/test_agent_extraction.py tests/test_agent_memory.py tests/test_audit.py tests/test_actor_scope.py` - passed, 19 tests.
- `cd backend; python ..\demos\mongodb-mcp\scripts\seed_mcp_evidence.py --format text --user-id owner_demo` - passed, dry-run evidence printed without MongoDB writes.
- `rg -n "password|passphrase|secret" demos/mongodb-mcp/fixtures/transcript_house_birthday.json` - no matches.
- `rg -n "MCP is not exposed|not exposed to elderly owners" demos/mongodb-mcp/README.md` - matched owner-boundary explanation.

## Decisions Made

- Kept Gemini extraction lazy and optional so local tests and demos do not require credentials.
- Used deterministic fixture extraction as the default evidence path until later plans add real review and Vector Search behavior.
- Kept formal setup writes completely out of this plan; only memory and pending proposal evidence can be created.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- A redaction test initially reused the full raw transcript as a summary and correctly failed. The test was corrected to prove safe summarization instead of raw transcript persistence.

## User Setup Required

None for dry-run. `--apply` requires `MONGODB_URI` and `MONGODB_DB`.

## Next Phase Readiness

Ready for 03-02. Pending proposals now exist as backend evidence records, so the next plan can add owner-scoped list/review endpoints and confirm/modify/ignore semantics without exposing MCP to owners.

---
*Phase: 03-mongodb-mcp-agent-memory-and-audit-evidence-chain*
*Completed: 2026-06-07*
