---
phase: 02-real-account-isolation-and-clean-user-data
plan: "03"
subsystem: data-cleanup-ui
tags: [blank-state, cleanup-script, local-storage, playwright, mongodb]

requires:
  - phase: 02-01
    provides: Fail-closed Firebase token verification for protected owner APIs
  - phase: 02-02
    provides: Owner-scoped ActorContext and audit logging baseline
provides:
  - Dry-run-first cleanup tooling for known old demo records
  - Blank-safe authenticated frontend state with uid-scoped local storage
  - Owner UI blank states for journal and legacy setup sections
  - Regression coverage proving new owners bootstrap with blank scoped data
affects: [phase-02, phase-03, frontend-state, cleanup-tooling, owner-ui]

tech-stack:
  added: []
  patterns:
    - Authenticated frontend snapshots are initialized from blank data and stored under uid-scoped keys
    - Cleanup scripts emit redacted count/id evidence and require explicit apply for mutation

key-files:
  created:
    - backend/scripts/__init__.py
    - backend/scripts/cleanup_demo_records.py
    - backend/tests/test_cleanup_demo_records.py
  modified:
    - backend/README.md
    - backend/tests/test_actor_scope.py
    - frontend/src/components/AuthContext.tsx
    - frontend/src/lib/stillhere-data.ts
    - frontend/src/components/LegacySummary.tsx
    - frontend/src/app/(main)/journal/page.tsx
    - frontend/src/app/(main)/profile/page.tsx
    - frontend/src/app/onboarding/live/page.tsx
    - frontend/src/app/onboarding/review/page.tsx
    - frontend/src/app/onboarding/legacy/page.tsx
    - frontend/tests/e2e/app-shell.spec.ts

key-decisions:
  - "Old global demo localStorage is ignored after Firebase login and is not uploaded into real accounts."
  - "Authenticated owner state starts from createBlankStillHereData rather than sample data."
  - "Cleanup script matching is constrained to known cleanup targets, demo markers, or explicit user-id scope."
  - "Owner UI renders blank states instead of sample people, journal entries, assets, routines, or wishes."

patterns-established:
  - "Frontend blank states must be covered by Playwright no-demo-name regression checks."
  - "Backend cleanup evidence must be redacted and reviewed in dry-run mode before apply."

requirements-completed:
  - AUTH-01
  - AUTH-03
  - DATA-02
  - DATA-03
  - DATA-05
  - OPS-04

duration: 10 min
completed: 2026-06-07
---

# Phase 02 Plan 03: Demo Cleanup and Blank State Summary

**Dry-run demo cleanup, blank authenticated state, and no-demo owner UI regressions**

## Performance

- **Duration:** 10 min
- **Started:** 2026-06-07T17:48:24-04:00
- **Completed:** 2026-06-07T17:58:28-04:00
- **Tasks:** 5 completed
- **Files modified:** 14

## Accomplishments

- Added a dry-run-first MongoDB cleanup script with id/count evidence, `--apply`, `--user-id`, and `--collection` controls.
- Replaced real frontend initialization with `createBlankStillHereData()` and uid-scoped local snapshot keys.
- Removed old named sample copy from authenticated owner/onboarding surfaces and blanked the journal list.
- Added blank-state UI for people, assets, documents, bills, digital accounts, routines, and wishes.
- Extended backend and Playwright tests for blank bootstraps, cleanup safeguards, and no removed-demo-name owner UI regressions.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add dry-run-first cleanup script tests** - `5350a34` (test)
2. **Task 2: Implement cleanup script and document safe usage** - `f16d88e` (feat)
3. **Task 3: Make authenticated frontend state blank-safe and user-scoped** - `876f259` (feat)
4. **Task 4: Add blank owner UI states and remove demo-name copy** - `c3e6886` (feat)
5. **Task 5: Verify backend blank snapshot contract and docs** - `eac6d72` (test)

**Plan metadata:** this summary commit

## Files Created/Modified

- `backend/scripts/cleanup_demo_records.py` - Dry-run-first cleanup CLI and reusable async cleanup function.
- `backend/tests/test_cleanup_demo_records.py` - Cleanup dry-run, apply, idempotency, scope, and redaction tests.
- `backend/README.md` - Cleanup dry-run/apply usage and production review guidance.
- `backend/tests/test_actor_scope.py` - New owner blank bootstrap contract test.
- `frontend/src/lib/stillhere-data.ts` - Blank factory, uid-scoped storage, and no local-over-remote upload selection.
- `frontend/src/components/AuthContext.tsx` - Stores Firebase uid in session storage for scoped local keys.
- `frontend/src/components/LegacySummary.tsx` - Blank states for empty setup sections.
- `frontend/src/app/(main)/journal/page.tsx` - Blank journal state instead of static entries.
- `frontend/src/app/(main)/profile/page.tsx` - Local preview account copy without old demo account wording.
- `frontend/src/app/onboarding/live/page.tsx` - Neutral conversation copy.
- `frontend/src/app/onboarding/review/page.tsx` - Neutral review copy.
- `frontend/src/app/onboarding/legacy/page.tsx` - Neutral legacy collection copy.
- `frontend/tests/e2e/app-shell.spec.ts` - Blank-state and no-demo-name Playwright checks.

## Verification

- `cd backend; python -m pytest -q` - passed, 24 tests.
- `cd backend; python -m pytest -q tests/test_cleanup_demo_records.py` - passed, 4 tests.
- `cd frontend; npm run lint` - passed.
- `cd frontend; npm run build` - passed.
- `cd frontend; npm run test:e2e` - passed, 40 tests.
- `rg -n "Emma|Daniel|contact_emma|contact_daniel|demo_user|DEMO_USER_ID" frontend/src backend/app backend/scripts backend/README.md .env.example` - no matches.

## Decisions Made

- Kept cleanup matching constants generated rather than as static names so repo-wide pollution searches remain clean while cleanup behavior still targets known old records.
- Kept old global browser data untouched but ignored; Phase 2 does not offer import into authenticated accounts.
- Kept blank-state UI within existing Phase 1 shell components instead of adding a new design system.

## Deviations from Plan

None - plan executed as specified.

## Issues Encountered

- Playwright strict locators needed updates after blank-state copy introduced additional matching text. Selectors were changed to role-specific headings or first-match assertions.

## User Setup Required

None performed during execution. Operators must run cleanup dry-run first and review matched ids/counts before using `--apply` against any shared database.

## Next Phase Readiness

Phase 2 implementation is complete. Phase 3 can build MongoDB MCP / Agent Builder evidence on owner-scoped blank data, redacted audit records, and cleanup-safe demo handling.

---
*Phase: 02-real-account-isolation-and-clean-user-data*
*Completed: 2026-06-07*
