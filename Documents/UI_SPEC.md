# StillHere UI Specification

Last updated: 2026-06-08

This document reflects the current `frontend/` Next.js reference prototype. It is an implementation-aligned UI spec, not a declaration that the v1 product UI is complete or validated. The real product should continue to treat the current frontend as a working reference for app structure, visual direction, and demo interactions.

## 1. Product And UI Intent

StillHere is a calm check-in and legacy-planning product. The interface must help a living owner:

- complete daily check-ins without friction;
- capture journal, people, assets, routines, and wishes;
- understand that legacy delivery remains locked until verified trigger conditions are satisfied;
- preview recipient and emergency-contact flows without exposing private content in the prototype.

The tone is quiet, grounded, and safety-first. The UI should avoid implying that a missed check-in alone can release private legacy payloads. Any public recipient or emergency-contact surface must clearly say it is simulated unless a backend-controlled verification and release gate exists.

## 2. Current Frontend Scope

The implemented frontend is a Next.js App Router app under `frontend/`.

### Technology

- `next`: `16.2.7`
- `react` / `react-dom`: `19.2.4`
- `typescript`: `^5`
- `tailwindcss`: `^4` with CSS-first `@import "tailwindcss"` and inline theme variables in `globals.css`
- `lucide-react`: `^1.17.0`
- `firebase`: `^12.14.0`
- `@playwright/test`: `^1.60.0`

### Implemented Route Families

- `/` redirects to `/login`.
- Auth routes: `/login`, `/login/email`, `/auth/verify`.
- Onboarding routes: `/onboarding/live`, `/onboarding/review`, `/onboarding/legacy`, `/onboarding/property`, `/onboarding/summary`, `/onboarding/final-review`, `/onboarding/success`.
- Owner app routes under `(main)`: `/home`, `/journal`, `/journal/new`, `/profile`, `/profile/plan`, `/profile/plan/people`, `/profile/plan/assets`, `/profile/plan/digital-accounts`, `/profile/plan/bills`, `/profile/plan/routines`, `/profile/plan/wishes`, `/profile/settings`, `/profile/settings/usage`, `/profile/secret`.
- Legacy compatibility redirects: `/dashboard`, `/dashboard/assets`, `/dashboard/assets/new`, `/dashboard/routines`, `/dashboard/routines/new`, and `/profile/summary` redirect to `/profile` or `/profile/plan`.
- Public verification routes: `/verify-death` and `/legacy-portal`.

## 3. Global Visual System

### Color Tokens

The current root tokens in `frontend/src/app/globals.css` are the source of truth:

- `--background`: `#fffaf4`
- `--surface`: `#fbf2e7`
- `--surface-strong`: `#ffffff`
- `--foreground`: `#111c27`
- `--ink`: `#101b25`
- `--muted`: `#56616c`
- `--accent`: `#8751b5`
- `--accent-strong`: `#6f3d9d`
- `--accent-soft`: `#eee6ff`
- `--app-page`: warm vertical gradient from `#fff8fb` to `#f8efe6`
- `--app-card`: `rgba(255, 253, 250, 0.88)`
- `--app-card-strong`: `rgba(255, 255, 255, 0.94)`
- `--app-line`: `rgba(222, 210, 240, 0.62)`
- `--border-soft`: `rgba(157, 106, 201, 0.2)`
- `--shadow-soft`: `0 20px 46px rgba(70, 61, 110, 0.08)`
- `--shadow-card`: `0 14px 34px rgba(86, 70, 130, 0.08)`
- `--focus-ring`: `0 0 0 3px rgba(135, 81, 181, 0.28)`

Semantic UI tones currently map to accent, neutral, success, warning, and danger styles through shared icon badges and buttons. Mood selection uses lavender, rose, amber, and green gradients.

### Typography

- Body/UI font: Inter via `next/font/google`, exposed as `--font-inter`.
- Display font: Playfair Display via `next/font/google`, exposed as `--font-display`, with Georgia fallback.
- Main app titles use the display font with no negative letter spacing.
- Compact panels should use smaller, dense headings rather than hero-scale text.

### Assets

Current raster assets live in `frontend/public/assets/`:

- `stillhere-logo-ai.png`
- `stillhere-login-bg.png`
- `floral-overlay.png`

The login page depends on the watercolor background image. Main app and onboarding screens use floral overlays and soft radial gradients for atmosphere.

