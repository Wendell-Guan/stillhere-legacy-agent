---
status: complete
quick_id: 260609-w4u
date: 2026-06-10
commit: b9b2420
---

# Quick Task 260609-w4u Summary

## Completed

- Simplified Profile into a hub with clickable account identity, My Legacy Plan, Recipient unlock phrase, and Preferences.
- Added `/profile/account` for owner phone editing, Google Activity connection, sign out, and reset account data.
- Converted `/profile/settings` into Preferences and removed account-level controls from that page.
- Added owner phone capture to `/onboarding/start`.
- Removed the misplaced Journal leave-call card/modal and added empty-state journal idea hints.
- Renamed visible readiness copy from backend-oriented wording to Plan readiness where user-facing.

## Verification

- `npx tsc --noEmit` passed.
- `npm run build` passed.
- Scoped ESLint on changed frontend files passed.
- `git diff --check` passed with only existing CRLF normalization warnings.
- Playwright route smoke against the existing dev server was attempted, but app routes redirected to `/login` because the server was running without an authenticated session.

## Notes

- Email remains read-only in Account because Firebase identity changes are not implemented in this MVP.
- `Documents/LIVENESS_HEALTH_FIX.md` was pre-existing untracked work and was not touched or committed.
