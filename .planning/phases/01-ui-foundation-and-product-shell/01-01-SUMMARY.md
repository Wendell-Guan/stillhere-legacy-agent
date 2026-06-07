---
phase: 01-ui-foundation-and-product-shell
plan: "01"
subsystem: ui
tags: [nextjs, react, tailwind, playwright, app-router]
requires: []
provides:
  - "Playwright E2E smoke-test scaffold for the StillHere app shell"
  - "Stable owner app frame with safe-area bottom navigation"
  - "Tailwind v4 token and focus-state foundation"
affects: [phase-1-ui, phase-2-auth-shell, frontend-deployment]
tech-stack:
  added:
    - "@playwright/test"
  patterns:
    - "App Router owner routes share `src/app/(main)/layout.tsx`"
    - "Browser route checks live in `frontend/tests/e2e/app-shell.spec.ts`"
    - "Global UI tokens stay in Tailwind v4 `globals.css`"
key-files:
  created:
    - "frontend/playwright.config.ts"
    - "frontend/tests/e2e/app-shell.spec.ts"
  modified:
    - "frontend/package.json"
    - "frontend/package-lock.json"
    - "frontend/src/app/(main)/layout.tsx"
    - "frontend/src/app/globals.css"
    - "frontend/src/app/layout.tsx"
    - ".gitignore"
    - "frontend/.gitignore"
key-decisions:
  - "Use Playwright with desktop and mobile Chrome projects for route-shell regression coverage."
  - "Use a fixed 430px owner app frame for Phase 1 while preserving desktop centering and safe-area navigation."
  - "Keep generated Playwright reports and test results out of git."
patterns-established:
  - "Shared bottom navigation uses CSS classes with stable dimensions instead of inline hardcoded utility strings."
  - "Route smoke tests assert accessible navigation labels and root/login behavior."
requirements-completed: [UI-01, UI-04, OPS-03]
duration: 20 min
completed: 2026-06-06
---

# Phase 1 Plan 01: App Shell Foundation Summary

**Next.js app-shell navigation with Playwright route smoke tests and Tailwind v4 UI token hardening**

## Performance

- **Duration:** 20 min
- **Started:** 2026-06-06T22:42:12Z
- **Completed:** 2026-06-06T23:02:00Z
- **Tasks:** 3
- **Files modified:** 13

## Accomplishments

- Added `@playwright/test`, E2E scripts, and a deterministic Playwright config that starts the local Next.js dev server.
- Added desktop and mobile route smoke tests for `/`, `/login`, `/home`, `/dashboard`, and `/profile`.
- Refactored root metadata, global focus/token CSS, and the owner bottom navigation shell for stable responsive behavior.
- Added ignore rules for generated Playwright output.

## Task Commits

1. **Task 1: Add browser route smoke tests for the current shell contract** - `bda0778`
2. **Task 2: Stabilize the shared app shell and design tokens** - `bda0778`
3. **Task 3: Document the Phase 1 local run and deployment-readiness baseline** - `bda0778`

**Plan metadata:** committed with this summary close-out.

## Files Created/Modified

- `frontend/playwright.config.ts` - Configures Playwright projects, local web server, and test output.
- `frontend/tests/e2e/app-shell.spec.ts` - Verifies root redirect, login branding, metadata, and owner route navigation.
- `frontend/package.json` - Adds Playwright scripts.
- `frontend/package-lock.json` - Locks Playwright dependency tree.
- `frontend/src/app/(main)/layout.tsx` - Reworks shared owner app shell and bottom navigation.
- `frontend/src/app/globals.css` - Adds design tokens, focus rings, app frame, and bottom nav CSS.
- `frontend/src/app/layout.tsx` - Updates metadata to legacy delivery/context management positioning.
- `.gitignore` and `frontend/.gitignore` - Ignore Playwright reports and test output.

## Decisions Made

- Use Playwright's `webServer` instead of requiring a manually started dev server.
- Keep the app frame mobile-first for owner workflows, with desktop centered layout instead of a separate desktop shell in this plan.
- Leave production deployment config to Plan 03 after required route coverage is complete.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Fixed lint blockers in existing route pages**
- **Found during:** Task 2 verification
- **Issue:** `npm run lint` failed on a synchronous `setState` in `home/page.tsx` and `Math.random()` during render in `journal/page.tsx`; lint also warned on two unused imports.
- **Fix:** Converted the date to a `useState` initializer, replaced random waveform heights with a deterministic array, and removed unused imports.
- **Files modified:** `frontend/src/app/(main)/home/page.tsx`, `frontend/src/app/(main)/journal/page.tsx`, `frontend/src/app/(main)/dashboard/assets/new/page.tsx`, `frontend/src/app/(main)/dashboard/routines/page.tsx`
- **Verification:** `npm run lint`, `npm run build`, and `npm run test:e2e` passed.
- **Committed in:** `bda0778`

**2. [Rule 3 - Blocking] Ignored generated Playwright artifacts**
- **Found during:** Task 1 verification
- **Issue:** Playwright produced `playwright-report/` and `test-results/` directories that should not be committed.
- **Fix:** Added ignore rules in root and frontend gitignore files.
- **Files modified:** `.gitignore`, `frontend/.gitignore`
- **Verification:** `git status --short --untracked-files=all` no longer surfaces generated report directories.
- **Committed in:** `bda0778`

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** Both deviations were necessary to make the planned verification reliable. No backend, auth, or delivery scope was added.

## Issues Encountered

- `next build` passes but warns that Turbopack inferred `C:\Users\16079\package-lock.json` as a workspace root because another lockfile exists above the repo. Plan 03 should resolve this via `next.config.ts` if it remains relevant.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Wave 2 can build the dashboard-first product experience on top of a tested owner shell and reusable route smoke-test harness.

## Self-Check: PASSED

- `npm run lint` passed.
- `npm run build` passed.
- `npm run test:e2e` passed with 12 tests across desktop and mobile Chrome.

---
*Phase: 01-ui-foundation-and-product-shell*
*Completed: 2026-06-06*
