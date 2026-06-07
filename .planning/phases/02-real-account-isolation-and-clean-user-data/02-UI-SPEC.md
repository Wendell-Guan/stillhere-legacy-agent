---
phase: 02
slug: real-account-isolation-and-clean-user-data
status: approved
shadcn_initialized: false
preset: none
created: 2026-06-07
---

# Phase 02 - UI Design Contract

> Visual and interaction contract for the Phase 2 frontend surface. This phase is backend/auth heavy, but it changes what real authenticated users see when their scoped account data is empty or unavailable.

---

## Scope

Phase 2 must not redesign the StillHere owner app. It must preserve the Phase 1 owner shell and add only the UI states required by authenticated account isolation:

- real Firebase users start with blank scoped data, not Emma/Daniel/demo records;
- old global demo `localStorage` is ignored after real login and must not look like imported account data;
- protected API auth/config failures display clear local-only or sign-in guidance;
- owner pages that previously depended on demo data render useful empty states;
- public verification and recipient routes remain separate from authenticated owner navigation.

Out of scope for this UI-SPEC:

- new marketing pages;
- new visual identity;
- new shadcn, Radix, or third-party component adoption;
- full setup-flow redesign beyond empty states needed for Phase 2.

## Design System

| Property | Value |
|----------|-------|
| Tool | none |
| Preset | not applicable |
| Component library | none |
| Icon library | lucide-react |
| Font | Inter for body/UI; Playfair Display for owner-app headings |

Use `frontend/src/components/AppUI.tsx` for owner-route additions. Prefer `AppScreen`, `AppHeader`, `AppCard`, `IconBadge`, `ActionRow`, `AppButton`, `AppLinkButton`, and `AppFab` over route-specific styling. Login, onboarding, and public routes may keep existing route-specific styles unless a Phase 2 task directly touches their auth state messaging.

## Spacing Scale

Declared values must remain aligned with `frontend/src/app/globals.css`:

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Icon gaps, bottom-nav label gaps |
| sm | 8px | Compact row gaps, form label gaps |
| md | 16px | Card padding, default element gaps |
| lg | 24px | Section spacing, page-level content rhythm |
| xl | 32px | Major owner-page gaps |
| 2xl | 48px | Reserved for large route sections only |
| 3xl | 64px | Not used in Phase 2 owner empty states |

Exceptions: existing route-specific onboarding and login styles may keep their current spacing if unchanged by Phase 2. New Phase 2 empty states should use `AppCard` padding and `app-section-stack` rhythm rather than new spacing utilities.

## Typography

| Role | Size | Weight | Line Height |
|------|------|--------|-------------|
| Body | 14-15px | 500 | 1.45-1.6 |
| Label | 12-13px | 700-800 | 1.2-1.35 |
| Card heading | 17-20px | 700-800 | 1.2-1.3 |
| Page heading | 28-32px | 700 | 1.05-1.15 |
| Detail heading | 22-24px | 700 | 1.1-1.2 |

Do not introduce viewport-scaled font sizes for new Phase 2 owner empty states. Keep letter spacing at `0` except existing uppercase micro-labels already in the codebase.

## Color

Use existing CSS variables and tones; do not add a new palette for auth/data cleanup.

| Role | Value | Usage |
|------|-------|-------|
| Dominant (60%) | `#fffaf4`, `--app-page` | Page background and owner route base |
| Secondary (30%) | `--app-card`, `--app-card-strong`, `#ffffff` | Empty-state cards, status panels, modal surfaces |
| Accent (10%) | `--accent` `#8751b5`, `--accent-soft` `#eee6ff` | Primary CTA, neutral guidance icon badge, selected/active affordances |
| Success | existing emerald tones | Signed-in, synced, verified, successful cleanup states |
| Warning | existing amber tones | Local-only state, missing setup tasks, dry-run warning |
| Destructive | `#dc2626` | Sign-out, forbidden/access-denied, destructive cleanup warnings only |

Accent reserved for: primary setup CTAs, active navigation, focus states, neutral guidance icon badges, progress/readiness fill. Do not use accent for every status label; auth/config failures should use warning or danger tones depending on severity.

## Required UI States

### Blank Authenticated Account

When an authenticated user has no scoped records:

- contacts/people sections show an empty state instead of hidden content or demo people;
- assets, bills, digital accounts, routines, wishes, and journal sections show empty states instead of starter records;
- readiness score may be `0%`, with missing setup tasks visible and not framed as an error;
- empty states should use existing owner cards with one clear primary action.

Required copy:

| Surface | Heading | Body | Primary Action |
|---------|---------|------|----------------|
| People/contact area | Add your first trusted person | StillHere needs a real person you choose before any future verification path can be trusted. | Add person |
| Assets area | Add your first asset | Start with property, documents, accounts, or another item your trusted people may need context for later. | Add asset |
| Routines area | No future routines yet | Create a birthday, holiday, or one-time message only after you choose who should receive it. | Add routine |
| Journal list | No journal entries yet | Record a note when you are ready. Nothing is sent to AI or saved as a legacy instruction until you review it. | New journal entry |
| Wishes area | No personal wishes yet | Add a message or instruction, then assign who may see it after verified release gates. | Add wish |
| Digital/accounts area | No digital accounts yet | Add recovery context only. Do not store passwords, seed phrases, or raw secrets here. | Add account |

