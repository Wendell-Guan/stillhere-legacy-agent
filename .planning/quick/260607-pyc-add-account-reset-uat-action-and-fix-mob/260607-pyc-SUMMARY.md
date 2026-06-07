---
quick_id: 260607-pyc
status: complete
date: 2026-06-07
commit: 373e877
---

# Quick Task 260607-pyc Summary

## Completed

- Added protected `DELETE /api/me/account-data` backend endpoint.
- Added owner-scoped data reset that deletes only the verified Firebase uid's StillHere data across snapshot collections, profile settings, check-ins, agent runs, old audit logs, and user metadata.
- Added `account_data.reset` audit event after reset.
- Made post-reset check-ins recreate owner metadata with `upsert=True`.
- Added Account settings reset action with confirmation dialog.
- Cleared owner local snapshot cache and onboarding completion state before sign-out.
- Replaced sign-out modal positioning with shared full-viewport centered modal styles.
- Moved the Check-in mood panel lower for better mobile centering.
- Added backend and Playwright regression coverage.

## Verification

- `cd backend; python -m pytest -q` -> 26 passed, 1 existing Starlette/httpx warning.
- `cd frontend; npm run lint` -> passed.
- `cd frontend; npm run build` -> passed.
- `cd frontend; $env:PLAYWRIGHT_PORT='3100'; npm run test:e2e -- tests/e2e/app-shell.spec.ts` -> 42 passed.

## Notes

- The reset action deletes StillHere app data, not the user's Google account.
- The first E2E run against port 3000 failed because Playwright reused the live UAT dev server without `NEXT_PUBLIC_AUTH_DEMO_MODE=true`; rerun on port 3100 passed.
- UAT services were restored afterward: frontend on `http://localhost:3000/login`, backend on `http://localhost:8000/health`.
