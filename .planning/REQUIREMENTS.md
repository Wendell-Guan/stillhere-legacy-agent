# Requirements: StillHere

**Defined:** 2026-06-06
**Core Value:** StillHere must let a user safely configure and control legacy instructions that can be verified and delivered only after the right trigger conditions are met.

## User Stories

- As a StillHere owner, I can configure my legacy agent, emergency contacts, thresholds, assets, private messages, and routines so that my wishes are organized before anything happens.
- As a StillHere owner, I can see what is missing from my setup so I know whether the agent is ready.
- As a StillHere owner, I can use voice and AI help to turn natural language into structured suggestions without giving up final control.
- As a StillHere owner, I can trust that sensitive information is encrypted, audited, and not released or sent to AI providers without guardrails.
- As an emergency contact, I can verify a user's status through a controlled flow before any delivery can proceed.
- As a recipient, I can unlock only the information intended for me after verification succeeds.

## v1 Requirements

Requirements for the first product-shaped demo/MVP. Each requirement maps to exactly one roadmap phase after roadmap creation.

### UI Foundation

- [x] **UI-01**: User can navigate a complete web app shell with routes for login, onboarding, home/check-in, dashboard, profile/setup, verification, and recipient unlock.
- [x] **UI-02**: User can view a polished dashboard-first product experience that treats the current frontend as reference material, not completed v1 UI.
- [x] **UI-03**: User can see setup completeness and missing setup tasks from the dashboard.
- [x] **UI-04**: User can use the core UI on mobile and desktop without broken layout, overlapping text, or inaccessible controls.
- [x] **UI-05**: User can read clear product copy that StillHere is legacy delivery and context management, not a replacement for a legal will.

### Authentication and Access

- [x] **AUTH-01**: User can sign in with Google and email/password through Firebase Auth or Google Identity Platform.
- [x] **AUTH-02**: Backend can verify authenticated user tokens before serving protected StillHere APIs.
- [x] **AUTH-03**: User can access only their own profile, setup data, assets, check-ins, routines, and delivery records.
- [x] **AUTH-04**: System can distinguish owner, emergency contact, recipient, and service/job actors for protected operations.

### Backend and Data Foundation

- [x] **DATA-01**: Backend exposes FastAPI endpoints for auth session checks, profile/setup, assets, routines, check-ins, escalation, agent extraction, and delivery preview.
- [x] **DATA-02**: System stores user, contact, setup, asset, routine, check-in, escalation, delivery, and audit records in MongoDB Atlas.
- [x] **DATA-03**: Backend uses PyMongo Async for MongoDB access and does not introduce Motor for new async code.
- [ ] **DATA-04**: System stores uploaded files, voice artifacts, and large binary payloads in Google Cloud Storage.
- [x] **DATA-05**: System records audit events for sensitive setup changes, AI suggestion confirmations, escalation transitions, notification attempts, and recipient access.
- [x] **DATA-06**: Backend exposes health and readiness checks suitable for Cloud Run deployment.

### Security and Encryption

- [ ] **SEC-01**: System encrypts sensitive legacy payloads before persistence, including private messages, unlock secrets, financial/asset secrets, and sensitive fallback instructions.
- [ ] **SEC-02**: System uses Cloud KMS-backed envelope encryption or an equivalent application-layer encryption design for sensitive payloads.
- [ ] **SEC-03**: System stores provider credentials and service secrets in Secret Manager, not in source code or committed env files.
- [ ] **SEC-04**: System prevents decrypted sensitive payloads from being logged.
- [x] **SEC-05**: System prevents raw secrets and private payloads from being sent to Gemini, ADK agents, voice providers, or vector indexes without explicit redaction and user-approved purpose.

### Legacy Setup

- [ ] **SETUP-01**: User can configure agent persona as first-person avatar or third-person caretaker.
- [ ] **SETUP-02**: User can add emergency contacts with name, relationship, phone/email, preferred channel, and verification status.
- [ ] **SETUP-03**: User can configure disconnection thresholds for strong reminder and emergency-contact escalation.
- [ ] **SETUP-04**: User can create secret phrase or unlock-question records for intended recipients.
- [ ] **SETUP-05**: User can create structured asset records for real estate, vehicles, bank accounts, crypto, and other asset categories.
- [ ] **SETUP-06**: User can create fallback free-text legacy instructions for items that do not fit structured asset forms.
- [ ] **SETUP-07**: User can create and manage social routines such as birthday messages, holiday greetings, thanks, or farewell messages.
- [ ] **SETUP-08**: User can edit, pause, or delete setup items before they are used in any simulated or real delivery.

