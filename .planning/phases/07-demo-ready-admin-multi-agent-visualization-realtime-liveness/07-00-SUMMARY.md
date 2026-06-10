---
phase: 07-demo-ready-admin-multi-agent-visualization-realtime-liveness
plan: "00"
subsystem: testing
tags: [pytest, mongodb, fastapi, audit-logs, reminder-agent, agent-feed]

# Dependency graph
requires: []
provides:
  - "conftest fake_db monkeypatch for admin, reminder_agent, budget_agent modules"
  - "D-12 reminder audit-shape failing tests (RED)"
  - "D-04/D-05 agent-feed endpoint failing tests (RED)"
affects:
  - "Phase 07 Wave 1 (implementation of reminder audit writes + agent-feed endpoint)"

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "monkeypatch.setattr with raising=False for resilient test fixtures"
    - "asyncio.run() to drive async reminder functions in sync pytest tests"
    - "FakeDatabase/FakeCollection seeding for audit_logs contract tests"
    - "admin auth test pattern using firebase_tokens + Bearer header"

key-files:
  created:
    - backend/tests/test_reminder_audit.py
    - backend/tests/test_admin_agent_feed.py
  modified:
    - backend/tests/conftest.py

key-decisions:
  - "Added admin, reminder_agent, budget_agent to fake_db monkeypatch with raising=False for resilience"
  - "Direct audit_logs insert_one shape used as contract target (not record_audit_event)"
  - "Tests assert 200/401/403 directly — fail with 404 in Wave 0 red state"
  - "No new pip packages introduced"

requirements-completed: []

# Metrics
duration: 6min
completed: 2026-06-10
---

# Phase 7 Plan 00: Wave 0 Failing Test Scaffolds Summary

**D-12 reminder audit and D-04/D-05 agent-feed contract tests pinned as RED, conftest patched for Wave 1 implementation**

## Performance

- **Duration:** 6 min
- **Started:** 2026-06-10T08:22:38Z
- **Completed:** 2026-06-10T08:29:04Z
- **Tasks:** 3
- **Files modified:** 3 (2 created, 1 modified)

## Accomplishments
- Extended `conftest.py` `fake_db` fixture to monkeypatch `get_database` on `admin`, `reminder_agent`, and `budget_agent` modules (previously unpatched)
- Created `test_reminder_audit.py` with 4 failing tests covering L2/L3/L4 audit_logs write contract and no-raw-PII assertion (D-12)
- Created `test_admin_agent_feed.py` with 5 failing tests covering auth-gating, rich-row shape, `since` filtering, owner isolation, and livenessState inclusion (D-04/D-05)
- All 9 new tests fail for the right reason: reminder_agent doesn't write to audit_logs, agent-feed endpoint doesn't exist (404)
- Full test suite still collects: 148 tests (up from 139), zero import errors

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend conftest fake_db** — `704c4bb` (feat)
2. **Task 2: Write failing reminder-audit tests (D-12)** — `6528643` (test)
3. **Task 3: Write failing agent-feed endpoint tests (D-04/D-05)** — `088f6e2` (test)

## Files Created/Modified
- `backend/tests/conftest.py` — Added `admin`, `reminder_agent`, `budget_agent` imports and `monkeypatch.setattr` stanzas to `fake_db` fixture
- `backend/tests/test_reminder_audit.py` — 4 tests: L2/L3/L4 audit_logs row assertions + raw PII check
- `backend/tests/test_admin_agent_feed.py` — 5 tests: auth-gating, rich-row shape, since filter, owner isolation, livenessState

## Decisions Made
- Used `raising=False` for all three new modules (admin, reminder_agent, budget_agent) to stay resilient if modules restructure
- Mirrored the `_admin_auth` pattern from existing `test_liveness_api.py` for admin-gated endpoint tests
- Used `asyncio.run()` for driving async reminder functions in sync pytest tests (mirrors research doc Pattern Q5)
- Asserted exact expected status codes (200/401/403) rather than accepting 404 — tests fail cleanly with 404 for the right reason

## Deviations from Plan

None — plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness
- Wave 0 Nyquist gate is closed: reminder-audit and agent-feed contracts are pinned as executable RED tests
- Ready for Wave 1 implementation: reminder_agent audit_logs writes (D-12) and `GET /api/admin/users/{user_id}/agent-feed` endpoint (D-04/D-05)
- Full `fake_db` fixture covers all modules Phase 7 touches

---
*Phase: 07-demo-ready-admin-multi-agent-visualization-realtime-liveness*
*Completed: 2026-06-10*
