# Architecture Research

**Domain:** Legacy delivery agent with encrypted sensitive data, voice AI, and scheduled escalation
**Researched:** 2026-06-06
**Confidence:** HIGH for component boundaries; MEDIUM for final voice-provider architecture

## Standard Architecture

### System Overview

```text
User / Emergency Contact / Recipient
        |
        v
Next.js UI (Firebase Hosting or Cloud Run)
        |
        v
FastAPI Backend on Cloud Run
  |       |        |          |          |
  |       |        |          |          +--> Notification Adapter
  |       |        |          |                FCM / Email / Vapi-Retell / Twilio
  |       |        |
  |       |        +--> Agent Service
  |       |              Google ADK + Gemini
  |       |
  |       +--> Encryption Service
  |              local DEKs + Cloud KMS wrapped keys
  |
  +--> Domain Services
         profile / assets / routines / check-ins / escalation / audit
        |
        v
MongoDB Atlas
  collections + Atlas Vector Search indexes
        |
        v
Cloud Storage
  audio / attachments / encrypted blobs

Cloud Scheduler -> Cloud Run Job -> Escalation checks and delivery sweeps
Secret Manager -> provider credentials and API keys
MongoDB MCP Server -> development-time schema/query assistance only
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| Next.js UI | User-facing workflows and demo experience | App Router pages/routes, client components for forms/voice, server components for shell/data where safe. |
| Auth boundary | User identity and session | Firebase Auth or Identity Platform client SDK; backend verifies ID tokens. |
| FastAPI API | All trusted business logic | Cloud Run service with typed routes and service modules. |
| Domain services | Profile, assets, routines, check-ins, escalation | Python modules with clear input/output schemas and audit hooks. |
| Encryption service | Encrypt/decrypt sensitive payloads | Local data encryption keys wrapped by Cloud KMS; never expose plaintext to logs or AI prompts. |
| Agent service | Intent extraction and structured suggestions | Google ADK agents calling Gemini and internal tools through strict schemas. |
| Notification adapter | Send reminders, verification links, and calls | Provider abstraction over FCM/email/Vapi/Retell/Twilio. |
| Scheduler job | Periodic liveness and delivery-state checks | Cloud Scheduler triggers Cloud Run Job or authenticated Cloud Run endpoint. |
| MongoDB Atlas | Operational records and agent memory | Collections for users, contacts, assets, check-ins, routines, audit events, delivery states, embeddings. |
| Cloud Storage | Binary artifacts | Audio recordings, uploaded documents, encrypted export bundles. |
| Secret Manager | Provider credentials | API keys and webhook secrets read by backend/service accounts. |

## Recommended Project Structure

```text
frontend/
  src/
    app/
      login/
      onboarding/
      home/
      dashboard/
      profile/
      verify-death/
      legacy-portal/
    components/
      ui/
      layout/
      forms/
      voice/
      dashboard/
    lib/
      api/
      auth/
      config/
      types/
    styles/

backend/
  app/
    main.py
    api/
      routes_auth.py
      routes_profile.py
      routes_assets.py
      routes_checkins.py
      routes_routines.py
      routes_escalation.py
      routes_agent.py
    core/
      config.py
      auth.py
      security.py
      logging.py
    domain/
      profile.py
      assets.py
      checkins.py
      routines.py
      escalation.py
      audit.py
    integrations/
      mongodb.py
      gcs.py
      kms.py
      firebase.py
      email.py
      voice.py
      gemini_agent.py
    models/
      api.py
      db.py
    jobs/
      escalation_sweep.py
    tests/

infra/
  cloudrun/
  scheduler/
  firebase/
  mongodb/
```

### Structure Rationale

- **frontend/app:** Mirrors documented routes and keeps the UI roadmap concrete.
- **backend/domain:** Keeps sensitive state transitions separate from provider SDK calls.
- **backend/integrations:** Isolates Google/MongoDB/voice-provider changes.
- **backend/jobs:** Lets Cloud Run Jobs reuse domain services without creating a separate codebase.
- **infra:** Keeps deployment intent versioned without polluting app code.

## Architectural Patterns

### Pattern 1: Backend-Enforced State Machine

**What:** Escalation state changes are only accepted through backend services that validate current state, actor, timing, and audit requirements.
**When to use:** Check-in miss, reminder, emergency-contact verification, delivery unlock.
**Trade-offs:** More code than ad hoc status updates, but prevents catastrophic false releases.

```python
def transition_escalation(state, event, actor):
    allowed = policy.allowed_events(state, actor)
    if event.type not in allowed:
        raise InvalidTransition(event.type)
    next_state = policy.next_state(state, event)
    audit.record(event, actor, state, next_state)
    return next_state
```

### Pattern 2: AI Suggests, Backend Commits

**What:** Gemini/ADK extracts candidate assets, routines, people, and messages; user confirmation and backend validation create durable records.
**When to use:** Journal parsing, onboarding extraction, social routine detection.
**Trade-offs:** Slower than fully autonomous writes, but safer and auditable.

```python
class ExtractedRoutine(BaseModel):
    recipient_name: str
    schedule_text: str
    message_summary: str
    confidence: float

# Agent returns ExtractedRoutine[]; API stores only after user confirms.
```

### Pattern 3: Envelope Encryption Boundary

**What:** Sensitive values are encrypted before persistence using per-object data encryption keys wrapped by Cloud KMS.
**When to use:** Bank data, crypto seed hints, secret phrases, private messages, uploaded files.
**Trade-offs:** Adds key lifecycle complexity, but aligns with product promise.

### Pattern 4: Provider Adapter

**What:** Notification and voice providers share an internal interface so Vapi/Retell can be swapped with Twilio later.
**When to use:** Reminder push/email/call, emergency contact verification, demo voice delivery.
**Trade-offs:** Slight abstraction overhead; avoids hard-coding demo provider assumptions.

## Data Flow

### Setup Flow

```text
User fills setup UI
    -> Next.js calls FastAPI with Firebase/Identity token
    -> FastAPI verifies token
    -> Domain service validates data
    -> Encryption service encrypts sensitive fields
    -> MongoDB stores records and audit event
    -> Dashboard reads setup completeness