## 4. App Shell And Layout

The owner app uses `frontend/src/app/(main)/layout.tsx`.

- `.app-viewport` centers the app on the page.
- `.app-frame` constrains owner routes to `min(100%, 430px)`, uses `--surface`, and reserves bottom navigation space.
- `.bottom-nav` is fixed to the bottom, constrained to `430px`, includes safe-area padding, and exposes three items: Check-in (`/home`), Journal (`/journal`), and Profile (`/profile`).
- Active nav state is derived from the current pathname and is marked with `aria-current="page"`.

Main owner pages should use the shared `AppUI.tsx` primitives whenever possible. Onboarding, login, and public verification routes currently use route-specific CSS and Tailwind layouts.

## 5. Shared App UI Primitives

`frontend/src/components/AppUI.tsx` defines the reusable owner-app UI language.

- `AppScreen`: owner-page screen wrapper using `.app-screen`, warm gradient background, radial highlights, and standard page padding.
- `AppHeader`: supports `top` and `detail` variants, optional icon action, icon back button, text back button, and centered detail title.
- `AppCard`: translucent card with blur, soft border, radius, and optional interactive hover state.
- `IconBadge`: circular icon badge with `accent`, `neutral`, `success`, `warning`, and `danger` tones.
- `ActionRow`: row-style navigation item with leading badge, title, optional description, optional metadata, and chevron.
- `AppButton` / `AppLinkButton`: primary, secondary, ghost, and danger button variants.
- `AppFab`: fixed floating action button above bottom navigation.

New owner-app screens should prefer these primitives instead of adding another page-specific component system.

## 6. Current User Experiences

### Login And Auth

`/login` uses a full watercolor artboard with the StillHere logo, brand title, Google sign-in, email sign-in, and an auth error state. Google sign-in calls Firebase Auth when configured. `/login/email` supports email/password sign-in and account creation, with Firebase error messaging.

`AuthContext` defines public routes, Firebase loading behavior, `NEXT_PUBLIC_AUTH_DEMO_MODE`, token storage in `sessionStorage`, and onboarding completion in `localStorage`. When configured and not in demo mode, private routes redirect unauthenticated users to `/login`.

### Onboarding

The onboarding flow is still a prototype-style guided conversation:

- `/onboarding/live`: simulated live voice conversation, extracted people chips, listening waveform, and route progression to review.
- `/onboarding/review`: editable important people list with roles for family, emergency contact, and recipient.
- `/onboarding/legacy`: simulated conversation for documents, photos, and legacy clues.
- `/onboarding/property`: editable asset details with tabs, document location, access details, beneficiary, sensitivity, and status.
- `/onboarding/summary`: shared `LegacySummary` in onboarding mode.
- `/onboarding/final-review`: older final review summary route still present.
- `/onboarding/success`: marks the current Firebase user as onboarded and links to `/home`.

Onboarding screens use `live-*`, `review-*`, `legacy-*`, `property-*`, `summary-*`, and `allset-*` CSS classes rather than the shared owner-app `AppUI` primitives.

### Daily Check-In

`/home` renders a daily check-in surface inside the owner app shell.

- Header: `Check-in`, notification icon, currently hardcoded subtitle `Good evening, Wendell · Friday, June 5`.
- Mood options: Calm, Hopeful, Tired, Grateful, implemented as a radiogroup.
- Save action: calls `createCheckIn(selectedMood)` and falls back to a local success message when the backend is unavailable.
- Visuals: heart badge, translucent mood panel, soft rainbow, and bottom floral overlay.

Known gap: user name and date are currently hardcoded. Future work should derive these from auth/user state and current date.

### Journal

`/journal` is backend-backed. It calls `GET /api/journal/entries` and renders
loading, backend-auth/session error, empty, saved-entry, and delete-confirmation
states. The empty state says:

```txt
No journal entries yet
Record a note when you are ready. Nothing is sent to AI or saved as a legacy instruction until you review it.
```

Saved entries show backend-polished excerpts, timestamps, status, annotation
counts, and a destructive delete action. Delete opens an accessible confirmation
dialog with:

```txt
Delete entry
This will permanently delete this journal entry and its associated audio.
```

