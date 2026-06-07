# Roadmap: StillHere

## Overview

StillHere v1 moves from reference material to a product-shaped demo/MVP in five coarse phases. The sequence starts with a complete UI foundation, then builds trusted backend/auth/data infrastructure, encrypted legacy setup, check-in/escalation behavior, and finally real voice/AI extraction plus a safe recipient delivery demo. Every phase is MVP-mode: it should deliver an observable end-to-end user capability, not just an internal layer.

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions marked with INSERTED

- [x] **Phase 1: UI Foundation and Product Shell** - Build the complete StillHere app surface from the reference frontend and docs. (completed 2026-06-06)
- [ ] **Phase 2: Backend, Auth, and Data Foundation** - Establish trusted FastAPI, auth, MongoDB, storage, audit, and deployment foundations.
- [ ] **Phase 3: Encrypted Legacy Setup Dashboard** - Let the owner configure protected legacy setup records through the dashboard/profile flows.
- [ ] **Phase 4: Check-In, Escalation, and Notifications** - Implement liveness state, scheduled escalation, reminders, and emergency-contact verification.
- [ ] **Phase 5: Voice, AI Extraction, and Delivery Demo** - Add real voice/AI extraction, reviewable suggestions, recipient unlock, and safe delivery simulation.

## Phase Details

### Phase 1: UI Foundation and Product Shell

**Goal:** As a StillHere owner, I want to navigate the full product shell, so that I can see setup readiness and safe verification flows.
**Mode:** mvp
**UI hint:** yes
**Depends on:** Nothing (first phase)
**Requirements:** UI-01, UI-02, UI-03, UI-04, UI-05, OPS-03
**Success Criteria** (what must be TRUE):

  1. User can navigate login, onboarding, home/check-in, dashboard, profile/setup, verification, and recipient unlock routes.
  2. User can see a dashboard-first experience with setup completeness and missing-task states.
  3. The UI is responsive on mobile and desktop with no broken layout, overlapping text, or inaccessible core controls.
  4. Product copy clearly frames StillHere as legacy delivery/context management, not a legal will replacement.

**Plans:** 3/3 plans complete

Plans:
**Wave 1**

- [x] 01-01: App routing, layout shell, navigation, and design-system foundation

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-02: Dashboard, setup, check-in, verification, and unlock screen implementations

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 01-03: Responsive/accessibility pass, content polish, and frontend deployment decision

### Phase 2: Backend, Auth, and Data Foundation

**Goal:** User-facing UI can connect to a trusted FastAPI backend with verified identity, MongoDB persistence, storage, audit, health checks, and deployment configuration.
**Mode:** mvp
**UI hint:** no
**Depends on:** Phase 1
**Requirements:** AUTH-01, AUTH-02, AUTH-03, AUTH-04, DATA-01, DATA-02, DATA-03, DATA-04, DATA-05, DATA-06, OPS-01, OPS-04
**Success Criteria** (what must be TRUE):

  1. User can sign in through the selected Firebase Auth or Identity Platform path and access protected app routes.
  2. Backend verifies user tokens and rejects unauthorized access to another user's protected data.
  3. MongoDB Atlas stores core user/setup/check-in/delivery/audit records through PyMongo Async, with no Motor usage.
  4. Backend exposes health/readiness checks and local/deployment environment documentation.

**Plans:** 3 plans

Plans:

- [ ] 02-01: FastAPI service scaffold, Cloud Run readiness, and environment documentation
- [ ] 02-02: Firebase/Identity auth integration, actor roles, and protected route enforcement
- [ ] 02-03: MongoDB Atlas data access, Cloud Storage integration, audit model, and health checks

### Phase 3: Encrypted Legacy Setup Dashboard

**Goal:** Owner can configure encrypted legacy profile, contacts, thresholds, secret phrases, assets, fallback instructions, and social routines through controlled setup flows.
**Mode:** mvp
**UI hint:** yes
**Depends on:** Phase 2
**Requirements:** SEC-01, SEC-02, SEC-03, SEC-04, SETUP-01, SETUP-02, SETUP-03, SETUP-04, SETUP-05, SETUP-06, SETUP-07, SETUP-08
**Success Criteria** (what must be TRUE):

  1. User can create, edit, pause, and delete persona, emergency contact, threshold, secret phrase, asset, fallback, and routine setup records.
  2. Sensitive setup payloads are encrypted before persistence and decrypted only inside controlled backend paths.
  3. Provider credentials and service secrets are loaded from Secret Manager rather than committed files.
  4. Dashboard setup completeness updates from real backend records.

