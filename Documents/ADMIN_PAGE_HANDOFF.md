# Admin Page Handoff: Liveness and Debug Context

## Purpose

This handoff captures the Profile/Admin UI context from the Profile refactor discussion and implementation. The next agent should use it to continue the work that was intentionally not implemented in the Profile IA quick task.

The important product decision is:

- Profile is for the owner-facing account and legacy plan hub.
- Account is for identity, owner phone, sign-out, reset, and user-owned connections.
- Preferences is for owner preferences.
- Admin is where raw liveness state, debug controls, audit evidence, and simulation tools belong.

Do not reintroduce the removed diagnostic sections into Profile.

## Current State

The latest completed quick task refactored Profile and related pages:

- `frontend/src/app/(main)/profile/page.tsx`
  - Now only shows a clickable account identity card, My Legacy Plan, Recipient unlock phrase, and Preferences.
  - Removed Activity, Emergency contact, Check-in health, Recent check-ins, Disconnection thresholds, Google Activity CTA, and Sign out.
- `frontend/src/app/(main)/profile/account/page.tsx`
  - New page for owner phone, read-only email/provider, Google Activity connection, sign out, and reset account data.
- `frontend/src/app/(main)/profile/settings/page.tsx`
  - Now Preferences only: language, reminders, check-in frequency, emergency verification threshold, voice clone consent, usage, sync.
- `frontend/src/app/(main)/journal/page.tsx`
  - Removed the misplaced "Leave a call for someone" card/modal.
  - Empty state now only gives journal writing hints.

Relevant commits:

- `b9b2420 feat(quick-260609-w4u): refactor profile account preferences`
- `d7f3a54 docs(quick-260609-w4u): record profile account refactor`

## What Was Removed From Profile But Still Belongs Somewhere

These were removed because they are admin/debug/operator surfaces, not owner-facing Profile content:

1. Full liveness diagnostic card
   - Former user-facing title: `Check-in health is {STATE}`.
   - Data shown: last check-in, next expected check-in, missed windows, risk level, check-in frequency, recommended next action, evidence, latest audit logs.
   - Buttons shown: `Run check`, `Simulate missed`.
   - Reason for removal: raw state machine and simulations are not appropriate for normal users.

2. Activity monitor panel
   - Data shown: 30-day check-ins, 7-day logins, 7-day app events, last activity.
   - Backend source: `backend/app/services/activity_monitor.py`.
   - The service docstring says this summary is for Agent 2 evaluation, so it should not be presented as a user dashboard without admin/operator framing.

3. Recent check-ins card
   - Duplicated Profile Activity and the Check-in/Journal context.
   - Admin already shows recent check-ins in expanded user detail.

4. Disconnection thresholds card
   - This is preference/config data, not a Profile status card.
   - It remains available in Preferences as check-in frequency and emergency verification threshold.

5. Emergency contact warning card
   - This was a non-interactive warning and duplicated My Legacy Plan readiness.
   - Missing contact readiness should stay in Plan readiness, not as a separate Profile section.

## Current Admin Capabilities

Current admin page:

- `frontend/src/app/admin/page.tsx`

It already provides:

- Global stats: registered users, check-ins, journal entries, audit logs.
- User list with current `livenessState`, last check-in, and check-in count.
- Expanded user detail:
  - Profile data counts.
  - `profileSettings` raw key/value display.
  - Recent check-ins.
  - Recent audit logs.
  - Google Activity Signals.
  - Manual liveness state override.
  - Reset all user data.
- State reference legend for all liveness states.

Current admin backend:

- `backend/app/api/admin.py`
  - `GET /api/admin/stats`
  - `GET /api/admin/users`
  - `GET /api/admin/users/{user_id}`
  - `POST /api/admin/users/{user_id}/liveness`
  - `DELETE /api/admin/users/{user_id}/data`

Current owner-scoped liveness endpoints:

- `backend/app/api/routes.py`
  - `GET /api/liveness/state`
  - `POST /api/agent/liveness-check`
  - `POST /api/agent/simulate-missed-checkin`
  - `GET /api/audit/recent`
  - `GET /api/activity/summary`

Important: the owner-scoped endpoints operate on the authenticated owner's `actor.owner_user_id`. Do not use them from admin UI to inspect or mutate arbitrary selected users.

## Recommended Admin Follow-Up

### 1. Add full liveness detail to admin expanded user rows

Extend `AdminUserDetail` and `/api/admin/users/{user_id}` to include a full liveness object, not only `livenessState`.

Include:

- `state`
- `riskLevel`
- `lastCheckInAt`
- `checkInFrequencyDays`
- `missedWindows`
- `nextExpectedCheckInAt`
- `recommendedNextAction`
- `evidence`
- `lastEvaluatedAt`
- `updatedAt`

UI placement:

- In the expanded user detail, add a "Liveness diagnostics" block near current state and audit logs.
- Use compact admin styling, not owner-facing App UI.
- Show raw enum names in admin; admin is allowed to see internal state names.

### 2. Add admin-owned liveness actions

Add admin backend endpoints instead of reusing owner endpoints:

- `POST /api/admin/users/{user_id}/liveness/check`
  - Calls `evaluate_liveness(user_id)`.
  - Returns `LivenessCheckResponse`.
  - Writes normal liveness audit log through existing service behavior.