`/journal/new` uses the browser `MediaRecorder` API. The owner explicitly starts
recording, stops recording, and only then uploads completed audio as FormData to
`POST /api/journal/entries/process`. The recording UI is blind: it shows elapsed
time and waveform motion, but never displays a live transcript.

The review state renders backend-polished paragraphs and annotation spans.
Asset/contact/routine suggestions open a review dialog. Confirm and edit-confirm
call `POST /api/agent/proposals/{proposal_id}/review`; ignore also calls the
backend review endpoint and writes no setup record. The routine dialog exposes
the full `Routine` contract: title, recipient, recipient contact ID, frequency,
date rule, channel, action message, voice-clone candidate toggle, and status.

The `Save journal entry` button is disabled while any generated proposal is
unresolved. Entries without proposals can save directly. Save calls
`POST /api/journal/entries/{entry_id}/save` and currently sends
`retainAudioForVoiceCloneCandidate: false`; durable audio retention remains
consent-gated backend behavior and must not imply a voice clone exists.

### Profile And Legacy Plan

`/profile` is now the owner account and safety hub. It shows:

- account identity from Firebase user data or demo fallback;
- sign-in provider and verification state;
- `My Legacy Plan` backend readiness card linking to `/profile/plan`;
- emergency contact status;
- check-in health summary from demo data;
- locked delivery state;
- disconnection thresholds;
- action rows for unlock phrase and settings;
- legal-will disclaimer;
- sign-out confirmation dialog.

`/profile/plan` renders `LegacySummary` in profile mode. It is the permanent legacy plan hub and covers:

- important people;
- property and assets;
- important documents and clues;
- bills and subscriptions;
- digital and crypto;
- future routines;
- personal wishes.

Profile and Legacy Plan use backend readiness from `POST /api/agent/readiness-report`. Readiness refreshes on page load and after a successful snapshot save transition, not on every field change. If readiness is unavailable, the UI shows unavailable state; if a previous report exists, it remains visible as stale. The readiness display shows score, one to three next actions, and expandable missing items and risks.

In profile mode, edit and add buttons route to dedicated module pages instead of opening a dense all-fields modal. In onboarding mode, edit buttons route back into onboarding pages. The UI explicitly says passwords and seed phrases are not stored here.

Dedicated module routes:

- `/profile/plan/people`: owner-owned `Contact` fields: ID display, name, relationship, phone, email, WhatsApp, roles, and note. `Contact.verified` is backend-supported but not owner-editable in the current UI; future contact verification workflow or server logic should own it.
- `/profile/plan/assets`: `Asset` fields for non-crypto assets. Asset type choices use the frontend asset UI taxonomy and do not show `Crypto Wallet`.
- `/profile/plan/digital-accounts`: `DigitalAccount` fields. Crypto exchanges, wallets, and platform recovery context belong here.
- `/profile/plan/bills`: `BillSubscription` fields, including billing cycle, amount, account email, cancellation instructions, notes, and status.
- `/profile/plan/routines`: `Routine` fields, including recipient contact, freeform recipient, channel, date rule, message, status, and `useVoiceClone`.
- `/profile/plan/wishes`: `PersonalWish` fields, including recipient contact, channel, frequency, and message.

### Settings And Usage

`/profile/settings` binds normal backend-backed `ProfileSettings` values: `language`, `dailyReminderEnabled`, `checkInFrequencyDays`, `emergencyVerifyAfterDays`, and `voiceCloneConsent`. Thresholds use preset controls. `billingApiQuotaStatus` is displayed as non-editable system status while `/profile/settings/usage` remains a demo LLM token usage dashboard with monthly usage, breakdown cards, recent AI calls, and an explanatory demo note.

`/profile/secret` owns `secretPassphrase`. The input keeps a local draft while typing; only the explicit `Update phrase` button writes the value and flushes the snapshot save. It states that the demo does not reveal sensitive legacy data.

### Public Verification And Recipient Routes

`/auth/verify`, `/verify-death`, and `/legacy-portal` are public, responsive Tailwind pages and do not render owner bottom navigation.

- `/auth/verify`: account-verification transition screen; does not unlock private legacy content.
- `/verify-death`: simulated emergency-contact report; private delivery remains locked after submission.
- `/legacy-portal`: simulated recipient unlock; displays benign scoped preview cards only after acknowledgement.

These routes must continue to avoid exposing owner secrets or implying release eligibility.

## 7. Data And State Model

