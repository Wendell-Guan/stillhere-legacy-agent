---
phase: 7
slug: demo-ready-admin-multi-agent-visualization-realtime-liveness
status: approved
nyquist_compliant: true
wave_0_complete: false
created: 2026-06-10
---

# Phase 7 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Testable surface is backend-heavy (new agent-feed endpoint + reminder audit
> writes); the frontend visualization is largely manual/visual verification.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest (backend) + Playwright (frontend e2e) |
| **Config file** | `backend/tests/conftest.py` (fake Mongo + monkeypatched `get_database`); `frontend/playwright.config.ts` |
| **Quick run command** | `cd backend && .venv/Scripts/python -m pytest tests/test_admin_agent_feed.py tests/test_reminder_audit.py -q` |
| **Full suite command** | `cd backend && .venv/Scripts/python -m pytest -q` |
| **Estimated runtime** | ~20–40 seconds (backend); Playwright e2e separate |

---

## Sampling Rate

- **After every task commit:** Run the quick command for the new test file(s).
- **After every plan wave:** Run the full backend suite.
- **Before `/gsd:verify-work`:** Full backend suite green; manual demo walkthrough done.
- **Max feedback latency:** ~40 seconds (backend quick path).

---

## Per-Task Verification Map

> Populated by the planner / nyquist auditor once PLAN.md task IDs exist. The
> rows below are the anchor verifications this phase MUST achieve.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 07-00 (reminder-audit stub) → 07-01-01 | 00→01 | 0→1 | D-12 | T-07-01 | ReminderAgent audit rows are owner-scoped; no sensitive payload (phone/email body) in audit doc | unit | `pytest tests/test_reminder_audit.py -q` | ❌ W0 (created by 07-00) | ⬜ pending |
| 07-00 (agent-feed stub) → 07-02-01 | 00→02 | 0→1 | D-04/D-05 | T-07-02 | `/agent-feed` requires admin actor; returns only requested user's audit rows + current state | unit | `pytest tests/test_admin_agent_feed.py -q` | ❌ W0 (created by 07-00) | ⬜ pending |
| 07-02-03 (simulate/seed) | 02 | 1 | D-10 | — | Each call backdates one more day; walks ACTIVE→CHECKIN_MISSED→AT_RISK→UNRESPONSIVE | unit | `pytest tests/test_admin_agent_feed.py -k simulate -q` | ❌ W0 (created by 07-00) | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_reminder_audit.py` — failing stubs: L2/L3/L4 success branches insert an `audit_logs` doc with `agentName="ReminderAgent"`, scoped to `userId`, no sensitive fields (D-12).
- [ ] `backend/tests/test_admin_agent_feed.py` — failing stubs: `GET /api/admin/users/{id}/agent-feed` returns rich audit rows (`agentName/evidence/result`) + current `liveness_state`, admin-gated, owner-isolated; `since` filter works.
- [ ] Reuse existing `conftest.py` fake-db fixtures and the admin-actor pattern from `test_liveness_api.py` / `test_actor_scope.py` — no new framework install needed.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| State-machine map renders all 11 states, lights current, travelling-token animates on transition | D-01/D-02/D-03 | Visual/animation — not assertable in unit tests | Run app, open `/admin`, pick demo user, press Simulate; watch token slide ACTIVE→CHECKIN_MISSED |
| Agent roster chips pulse when their agent emits; feed shows inline evidence | D-04/D-05 | Visual + timing | Drive a transition; confirm ReminderAgent/StatusDetection rows appear with evidence inline |
| Polling refreshes within ~2–3s and immediately after a driver click | D-11 | Timing/UX | Click a driver; confirm map+feed update within ~1s |
| Budget tile shows real `budget_snapshots` data, no fake health gauges | D-13 | Depends on real budget data presence | Confirm tile reads actual collection; absent data shows honest empty state |

---

## Validation Sign-Off

- [ ] All backend tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive backend tasks without automated verify
- [ ] Wave 0 covers the reminder-audit and agent-feed contracts
- [ ] No watch-mode flags
- [ ] Feedback latency < 40s
- [x] `nyquist_compliant: true` set in frontmatter (backend tasks mapped to plans 07-00/07-01/07-02)

**Approval:** approved 2026-06-10
