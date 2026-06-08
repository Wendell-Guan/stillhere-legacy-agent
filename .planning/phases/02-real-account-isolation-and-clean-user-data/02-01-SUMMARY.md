---
phase: 02-real-account-isolation-and-clean-user-data
plan: "01"
subsystem: auth
tags: [firebase, fastapi, pytest, bearer-auth]

requires:
  - phase: 01
    provides: MongoDB-backed backend API skeleton and protected route surface
provides:
  - Firebase ID token verification as the only protected owner API identity source
  - Fail-closed auth/config behavior for missing bearer tokens and missing Firebase setup
  - Backend pytest harness with fake MongoDB and Firebase Admin mocks
  - Local and Cloud Run auth setup documentation without fallback user guidance
affects: [phase-02, backend-auth, owner-api, mongodb-scope]

tech-stack:
  added: [pytest, pytest-asyncio, httpx]
  patterns:
    - FastAPI auth dependency tests use fake database collections and monkeypatched Firebase Admin verification
    - Protected APIs return bounded 401 auth errors with WWW-Authenticate bearer headers

key-files:
  created:
    - backend/tests/conftest.py
    - backend/tests/test_auth.py
  modified:
    - backend/app/core/auth.py
    - backend/app/core/config.py
    - backend/app/api/routes.py
    - backend/requirements.txt
    - backend/README.md
    - .env.example

key-decisions:
  - "Protected owner APIs fail closed when Firebase project/Admin configuration is missing."
  - "Backend runtime no longer has a fallback current-user concept."
  - "Health remains public and returns not_configured locally when MongoDB is intentionally absent."

patterns-established:
  - "Auth tests must prove no protected route writes user records when bearer credentials are missing or invalid."
  - "Firebase Admin errors are mapped to bounded 401 responses without echoing token or provider internals."

requirements-completed:
  - AUTH-01
  - AUTH-02
  - DATA-06
  - OPS-01
  - OPS-04

duration: 35 min
completed: 2026-06-07
---

# Phase 02 Plan 01: Firebase Auth Fail-Closed Summary

**Firebase ID token enforcement for protected FastAPI owner routes with reusable auth regression tests**

## Performance

- **Duration:** 35 min
- **Started:** 2026-06-07T17:28:40-04:00
- **Completed:** 2026-06-07T17:33:43-04:00
- **Tasks:** 3 completed
- **Files modified:** 8

## Accomplishments

- Added backend pytest coverage for missing bearer tokens, invalid Firebase tokens, valid decoded tokens, missing Firebase configuration, and public health behavior.
- Removed the development fallback identity and dummy Firebase Admin certificate path from protected auth.
- Updated backend docs and root env example so local and Cloud Run protected calls require real Firebase ID tokens.
- Adjusted `/health` to remain public and useful for local liveness when MongoDB is not configured.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add backend auth regression tests before changing behavior** - `a97a260` (test)
2. **Task 2: Remove fallback auth and dummy Firebase Admin initialization** - `8d572f6` (fix)
3. **Task 3: Update local and Cloud Run environment documentation** - `343eb15` (docs)
4. **Verification fix: Keep health public without database config** - `5373ff0` (fix)

**Plan metadata:** this summary commit

## Files Created/Modified

- `backend/tests/conftest.py` - Fake MongoDB collections and FastAPI test fixtures for auth-only checks.
- `backend/tests/test_auth.py` - Regression tests for protected route bearer requirements and Firebase verification outcomes.
- `backend/app/core/auth.py` - Fail-closed Firebase Admin initialization and bounded token verification errors.
- `backend/app/core/config.py` - Removed fallback user configuration from runtime settings.
- `backend/app/api/routes.py` - Public health behavior now handles missing local MongoDB config.
- `backend/requirements.txt` - Added backend test dependencies.
- `backend/README.md` - Documented Firebase token setup for local and Cloud Run usage.
- `.env.example` - Removed fallback user env guidance and added explicit Firebase project configuration.

## Verification

- `cd backend; python -m pytest -q` - passed, 8 tests.
- `rg -n "demo_user|DEMO_USER_ID|demo_user_id" backend/app backend/README.md .env.example` - no matches.
- Local uvicorn check on `127.0.0.1:8765`:
  - `GET /health` returned `200` with `{"ok":true,"database":"not_configured"}`.
  - `GET /api/me/bootstrap` without `Authorization` returned `401`.

## Decisions Made

- Firebase project configuration is mandatory for protected APIs; missing configuration is treated as an auth failure.
- Auth error responses stay clear but bounded: token/provider exception strings are not returned to clients.
- Health stays outside the auth dependency chain and does not require MongoDB for local liveness.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing Critical] Kept health public without local database config**
- **Found during:** Plan-level verification
- **Issue:** Starting the backend locally with no MongoDB config could leave `/health` unusable for liveness verification.
- **Fix:** Return `database: not_configured` when MongoDB is intentionally absent; configured deployments still run the database ping path.
- **Files modified:** `backend/app/api/routes.py`, `backend/tests/test_auth.py`
- **Verification:** Backend pytest suite passed; local uvicorn health check returned 200.
- **Committed in:** `5373ff0`

---

**Total deviations:** 1 auto-fixed (missing critical).
**Impact on plan:** Improved the planned liveness behavior without changing protected API auth semantics.

## Issues Encountered

- Initial local uvicorn verification inherited a real `.env` MongoDB URI and waited on startup indexing. Verification was rerun with a placeholder MongoDB URI to exercise local auth and health behavior without touching Atlas.

## User Setup Required

None - no external service configuration was performed during execution. Developers still need to provide `FIREBASE_PROJECT_ID` and Firebase Admin credentials or emulator configuration for real protected calls.

## Next Phase Readiness

Wave 1 is complete. Wave 2 plans can now rely on every protected owner route deriving identity only from a verified Firebase token and returning 401 before any write when bearer auth is missing or invalid.

---
*Phase: 02-real-account-isolation-and-clean-user-data*
*Completed: 2026-06-07*
