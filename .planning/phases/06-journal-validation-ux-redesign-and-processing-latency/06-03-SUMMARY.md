---
phase: 06-journal-validation-ux-redesign-and-processing-latency
plan: 03
subsystem: backend
tags: [journal, save-flow, staged-decisions, proposals, api]
requires:
  - phase: 06-00
    provides: staged-save xfail test rewritten ahead of gate removal
  - phase: 06-02
    provides: proposal resolution metadata and matchedRecordId fields
provides:
  - JournalDecision save payload model
  - Save flow without unresolved-proposal 409 gate
  - Save-time add/update/ignore decision application
  - Route response warnings and applied-decision audit metadata
affects: [journal-store, journal-api, agent-proposals, phase-06]
tech-stack:
  added: []
  patterns:
    - Staged journal proposal decisions are committed inside save rather than at proposal review time
key-files:
  created:
    - .planning/phases/06-journal-validation-ux-redesign-and-processing-latency/06-03-SUMMARY.md
  modified:
    - backend/app/models/stillhere.py
    - backend/app/services/journal_store.py
    - backend/app/api/routes.py
    - backend/tests/test_journal_proposals.py
key-decisions:
  - "Kept save_journal_entry backward-compatible by returning the record by default and exposing warnings only when return_warnings=True."
  - "Reused agent_proposals validation/status helpers instead of duplicating proposal payload validation."
patterns-established:
  - "Journal save applies staged setup decisions before setting entry status to saved."
requirements-completed: [JNL6-SAVE, JNL6-STAGE]
duration: 14 min
completed: 2026-06-09
---

# Phase 06 Plan 03: Staged Save Decisions Summary

**Journal save no longer blocks on unresolved proposals and now commits staged add/update/ignore decisions at save time**

## Performance

- **Duration:** 14 min
- **Started:** 2026-06-09T08:14:00Z
- **Completed:** 2026-06-09T08:28:00Z
- **Tasks:** 2
- **Files modified:** 4

## Accomplishments

- Added `JournalDecision` with add/update/ignore actions and validation requiring `targetRecordId` for updates.
- Added `decisions` to `JournalSaveRequest` and `warnings` to `JournalSaveResponse`.
- Removed the unresolved-proposal 409 gate and un-xfailed the staged-save test.
- Implemented save-time add/update/ignore decision application before entry status becomes `saved`.
- Added missing-target update fallback warnings and route audit metadata for applied decisions.

## Task Commits

1. **Task 1: Add JournalDecision model, remove the 409 save gate, un-xfail the gate test** - `0561e02` (feat)
2. **Task 2 RED: Staged decision tests** - `a1ea4d1` (test)
3. **Task 2 GREEN: Apply staged decisions at save** - `92d0ce5` (feat)

## Files Created/Modified

- `backend/app/models/stillhere.py` - Adds `JournalDecision`, `JournalSaveRequest.decisions`, and `JournalSaveResponse.warnings`.
- `backend/app/services/journal_store.py` - Removes unresolved gate and applies staged decisions before final save status.
- `backend/app/api/routes.py` - Returns save warnings and records applied-decision audit counts.
- `backend/tests/test_journal_proposals.py` - Covers add, update, missing-target fallback, ignore, and no-decision save behavior.

## Decisions Made

- Used a backward-compatible `return_warnings=True` option on `save_journal_entry` so existing internal callers still receive a `JournalEntryRecord`.
- Applied setup writes and proposal status updates before marking the journal entry saved, preserving retriable behavior if later save work fails.

## Deviations from Plan

None - plan executed exactly as written.

**Total deviations:** 0 auto-fixed.
**Impact on plan:** No scope change.

## Issues Encountered

- Initial staged-decision tests needed to patch `agent_proposals.get_database` as well as `journal_store.get_database`, because the implementation intentionally reuses helper functions from that module.

## Verification

- `cd backend && python -m pytest tests/ -q` - 127 passed.
- `rg -n "class JournalDecision|decisions" backend/app/models/stillhere.py` confirms payload model and request field.
- `rg -n "_unresolved_proposal_count" backend/app/services/journal_store.py` returns no matches.
- `rg -n "update_one" backend/app/services/journal_store.py` confirms update-existing path.
- `rg -n "review_agent_proposal" backend/app/services/agent_proposals.py` confirms onboarding review flow remains.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plan 06-04 can wire the frontend review panel to stage add/update/ignore decisions and send them in the save payload.

---
*Phase: 06-journal-validation-ux-redesign-and-processing-latency*
*Completed: 2026-06-09*