The frontend currently combines demo data, local editable state, and backend sync attempts.

### Demo Constants

`frontend/src/lib/stillhere-demo-data.ts` provides setup tasks, asset summaries, routine summaries, liveness summary, dashboard stats, verification steps, account verification steps, recipient previews, and the product disclaimer.

### Editable Snapshot State

`frontend/src/lib/stillhere-data.ts` defines the editable StillHere data model:

- contacts;
- assets;
- bills and subscriptions;
- digital accounts;
- personal wishes;
- routines;
- profile settings;
- check-in records;
- readiness reports.

`useStillHereData()` reads and writes owner-scoped local storage, attempts to fetch `/api/me/bootstrap`, saves full snapshots to `PUT /api/onboarding/snapshot`, and reports sync states: `loading`, `saving`, `synced`, and `local-only`.

Check-ins call `POST /api/check-ins`. Readiness reports call `POST /api/agent/readiness-report`.

UI copy must be honest when backend sync is unavailable. Local-only behavior is acceptable in the prototype if labeled clearly.

## 8. Interaction And Component Patterns

### Buttons

Owner-app buttons use `.app-button` with 16px radius, minimum 50px height, bold labels, icon gaps, and hover lift. Primary actions use a lavender-to-violet gradient. Danger actions use red with shadow.

Login and onboarding still use custom pill or route-specific button styles. Do not mix those page-specific classes into new owner-app pages.

### Cards And Rows

Owner-app cards use `.app-card` with translucent warm surfaces, blur, 18px radius, and soft shadows. Repeated navigation items should generally use `ActionRow` rather than ad hoc cards.

Legacy plan summary cards use `summary-card` styles and should stay consistent between onboarding summary and profile plan until that component is refactored.

### Modals And Sheets

Current modal/sheet patterns:

- profile sign-out confirmation dialog;
- legacy plan section editor sheet;
- journal routine confirmation bottom sheet;
- public route form success panels.

Modals must include `role="dialog"` and `aria-modal="true"` when they block the current task.

### Forms

Form inputs currently mix Tailwind utility styling and route-specific classes. New owner-app forms should use stable heights, rounded 12-16px corners, clear labels, focus styles, and local/backend sync feedback.

### Entity Tags

Journal entity tags currently use:

- blue linked tags for assets/context, such as `#house-in-seattle`;
- emerald inline routine tags for schedulable social routines.

Entity tags should open explicit review or confirmation UI before mutating the legacy plan.

## 9. Accessibility And Safety Requirements

Already implemented:

- global `:focus-visible` focus ring;
- bottom navigation `aria-label` and active `aria-current`;
- check-in mood `radiogroup` with `radio` buttons;
- route-specific `aria-label`s on major sections;
- public forms require explicit acknowledgement before simulated submission/unlock.

Required going forward:

- keep keyboard-visible focus states when adding custom controls;
- do not remove outlines without an equivalent focus-visible treatment;
- ensure icon-only controls have accessible names;
- keep delivery/release language conservative and explicit;
- keep public verification and recipient previews separate from authenticated owner navigation.

## 10. Known UI Gaps

- `/home` still hardcodes owner name and date.
- Onboarding voice remains simulated; Journal now uses real browser recording and backend processing.
- Some onboarding and public routes still use one-off CSS rather than shared primitives.
- Many legacy route-specific styles remain in `globals.css`.
- Loading, empty, and error states are uneven across pages.
- Usage and liveness values are demo data.
- Unlock phrase and editable plan data are frontend/local snapshot state until backend persistence and encryption are complete.

These gaps are acceptable for the current reference prototype but should be resolved or clearly messaged before treating the UI as product-complete.

## 11. Verification Coverage

Current Playwright e2e coverage in `frontend/tests/e2e/app-shell.spec.ts` checks:

- root redirect to `/login`;
- metadata copy;
- login branding;
- bottom navigation on owner routes;
- styled `/home` check-in surface;
- journal list and new-entry flow;
- dashboard compatibility redirects;
- profile account/plan entry points, backend readiness unavailable/local-preview behavior, and sign-out dialog;
- `/profile/plan` hub and module route navigation;
- settings presets and explicit unlock phrase update behavior;
- public verification and recipient routes;
- deployment guidance doc content.

Use these commands for frontend verification:

```bash
cd frontend
npm run lint
npm run build
npm run test:e2e
```
