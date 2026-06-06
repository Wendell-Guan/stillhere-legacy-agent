# Project Research Summary

**Project:** StillHere
**Domain:** Legacy delivery agent with encrypted sensitive data, voice AI, and scheduled escalation
**Researched:** 2026-06-06
**Confidence:** HIGH for stack/platform direction; MEDIUM for exact v1 voice-provider choice

## Executive Summary

StillHere is best treated as a safety-critical personal legacy setup product, not only a check-in app or voice demo. The selected stack is coherent: Next.js for the UI, FastAPI on Cloud Run for trusted business logic, Google ADK/Gemini for agent extraction, MongoDB Atlas for document data and vector-backed memory, Cloud Scheduler/Cloud Run Jobs for periodic checks, and Google Cloud KMS/Secret Manager/Storage for sensitive data handling.

The most important architecture choice is to keep irreversible or sensitive behavior out of the LLM and out of the frontend. AI should extract structured suggestions from voice/journal content, but the backend should own confirmation, encryption, escalation state transitions, delivery authorization, and audit logs.

The main risk is false positive delivery or sensitive data leakage. The roadmap should therefore put full UI foundation, backend auth, encryption, data model, and escalation state machine before any real recipient delivery. Voice calls and AI extraction are still in v1 scope, but they should be bounded by confirmation UI and provider adapters.

## Key Findings

### Recommended Stack

Use Next.js 16/React 19/Tailwind v4 for the frontend, FastAPI/Pydantic on Cloud Run for the backend, Google ADK plus Gemini for agent logic, MongoDB Atlas plus PyMongo Async for operational data, Atlas Vector Search for memory, Cloud Scheduler plus Cloud Run Jobs for liveness checks, Cloud Storage for files/audio, KMS for envelope encryption, and Firebase Auth/Identity Platform plus FCM for auth and notifications.

**Core technologies:**
- Next.js 16.2.7 / React 19.2.7: product UI and route structure.
- FastAPI 0.136.3 / Pydantic 2.13.4: typed backend API.
- Google ADK 2.2.0 / google-genai 2.8.0: Gemini-backed agent extraction and workflows.
- MongoDB Atlas / PyMongo 4.17.0: document data, async backend access, vector search.
- Cloud Run / Cloud Scheduler / Cloud Run Jobs: API hosting and scheduled escalation.
- Cloud KMS / Secret Manager / Cloud Storage: encryption, secrets, files.
- Firebase Auth or Identity Platform / FCM: authentication and push reminders.
- Vapi or Retell short-term, Twilio long-term: voice-call delivery path.

### Expected Features

**Must have (table stakes):**
- Full product UI shell for setup, dashboard, check-in, profile, assets, routines, and escalation demo.
- Auth with backend token verification.
- Setup dashboard with missing-configuration guidance.
- Emergency contacts, disconnection thresholds, persona, secret phrases, assets, fallback instructions.
- Encrypted sensitive payload storage.
- Check-in and escalation state model.
- Notification proof path.
- Audit log for sensitive changes.

**Should have (competitive):**
- Real voice onboarding or journaling.
- Gemini/ADK intent extraction into reviewable suggestions.
- Social routine and asset extraction from natural language.
- Voice-call delivery demo through one provider.
- Memory-backed agent context for non-secret summaries.

**Defer (v2+):**
- Voice cloning.
- Full legal will replacement.
- Native mobile apps.
- Payment/recharge and subscription cancellation workflows.
- Multi-provider global communication coverage.

### Architecture Approach

Use a backend-owned domain model with strict service boundaries. The frontend handles experience and confirmation, FastAPI validates identity and state, the agent service produces typed suggestions, encryption happens before persistence, MongoDB stores operational records and redacted memory, Cloud Storage holds audio/files, and Scheduler/Jobs drive periodic checks.

