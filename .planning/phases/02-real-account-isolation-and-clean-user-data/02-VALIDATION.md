---
phase: 02
slug: real-account-isolation-and-clean-user-data
status: approved
nyquist_compliant: true
wave_0_complete: false
created: 2026-06-07
---

# Phase 02 - Validation Strategy

> Per-phase validation contract for authenticated account isolation, actor scoping, audit logging, cleanup tooling, and blank authenticated UI states.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | pytest + pytest-asyncio + httpx for backend; existing ESLint/Next build/Playwright for frontend |
| **Config file** | none yet - Wave 0 installs backend test dependencies and creates test fixtures |
| **Quick run command** | `cd backend && python -m pytest -q` |
| **Full suite command** | `cd backend && python -m pytest -q && cd ../frontend && npm run lint && npm run build` |
| **Estimated runtime** | ~90 seconds after dependencies are installed |

---

## Sampling Rate

- **After every task commit:** Run `cd backend && python -m pytest -q` when backend or scripts changed; run `cd frontend && npm run lint` when frontend changed.
- **After every plan wave:** Run `cd backend && python -m pytest -q && cd ../frontend && npm run lint && npm run build`.
- **Before `$gsd-verify-work`:** Full suite must be green. Add `cd frontend && npm run test:e2e` if owner-route blank states changed.
- **Max feedback latency:** 120 seconds for quick backend/frontend checks.

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 1 | AUTH-02 | T-02-01 | Missing bearer token returns 401 and writes no MongoDB documents | integration | `cd backend && python -m pytest -q` | W0 | pending |
| 02-01-02 | 01 | 1 | AUTH-02 | T-02-02 | Invalid/expired Firebase token returns 401 and writes no MongoDB documents | integration | `cd backend && python -m pytest -q` | W0 | pending |
| 02-01-03 | 01 | 1 | AUTH-02, OPS-04 | T-02-03 | Missing Firebase config fails protected APIs closed without `demo_user` fallback | unit/integration | `cd backend && python -m pytest -q` | W0 | pending |
| 02-01-04 | 01 | 1 | DATA-06, OPS-01 | T-02-04 | Health/readiness behavior remains intentional for Cloud Run without opening protected writes | integration | `cd backend && python -m pytest -q` | W0 | pending |
| 02-02-01 | 02 | 2 | AUTH-03, DATA-02 | T-02-05 | Owner A cannot read or write Owner B scoped records | integration | `cd backend && python -m pytest -q` | W0 | pending |
| 02-02-02 | 02 | 2 | AUTH-04 | T-02-06 | Owner, emergency contact, recipient, and service/job actors are distinguishable and denied by default outside their scope | unit/integration | `cd backend && python -m pytest -q` | W0 | pending |
| 02-02-03 | 02 | 2 | DATA-05 | T-02-07 | Protected writes and actor failures emit redacted audit events | integration | `cd backend && python -m pytest -q` | W0 | pending |
| 02-02-04 | 02 | 2 | DATA-05 | T-02-08 | Audit payload summaries do not contain raw `secretPassphrase`, private messages, or sensitive legacy payload values | unit | `cd backend && python -m pytest -q` | W0 | pending |
| 02-03-01 | 03 | 3 | DATA-02, DATA-05 | T-02-09 | Demo cleanup dry-run mutates nothing and reports matched collection counts/IDs | integration/script | `cd backend && python -m pytest -q` | W0 | pending |
| 02-03-02 | 03 | 3 | DATA-02 | T-02-10 | Cleanup `--apply` only mutates matched demo name/ID records and is safe to rerun | integration/script | `cd backend && python -m pytest -q` | W0 | pending |
| 02-03-03 | 03 | 3 | AUTH-01, AUTH-03 | T-02-11 | Authenticated blank bootstrap stays blank and does not merge/upload old global demo localStorage | frontend/unit/e2e | `cd frontend && npm run lint && npm run build` | existing | pending |
| 02-03-04 | 03 | 3 | AUTH-03, DATA-01 | T-02-12 | Authenticated owner UI renders blank states and does not show Emma, Daniel, `demo_user`, or removed fixtures | frontend/e2e | `cd frontend && npm run test:e2e` | existing | pending |
| 02-03-05 | 03 | 3 | OPS-04 | T-02-13 | README and `.env.example` document Firebase/Auth setup and remove normal `DEMO_USER_ID` usage | source assertion | `rg "DEMO_USER_ID|demo_user" README.md backend .env.example frontend/src` | existing | pending |

*Status: pending · green · red · flaky*

---

## Wave 0 Requirements

- [ ] `backend/tests/conftest.py` - FastAPI app fixture, dependency overrides, fake/test DB helpers, audit assertions.
- [ ] `backend/tests/test_auth.py` - missing/invalid token and Firebase config fail-closed tests.
- [ ] `backend/tests/test_actor_scope.py` - actor context and owner isolation tests.
- [ ] `backend/tests/test_audit.py` - redaction and protected write/failure audit tests.
- [ ] `backend/tests/test_cleanup_demo_records.py` - dry-run/apply cleanup script behavior.
- [ ] `backend/requirements.txt` - add test dependencies or split a dev requirements file.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Local Firebase/Auth emulator or test project token reaches protected API | AUTH-01, AUTH-02, OPS-04 | Requires external Firebase project/emulator credentials | Configure Firebase client/admin project values, sign in locally, call `/api/me/bootstrap`, and confirm 200 with blank scoped data. |
| Cleanup dry-run reviewed before apply against intended Atlas DB | DATA-02, DATA-05 | Human must confirm false-positive risk for full-database Emma/Daniel matching | Run cleanup script without `--apply`, inspect matched counts/IDs, then run with `--apply` only after review. |
| UI copy does not imply private release or legal-will replacement | UI-05 carry-forward, AUTH-03 | Product safety copy benefits from human review | Review owner blank states, public verification, and recipient routes in browser before final verification. |

---

## Validation Sign-Off

- [x] All planned behavior has automated or explicit manual verification.
- [x] Sampling continuity: no 3 consecutive tasks without automated verify.
- [x] Wave 0 covers missing backend test infrastructure.
- [x] No watch-mode flags in verification commands.
- [x] Feedback latency target is under 120 seconds.
- [x] `nyquist_compliant: true` set in frontmatter.

**Approval:** approved 2026-06-07
