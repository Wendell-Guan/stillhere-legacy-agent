---
phase: 07-demo-ready-admin-multi-agent-visualization-realtime-liveness
plan: 02
subsystem: api
tags: [fastapi, mongodb, admin, agent-feed, budget, seed]

# Dependency graph
requires:
  - phase: 07-00
    provides: admin.py building blocks, audit_logs + liveness_state collections, budget_snapshots schema
provides:
  - Rich agent-feed endpoint (D-04/D-05/D-06) with owner-isolated audit rows + liveness state + since polling
  - Real budget-snapshot endpoint (D-13) reading actual budget_snapshots with honest empty state
  - Demo-seed driver (D-10) guaranteeing clean checkInFrequencyDays=1 demo user for escalation walk
affects: [07-03 spotlight frontend, admin visualization]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Agent-feed polling: GET /api/admin/users/{id}/agent-feed?since=<iso> returns only rows with createdAt > since"
    - "Honest-empty pattern: budget-snapshot returns {hasData: false} with no fabricated health numbers"
    - "Idempotent seed: POST /api/admin/seed-demo uses update_one upsert + delete_many to guarantee clean state"

key-files:
  created: []
  modified:
    - backend/app/api/admin.py (AgentFeedRow/AgentFeedResponse models, 3 new endpoints)
    - backend/tests/conftest.py (_matches extended with $gt/$gte/$lt/$lte)
    - backend/tests/test_admin_agent_feed.py (budget + seed-demo tests)

key-decisions:
  - "Used sort=[(\"month\", -1)] for budget_snapshots find_one to get latest month snapshot"
  - "URL-decoded timezone offset in since param is repaired via regex before datetime.fromisoformat"
  - "Demo user has deterministic _id 'demo_user_phase7' with checkInFrequencyDays=1 for clean escalation walk"
  - "Seed-demo clears checkins/liveness_state/reminder_logs/audit_logs so simulate starts from ACTIVE"

patterns-established:
  - "Agent-feed: rich audit rows include agentName, evidence[], result{} — not just the 3-field detail projection"
  - "Budget D-13: must never fabricate health/heartbeat values; honest {hasData: false} for empty state"
  - "FakeDB operators: _matches() now handles $gt/$gte/$lt/$lte for test query fidelity"

requirements-completed: []

# Metrics
duration: 25min
completed: 2026-06-10
---

# Phase 07 Plan 02: Admin Backend Read/Seed Surfaces Summary

**Three admin endpoints providing the spotlight frontend's poll payload (rich agent feed + liveness state), real self-monitoring budget data, and a deterministic demo starting point for escalation simulation.**

## Performance

- **Duration:** ~25 min
- **Started:** 2026-06-10T08:50:00Z
- **Completed:** 2026-06-10T09:15:00Z
- **Tasks:** 3 completed (1 TDD with pre-existing RED, 1 full TDD cycle, 1 auto)
- **Files modified:** 3

## Accomplishments
- **Agent-feed endpoint (D-04/D-05/D-06):** `GET /api/admin/users/{id}/agent-feed` returns owner-isolated rich audit rows (agentName, eventType, summary, evidence[], result{}, createdAt) plus current livenessState, with incremental `?since=<iso>` polling
- **Budget-snapshot endpoint (D-13):** `GET /api/admin/users/{id}/budget-snapshot` returns real `budget_snapshots` fields when present and `{hasData: false}` when absent — no fabricated health/heartbeat numbers
- **Demo-seed driver (D-10):** `POST /api/admin/seed-demo` idempotently creates/resets `demo_user_phase7` with `checkInFrequencyDays=1`, emergency contact placeholder, and cleared escalation state for clean ACTIVE→UNRESPONSIVE walk

## Task Commits

Each task was committed atomically:

1. **Task 1: Agent-feed endpoint (TDD GREEN)** - `7460c36` (feat)
2. **Task 2: Budget-snapshot RED** - `e1331ec` (test)
3. **Task 2: Budget-snapshot GREEN** - `31bd02a` (feat)
4. **Task 3: Demo-seed driver** - `cb6bda2` (feat)

