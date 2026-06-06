---
phase: 01-ui-foundation-and-product-shell
plan: "03"
subsystem: ui
tags: [nextjs, public-routes, verification, deployment, playwright]
requires:
  - "01-01"
  - "01-02"
provides:
  - "Public account verification transition route"
  - "Emergency-contact verification simulation route"
  - "Recipient legacy portal unlock simulation with scoped preview data"
  - "Frontend deployment guidance for Cloud Run and Firebase Hosting rewrites"
affects: [phase-1-ui, phase-2-auth-shell, phase-4-delivery-simulation, frontend-deployment]
tech-stack:
  added: []
  patterns:
    - "Public contact and recipient routes live outside `src/app/(main)` and do not render owner bottom navigation"
    - "Public route data imports extend `frontend/src/lib/stillhere-demo-data.ts`"
    - "Deployment guidance lives in `frontend/DEPLOYMENT.md`"
key-files:
  created:
    - "frontend/src/app/auth/verify/page.tsx"
    - "frontend/src/app/verify-death/page.tsx"
    - "frontend/src/app/legacy-portal/page.tsx"
    - "frontend/DEPLOYMENT.md"
  modified:
    - "frontend/src/lib/stillhere-demo-data.ts"
    - "frontend/tests/e2e/app-shell.spec.ts"
    - "frontend/next.config.ts"
key-decisions:
  - "Keep verification and recipient unlock flows explicitly simulated in Phase 1."
  - "Use Cloud Run as the recommended Phase 1 frontend runtime, with Firebase Hosting as an optional rewrite/CDN layer."
  - "Set `turbopack.root` to the frontend working directory to avoid parent-lockfile root inference."
patterns-established:
  - "Public routes assert absence of owner navigation in Playwright."
  - "Unlock and emergency-contact actions require simulated acknowledgement before showing received/unlocked state."
requirements-completed: [UI-01, UI-04, UI-05, OPS-03]
duration: 35 min
completed: 2026-06-06
---

# Phase 1 Plan 03: Public Verification and Deployment Summary

**Out-of-band verification and recipient unlock surfaces with deployment-ready frontend guidance**

## Performance

- **Duration:** 35 min
- **Started:** 2026-06-06T23:32:00Z
- **Completed:** 2026-06-07T00:07:00Z
- **Tasks:** 3
- **Files modified:** 7

## Accomplishments

- Added `/auth/verify` as a public account-verification transition route that does not unlock private content.
- Added `/verify-death` as an emergency-contact verification simulation with explicit locked-release copy and a received state.
- Added `/legacy-portal` as a recipient unlock simulation that reveals only benign scoped preview cards after acknowledgement.
- Expanded Playwright coverage to 30 checks across desktop and mobile Chrome, including all public routes and owner-nav absence.
- Added `frontend/DEPLOYMENT.md` with Cloud Run, Firebase Hosting rewrite, static export, environment, and verification guidance.
- Updated `next.config.ts` with `turbopack.root` so builds no longer warn about the parent lockfile.

## Task Commits

1. **Task 1: Add missing verification and recipient unlock route tests** - `aa58617`
2. **Task 2: Implement public verification and unlock screens** - `aa58617`
3. **Task 3: Finish responsive/accessibility polish and deployment decision** - `aa58617`

**Plan metadata:** committed with this summary close-out.

## Files Created/Modified

- `frontend/src/app/auth/verify/page.tsx` - Public account verification transition/status route.
- `frontend/src/app/verify-death/page.tsx` - Emergency-contact verification simulation with locked delivery state.
- `frontend/src/app/legacy-portal/page.tsx` - Recipient unlock simulation with scoped benign preview data.
- `frontend/DEPLOYMENT.md` - Frontend deployment decision and local verification guidance.
- `frontend/src/lib/stillhere-demo-data.ts` - Adds account verification checklist data.
- `frontend/tests/e2e/app-shell.spec.ts` - Adds public route, simulation, unlock, and no-owner-nav coverage.
- `frontend/next.config.ts` - Sets Turbopack root to the frontend workspace.

## Decisions Made

- Public verification and recipient routes remain outside the owner `(main)` route group so emergency contacts and recipients do not see owner-only navigation.
- Phase 1 uses client-side simulation for verification submission and unlock because backend trust boundaries are planned for later phases.
- Cloud Run is the recommended Phase 1 deployment target for the Next.js frontend; Firebase Hosting can be added as a rewrite/CDN layer.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Cleared generated Next.js cache after dev-server manifest corruption**
- **Found during:** Task 2 verification
- **Issue:** `npm run test:e2e` timed out because the Playwright-started dev server hit an empty/corrupt React client manifest in generated `.next` state.
- **Fix:** Confirmed no server was listening on port 3000, verified `frontend/.next` resolved inside the workspace, removed only that generated directory, and reran the suite.
- **Files modified:** None in source
- **Verification:** `npm run test:e2e` passed with 30 tests after cache cleanup; `npm run build` passed afterward.
- **Committed in:** n/a

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** The fix only cleared generated Next.js cache. No product scope changed.

## Issues Encountered

- A generated `.next` manifest became invalid after switching between build and dev verification. Clearing `frontend/.next` resolved it.
- No remaining Turbopack workspace-root warning appears after setting `turbopack.root`.

## User Setup Required

None - Phase 1 public routes use local demo state and no external services.

## Next Phase Readiness

Phase 1 route coverage is ready for final phase verification. Later auth/backend phases can replace the simulated account, emergency-contact, and recipient unlock states with real policy-gated flows.

## Self-Check: PASSED

- `npm run lint` passed.
- `npm run build` passed.
- `npm run test:e2e` passed with 30 tests across desktop and mobile Chrome.

---
*Phase: 01-ui-foundation-and-product-shell*
*Completed: 2026-06-06*
