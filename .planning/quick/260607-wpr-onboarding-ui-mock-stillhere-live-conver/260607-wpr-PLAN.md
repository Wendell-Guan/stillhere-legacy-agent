---
status: ready
created: 2026-06-08
quick_id: 260607-wpr
slug: onboarding-ui-mock-stillhere-live-conver
---

# Quick Task 260607-wpr: Onboarding UI Mock Flow Optimization

## Goal

Optimize the onboarding UI mock flow while preserving the current StillHere visual style. Keep the work frontend-only: no backend APIs, real voice capture, AI extraction, or business logic changes.

## Implementation Plan

1. Refactor `/onboarding/live` into the single primary mock conversation host:
   - Use client-side UI state for people collection, people review sheet, legacy/document collection, asset review sheet, and wrap-up.
   - Keep current warm floral/lavender visual language, typography, bubble style, avatars, chips, and waveform motif.
   - Replace contradictory speaking/listening states with coherent status per mock step.
   - Show review UI as bottom sheets over the conversation instead of route-level pages.

2. Remove main-flow dependency on old onboarding review/property pages:
   - Redirect `/onboarding/review`, `/onboarding/legacy`, and `/onboarding/property` back to `/onboarding/live` with compatible query parameters.
   - Ensure the main route path is `/onboarding/live -> /onboarding/summary -> /onboarding/success -> /home`.

3. Fix onboarding summary edit behavior:
   - In onboarding mode, summary edit controls should open in-page editor sheets instead of pushing to old onboarding routes.
   - Footer actions should stay on summary and open relevant editor sheets.
   - Back from summary returns to the live conversation wrap-up context.

4. Stabilize layout:
   - Keep conversation content in a scrollable region with bottom padding.
   - Keep CTA/listening controls visible above floral overlays and safe areas.
   - Keep bottom sheets fixed, internally scrollable, and visually aligned with the existing onboarding style.

## Verification

- Run frontend lint.
- Run frontend build.
- Run Playwright e2e if build passes.
- Manually inspect route behavior via tests or static assertions:
  - Old onboarding routes no longer trap the user in route back-stack loops.
  - Summary edit opens a sheet in place.
  - Live page states do not show contradictory speaking/listening copy.
