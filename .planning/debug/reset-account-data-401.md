---
status: resolved
trigger: "Account reset fails while signed in; Check-in panel still too high"
created: "2026-06-07T23:00:00.000Z"
updated: "2026-06-07T23:08:00.000Z"
---

# Debug Session: reset-account-data-401

## Symptoms

- Expected: signed-in owner can reset StillHere account data from Account settings.
- Actual: confirmation dialog shows "Account reset failed. Please try again while signed in."
- Error evidence: backend logs show `DELETE /api/me/account-data` returns `401 Unauthorized`; nearby bootstrap calls also return 401.
- Reproduction: sign in with Google, open Profile > Account settings, click Reset account data, confirm.
- Secondary UI issue: Check-in mood panel remains visually too high.

## Current Focus

- hypothesis: Reset request relies on `sessionStorage` bearer token, which may be missing/stale even while Firebase Auth has a current signed-in user. The frontend also collapses all backend failures into a misleading sign-in message.
- test: Force reset flow to refresh the current Firebase user's ID token and pass it directly to the reset API; expose backend error detail; rerun auth/API and frontend checks.
- expecting: Reset request has an Authorization bearer token when user is signed in, and failures report specific backend auth detail instead of generic sign-in copy.
- next_action: implement explicit token override for reset and adjust Check-in spacing

## Evidence

- timestamp: 2026-06-07T23:00:00.000Z
  observation: backend log shows `OPTIONS /api/me/account-data` 200 followed by `DELETE /api/me/account-data` 401.
- timestamp: 2026-06-07T23:00:00.000Z
  observation: reset dialog screenshot shows generic signed-in error while user reports being logged in.
- timestamp: 2026-06-07T23:08:00.000Z
  observation: frontend reset flow now refreshes `user.getIdToken(true)` and passes the bearer token directly to `DELETE /api/me/account-data`.
- timestamp: 2026-06-07T23:08:00.000Z
  observation: Check-in mood stage margin increased from 96px to 120px.
- timestamp: 2026-06-07T23:20:00.000Z
  observation: Direct local call to `firebase_admin.auth.verify_id_token("dummy")` raised `google.auth.exceptions.DefaultCredentialsError`, proving Admin SDK verification still requires ADC/service-account credentials even when `initialize_app(options={"projectId": ...})` succeeds.

## Eliminated

- hypothesis: MongoDB deletion failed.
  reason: endpoint never reached deletion success path; backend returned 401.

## Resolution

- root_cause: Two issues compounded. First, reset depended on a sessionStorage token that can be stale. Second, and decisive for the repeated 401, backend `firebase_admin.auth.verify_id_token()` required local ADC/service-account credentials. The project intentionally has no service-account JSON, so real Firebase ID tokens were rejected before owner data reset could run.
- fix: Refresh the current Firebase user's ID token at reset time, pass it directly to the reset API, and replace backend Admin SDK token verification with Firebase public-certificate JWT verification that checks signature, expiry, `aud`, `iss`, `sub`, `alg`, and `kid` without requiring service-account credentials.
- verification: `python -m pytest -q`, `npm run lint`, `npm run build`, and `PLAYWRIGHT_PORT=3100 npm run test:e2e -- tests/e2e/app-shell.spec.ts` passed for the frontend fix; backend verifier replacement passed `python -m pytest -q` with 27 tests.
- files_changed: frontend/src/lib/stillhere-data.ts, frontend/src/app/(main)/profile/settings/page.tsx, frontend/src/app/globals.css, backend/app/core/auth.py, backend/tests/conftest.py, backend/tests/test_auth.py, backend/README.md
