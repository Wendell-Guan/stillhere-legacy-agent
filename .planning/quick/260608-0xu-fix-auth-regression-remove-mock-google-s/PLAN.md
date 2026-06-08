---
quick_id: 260608-0xu
slug: fix-auth-regression-remove-mock-google-s
status: complete
created: 2026-06-08T04:40:37Z
---

# Quick Task: Fix Auth Regression By Removing Mock Google Sign-In Bypass

## Objective

Remove the frontend regression where `Continue with Google` can bypass Firebase Auth in demo mode and route directly into the app as a mock owner.

## Scope

- Remove the login-page `isDemoAuthMode` branch that routes to `/home` or `/onboarding/live`.
- Remove demo-user onboarding completion writes.
- Remove the exported `DEMO_AUTH_USER_ID`.
- Replace the old E2E expectation that demo Google sign-in enters the app with a regression test that forbids the bypass.

## Verification

- `cd frontend; npm run lint`
- `cd frontend; npm run build`
- `cd frontend; npm run test:e2e`
