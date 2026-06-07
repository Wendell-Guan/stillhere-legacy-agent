# StillHere Site Map

This document reflects the current implementation in `frontend/src/app` and the
FastAPI routes in `backend/app`. It excludes `frontend_deprecated/` and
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
  - Review summary screen.
  - Shows setup progress and cards for people, documents, property, digital accounts, bills, and wishes.
  - Back button routes to `/onboarding/property`.
  - "Edit later" and "Save & continue" both route to `/onboarding/success`.
  - "Add more" is currently a local button without navigation.
- `/onboarding/success`
  - Completion screen.
  - "Go to Daily Check-in" and "I'll add more later" both route to `/home`.

## 3. Main App Shell

Routes under `frontend/src/app/(main)` render inside the app frame and include the
bottom navigation unless the page visually overrides the space.

Bottom navigation:

- `/home` labeled "Check-in"
- `/dashboard` labeled "Dashboard"
- `/profile` labeled "Profile"

### 3.1 `/home` - Daily Check-In

- Styled daily mood check-in screen.
- Mood choices: Calm, Hopeful, Tired, Grateful.
- "Save check-in" updates local UI state with a saved mood message.
- The current frontend does not call a backend API or navigate away after saving.

### 3.2 `/journal` - Voice Journal Review

- Voice-journal style recording screen.
- Simulates listening, processing, and a review-only transcript.
- Shows detected asset/routine suggestions without making durable setup writes.
- "Cancel" routes to `/home`.
- "Save Journal" routes to `/dashboard`.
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
  - `/profile/secret`
  - `/profile/settings`

### 3.6 Profile Subroutes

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

Implemented FastAPI routes in `backend/app/main.py`:

- `GET /health`
  - Health check returning `{ "status": "healthy" }`.
- `POST /api/check-ins`
  - Creates an owner check-in with mood, optional note, and source.
  - Current owner identity is a Phase 4 mock dependency returning `demo-owner-id`.
- `GET /api/liveness`
  - Returns liveness state for the current mock owner.
- `GET /api/verification/{token}`
  - Validates a verification token and returns safe context only.
  - Explicitly excludes private legacy payloads.
- `POST /api/verification/{token}`
  - Records emergency-contact verification submission.

Current frontend wiring:

- No `frontend/src/lib/api-client.ts` exists in the current tree.
- The current frontend pages do not call these backend endpoints yet.
