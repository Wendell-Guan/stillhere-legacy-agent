# StillHere Site Map

This document reflects the current implementation in `frontend/src/app` and the
currently present backend files. It excludes `frontend_deprecated/` and
third-party files under `node_modules/`.

## 1. Public, Auth, and Entry Routes

- `/`
  - Root route.
  - Immediately redirects to `/login`.
- `/login`
  - Public sign-in screen with StillHere branding.
  - Google CTA starts Firebase Google sign-in when Firebase is configured.
  - Email CTA routes to `/login/email`.
  - Forgot password link is currently a placeholder (`#`).
- `/login/email`
  - Email/password sign-in and sign-up form backed by Firebase Auth when configured.
  - Back link returns to `/login`.
  - AuthProvider sends authenticated users to `/home`.
- `/auth/verify`
  - Public account verification placeholder.
  - Links back to `/login`, or forward to `/home` and `/profile/plan`.
  - Explicitly states that account verification does not unlock private legacy content.

## 2. Onboarding Flow

The implemented onboarding path is a sequential prototype:

- `/onboarding/live`
  - Chat-style live conversation screen.
  - Shows agent/user transcript, extracted people, waveform/listening state, and "Pause to send".
  - Back button routes to `/login`.
  - Primary action routes to `/onboarding/review`.
- `/onboarding/review`
  - Editable "important people" review screen.
  - Supports local add/edit behavior for detected people.
  - Back button routes to `/onboarding/live`.
  - "Edit later" and "Save family" both route to `/onboarding/legacy`.
- `/onboarding/legacy`
  - Conversation screen for important documents, clues, and legacy context.
  - Shows extracted details such as blue folder, house papers, and family photos.
  - Back button routes to `/onboarding/review`.
  - "Pause to send" routes to `/onboarding/property`.
- `/onboarding/property`
  - Editable property review screen.
  - Captures label, type, address, documents, and notes.
  - Back button routes to `/onboarding/legacy`.
  - "Skip for now" and "Save & continue" both route to `/onboarding/summary`.
- `/onboarding/summary`
  - Onboarding compatibility view for the shared "My Legacy Plan" summary.
  - Shows cards for people, documents, property, digital accounts, bills, and wishes.
  - Back button routes to `/onboarding/property`.
  - Edit controls route to existing setup surfaces such as `/onboarding/review`, `/onboarding/legacy`, `/onboarding/property`, and `/journal`.
  - "Edit details" routes to `/onboarding/legacy`.
  - "Add more" routes to `/onboarding/review`.
  - "Save & finish" routes to `/onboarding/success`.
- `/onboarding/success`
  - Completion screen.
  - "Go to Daily Check-in" and "I'll add more later" both route to `/home`.

## 3. Main App Shell

Routes under `frontend/src/app/(main)` render inside the app frame and include the
bottom navigation unless the page visually overrides the space.

Bottom navigation:

- `/home` labeled "Check-in"
- `/journal` labeled "Journal"
- `/profile` labeled "Profile"

### 3.1 `/home` - Daily Check-In

- Styled daily mood check-in screen.
- Mood choices: Calm, Hopeful, Tired, Grateful.
- "Save check-in" updates local UI state with a saved mood message.
- The current frontend does not call a backend API or navigate away after saving.

### 3.2 `/journal` and `/journal/new` - Standalone Journal

- `/journal`
  - Date-sorted list of journal entries.
  - Floating action button routes to `/journal/new`.
- `/journal/new`
  - Voice-journal style recording and review screen.
  - Presents journal entries as standalone legacy/will notes, separate from daily check-in.
  - Shows detected asset/routine suggestions without making durable setup writes.
  - Asset entity links route to `/profile/plan#assets`.
  - "Cancel" routes to `/journal`; "Save draft" returns to `/journal`.
  - Routine phrase opens a local confirmation modal.
  - Journal routine persistence is deferred; the modal does not create backend `Routine` records.