### Auth And Backend Failure States

Protected API failures must be explicit and calm:

| Condition | UI Copy Contract |
|-----------|------------------|
| missing token on owner route | "Sign in again to sync this account." Include a button or link to `/login`. |
| expired/invalid token | "Your session expired before StillHere could sync." Include "Sign in again". |
| Firebase config missing in local/dev | "Firebase Auth is not configured for this environment. Protected data sync is unavailable." |
| backend unavailable | "StillHere is showing local-only data until the backend is reachable." |
| forbidden cross-account/actor failure | "This link or account cannot access that record." Do not reveal owner names, record titles, or private payload details. |

Error states must not mention `demo_user`. Do not imply data was saved when the protected API rejected the request.

### Demo Data Isolation

After real Firebase sign-in:

- global demo storage such as `stillhere.editable-demo.v1` must not be rendered as the user's account;
- if an old demo snapshot is detected, the UI may show a non-blocking notice only if implementation needs it: "Old demo data was left untouched and was not imported into this account.";
- do not offer one-click import during Phase 2;
- do not show Emma, Daniel, or demo-specific story names anywhere in authenticated owner state.

### Cleanup Tool Evidence UI

Phase 2 cleanup is primarily CLI/backend tooling. If a frontend or docs-facing evidence screen is added, it must be utilitarian:

- show `dry-run` versus `apply` status clearly;
- show counts and collection names, not private payload values;
- show before/after evidence as counts, IDs, and redacted labels only;
- use warning styling for dry-run/apply decisions and destructive styling only for irreversible apply controls;
- include "dry-run only" in any demo screenshot until `--apply` is intentionally run.

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary setup CTA | Add first item |
| People CTA | Add person |
| Asset CTA | Add asset |
| Routine CTA | Add routine |
| Journal CTA | New journal entry |
| Empty state heading | Your StillHere account is blank |
| Empty state body | Start by adding the people, assets, routines, or notes you want StillHere to help organize. Nothing private is released without future verification gates. |
| Error state | StillHere could not sync this account. Sign in again or check the backend configuration. |
| Local-only state | Showing local-only data until protected backend sync is available. |
| Forbidden state | This link or account cannot access that record. |
| Destructive confirmation | Apply cleanup: This will modify MongoDB records matched by the dry-run report. |

Avoid:

- "demo user", "Emma", "Daniel", or names from removed fixtures in authenticated owner UI;
- "unlock now", "release now", or copy implying missed check-ins release private content;
- claims that StillHere is a legal will;
- technical stack terms in primary UI copy unless the screen is explicitly a local/developer evidence surface.

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | none | not required |
| third-party registries | none | no third-party UI block allowed in Phase 2 |

No new component registry, design kit, or visual dependency should be added for Phase 2.

## Accessibility And Interaction

- Empty states must include a heading and a text explanation, not icon-only content.
- Icon-only controls must have `aria-label`.
- Modal or sheet flows touched during Phase 2 must keep `role="dialog"` and `aria-modal="true"` when blocking the task.
- Auth/config errors must be reachable by screen readers and not only indicated through color.
- Loading states must use stable dimensions so blank/loaded transitions do not resize the owner shell or bottom navigation.
- Buttons must keep existing `min-height: 50px` and focus-visible ring behavior.

## Route And Component Targets

Primary files likely affected by this UI contract:

- `frontend/src/lib/stillhere-data.ts` - blank-safe authenticated state, user-scoped storage behavior, removal of demo default backfill.
- `frontend/src/components/LegacySummary.tsx` - empty states for people, assets, documents, bills, digital accounts, routines, and wishes.
- `frontend/src/app/(main)/journal/page.tsx` - blank journal list instead of static entries for real authenticated users.
- `frontend/src/app/(main)/profile/page.tsx` - readiness/missing setup copy for blank accounts and sync/auth failure messaging.
- `frontend/src/components/AuthContext.tsx` - session/auth state copy should align with fail-closed backend behavior.

Secondary files to inspect before implementation:

- `Documents/UI_SPEC.md` - current global UI reference.
- `frontend/src/app/globals.css` - app tokens and shared classes.
- `frontend/src/components/AppUI.tsx` - shared owner app primitives.
- `frontend/src/lib/stillhere-demo-data.ts` - remove Emma/Daniel/demo names from authenticated UI paths.

## Verification Requirements

Planner and executor should include frontend checks only where Phase 2 tasks modify UI files:

- run `npm run lint` in `frontend/` after TypeScript/UI changes;
- run `npm run build` in `frontend/` after data-state or route changes;
- update or add Playwright coverage if an owner route blank state changes observable behavior;
- verify authenticated blank state does not render Emma or Daniel;
- verify no visible owner route text says `demo_user`.

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-06-07
