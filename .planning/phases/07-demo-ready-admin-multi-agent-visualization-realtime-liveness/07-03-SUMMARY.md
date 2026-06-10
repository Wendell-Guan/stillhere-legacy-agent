---
phase: 07-demo-ready-admin-multi-agent-visualization-realtime-liveness
plan: 03
subsystem: frontend
tags: [nextjs, react, admin, spotlight, polling, layout]

# Dependency graph
requires:
  - phase: 07-02
    provides: agent-feed endpoint, seed-demo driver, budget-snapshot endpoint
provides:
  - Single-user spotlight shell (D-08) — user picker + seed-demo button + wide two-column layout
  - useAgentFeed polling hook (D-11) — ~2.5s interval, forcePoll() delayed poll, visitedStates + rosterLastSeen tracking, simulate counter lifecycle
  - Shared frontend contracts (types.ts) — feed types, liveness constants, AGENT_NAMES roster, MAIN_PIPELINE/BRANCH_STATES, three component prop interfaces
  - Three compile-ready stub components at final import paths for parallel Wave 3
affects: [07-04 StateMachineMap, 07-05 LiveLogFeed, 07-06 OperatorControls]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Polling hook: setInterval(poll, 2500) keyed on selectedUserId; since-cursor incremental merge deduped by id"
    - "forcePoll = setTimeout(poll, 1000) — delayed, not immediate, to clear async Gemini ADK state-write lag (Pitfall 5)"
    - "Stub-first interface: prop interfaces in types.ts + placeholder components so Wave 3 plans overwrite only their own file (zero page.tsx conflict)"

key-files:
  created:
    - frontend/src/app/admin/components/types.ts
    - frontend/src/app/admin/components/useAgentFeed.ts
    - frontend/src/app/admin/components/StateMachineMap.tsx (stub)
    - frontend/src/app/admin/components/LiveLogFeed.tsx (stub)
    - frontend/src/app/admin/components/OperatorControls.tsx (stub)
  modified:
    - frontend/src/app/admin/page.tsx (spotlight shell, picker, seed button, two-column layout)

key-decisions:
  - "Two-column layout uses flex-basis:0 with grow ratio 1.25:1 (not 55%/45%) so the 16px gap doesn't force a wrap"
  - "Legacy per-user override/reset list preserved inside a <details> for continuity"
  - "selectedUserId change clears feed/visitedStates/lastSeen and resets simulate counter (Pitfall 4)"

patterns-established:
  - "Spotlight: one poll loop feeds all panels; selectedUserId is the single source of truth"
  - "AppUI primitives reused standalone (not wrapped in .app-frame) per UI-SPEC §6"

requirements-completed: []

# Metrics
duration: ~40min (incl. verification debugging)
completed: 2026-06-10
---

# Phase 07 Plan 03: Admin Spotlight Shell + Shared Contracts + Polling Engine

**Restructured `/admin` into a single-user spotlight with a user picker, seed-demo button, and a live polling hook — plus the shared types, prop interfaces, and stub components that let Wave 3's three real components be built in parallel.**

## Accomplishments
- **Shared contracts (`types.ts`):** `LivenessState`, `ALL_STATES`/`STATE_LABELS`/`STATE_COLOR`/`MOOD_COLOR`, `AdminUserRow`/`AdminUserDetail`/`AdminStats`, new `AgentFeedRow`/`AgentFeedResponse`, `AGENT_NAMES` (exactly six real emitters, D-07), `MAIN_PIPELINE`/`BRANCH_STATES` (D-01), and the three component prop interfaces.
- **Polling hook (`useAgentFeed`, D-11):** ~2.5s interval keyed on `selectedUserId`; since-cursor incremental merge deduped by id; folds `result.previousState/nextState` + current state into `visitedStates`; tracks `rosterLastSeen[agentName]`; owns the `simulateDaysAgo` counter (bump/reset); `forcePoll()` runs a delayed `setTimeout(poll, 1000)` to clear Gemini ADK write lag.
- **Spotlight shell (`page.tsx`, D-08):** sticky header + Seed/Refresh, real stats row, Spotlight User picker (default first user), wide two-column layout (left map ~55%, right controls+feed ~45%), legacy override/reset list preserved in a `<details>`.
- **Stub components:** `StateMachineMap`/`LiveLogFeed`/`OperatorControls` at final import paths satisfying the prop interfaces — overwritten by Plans 04/05/06.

## Task Commits
1. **Task 1: Shared types + prop interfaces** — `6962bc0` (feat)
2. **Task 2: useAgentFeed polling hook** — `16e9a72` (feat)
3. **Task 3: Spotlight shell + stubs** — `08f3528` (feat)
4. **Verification fixes (layout + backend 500s)** — see Deviations

## Deviations from Plan

### Bugs found during the human-verify checkpoint (Rule 1)

**1. Two-column layout wrapped into a single column**
- **Issue:** `flex: "1 1 55%"` + `flex: "1 1 45%"` sum to exactly 100%; the `gap: 16` pushed the total past the container width, so flexbox wrapped the columns onto separate rows.
- **Fix:** Switched to `flex-basis: 0` with grow ratios `1.25 : 1` (same ~55/45 split); wrap is now driven by `minWidth` only.
- **File:** `frontend/src/app/admin/page.tsx`

**2. `GET /api/admin/users` 500 — mixed naive/aware datetime sort**
- **Issue:** sort fallback for missing `createdAt` was timezone-aware (`datetime.min` + UTC) but PyMongo returns naive datetimes; one real user has `createdAt: null`, so `sort()` compared aware-vs-naive → `TypeError`.
- **Fix:** `_sort_key` normalizes every value to naive UTC.
- **File:** `backend/app/api/admin.py` (Plan 02 endpoint)

**3. `GET /api/admin/users/{id}/agent-feed` 500 — legacy non-dict `result`**
- **Issue:** `AgentFeedRow.result` is typed `dict`, but legacy `audit_logs` rows store `result` as the string `"success"`; Pydantic rejected them.
- **Fix:** Coerce non-dict `result` to `{"status": str(...)}` and harden `evidence` similarly.
- **File:** `backend/app/api/admin.py` (Plan 02 endpoint)

**4. Error middleware restored to CORS-safe behavior**
- **Issue:** `main.py` had been changed (prior forked session) to `print + raise`; re-raising bypasses CORSMiddleware so the browser saw a "CORS error" instead of a clean 500.
- **Fix:** Log the traceback **and** return a JSON 500 so CORS headers flow.
- **File:** `backend/app/main.py`

---

**Total deviations:** 4 (1 layout, 2 backend 500s on Plan 02 surface, 1 middleware restore). All discovered during 07-03 verification; no scope creep.

## Operational note
The backend dev server must be started with `--reload`; it was originally launched without it, so fixes did not take effect until restart. Uvicorn WatchFiles reload hung once mid-session on Windows — a hard restart cleared it.

## Next Phase Readiness
- Shared `types.ts` prop interfaces frozen → Wave 3 plans (04/05/06) can build in parallel, each overwriting only its own stub.
- `useAgentFeed` outputs (`livenessState`, `feed`, `visitedStates`, `rosterLastSeen`, `forcePoll`, simulate controls) are threaded as props and ready to consume.
- Human-verify checkpoint **approved** (stats, picker, ~2.5s polling, seed, wide two-column layout confirmed).

---
*Phase: 07-demo-ready-admin-multi-agent-visualization-realtime-liveness*
*Completed: 2026-06-10*
