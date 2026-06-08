---
status: complete
completed: 2026-06-08
quick_id: 260607-wpr
slug: onboarding-ui-mock-stillhere-live-conver
---

# Quick Task 260607-wpr Summary

## Result

Completed the onboarding UI mock optimization while keeping the current StillHere visual style.

## Changes

- Refactored `/onboarding/live` into the primary continuous mock conversation host with people, legacy clue, and wrap-up states.
- Replaced route-level review/property pages with bottom review sheets inside the live conversation.
- Converted `/onboarding/review`, `/onboarding/legacy`, and `/onboarding/property` into compatibility redirects back to `/onboarding/live`.
- Changed onboarding summary edit actions to open an in-page editor sheet instead of routing into old onboarding pages.
- Fixed the first Google sign-in handoff so `AuthProvider` controls first-time onboarding routing.
- Added onboarding e2e coverage for live review sheets, deprecated route redirects, and summary in-place editing.

## Verification

- `npm run lint` in `frontend` passed.
- `npm run build` in `frontend` passed.
- `PLAYWRIGHT_PORT=3104 npm run test:e2e` in `frontend` passed: 52 tests.

## Commits

- `f5b8475` - `feat(onboarding): unify mock review flow`
- `d7fa7da` - `test(onboarding): cover mock review routing`
- `09f2660` - `style(onboarding): stabilize mock review layout`
