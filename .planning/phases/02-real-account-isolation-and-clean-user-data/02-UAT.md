---
status: complete
phase: 02-real-account-isolation-and-clean-user-data
source:
  - 02-01-SUMMARY.md
  - 02-02-SUMMARY.md
  - 02-03-SUMMARY.md
started: "2026-06-07T23:30:00.000Z"
updated: "2026-06-08T02:19:47.866Z"
---

## Current Test

[testing complete]

## Tests

### 1. Reset account data with real Firebase login
expected: While signed in with your Google/Firebase account, open Profile > Account settings, click Reset account data, confirm Reset data, and the app should complete without a red error message, sign you out, and return you to the login screen.
result: pass

### 2. Fresh login starts blank after reset
expected: After signing in again with the same Google account, the app should treat you like a new owner: onboarding should be available again and owner data surfaces should start blank instead of restoring prior plan data.
result: pass

### 3. Owner UI has no old demo data
expected: Profile, Journal, and My Legacy Plan should not show Emma, Daniel, demo_user, or prefilled sample people/assets/routines. Empty sections should show blank-state copy and add actions.
result: issue
reported: "Journal still shows mock draft content; user noted this may be placeholder Journal functionality and not urgent."
severity: minor

### 4. Check-in write uses authenticated owner token
expected: On the Check-in page, choose a mood and click Save check-in. The UI should save the check-in without an auth error, and it should not create or rely on a demo_user fallback.
result: pass

### 5. Missing token is rejected by the backend
expected: Opening http://localhost:8000/api/me/bootstrap directly in a fresh browser tab or unauthenticated context should return a 401-style JSON response instead of returning owner data.
result: pass
observed: '{"detail":"Missing bearer token"}'

### 6. Owner data remains scoped to the signed-in account
expected: Data you add while signed in should be tied to that Firebase owner. After Reset account data and signing in again with the same account, the previous owner data should not reappear.
result: pass

### 7. Demo cleanup remains dry-run first
expected: Running the backend cleanup command without --apply should present dry-run evidence only and should not mutate MongoDB records.
result: pass
observed: |
  mode: dry-run
  user scope: all
  review dry-run evidence before using --apply
  contacts: before=7 matched=2 duplicates=0 after=7 ids=['contact_emma', 'contact_daniel']
  assets: before=4 matched=0 duplicates=0 after=4 ids=[]
  bills_subscriptions: before=2 matched=0 duplicates=0 after=2 ids=[]
  digital_accounts: before=4 matched=0 duplicates=0 after=4 ids=[]
  wishes: before=2 matched=0 duplicates=0 after=2 ids=[]
  routines: before=2 matched=0 duplicates=0 after=2 ids=[]
  profile_settings: before=1 matched=0 duplicates=0 after=1 ids=[]

## Summary

total: 7
passed: 6
issues: 1
pending: 0
skipped: 0
blocked: 0

## Gaps

- truth: "Profile, Journal, and My Legacy Plan should not show Emma, Daniel, demo_user, or prefilled sample people/assets/routines. Empty sections should show blank-state copy and add actions."
  status: failed
  reason: "User reported: Journal still shows mock draft content; this may be placeholder Journal functionality and is not urgent."
  severity: minor
  test: 3
  artifacts:
    - "User screenshot: Journal review draft contains prefilled mock text and tagged reminder content."
  missing: []