**Major components:**
1. Next.js UI - route-based product experience and confirmation workflows.
2. FastAPI backend - trusted API, state machine, encryption, audit, and provider orchestration.
3. Google ADK/Gemini agent - intent extraction and structured suggestions only.
4. MongoDB Atlas - users, contacts, assets, routines, check-ins, audit, delivery state, memory.
5. Cloud scheduler/job layer - periodic liveness checks and delivery sweeps.
6. Notification/voice adapters - FCM, email, Vapi/Retell, Twilio behind provider-neutral interfaces.

### Critical Pitfalls

1. **False positive legacy release** - prevent with escalation state machine, reminders, emergency-contact verification, and delivery gates.
2. **Sensitive data in LLM prompts** - prevent with redaction, encrypted payload storage, and AI-readable summaries only.
3. **Demo provider lock-in** - prevent with provider-neutral domain models and adapters.
4. **Deprecated Mongo async driver** - use PyMongo Async, not Motor.
5. **Encryption without key lifecycle** - use envelope encryption with KMS-wrapped DEKs and Secret Manager for credentials.
6. **Non-idempotent scheduled jobs** - use state preconditions, idempotency keys, and persisted send attempts.

## Implications for Roadmap

### Phase 1: UI Foundation and Product Shell
**Rationale:** The user clarified the real UI has not started, and v1 depends on a complete product surface.
**Delivers:** Route shell, navigation, layout system, login/setup/dashboard/profile/check-in/legacy portal surfaces with realistic states.
**Addresses:** Full UI foundation and trust-building product framing.
**Avoids:** Treating the old frontend reference as completed v1.

### Phase 2: Backend, Auth, and Data Foundation
**Rationale:** All sensitive work depends on trusted backend identity and durable models.
**Delivers:** FastAPI Cloud Run-ready service, Firebase/Identity token verification, MongoDB connection, core schemas, audit events.
**Uses:** FastAPI, Pydantic, PyMongo Async, Firebase Admin, MongoDB Atlas.

### Phase 3: Encryption and Legacy Setup
**Rationale:** v1 includes real sensitive storage, so encryption must precede real asset/private-message entry.
**Delivers:** KMS-backed envelope encryption, Secret Manager integration, asset forms, fallback instructions, secret phrases, persona, emergency contacts, thresholds.
**Avoids:** Plaintext secrets and weak key lifecycle.

### Phase 4: Check-ins, Escalation, and Notifications
**Rationale:** The product value depends on verified state transitions rather than raw timers.
**Delivers:** Check-in API/UI, escalation state machine, Cloud Scheduler/Run Job sweep, FCM/email reminders, emergency-contact verification simulation.
**Avoids:** False positive release and duplicate scheduler actions.

### Phase 5: Voice, AI Extraction, and Routine Suggestions
**Rationale:** User selected real voice plus real intent extraction for v1, but it must be reviewable.
**Delivers:** Voice capture/onboarding or journal flow, Gemini/ADK extraction, structured suggestions, user confirmation, asset/routine/profile updates.
**Uses:** google-adk, google-genai, Cloud Storage, MongoDB, encryption boundary.

### Phase 6: Delivery Demo and Recipient Unlock
**Rationale:** The hackathon/product demo needs an end-to-end proof, but final release must stay gated.
**Delivers:** Recipient unlock route, scoped payload preview, phone-call delivery demo via Vapi/Retell or Twilio, audit trail, safe simulated delivery path.
**Avoids:** Unverified release and provider lock-in.

### Phase Ordering Rationale

- UI comes first because current frontend is reference-only and every later workflow needs screens for review/confirmation.
- Backend/auth/data precede encryption and setup so trusted identity and persistence exist before real secrets.
- Encryption precedes assets/private messages to avoid migration from plaintext.
- Escalation precedes delivery so the trigger system is safe before payload access exists.
- AI extraction follows confirmation UX and encryption boundary so suggestions do not silently mutate private records.
- Delivery demo comes last because it depends on provider adapters, state machine, and scoped unlock logic.

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 3:** MongoDB encryption mode details, KMS key hierarchy, and local encryption library decisions.
- **Phase 5:** Gemini Live/STT/TTS implementation path and browser audio permissions.
- **Phase 6:** Vapi vs Retell vs Twilio final demo-provider selection, webhook verification, and call testing.

