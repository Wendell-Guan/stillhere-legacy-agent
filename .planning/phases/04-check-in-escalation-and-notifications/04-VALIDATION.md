---
phase: 04
slug: check-in-escalation-and-notifications
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-06-06T20:50:55-04:00
---

# Phase 04 - Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest for FastAPI backend; Playwright for frontend flows |
| **Config file** | `backend/pyproject.toml` or `backend/pytest.ini`; `frontend/playwright.config.ts` |
| **Quick run command** | `cd backend && pytest -q tests/test_escalation_state.py tests/test_notification_attempts.py tests/test_verification_tokens.py` |
| **Full suite command** | `cd backend && pytest -q && cd ../frontend && npm run lint && npm run test:e2e` |
| **Estimated runtime** | ~90-180 seconds after backend test infrastructure exists |

---

## Sampling Rate

- **After every task commit:** Run the relevant backend pytest file or frontend route test named in the task.
- **After every plan wave:** Run `cd backend && pytest -q` plus the relevant Playwright route tests.
- **Before `$gsd-verify-work`:** Full suite must be green: `cd backend && pytest -q && cd ../frontend && npm run lint && npm run test:e2e`.
- **Max feedback latency:** 180 seconds for the phase suite after dependencies are installed.

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 04-01-01 | 04-01 | 1 | CHECK-01 | T-04-01 | Only explicit authenticated owner check-ins reset liveness | API/unit | `cd backend && pytest -q tests/test_checkins.py` | no - Wave 0 creates | pending |
| 04-01-02 | 04-01 | 1 | CHECK-02 | T-04-02 | Dashboard shows liveness without private payload data | E2E/API | `cd frontend && npm run test:e2e -- --grep "liveness"` | partial - extend existing Playwright tests | pending |
| 04-02-01 | 04-02 | 2 | ESC-01 | T-04-03 | Invalid escalation transitions are rejected | unit | `cd backend && pytest -q tests/test_escalation_state.py` | no - Wave 0 creates | pending |
| 04-02-02 | 04-02 | 2 | ESC-02 | T-04-04 | State jumper is demo/dev/test only and always audited | API/E2E | `cd backend && pytest -q tests/test_escalation_simulation.py` | no - Wave 0 creates | pending |
| 04-02-03 | 04-02 | 2 | ESC-03 | T-04-05 | Verification token is short-lived, single-use, and does not reveal private content | API/E2E | `cd backend && pytest -q tests/test_verification_tokens.py` | no - Wave 0 creates | pending |
| 04-03-01 | 04-03 | 3 | ESC-04 | T-04-06 | Scheduled sweeps can retry without duplicate transitions or sends | unit/integration | `cd backend && pytest -q tests/test_escalation_sweep.py tests/test_notification_attempts.py` | no - Wave 0 creates | pending |
| 04-03-02 | 04-03 | 3 | NOTF-01, NOTF-02, NOTF-04 | T-04-07 | FCM/email attempts store status/errors/provider IDs without private payloads | unit/API | `cd backend && pytest -q tests/test_notification_attempts.py` | no - Wave 0 creates | pending |
| 04-03-03 | 04-03 | 3 | OPS-02 | T-04-08 | Scheduled endpoint/job requires service identity and records retry evidence | manual + unit | `cd backend && pytest -q tests/test_scheduler_auth.py` | no - Wave 0 creates | pending |

*Status: pending / green / red / flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/test_checkins.py` - stubs for CHECK-01 and CHECK-02.
- [ ] `backend/tests/test_escalation_state.py` - stubs for ESC-01 and owner reset behavior.
- [ ] `backend/tests/test_escalation_simulation.py` - stubs for ESC-02 and dev/test actor gating.
- [ ] `backend/tests/test_verification_tokens.py` - stubs for ESC-03 and short-lived single-use verification tokens.
- [ ] `backend/tests/test_escalation_sweep.py` - stubs for ESC-04 and scheduled retry idempotency.
- [ ] `backend/tests/test_notification_attempts.py` - stubs for NOTF-01, NOTF-02, and NOTF-04.
- [ ] `backend/tests/test_scheduler_auth.py` - stubs for OPS-02 service/job authentication assumptions.
- [ ] Backend pytest/httpx test dependencies installed by the earlier backend foundation phase or by the first Phase 4 backend task if still missing.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Cloud Scheduler OIDC authentication to scheduled target | OPS-02 | Requires deployed Google Cloud resources or emulator-equivalent credentials | Deploy scheduled target in staging, invoke Cloud Scheduler with service account OIDC token, and confirm backend accepts only the configured service identity. |
| FCM/email credentials are runtime secrets | NOTF-01, NOTF-02 | Requires environment-specific Secret Manager configuration | Confirm provider credentials are loaded from Secret Manager or approved runtime env, not committed files, and no raw tokens appear in logs. |
| Notification bodies contain no private payloads | NOTF-01, NOTF-02, NOTF-04 | Provider consoles/logs are outside unit test scope | Send staging FCM/email attempts and inspect stored attempt records and provider console bodies for safe reminder/verification copy only. |

---

## Validation Sign-Off

- [x] All tasks have automated verify targets or Wave 0 dependencies.
- [x] Sampling continuity: no 3 consecutive tasks without automated verify.
- [x] Wave 0 covers all missing test references.
- [x] No watch-mode flags.
- [x] Feedback latency target is under 180 seconds after dependencies exist.
- [x] `nyquist_compliant: true` set in frontmatter.

**Approval:** pending