**Plans:** 3 plans

Plans:

- [ ] 03-01: KMS-backed encryption service, Secret Manager integration, and no-plaintext logging controls
- [ ] 03-02: Legacy setup APIs and MongoDB models for persona, contacts, thresholds, secrets, assets, fallback, and routines
- [ ] 03-03: Dashboard/profile setup UI wiring, edit/pause/delete flows, and completeness computation

### Phase 4: Check-In, Escalation, and Notifications

**Goal:** User can check in, see liveness health, and safely simulate the escalation path from missed check-in through reminders and emergency-contact verification.
**Mode:** mvp
**UI hint:** yes
**Depends on:** Phase 3
**Requirements:** CHECK-01, CHECK-02, ESC-01, ESC-02, ESC-03, ESC-04, NOTF-01, NOTF-02, NOTF-04, OPS-02
**Success Criteria** (what must be TRUE):

  1. User can complete a check-in and see updated liveness health and next expected check-in.
  2. System can simulate healthy, missed, reminded, emergency-contact pending, verified, and delivery-ready states.
  3. Emergency contact can submit a verification flow before delivery-ready state is reached.
  4. Scheduled escalation checks are idempotent and notification attempts are recorded with provider status/errors.

**Plans:** 3 plans

Plans:

**Wave 1**

- [ ] 04-01-PLAN.md — Check-in API/UI, liveness health, and dashboard state integration

**Wave 2** *(blocked on Wave 1 completion)*

- [ ] 04-02-PLAN.md — Escalation state machine, simulation controls, and emergency-contact verification flow

**Wave 3** *(blocked on Wave 2 completion)*

- [ ] 04-03-PLAN.md — Cloud Scheduler/Run Job integration, FCM/email reminders, delivery-attempt records, and retry safety

### Phase 5: Voice, AI Extraction, and Delivery Demo

**Goal:** User can use real voice/AI assistance to create reviewable setup suggestions, then demonstrate safe recipient unlock and scoped delivery without unverified private release.
**Mode:** mvp
**UI hint:** yes
**Depends on:** Phase 4
**Requirements:** SEC-05, AI-01, AI-02, AI-03, AI-04, AI-05, AI-06, NOTF-03, DELIV-01, DELIV-02, DELIV-03
**Success Criteria** (what must be TRUE):

  1. User can complete a real voice-enabled onboarding or journal flow with transcript/retry/skip/review controls.
  2. Gemini/Google ADK returns structured suggestions for assets, people, routines, profile facts, and legacy instructions.
  3. User can accept, edit, reject, or delete AI suggestions before any durable setup write occurs.
  4. Recipient can open an unlock route and view only scoped delivery preview data after delivery-ready state.
  5. A phone-call delivery path is demonstrated through Vapi, Retell, or Twilio while preserving provider-neutral domain records.

**Plans:** 3 plans

Plans:

- [ ] 05-01: Voice onboarding/journal capture, transcript handling, and Cloud Storage artifact flow
- [ ] 05-02: Google ADK/Gemini extraction, redaction controls, suggestion review UI, and safe memory summaries
- [ ] 05-03: Recipient unlock, scoped delivery preview, phone-call demo adapter, and delivery audit evidence

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. UI Foundation and Product Shell | 3/3 | Complete   | 2026-06-06 |
| 2. Backend, Auth, and Data Foundation | 0/3 | Not started | - |
| 3. Encrypted Legacy Setup Dashboard | 0/3 | Not started | - |
| 4. Check-In, Escalation, and Notifications | 0/3 | Not started | - |
| 5. Voice, AI Extraction, and Delivery Demo | 0/3 | Not started | - |

## Backlog

Backlog items are tracked separately and may be promoted with `$gsd-review-backlog`.
