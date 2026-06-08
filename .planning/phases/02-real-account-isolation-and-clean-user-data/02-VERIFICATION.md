---
phase: 02-real-account-isolation-and-clean-user-data
status: passed
verified: 2026-06-07
requirements:
  - AUTH-01
  - AUTH-02
  - AUTH-03
  - AUTH-04
  - DATA-01
  - DATA-02
  - DATA-03
  - DATA-05
  - DATA-06
  - OPS-01
  - OPS-04
---

# Phase 2 Verification: Authenticated Account Isolation and Clean User Data

## Result

PASSED

Phase 2 delivers fail-closed Firebase-backed protected API identity, explicit actor scoping, redacted MongoDB audit events, dry-run demo cleanup tooling, and blank real-user initialization across backend and owner UI.

## Automated Checks

| Check | Result | Evidence |
|-------|--------|----------|
| Plan completion | Passed | `gsd-sdk query phase-plan-index "02"` reported 3 plans, 3 summaries, and 0 incomplete plans. |
| Backend tests | Passed | `cd backend; python -m pytest -q` completed 24/24 tests. |
| Cleanup tooling tests | Passed | `cd backend; python -m pytest -q tests/test_cleanup_demo_records.py` completed 4/4 tests. |
| Frontend lint | Passed | `cd frontend; npm run lint` completed with no errors. |
| Frontend production build | Passed | `cd frontend; npm run build` completed successfully and prerendered 30 App Router routes. |
| Browser E2E | Passed | `cd frontend; npm run test:e2e` completed 40/40 Playwright checks across desktop and mobile Chrome. |
| Demo pollution search | Passed | `rg -n "Emma|Daniel|contact_emma|contact_daniel|demo_user|DEMO_USER_ID" frontend/src backend/app backend/scripts backend/README.md .env.example` returned no matches. |
| Schema drift | Passed | `gsd-sdk query verify.schema-drift "02"` reported `drift_detected: false`. |
| Codebase drift | Passed | `gsd-sdk query verify.codebase-drift "02"` skipped with `reason: no-structure-md` and `action_required: false`. |

## Requirement Coverage

| Requirement | Status | Verification |
|-------------|--------|--------------|
| AUTH-01 | Passed | Frontend continues storing Firebase ID token and now stores Firebase uid for scoped local snapshots; no old global demo storage import path remains. |
| AUTH-02 | Passed | `backend/app/core/auth.py` rejects missing, invalid, and missing-config Firebase credentials; auth tests cover protected routes and no-token failures. |
| AUTH-03 | Passed | Owner routes use `ActorContext.owner_user_id`; tests prove Owner A cannot read/write Owner B data and request-body `userId` is ignored. |
| AUTH-04 | Passed | `backend/app/services/actors.py` implements owner, emergency contact, recipient, and service/job actor paths with deny-by-default tests. |
| DATA-01 | Passed | Protected FastAPI endpoints remain available for bootstrap, snapshot save, check-ins, and readiness report with actor-scoped access. |
| DATA-02 | Passed | MongoDB collections remain owner-scoped through PyMongo Async stores; cleanup tooling targets MongoDB records with dry-run/apply evidence. |
| DATA-03 | Passed | Backend continues using `pymongo.AsyncMongoClient`; no Motor dependency or import was introduced. |
| DATA-05 | Passed | Protected writes create redacted `audit_logs` records with actor metadata, request IDs, results, and payload shape summaries. |
| DATA-06 | Passed | `/health` remains public and returns local liveness when MongoDB is not configured; configured deployments still use database ping. |
| OPS-01 | Passed | Backend README documents local and Cloud Run Firebase/Mongo/CORS configuration for the FastAPI service. |
| OPS-04 | Passed | README and `.env.example` document Firebase auth, actor secrets, cleanup dry-run/apply usage, and no fallback user setup. |

## Phase Success Criteria

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Protected writes reject missing/invalid Firebase tokens and never fall back to `demo_user` | Passed | Auth tests, removed fallback settings, and repo search with no `demo_user` runtime/docs matches. |
| Backend data access derives owner scope from verified token subject | Passed | ActorContext route dependencies and owner isolation tests across bootstrap, snapshot, check-in, and readiness endpoints. |
| Old Emma/Daniel demo records are deduped or cleaned separately from real account initialization | Passed | `cleanup_demo_records.py` is dry-run-first, explicit on apply, idempotent, and redacted; tests cover known IDs/names and false-positive safeguards. |
| New authenticated real users begin with blank scoped setup, journal, check-in, and audit data while UI/API handle blank states | Passed | Blank bootstrap test, `createBlankStillHereData()`, uid-scoped local storage, blank journal/legacy-plan UI, and Playwright blank-state assertions. |

## Security Notes

- Auth/config failures return bounded 401 responses and do not echo raw token/provider exception details.
- Audit logs hash actor IDs and summarize payload field names/counts without storing raw passphrases, private messages, asset access details, or unlock phrases.
- Scoped emergency-contact and recipient tokens are action-bound and expiry-bound; service/job actors require explicit credential configuration.
- Cleanup defaults to dry-run and should be reviewed by an operator before `--apply` touches a shared database.

## Operator Follow-Up

These are environment-dependent checks, not local automated gate failures:

- Configure a Firebase test project or Auth emulator and call `/api/me/bootstrap` with a real signed-in user's ID token.
- Run `python -m scripts.cleanup_demo_records --format text` against the intended non-production MongoDB database first, inspect matched IDs/counts, then use `--apply` only after review.

## Conclusion

Phase 2 is complete. The backend no longer has ordinary fallback writes, protected owner routes are actor-scoped, audit evidence is redacted, old demo data is isolated/cleanable, and real owner state starts blank.