### Check-In and Escalation

- [ ] **CHECK-01**: User can complete a check-in that records timestamp, state, and optional mood or note.
- [ ] **CHECK-02**: User can see current liveness/check-in health and next expected check-in on the dashboard.
- [ ] **ESC-01**: System can transition escalation state from healthy to missed check-in to strong reminder to emergency-contact verification to delivery-ready.
- [ ] **ESC-02**: System can simulate missed check-ins and escalation transitions for demo and testing.
- [ ] **ESC-03**: Emergency contact can open a verification flow and submit a status confirmation before delivery-ready state is reached.
- [ ] **ESC-04**: Scheduled escalation checks are idempotent and do not duplicate reminders, calls, state transitions, or delivery attempts when retried.

### Voice and AI

- [ ] **AI-01**: User can complete at least one real voice-enabled flow for onboarding or journaling.
- [ ] **AI-02**: System can produce or consume voice through a real STT/TTS-capable path rather than only static mock text.
- [x] **AI-03**: System can send approved transcript or journal content to Gemini/Google ADK for structured intent extraction.
- [x] **AI-04**: System can extract reviewable suggestions for assets, people, routines, profile facts, and legacy instructions from natural language.
- [x] **AI-05**: User can accept, edit, reject, or delete AI-generated suggestions before they become durable setup records.
- [x] **AI-06**: System can store non-secret memory summaries or embeddings in MongoDB Atlas Vector Search when useful without embedding raw sensitive payloads.

### Notifications and Delivery

- [ ] **NOTF-01**: System can send owner reminders through Firebase Cloud Messaging or email.
- [ ] **NOTF-02**: System can send emergency-contact verification outreach through email, phone, or another configured channel.
- [ ] **NOTF-03**: System can demonstrate one phone-call delivery path through Vapi, Retell, or Twilio.
- [ ] **NOTF-04**: System records provider response IDs, status, errors, and retries for notification and voice delivery attempts.
- [ ] **DELIV-01**: Recipient can open a legacy unlock route after delivery-ready state is reached.
- [ ] **DELIV-02**: Recipient can access only scoped payload previews intended for that recipient.
- [ ] **DELIV-03**: System can show delivery simulation evidence without releasing unverified private data.

### Deployment and Operations

- [x] **OPS-01**: Backend can run as a containerized FastAPI service on Google Cloud Run.
- [ ] **OPS-02**: Scheduled escalation logic can run as a Cloud Run Job or authenticated scheduled Cloud Run endpoint triggered by Cloud Scheduler.
- [x] **OPS-03**: Frontend can be deployed through Firebase Hosting, Cloud Run, or Firebase Hosting rewrites to Cloud Run depending on final Next.js runtime needs.
- [x] **OPS-04**: Project has environment configuration documentation for local development and Google Cloud deployment.

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Voice and Communications

- **V2-VOICE-01**: User can configure consented voice cloning for future delivery.
- **V2-VOICE-02**: System can support WhatsApp and Meta integrations.
- **V2-VOICE-03**: System can support multiple phone providers with failover.

### Legal and Financial Workflows

- **V2-LEGAL-01**: User can connect StillHere records to jurisdiction-aware legal will workflows.
- **V2-FIN-01**: System can help users close subscriptions after verified trigger conditions.
- **V2-FIN-02**: System can execute donation instructions after verified trigger conditions.
- **V2-FIN-03**: System can request provider/model balance recharge from approved living contacts.

### Product Expansion