### 3.3 Deprecated Dashboard Compatibility Routes

- `/dashboard`
  - Redirects to `/profile`.
- `/dashboard/assets` and `/dashboard/assets/new`
  - Redirect to `/profile/plan`.
- `/dashboard/routines` and `/dashboard/routines/new`
  - Redirect to `/profile/plan`.

### 3.4 `/profile` - Account and Safety Hub

- Profile hub for account identity, safety status, and legacy-plan entry.
- Top section uses Firebase Auth context when available, with a demo fallback.
- Main "My Legacy Plan" card links to `/profile/plan`.
- Shows emergency contact status, check-in health, locked delivery copy, and disconnection thresholds.
- Bottom red "Sign out" action requires confirmation before returning to `/login`.
- Secondary links:
  - `/profile/secret`
  - `/profile/settings`

### 3.5 Profile Subroutes

- `/profile/plan`
  - Canonical "My Legacy Plan" configuration center inside the main app shell.
  - Shows backend readiness, summary cards, and module entry points for people, property/assets, documents, digital accounts, bills, routines, and wishes.
  - Back button and "Done" route to `/profile`.
  - Profile-mode edit controls route to dedicated module pages:
    - `/profile/plan/people`
    - `/profile/plan/assets`
    - `/profile/plan/digital-accounts`
    - `/profile/plan/bills`
    - `/profile/plan/routines`
    - `/profile/plan/wishes`
- `/profile/plan/people`
  - Edits owner-owned backend `Contact` fields; contact verification state is not owner-editable in the current UI.
- `/profile/plan/assets`
  - Edits backend `Asset` fields for non-crypto assets.
  - Asset type choices exclude `Crypto Wallet`; crypto belongs in Digital Accounts.
- `/profile/plan/digital-accounts`
  - Edits backend `DigitalAccount` fields and is the crypto/platform account entry point.
- `/profile/plan/bills`
  - Edits backend `BillSubscription` fields.
- `/profile/plan/routines`
  - Edits backend `Routine` fields; Journal-to-routine persistence remains deferred.
- `/profile/plan/wishes`
  - Edits backend `PersonalWish` fields.
- `/profile/summary`
  - Compatibility route that redirects to `/profile/plan`.
- `/profile/secret`
  - Recipient unlock phrase screen.
  - Back link routes to `/profile`.
  - Secret phrase typing stays local until the explicit `Update phrase` action.
- `/profile/settings`
  - Backend-backed language selector, daily reminders toggle, threshold presets, voice clone consent, and billing/API quota link.
  - Back link routes to `/profile`.
  - Billing/API quota displays non-editable `billingApiQuotaStatus` and links to `/profile/settings/usage`.
- `/profile/settings/usage`
  - LLM API token usage dashboard.
  - Shows monthly budget usage, breakdown, and recent AI calls.
  - Back link routes to `/profile/settings`.

## 4. Verification and Recipient Routes

- `/verify-death`
  - Public simulated emergency-contact verification page.
  - Does not render the owner bottom navigation.
  - Requires checkbox confirmation before simulated submission.
  - Keeps private delivery locked.
- `/legacy-portal`
  - Public scoped recipient preview.
  - Does not render the owner bottom navigation.
  - Requires checkbox confirmation before unlocking benign demo preview cards.
  - Does not expose passwords or private secrets.
## 5. Backend API Surfaces

- `GET /api/me/bootstrap` loads the current owner snapshot.
- `PUT /api/onboarding/snapshot` saves the full owner snapshot.
- `DELETE /api/me/account-data` resets the current owner data after confirmation.
- `POST /api/check-ins` records check-ins.
- `POST /api/agent/readiness-report` provides backend readiness for Profile and Legacy Plan.
- `GET /api/agent/proposals` and `POST /api/agent/proposals/{proposal_id}/review` support backend proposal review infrastructure.
- The frontend falls back to local-only mode if backend sync or backend readiness is unavailable.