Phases with standard patterns:
- **Phase 1:** Next.js/Tailwind UI implementation.
- **Phase 2:** FastAPI auth/data foundation.
- **Phase 4:** Scheduler/job basics, though state-machine correctness needs careful tests.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Selected services are official, current, and fit the user's tech stack. |
| Features | MEDIUM-HIGH | Product category is niche, but feature dependencies are clear from project docs. |
| Architecture | HIGH | Component boundaries follow standard cloud app and safety-critical workflow patterns. |
| Pitfalls | HIGH | Security, state-machine, and provider-lock-in risks are concrete and testable. |
| Voice provider | MEDIUM | Vapi/Retell/Twilio fit different time horizons; final choice needs prototype testing. |

**Overall confidence:** HIGH for roadmap direction; MEDIUM for exact voice implementation details.

### Gaps to Address

- **Voice provider choice:** Prototype one outbound call path before committing to provider-specific UX.
- **Encryption implementation detail:** Decide MongoDB CSFLE vs app-layer encrypted fields plus KMS wrapping per field/object.
- **Legal positioning:** Add clear product copy that StillHere is not a legal will replacement.
- **Recipient verification strength:** Define what counts as enough proof for v1 demo vs real product use.
- **Deployment split:** Decide static Firebase Hosting vs Cloud Run-hosted Next.js after UI architecture is known.

## Sources

### Primary (HIGH confidence)
- https://nextjs.org/docs/app - Next.js App Router.
- https://nextjs.org/docs/app/guides/upgrading/version-16 - Next.js 16 / React 19.2.
- https://tailwindcss.com/blog/tailwindcss-v4 - Tailwind v4.
- https://firebase.google.com/docs/auth - Firebase Auth.
- https://cloud.google.com/identity-platform/docs/concepts-authentication - Identity Platform.
- https://firebase.google.com/docs/cloud-messaging - FCM.
- https://firebase.google.com/docs/hosting - Firebase Hosting.
- https://cloud.google.com/run/docs/overview/what-is-cloud-run - Cloud Run.
- https://docs.cloud.google.com/run/docs/quickstarts/build-and-deploy/deploy-python-fastapi-service - FastAPI on Cloud Run.
- https://docs.cloud.google.com/run/docs/triggering/using-scheduler - Scheduler with Cloud Run.
- https://cloud.google.com/run/docs/create-jobs - Cloud Run Jobs.
- https://google.github.io/adk-docs/get-started/about/ - Google ADK.
- https://google.github.io/adk-docs/agents/models/ - ADK model integration.
- https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models - Gemini models.
- https://ai.google.dev/gemini-api/docs/speech-generation - Gemini TTS.
- https://www.mongodb.com/docs/atlas/atlas-vector-search/vector-search-overview/ - Atlas Vector Search.
- https://www.mongodb.com/docs/mcp-server/ - MongoDB MCP Server.
- https://www.mongodb.com/docs/languages/python/pymongo-driver/current/get-started/ - PyMongo Async.
- https://www.mongodb.com/docs/drivers/motor/ - Motor deprecation.
- https://www.mongodb.com/docs/manual/core/csfle/ - MongoDB CSFLE.
- https://cloud.google.com/kms/docs/envelope-encryption - Cloud KMS envelope encryption.
- https://docs.cloud.google.com/secret-manager/docs/overview - Secret Manager.
- https://docs.cloud.google.com/storage/docs/buckets - Cloud Storage buckets.
- https://docs.cloud.google.com/storage/docs/access-control/iam - Cloud Storage IAM.
- https://www.twilio.com/docs/voice/api - Twilio Voice.
- https://docs.vapi.ai/getting_started - Vapi calls.
- https://docs.retellai.com/api-references/create-phone-call - Retell calls.

### Secondary (MEDIUM confidence)
- Current package registry checks on 2026-06-06 for npm and PyPI package versions.

---
*Research completed: 2026-06-06*
*Ready for roadmap: yes*