- `POST /api/admin/users/{user_id}/liveness/simulate-missed`
  - Body: `{ "daysAgo": number }`.
  - Calls `simulate_missed_checkin(user_id, days_ago=daysAgo)`.
  - Clamp days using the existing service behavior.
  - Returns `LivenessCheckResponse`.

Admin UI actions:

- Add `Run liveness check` button.
- Add `Simulate missed check-in` button.
- Default simulation days can be 4, matching the removed Profile demo behavior.
- After either action, refresh the expanded user's liveness detail, recent check-ins, and recent audit logs.

### 3. Add activity summary under admin/operator framing

Activity summary should be admin/operator data, not Profile data.

Backend option:

- Add `activitySummary` to `AdminUserDetail` by calling `get_activity_summary(user_id)`.

Admin UI block:

- Title: `Activity signals`.
- Show:
  - Days since last meaningful activity.
  - Last check-in.
  - Check-ins in last 30 days.
  - Logins in last 7 days.
  - App events in last 7 days.
  - Last event type.
  - Whether recent Google signals exist.

Avoid making this look like a user-facing wellness dashboard. It is evidence for admin review and liveness debugging.

### 4. Keep Profile clean

The next agent should not add any of these back to Profile:

- `Run check`
- `Simulate missed`
- `Latest audit`
- `riskLevel`
- `missedWindows`
- raw liveness enum headings like `UNRESPONSIVE`
- activity monitor stats like logins/app events
- disconnection thresholds as a standalone card
- emergency contact as a standalone non-interactive warning

If owner-facing status is needed later, design a separate gentle summary with user-safe labels. Do not reuse admin liveness diagnostics.

## Product Language Decision

Raw liveness states are internal/admin language:

- `ACTIVE`
- `CHECKIN_MISSED`
- `AT_RISK`
- `UNRESPONSIVE`
- `VERIFYING`
- `CONFIRMED_UNAVAILABLE`
- `LEGACY_EXECUTION_READY`
- `EXECUTING`
- `ESCALATED`
- `PAUSED`
- `ARCHIVED`

Admin can show these names directly.

Owner-facing UI should use gentle language only if a future owner status summary is intentionally designed:

- `ACTIVE` -> `On track`
- `CHECKIN_MISSED` -> `Check-in due`
- `AT_RISK` -> `Needs attention`
- `UNRESPONSIVE` -> `Contact verification needed`
- `VERIFYING` -> `Contact verification`
- `CONFIRMED_UNAVAILABLE` -> `Verified unavailable`
- `LEGACY_EXECUTION_READY` -> `Approved delivery ready`
- `EXECUTING` -> `Carrying out approved tasks`
- `ESCALATED` -> `Under review`
- `PAUSED` -> `Paused`
- `ARCHIVED` -> `Closed`

This mapping is not currently implemented and should not be used to recreate a Profile status card without a separate product decision.

## Files and Services To Inspect

Frontend:

- `frontend/src/app/admin/page.tsx`
- `frontend/src/app/(main)/profile/page.tsx`
- `frontend/src/app/(main)/profile/account/page.tsx`
- `frontend/src/app/(main)/profile/settings/page.tsx`
- `frontend/src/lib/stillhere-data.ts`
- `frontend/src/lib/activity.ts`

Backend:

- `backend/app/api/admin.py`
- `backend/app/api/routes.py`
- `backend/app/services/liveness.py`
- `backend/app/services/activity_monitor.py`
- `backend/app/models/stillhere.py`

## Suggested Implementation Order

1. Extend backend admin detail response with full liveness detail.
2. Add admin liveness check and simulate-missed endpoints.
3. Add or embed admin activity summary.
4. Update `frontend/src/app/admin/page.tsx` expanded user detail UI.
5. Refresh detail state after admin actions.
6. Add tests around admin endpoints.
7. Run frontend typecheck/build and backend targeted tests.

## Verification Checklist

Backend:

- Admin detail returns full liveness fields for users with and without existing liveness documents.
- Admin liveness check endpoint evaluates the selected `user_id`, not the current authenticated owner.
- Admin simulate endpoint inserts a simulated check-in for the selected user and updates that user's liveness state.
- Audit logs record admin/agent actions as expected.

Frontend:

- Expanded admin user row shows full liveness diagnostics.
- Run check refreshes state/evidence/audit logs without page reload.
- Simulate missed refreshes state/recent check-ins/audit logs without page reload.
- Profile remains clean and does not regain diagnostic blocks.

Regression searches:

```bash
rg -n "Run check|Simulate missed|Latest audit|Check-in health is|missedWindows|riskLevel" frontend/src/app/'(main)'/profile frontend/src/app/'(main)'/journal
```

Expected: no matches in Profile or Journal user-facing pages.

## Notes For The Next Agent

- The current admin page uses inline styles and a utilitarian desktop layout. Keep changes consistent unless doing a larger admin UI refactor.
- Do not move Google Activity connection from Account to Admin. The owner connects their own Google permissions in Account. Admin should only inspect resulting Google signals.
- The existing admin state override is manual and separate from liveness evaluation. Keep override and evaluation actions visually distinct.
- This handoff intentionally does not request any delivery/release execution controls. Admin liveness diagnostics are not permission to release private payloads.
