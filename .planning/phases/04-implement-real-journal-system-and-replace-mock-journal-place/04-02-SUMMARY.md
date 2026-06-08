---
phase: 04-implement-real-journal-system-and-replace-mock-journal-place
plan: 02
subsystem: backend
tags: [google-adk, gemini, journal-ai, proposals, save-gate]
requires:
  - phase: 04-01
    provides: shared voice providers, Journal records, process routes, and pending audio lifecycle
provides:
  - Strict Journal AI output schemas and prompt rules
  - Google ADK/Gemini Journal processor wrapper
  - Source-linked voice Journal agent proposals
  - Proposal review to Journal annotation synchronization
  - Server-side Journal save gate for unresolved proposals
affects: [phase-04, journal, agent-proposals, routines, frontend-journal]
tech-stack:
  added: []
  patterns: [strict-ai-schema, source-linked-proposals, backend-save-gate]
key-files:
  created:
    - backend/app/services/journal_ai/__init__.py
    - backend/app/services/journal_ai/schemas.py
    - backend/app/services/journal_ai/prompts.py
    - backend/app/services/journal_ai/adk_processor.py
    - backend/tests/test_journal_proposals.py
  modified:
    - backend/app/core/config.py
    - backend/app/services/agent_proposals.py
    - backend/app/services/journal_processing.py
    - backend/tests/test_journal_processing.py
key-decisions:
  - "Journal AI schemas forbid extra fields before persistence."
  - "Proposal review is the only setup write path; Journal save only gates lifecycle state."
  - "Journal annotation status is synchronized from proposal review via sourceRecordId/sourceAnnotationId."
patterns-established:
  - "AI result validation checks span bounds, quote agreement, proposal refs, raw transcript echo, and forbidden legal/voice-clone claims."
  - "Generated setup proposals carry source='voice_journal' and Journal source refs."
requirements-completed: [DATA-02, DATA-05, AUTH-03, SETUP-05, SETUP-07, SETUP-08, AI-03, AI-04, AI-05, AI-06, SEC-05]
duration: 7 min
completed: 2026-06-08
---

# Phase 04 Plan 02: Journal AI Proposal Gates Summary

**Google ADK/Gemini Journal formatter with strict schemas, source-linked setup proposals, and server-side save gating**

## Performance

- **Duration:** 7 min
- **Started:** 2026-06-08T13:44:37Z
- **Completed:** 2026-06-08T13:51:02Z
- **Tasks:** 3
- **Files modified:** 9

## Accomplishments

- Added strict Pydantic schemas for Journal AI paragraphs, spans, annotations, setup proposal drafts, and full routine proposal payloads.
- Added `JOURNAL_AGENT_INSTRUCTION` with no-invention, uncertainty-preservation, draft-only proposal, no-setup-created, and no-raw-transcript rules.
- Added an ADK/Gemini `JournalAiProcessor` wrapper using `LlmAgent` and `Runner.run_async`.
- Converted validated AI outputs into `JournalDraft`, `JournalAnnotation`, and source-linked `agent_proposals`.
- Updated proposal review so confirm, edit-confirm, ignore, and validation failure synchronize linked Journal annotations.
- Enforced backend save gating: unresolved generated proposals block save; ignored/confirmed/edit-confirmed proposals unblock save.

## Task Commits

1. **Task 1: Implement strict Journal AI schemas, prompts, ADK processor, and validators** - `aa10eb9`
2. **Task 2: Create source-linked agent proposals and update annotations through review** - `aa10eb9`
3. **Task 3: Enforce Journal save gating and full Routine write path** - `aa10eb9`

**Plan metadata:** this summary commit.

## Files Created/Modified

- `backend/app/services/journal_ai/schemas.py` - Strict Journal AI schema contract.
- `backend/app/services/journal_ai/prompts.py` - Required semantic formatter instruction.
- `backend/app/services/journal_ai/adk_processor.py` - ADK/Gemini processor wrapper.
- `backend/app/services/journal_processing.py` - AI validation and AI-to-proposal conversion.
- `backend/app/services/agent_proposals.py` - Source refs and annotation sync after review.
- `backend/tests/test_journal_processing.py` - Validator, schema, forbidden-claim, and raw echo coverage.
- `backend/tests/test_journal_proposals.py` - Proposal linking, annotation sync, routine write, and save gate coverage.

## Decisions Made

- AI retries are limited to validation-class failures inside the Journal AI draft processor; external/auth/quota failures still fail closed through the processing path.
- Source excerpts are not persisted in proposals; the UI should render support from Journal spans instead.
- Routine proposal conversion creates backend `Routine` records only through proposal review, with the full routine contract preserved.

## Deviations from Plan

None - plan executed as written.

## Issues Encountered

None.

## Verification

- `cd backend; python -m pytest tests/test_journal_processing.py tests/test_journal_proposals.py tests/test_agent_proposal_review.py tests/test_journal_api.py tests/test_audit.py tests/test_actor_scope.py -q` passed: 34 passed.
- `rg -n "sourceRecordId|sourceAnnotationId" backend/app/models/stillhere.py backend/app/services/agent_proposals.py`
- `rg -n "Resolve all generated suggestions before saving this journal entry" backend`
- `rg -n "Routine" backend/tests/test_journal_proposals.py`
- `rg -n "raw transcript|rawTranscript" backend/tests/test_journal_processing.py backend/tests/test_journal_proposals.py`

## User Setup Required

Same as Plan 01 plus real Gemini/ADK runtime credentials for non-test processing:

- `JOURNAL_AI_MODEL`
- `JOURNAL_AI_PROMPT_VERSION`
- `JOURNAL_AI_MAX_OUTPUT_TOKENS`
- Google ADK/Gemini credentials appropriate for local UAT or Cloud Run.

## Next Phase Readiness

Ready for Plan 03 frontend work. The frontend can now rely on authenticated Journal helpers, proposal review endpoints, backend save gate failures, and full routine proposal payloads.

---
*Phase: 04-implement-real-journal-system-and-replace-mock-journal-place*
*Completed: 2026-06-08*