## Files Modified
- `backend/app/api/admin.py` - Added `AgentFeedRow` and `AgentFeedResponse` Pydantic models; added 3 admin-gated endpoints: `GET /users/{user_id}/agent-feed`, `GET /users/{user_id}/budget-snapshot`, `POST /seed-demo`; added `DEMO_USER_ID` constant
- `backend/tests/conftest.py` - Extended `_matches()` with `$gt`, `$gte`, `$lt`, `$lte` comparison operators for test query fidelity
- `backend/tests/test_admin_agent_feed.py` - Added 3 budget-snapshot contract tests (auth gating, real data, honest empty) and 3 seed-demo tests (auth gating, idempotency, stale state clearing)

## Decisions Made
- Used `sort=[("month", -1)]` in `find_one` for budget_snapshots to consistently return the latest month's snapshot
- URL-decoded `+` in timezone offset (converted to space by query parsing) is repaired via regex `r' (\d{2}:\d{2})$' → r'+\1'` before `datetime.fromisoformat`
- Demo user uses deterministic `_id = "demo_user_phase7"` to prevent duplicate creation across idempotent calls
- Seed-demo clears `checkins`, `liveness_state`, `reminder_logs`, and `audit_logs` collections so the simulate-missed walk always starts from ACTIVE

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] FakeDatabase _matches() lacked comparison operators**
- **Found during:** Task 1 (agent-feed since filter)
- **Issue:** `_matches()` in conftest.py only handled `$nin` and `$in`; the since filter uses `{"$gt": datetime}` which caused _matches to always return False
- **Fix:** Added `$gt`, `$gte`, `$lt`, `$lte` handling to `_matches()` with proper None guards
- **Files modified:** `backend/tests/conftest.py`
- **Verification:** All 11 agent-feed + budget + seed-demo tests pass
- **Committed in:** `7460c36` (Task 1 commit)

**2. [Rule 1 - Bug] URL query decoding broke ISO timezone offset in since param**
- **Found during:** Task 1 (test_agent_feed_since_param_filters)
- **Issue:** `datetime.isoformat()` produces `+00:00` timezone offset; URL query parsing decodes `+` to space, producing ` 00:00` which `datetime.fromisoformat()` rejects with ValueError
- **Fix:** Added repair regex in the agent-feed endpoint: try `fromisoformat(since)` first; on ValueError, run `re.sub(r' (\d{2}:\d{2})$', r'+\1', since.strip())` and retry
- **Files modified:** `backend/app/api/admin.py`
- **Verification:** `test_agent_feed_since_param_filters` passes (200 with correct filtering)
- **Committed in:** `7460c36` (Task 1 commit)

**3. [Rule 1 - Bug] Seed-demo tests called async FakeCollection methods synchronously**
- **Found during:** Task 3 (seed-demo tests)
- **Issue:** Test assertions used `fake_db["col"].find_one(...)` and `.count_documents(...)` which are `async def` methods returning coroutines; called from sync test functions, they produced `TypeError: 'coroutine' object is not subscriptable`
- **Fix:** Replaced async method calls with direct document list access filtering on `fake_db["col"].documents`
- **Files modified:** `backend/tests/test_admin_agent_feed.py`
- **Verification:** All 3 seed-demo tests pass (auth gating, idempotency, stale state clearing)
- **Committed in:** `cb6bda2` (Task 3 commit)

---

**Total deviations:** 3 auto-fixed (2 Rule 1 bugs, 1 Rule 3 blocking)
**Impact on plan:** All auto-fixes necessary for test correctness and endpoint functionality. No scope creep.

## Issues Encountered
- None — all issues were caught by auto-fix deviation rules and resolved inline.

## User Setup Required
None — no external service configuration required. All three endpoints use existing MongoDB collections and admin auth infrastructure.

## Next Phase Readiness
- Agent-feed endpoint ready for spotlight frontend polling with rich rows + liveness state + since filter
- Budget-snapshot endpoint ready for honest self-monitoring display
- Seed-demo driver ready for deterministic escalation walk simulation
- Ready for 07-03 (spotlight frontend integration)

---
*Phase: 07-demo-ready-admin-multi-agent-visualization-realtime-liveness*
*Completed: 2026-06-10*