```

### Voice Journal / AI Extraction Flow

```text
User records or speaks
    -> UI captures transcript/audio
    -> audio stored in Cloud Storage if needed
    -> FastAPI calls Gemini/ADK extraction
    -> Agent returns structured suggestions
    -> User reviews/edits/approves
    -> Backend persists confirmed asset/routine/profile updates
```

### Escalation Flow

```text
Cloud Scheduler
    -> Cloud Run Job
    -> Query users with stale check-ins
    -> Transition state and send reminders
    -> If still stale, contact emergency contact
    -> Verification event updates state
    -> Delivery preview/unlock becomes available only after verification
```

### Recipient Unlock Flow

```text
Recipient opens secure link
    -> Identity/contact verification
    -> Secret phrase or proof check when configured
    -> Backend verifies delivery state
    -> Decrypts only allowed payloads
    -> Logs access and delivery
```

## Scaling Considerations

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 0-1k users | Single FastAPI Cloud Run service plus one scheduled job is enough. |
| 1k-100k users | Split scheduler batches, add queues/pubsub for notifications, tune MongoDB indexes and vector indexes. |
| 100k+ users | Consider service separation for notification delivery, voice orchestration, and AI processing; add regional data strategy. |

### Scaling Priorities

1. **First bottleneck:** AI/voice latency and cost; add caching, model routing, and async processing.
2. **Second bottleneck:** Scheduler fan-out and provider rate limits; batch and retry with idempotency keys.
3. **Third bottleneck:** MongoDB query/index design; audit high-cardinality queries and add compound indexes.

## Anti-Patterns

### Anti-Pattern 1: Prompt-Accessible Secrets

**What people do:** Put raw secret phrases, account numbers, or private messages into LLM prompts.
**Why it is wrong:** It expands the blast radius and makes audit/control harder.
**Do this instead:** Give the model redacted summaries or schemas; decrypt only in deterministic backend delivery paths.

### Anti-Pattern 2: Frontend-Owned Escalation Logic

**What people do:** Let UI route state or local time determine whether delivery is unlocked.
**Why it is wrong:** The UI is untrusted and easy to bypass.
**Do this instead:** Backend state machine with audited transitions.

### Anti-Pattern 3: Provider-Coupled Core Domain

**What people do:** Model routines directly around Vapi/Retell/Twilio payloads.
**Why it is wrong:** Makes provider replacement expensive.
**Do this instead:** Domain-owned `Routine`, `DeliveryAttempt`, and `VerificationEvent` models with provider adapters.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Firebase Auth / Identity Platform | Client signs in; backend verifies token | Use custom claims/roles carefully. |
| MongoDB Atlas | PyMongo Async from backend | Use explicit indexes and avoid Motor for new code. |
| Atlas Vector Search | Embedding fields in selected non-secret collections | Do not embed raw secrets. |
| MongoDB MCP Server | Local/dev MCP tooling | Keep credentials scoped; not an app runtime component. |
| Cloud KMS | Envelope key wrapping | Keep KEKs centralized; DEKs near encrypted data only in wrapped form. |
| Secret Manager | Provider API keys | Use service accounts and secret versions. |
| Cloud Storage | Audio/files/encrypted blobs | Use IAM/uniform bucket access; avoid PII in bucket names. |
| FCM | Push reminders | Requires client token lifecycle management. |
| Email | Reminder and verification messages | Use verified sender/provider; include anti-abuse limits. |
| Vapi/Retell | Demo voice agent/calls | Fast path; keep adapter boundary. |
| Twilio Voice | Long-term programmable calls | More control, more implementation work. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| UI to API | HTTPS JSON | All sensitive writes go through FastAPI. |
| API to Agent | Internal service call/function | Agent returns typed suggestions only. |
| API to Encryption | Python service module | No plaintext logs. |
| Scheduler to Domain | Cloud Run Job imports domain services | Idempotent job runs. |
| Notification adapters to Domain | Domain event -> provider send | Persist send attempts and provider response IDs. |

## Sources

- https://nextjs.org/docs/app - App Router architecture.
- https://nextjs.org/docs/app/getting-started/server-and-client-components - Server/client boundary.
- https://nextjs.org/docs/app/getting-started/deploying - deployment modes.
- https://docs.cloud.google.com/run/docs/quickstarts/build-and-deploy/deploy-python-fastapi-service - FastAPI on Cloud Run.
- https://cloud.google.com/run/docs/overview/what-is-cloud-run - services/jobs/workloads.
- https://cloud.google.com/run/docs/create-jobs - Cloud Run Jobs.
- https://docs.cloud.google.com/run/docs/triggering/using-scheduler - scheduler to Cloud Run.
- https://google.github.io/adk-docs/get-started/about/ - ADK agent/tool/workflow concepts.
- https://google.github.io/adk-docs/agents/models/ - ADK model integration.
- https://www.mongodb.com/docs/languages/python/pymongo-driver/current/get-started/ - PyMongo Async.
- https://www.mongodb.com/docs/mcp-server/overview/ - MongoDB MCP architecture.
- https://cloud.google.com/kms/docs/envelope-encryption - envelope encryption.
- https://docs.cloud.google.com/storage/docs/access-control/iam - Cloud Storage IAM.
- https://www.twilio.com/docs/voice/api - voice integration.

---
*Architecture research for: StillHere*
*Researched: 2026-06-06*
