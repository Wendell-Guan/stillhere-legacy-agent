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
  - Google CTA links to `/onboarding/live`.
  - Email CTA routes to `/login/email`.
  - Forgot password link is currently a placeholder (`#`).
- `/login/email`
  - Email/password sign-in form.
  - Back link returns to `/login`.
  - Successful submit routes to `/onboarding/live`.
- `/auth/verify`
  - Public account verification placeholder.
  - Links back to `/login`, or forward to `/home` and `/dashboard`.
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

### 3.2 `/journal` - Voice Journal Review

- Voice-journal style recording screen.
- Simulates listening, processing, and a review-only transcript.
- Presents journal entries as standalone legacy/will notes, separate from daily check-in.
- Shows detected asset/routine suggestions without making durable setup writes.
- "Cancel" routes to `/home`.
- "Save" sets local saved state and does not navigate away.
- Routine phrase opens a local confirmation modal.

### 3.3 `/dashboard` - Setup Readiness and Liveness

- Setup readiness dashboard with completion percentage and missing setup tasks.
- Uses demo setup and liveness data from `frontend/src/lib/stillhere-demo-data.ts`.
- Setup task links:
  - Add emergency contact -> `/profile`
  - Add protected assets -> `/dashboard/assets`
  - Set recipient unlock phrase -> `/profile/secret`
  - Check reminder settings -> `/profile/settings`
- Shows that delivery simulation remains locked.

### 3.4 Dashboard Subroutes

- `/dashboard/assets`
  - Asset list using demo asset summaries.
  - Back link routes to `/dashboard`.
  - "Add New Asset" routes to `/dashboard/assets/new`.
- `/dashboard/assets/new`
  - New asset form with asset type, description/name, and access details.
  - Submit simulates save and routes back to `/dashboard/assets`.
- `/dashboard/routines`
  - Social routines list with demo birthday/final-message routines.
  - Back link routes to `/dashboard`.
  - "Create New Routine" routes to `/dashboard/routines/new`.
- `/dashboard/routines/new`
  - New routine form with recipient, frequency, and action/message.
  - Submit simulates save and routes back to `/dashboard/routines`.

### 3.5 `/profile` - Legacy Setup

- Profile/setup hub for owner configuration.
- Inline controls:
  - LLM API usage summary card links to `/profile/settings/usage`.
  - Agent persona toggle between Companion and Caretaker.
  - Emergency contact demo add button.
  - Disconnection threshold summary.
- Setup links:
  - `/profile/summary`
  - `/profile/secret`
  - `/profile/settings`

### 3.6 Profile Subroutes

- `/profile/summary`
  - Canonical "My Legacy Plan" configuration summary inside the main app shell.
  - Back button and "Done" route to `/profile`.
  - Edit controls route to existing setup surfaces for people, documents, property, subscriptions, and wishes.
- `/profile/secret`
  - Recipient unlock phrase screen.
  - Back link routes to `/profile`.
  - Demo phrase is editable in the UI.
- `/profile/settings`
  - Language selector, daily reminders toggle, billing/API quota link, and sign-out link.
  - Back link routes to `/profile`.
  - Billing/API quota links to `/profile/settings/usage`.
  - Sign out links to `/login`.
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

- No `backend/` implementation is currently present in this checkout.
- No `frontend/src/lib/api-client.ts` exists in the current tree.
- The current frontend pages do not call backend endpoints yet.
