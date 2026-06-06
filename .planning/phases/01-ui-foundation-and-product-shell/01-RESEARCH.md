# Phase 1: UI Foundation and Product Shell - Research

**Researched:** 2026-06-06
**Domain:** Next.js App Router product shell, responsive UI validation, and deployment-readiness planning
**Confidence:** HIGH

## Summary

Phase 1 should turn the existing `frontend/` Next.js prototype into a coherent StillHere product shell. The work should stay frontend-focused: Phase 2 owns real auth, backend APIs, MongoDB, and storage. Phase 1 can use local/static mock data to prove navigation, dashboard completeness states, verification screens, and recipient unlock UX without pretending sensitive delivery is active. [VERIFIED: .planning/ROADMAP.md]

The current frontend already uses Next.js App Router, Tailwind CSS v4, React, and lucide-react, with routes for login, onboarding, home, journal, dashboard, assets, routines, profile, secret phrase, and settings. It is missing explicit verification and recipient unlock routes required by UI-01. [VERIFIED: codebase]

Official Next.js App Router docs confirm that route folders and `page.tsx`/`layout.tsx` files define URL segments and shared layouts. This supports keeping the current `src/app/(main)/layout.tsx` route-group shell and adding public/out-of-band routes beside it. [CITED: https://nextjs.org/docs/app/building-your-application/routing/defining-routes]

Tailwind CSS v4 docs confirm that `@import "tailwindcss"` includes theme, base, and utilities, and `@theme` variables are the intended CSS-first way to expose design tokens as utilities. The existing `globals.css` already uses this pattern, but needs a stricter token layer and less one-off hardcoded styling. [CITED: https://tailwindcss.com/docs/customizing-spacing/]

Playwright is the right verification layer for this phase because UI-01 and UI-04 require navigable routes and responsive behavior, not only static linting. Playwright official docs describe it as an end-to-end test framework for modern web apps with browser isolation and mobile emulation support. [CITED: https://playwright.dev/docs/next/intro]

Firebase Hosting can rewrite requests to a Cloud Run container, and Next.js docs list standalone Docker output and Google Cloud Run deployment as supported deployment paths. Phase 1 should document a frontend deployment decision and add the minimal config/docs needed for OPS-03 without performing a production deployment. [CITED: https://firebase.google.com/docs/hosting/full-config] [CITED: https://nextjs.org/docs/app/getting-started/deploying]

## Architectural Responsibility Map

| Capability | Primary owner | Supporting owner | Reason |
|---|---|---|---|
| Route shell for login, onboarding, check-in, dashboard, setup, verification, unlock | Frontend App Router | None in Phase 1 | UI-01 is route/navigation behavior; backend auth and data are deferred. |
| Dashboard setup completeness and missing-task states | Frontend state/mock data | Backend in later phases | UI-03 must be visible now; Phase 3 later wires it to real setup records. |
| Product copy and legal-positioning disclaimer | Frontend content components | Product docs | UI-05 is visible copy, not backend behavior. |
| Responsive and accessible controls | Frontend components, CSS, Playwright tests | Human visual review | UI-04 requires browser-level verification on mobile and desktop. |
| Frontend deployment choice | Frontend config/docs | Google Cloud/Firebase platform | OPS-03 needs a documented path compatible with Next runtime needs. |
| Sensitive delivery release | Out of scope for Phase 1 | Backend/security phases | Phase 1 may show simulated states only; no private payload release. |

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| UI-01 | User can navigate a complete web app shell with routes for login, onboarding, home/check-in, dashboard, profile/setup, verification, and recipient unlock. | Use App Router route folders; add missing verification and unlock route files; smoke-test route navigation with Playwright. |
| UI-02 | User can view a polished dashboard-first product experience that treats the current frontend as reference material, not completed v1 UI. | Refactor toward a dashboard-first shell with shared mock setup state and reference-only visual reuse. |
| UI-03 | User can see setup completeness and missing setup tasks from the dashboard. | Add typed mock setup/completeness data and dashboard missing-task cards that link to setup routes. |
| UI-04 | User can use the core UI on mobile and desktop without broken layout, overlapping text, or inaccessible controls. | Add responsive constraints, focus states, route smoke tests, and mobile/desktop Playwright checks. |
| UI-05 | User can read clear product copy that StillHere is legacy delivery and context management, not a replacement for a legal will. | Add copy disclaimer in high-signal surfaces: login/onboarding/dashboard/profile/unlock. |
| OPS-03 | Frontend can be deployed through Firebase Hosting, Cloud Run, or Firebase Hosting rewrites to Cloud Run depending on final Next.js runtime needs. | Document Cloud Run/Firebase Hosting rewrite path and note when static hosting is insufficient. |

## Project Constraints (from AGENTS.md)

- Frontend must use Next.js and deploy via Cloud Run or Firebase Hosting.
- Existing `frontend/` is reference input, not validated v1 product functionality.
- Use lucide-react icons where available.
- Tailwind CSS v4 is in use; do not add Tailwind v3-style `@tailwind` directives.
- Build dense, usable product experience rather than a marketing landing page.
- For frontend work, verify layout on mobile and desktop; avoid overlapping text and inaccessible controls.
- Do not add backend, MongoDB, auth, encryption, or delivery behavior in Phase 1 beyond simulated UI states.
- Keep product copy explicit that StillHere manages legacy delivery/context and is not a legal will replacement.

## Current Codebase Findings

| Area | Finding | Impact |
|---|---|---|
| Framework | `frontend/package.json` uses Next 16.2.7, React 19.2.4, Tailwind CSS 4, lucide-react 1.17.0. Latest registry checks returned Next 16.2.7, React 19.2.7, Tailwind 4.3.0, lucide-react 1.17.0 on 2026-06-06. [VERIFIED: npm registry] | Keep the existing stack; React patch alignment can be handled only if install work is already needed. |
| Routes present | `/login`, `/onboarding/live`, `/onboarding/success`, `/home`, `/journal`, `/dashboard`, `/dashboard/assets`, `/dashboard/assets/new`, `/dashboard/routines`, `/dashboard/routines/new`, `/profile`, `/profile/secret`, `/profile/settings`. [VERIFIED: codebase] | The core route group exists but is incomplete against UI-01. |
| Routes missing | `/auth/verify` or equivalent verification route, `/verify-death`, and `/legacy-portal` or recipient unlock route are not implemented. [VERIFIED: codebase] | Add verification and unlock routes in Phase 1. |
| Navigation | Bottom nav only exposes `/home`, `/dashboard`, `/profile`. [VERIFIED: codebase] | Keep core bottom nav simple; out-of-band verification/unlock routes should be linked from dashboard/testing surfaces or direct URLs. |
| Styling | `globals.css` contains many legacy login styles and hardcoded values; UI-SPEC approved warm palette and spacing scale. [VERIFIED: codebase] | Introduce stable tokens and reusable component patterns before adding more screens. |
| UI review | Prior review found hardcoded colors, fragmented typography/spacing, and weak loading/error/empty states. [VERIFIED: Documents/UI-REVIEW.md] | Plans should include a cleanup and verification pass, not only new pages. |

## Standard Stack

| Technology | Use in Phase 1 | Evidence |
|---|---|---|
| Next.js App Router | Route structure, grouped main app shell, public verification/unlock routes | [CITED: https://nextjs.org/docs/app/building-your-application/routing/defining-routes] |
| React 19 | Interactive state for local mock setup/check-in flows | [VERIFIED: package.json + npm registry] |
| Tailwind CSS v4 | CSS-first tokens via `@import "tailwindcss"` and `@theme` | [CITED: https://tailwindcss.com/docs/customizing-spacing/] |
| lucide-react | Icons in buttons, navigation, cards, and status controls | [VERIFIED: package.json + npm registry] |
| Playwright | Route, navigation, mobile, desktop, and text-overlap smoke tests | [CITED: https://playwright.dev/docs/next/intro] |
| Firebase Hosting / Cloud Run | Deployment decision and docs for frontend hosting path | [CITED: https://firebase.google.com/docs/hosting/full-config] [CITED: https://nextjs.org/docs/app/getting-started/deploying] |

## Implementation Patterns

1. Keep a shared mock data module for Phase 1 UI state, for example `frontend/src/lib/stillhere-demo-data.ts`, instead of scattering hardcoded completion values across pages. [ASSUMED]
2. Introduce shared UI primitives or section components only where they reduce repeated card/list/status patterns; avoid a large design-system abstraction before execution reveals real duplication. [ASSUMED]
3. Route groups should separate authenticated-style app routes from public/out-of-band routes:
   - `src/app/(main)/...` for owner app shell.
   - `src/app/verify-death/page.tsx` for emergency-contact verification.
   - `src/app/legacy-portal/page.tsx` for recipient unlock/preview.
   - `src/app/auth/verify/page.tsx` if the plan chooses to keep the documented auth verification route visible.
4. Dashboard should become the product hub: setup completeness, missing emergency contact/assets/secret phrase, liveness/check-in status, and safe simulation labels. [VERIFIED: REQUIREMENTS.md]
5. Verification and unlock pages must be copy-safe: they show scoped preview/simulation UI only and must not imply verified private delivery is happening in Phase 1. [VERIFIED: REQUIREMENTS.md]

## Validation Architecture

| Requirement | Automated validation | Manual/human validation |
|---|---|---|
| UI-01 | Playwright route smoke test visits `/login`, `/onboarding/live`, `/onboarding/success`, `/home`, `/dashboard`, `/profile`, `/verify-death`, `/legacy-portal`. | Confirm the route set matches user flow intent. |
| UI-02 | Playwright checks dashboard is reachable and contains product hub sections. | Visual review dashboard-first hierarchy on desktop/mobile. |
| UI-03 | Playwright checks setup completeness and missing-task text/buttons appear. | Confirm missing-task states feel actionable and not alarmist. |
| UI-04 | Playwright mobile/desktop screenshots plus locator assertions for core buttons; lint/build. | Inspect screenshots for overlap, cropped text, inaccessible controls. |
| UI-05 | Playwright text assertion for "not a legal will replacement" or equivalent. | Product owner copy review. |
| OPS-03 | Build succeeds; deployment notes/config exist. | Decide Cloud Run vs Firebase Hosting after runtime needs are visible. |

Wave 0 test gap: the current frontend has no Playwright config or tests. If Playwright is added in execution, create config and route smoke tests before or alongside route implementation. [VERIFIED: codebase]

## Environment Availability

| Dependency | Status | Version / note | Plan implication |
|---|---|---|---|
| Node.js | Available | v22.19.0 | Compatible with current Next.js requirements. |
| npm | Available | 11.16.0 | Use existing npm lockfile. |
| Next.js | Installed | 16.2.7 | Keep existing framework. |
| Tailwind CSS | Installed | package uses `^4`; registry latest 4.3.0 | Keep v4 import style. |
| Playwright | Not installed in `frontend/package.json`; registry latest 1.60.0 | Add only if execution includes automated browser smoke tests. |
| Firebase CLI / gcloud | Not checked for Phase 1 planning | Deployment is a documented decision in this phase unless executor chooses to probe CLI availability. |

## Package Legitimacy Audit

Slopcheck helper was not available at `$HOME/.codex/get-shit-done/bin` on this machine. Package names below were cross-checked against official docs where relevant and the npm registry on 2026-06-06.

| Package | Source | Registry version | Postinstall script | Disposition |
|---|---|---:|---|---|
| `next` | Existing dependency; official Next.js docs | 16.2.7 | None reported | VERIFIED |
| `react` / `react-dom` | Existing dependency; required by Next.js | 19.2.7 | None reported | VERIFIED |
| `tailwindcss` | Existing dependency; official Tailwind docs | 4.3.0 | None reported | VERIFIED |
| `@tailwindcss/postcss` | Existing dependency; Tailwind v4 toolchain | not separately probed | Not probed | ASSUMED existing lockfile package |
| `lucide-react` | Existing dependency; package repository verified | 1.17.0 | None reported | VERIFIED |
| `@playwright/test` | Official Playwright docs | 1.60.0 | None reported | VERIFIED if added |

## Risks and Pitfalls

- Do not treat the current prototype as done. It has useful reference pages but lacks required routes, comprehensive dashboard states, deployment notes, and automated route/responsive tests. [VERIFIED: codebase]
- Do not ship Phase 1 copy that implies StillHere replaces legal estate planning. UI-05 requires the opposite. [VERIFIED: REQUIREMENTS.md]
- Do not add real auth, encrypted persistence, MongoDB, escalation state machines, AI extraction, or delivery execution in this phase. Simulated UI labels are acceptable; irreversible behavior is not. [VERIFIED: ROADMAP.md]
- Avoid a single mobile-only 430px layout that wastes desktop space or hides content; Phase 1 requires mobile and desktop usability. [VERIFIED: UI-04]
- Avoid relying only on `next build`/`eslint`; they will not catch broken navigation or responsive overlap. Add browser tests or screenshot checks. [ASSUMED]

## Recommended Plan Shape

1. Plan 01: App routing, shared shell, token cleanup, route inventory, and smoke-test scaffolding. Covers UI-01, UI-04, OPS-03 partially.
2. Plan 02: Dashboard-first product hub, setup completeness, check-in/journal/profile/setup screens, and missing-task navigation. Covers UI-02, UI-03, UI-05.
3. Plan 03: Emergency-contact verification route, recipient unlock route, responsive/accessibility polish, copy safety, and deployment decision docs/config. Covers remaining UI-01, UI-04, UI-05, OPS-03.

## What Might Be Missing

- No CONTEXT.md exists because the user chose to continue without discuss-phase context. Design decisions beyond UI-SPEC and project docs remain planner discretion.
- Firebase App Hosting versus Cloud Run frontend deployment should be finalized after execution confirms whether the frontend needs server features beyond static output.
- Browser screenshot verification may require installing Playwright browsers; execution should handle that with `npx playwright install --with-deps` only if necessary and platform-appropriate.

## Research Complete

Research is sufficient for planning Phase 1. The planner should create three executable plans matching the roadmap plan slots, cover all listed requirement IDs, include browser-level verification, and keep backend/data/auth work deferred to later phases.