- **V2-PROD-01**: User can use native mobile apps.
- **V2-PROD-02**: Recipient can upload stronger documentary proof in the verification flow.
- **V2-PROD-03**: Admin can manage production abuse, fraud, and compliance review queues.
- **V2-PROD-04**: User can export a complete encrypted legacy package.

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Replacing a legal will | StillHere can deliver context and instructions, but legal validity is jurisdiction-specific. |
| Unverified automatic release of private data | False positives are too dangerous; delivery requires controlled escalation and verification. |
| Treating the current frontend as completed v1 UI | The user clarified the current frontend is only reference material. |
| Raw secrets in AI prompts or vector indexes | This violates the product trust boundary. |
| Voice cloning in v1 | Consent, safety, and quality risks are too high for initial scope. |
| Native mobile apps in v1 | Web-first is sufficient for the current product/demo. |
| Full WhatsApp/Meta integration in v1 | Adds provider complexity beyond the core proof. |
| Payment execution and subscription cancellation in v1 | High-risk workflows that require stronger controls after core delivery is validated. |

## Acceptance Criteria

- Every v1 requirement maps to exactly one roadmap phase.
- Sensitive payloads are encrypted before persistence.
- AI-generated suggestions require user confirmation before durable writes.
- Escalation state cannot reach delivery-ready from a missed check-in alone.
- Scheduled jobs are safe to retry without duplicate reminders or delivery attempts.
- The UI demonstrates the full product flow without relying on the old reference frontend as completed scope.

## Definition of Done

- All v1 requirements have phase traceability.
- Each phase has observable success criteria tied to requirements.
- Security-sensitive requirements have automated tests or explicit manual verification steps.
- Local development and deployment prerequisites are documented.

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| UI-01 | Phase 1 | Complete |
| UI-02 | Phase 1 | Complete |
| UI-03 | Phase 1 | Complete |
| UI-04 | Phase 1 | Complete |
| UI-05 | Phase 1 | Complete |
| AUTH-01 | Phase 2 | Complete |
| AUTH-02 | Phase 2 | Complete |
| AUTH-03 | Phase 2 | Complete |
| AUTH-04 | Phase 2 | Complete |
| DATA-01 | Phase 2 | Complete |
| DATA-02 | Phase 2 | Complete |
| DATA-03 | Phase 2 | Complete |
| DATA-04 | Phase 2 | Pending |
| DATA-05 | Phase 2 | Complete |
| DATA-06 | Phase 2 | Complete |
| SEC-01 | Phase 3 | Pending |
| SEC-02 | Phase 3 | Pending |
| SEC-03 | Phase 3 | Pending |
| SEC-04 | Phase 3 | Pending |
| SEC-05 | Phase 5 | Complete |
| SETUP-01 | Phase 3 | Pending |
| SETUP-02 | Phase 3 | Pending |
| SETUP-03 | Phase 3 | Pending |
| SETUP-04 | Phase 3 | Pending |
| SETUP-05 | Phase 3 | Pending |
| SETUP-06 | Phase 3 | Pending |
| SETUP-07 | Phase 3 | Pending |
| SETUP-08 | Phase 3 | Pending |
| CHECK-01 | Phase 4 | Pending |
| CHECK-02 | Phase 4 | Pending |
| ESC-01 | Phase 4 | Pending |
| ESC-02 | Phase 4 | Pending |
| ESC-03 | Phase 4 | Pending |
| ESC-04 | Phase 4 | Pending |
| AI-01 | Phase 5 | Pending |
| AI-02 | Phase 5 | Pending |
| AI-03 | Phase 5 | Complete |
| AI-04 | Phase 5 | Complete |
| AI-05 | Phase 5 | Complete |
| AI-06 | Phase 5 | Complete |
| NOTF-01 | Phase 4 | Pending |
| NOTF-02 | Phase 4 | Pending |
| NOTF-03 | Phase 5 | Pending |
| NOTF-04 | Phase 4 | Pending |
| DELIV-01 | Phase 5 | Pending |
| DELIV-02 | Phase 5 | Pending |
| DELIV-03 | Phase 5 | Pending |
| OPS-01 | Phase 2 | Complete |
| OPS-02 | Phase 4 | Pending |
| OPS-03 | Phase 1 | Complete |
| OPS-04 | Phase 2 | Complete |

**Coverage:**
- v1 requirements: 51 total
- Mapped to phases: 51
- Unmapped: 0

---
*Requirements defined: 2026-06-06*
*Last updated: 2026-06-06 after roadmap creation*
