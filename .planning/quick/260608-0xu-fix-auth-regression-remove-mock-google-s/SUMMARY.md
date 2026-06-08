---
quick_id: 260608-0xu
slug: fix-auth-regression-remove-mock-google-s
status: complete
completed: 2026-06-08T04:45:35Z
---

# Quick Task Summary: Fix Auth Regression By Removing Mock Google Sign-In Bypass

## Result

Removed the frontend regression that allowed `Continue with Google` to route directly into the app through demo auth mode.

## Changes

- `frontend/src/app/login/page.tsx`
  - Removed the `isDemoAuthMode` branch that bypassed Firebase Auth and routed directly to `/home` or `/onboarding/live`.
  - Google sign-in now always uses `signInWithPopup(auth, new GoogleAuthProvider())` when Firebase is configured.
- `frontend/src/app/onboarding/success/page.tsx`
  - Removed demo-user onboarding completion writes.
- `frontend/src/components/AuthContext.tsx`
  - Removed `DEMO_AUTH_USER_ID`.
- `frontend/tests/e2e/app-shell.spec.ts`
  - Replaced the old demo Google sign-in test with a regression test that asserts login/onboarding auth sources do not contain the demo-user bypass.

## Verification

- `cd frontend; npm run lint` - passed.
- `cd frontend; npm run build` - passed.
- `cd frontend; npm run test:e2e` - passed, `54 passed`.

## Notes

The backend was already behaving correctly: protected owner endpoints reject missing bearer tokens. The regression was frontend-only: a demo-mode Google button path bypassed Firebase Auth and created the appearance of a mock owner session.
