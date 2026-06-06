# Pitfalls Research

**Domain:** Legacy delivery agent with encrypted sensitive data, voice AI, and scheduled escalation
**Researched:** 2026-06-06
**Confidence:** HIGH for security/escalation pitfalls; MEDIUM for voice-provider pitfalls until integration testing

## Critical Pitfalls

### Pitfall 1: False Positive Legacy Release

**What goes wrong:**
The system interprets missed check-ins as death/unreachability and exposes private data too early.

**Why it happens:**
Teams over-trust simple timers and under-build verification flows.

**How to avoid:**
Use an explicit escalation state machine, strong reminders, emergency-contact verification, and delivery gates. v1 should simulate final release until verification logic is credible.

**Warning signs:**
One cron job can directly send private payloads; delivery code checks only `last_check_in_at`.

**Phase to address:**
Early backend/domain phase before any real delivery path.

---

### Pitfall 2: Sensitive Data Reaches LLM Prompts

**What goes wrong:**
Raw secrets, asset details, or private messages are sent to Gemini/ADK or voice providers unnecessarily.

**Why it happens:**
AI extraction feels easier if the model sees everything.

**How to avoid:**
Separate encrypted payloads from AI-readable summaries. Let AI suggest structure from user-provided non-secret text, then encrypt confirmed sensitive data. Redact before prompts.

**Warning signs:**
Prompt construction reads full asset records or decrypted message bodies.

**Phase to address:**
Encryption/data-model phase and AI extraction phase.

---

### Pitfall 3: Demo Provider Becomes Product Architecture

**What goes wrong:**
Vapi/Retell demo payloads become core domain records, making later Twilio/custom voice migration expensive.

**Why it happens:**
Hackathon speed encourages provider-first models.

**How to avoid:**
Define provider-neutral `Notification`, `VoiceCall`, `DeliveryAttempt`, and `Routine` models. Adapters translate to provider APIs.

**Warning signs:**
Database collections contain provider-specific fields as primary domain concepts.

**Phase to address:**
Notification/voice phase.

---

### Pitfall 4: Motor or Other Deprecated Backend Choices

**What goes wrong:**
New FastAPI code starts on Motor, creating immediate migration debt.

**Why it happens:**
Older FastAPI/MongoDB examples still recommend Motor.

**How to avoid:**
Use PyMongo's `AsyncMongoClient` for new async code.

**Warning signs:**
`from motor.motor_asyncio import AsyncIOMotorClient` in new backend files.

**Phase to address:**
Backend foundation.

---

### Pitfall 5: "Encryption" Without Key Lifecycle

**What goes wrong:**
Data is encrypted, but keys are stored beside ciphertext, shared across users, never rotated, or logged.

**Why it happens:**
Teams treat encryption as a library call rather than a system.

**How to avoid:**
Use envelope encryption: per-object/per-user DEKs, KMS-wrapped keys, Secret Manager for provider credentials, no plaintext DEKs at rest, and clear audit boundaries.

**Warning signs:**
One app-wide encryption key in `.env`; direct decrypts in route handlers; plaintext in logs.

**Phase to address:**
Security foundation before accepting real secrets.

---

### Pitfall 6: Voice UX That Feels Unsafe

**What goes wrong:**
Voice onboarding or delivery feels creepy, coercive, or too casual for death/legacy topics.

**Why it happens:**
Teams optimize for novelty instead of trust.

**How to avoid:**
Keep tone calm and explicit; show transcripts; confirm before saving; make skip/edit/delete obvious; avoid voice cloning in v1.

**Warning signs:**
No transcript, no confirmation, no deletion path, or first-person delivery without user consent.

**Phase to address:**
UI foundation and voice onboarding phase.

---

### Pitfall 7: Scheduled Jobs Are Not Idempotent

**What goes wrong:**
Retries or duplicate scheduler events send multiple reminders/calls or advance state twice.

**Why it happens:**
Cron logic is written as "do action" instead of "transition if still eligible."

**How to avoid:**
Use idempotency keys, persisted delivery attempts, provider response IDs, and state preconditions.

**Warning signs:**
No unique keys for notification attempts; job code ignores current state when retrying.

**Phase to address:**
Escalation and notification phase.

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Mock everything AI/voice | Fast UI progress | Fails selected v1 goal of real voice and extraction | Only for UI foundation before integration phase. |
| Store secrets as plain fields | Fast CRUD | High-risk rewrite and trust failure | Never for real user data. |
| Skip audit events | Less plumbing | Cannot debug or prove sensitive behavior | Never for escalation/delivery actions. |
| Hard-code provider payloads | Fast demo | Migration pain and brittle tests | Only inside adapter modules. |
| No typed API schemas | Less setup | UI/backend drift | Not acceptable for this project. |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Firebase Auth / Identity Platform | Trust client UID without verifying ID token | Verify tokens in FastAPI using Admin SDK/Identity Platform-compatible flow. |
| Cloud Scheduler | Use public unauthenticated endpoints | Use authenticated Cloud Run invocation. |
| MongoDB Atlas Vector Search | Embed raw private content | Embed redacted summaries or user-approved memory only. |
| Cloud Storage | Public bucket/object access for convenience | Uniform bucket-level access and signed URLs when needed. |
| KMS | Try to encrypt large payloads directly | Use KMS to wrap DEKs; encrypt payload locally. |
| Vapi/Retell/Twilio | No test mode or call transcript review | Persist transcripts/statuses and require manual demo verification. |
| FCM | Assume token remains valid forever | Track token lifecycle and failed sends. |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Synchronous AI in every UI save | Slow setup forms | Run extraction only on explicit voice/journal actions; async where possible | Early, once AI calls exceed UI tolerance. |
| Scheduler scans all users every run | Jobs slow and expensive | Index by `next_check_due_at` and state | Thousands of users. |
| Unindexed audit/events queries | Dashboard slow | Compound indexes by user, type, created_at | Moderate usage. |
| Large transcripts in Mongo docs | Slow reads and document bloat | Store raw files in GCS, summaries in MongoDB | Long voice sessions. |
| Provider retries without backoff | Duplicate calls/messages | Idempotency keys, exponential backoff, retry caps | Any provider outage. |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| LLM sees decrypted secrets | Data leakage and audit failure | Redaction and deterministic backend delivery. |
| Missing actor model | Unauthorized changes | Explicit roles: owner, emergency contact, recipient, admin/service. |
| Weak recipient unlock | Wrong person accesses private data | Contact verification, secret phrase/proof, scoped payload access. |
| Broad service-account permissions | Compromise escalates across stack | Least privilege per service/job/provider. |
| No webhook verification | Fake provider events | Verify signatures/tokens and persist raw event metadata. |
| No deletion/export path | Trust and compliance risk | User-visible data management controls. |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Morbid first screen | Users abandon setup | Lead with check-in, care, control, and preparedness. |
| Dense legal/security jargon | Users do not understand risk | Plain language plus detailed disclosures where needed. |
| Hidden setup gaps | False sense of safety | Dashboard completeness and prioritized to-do list. |
| AI makes silent decisions | Loss of control | Reviewable suggestions with accept/edit/delete. |
| Phone call surprises | Recipient distrust | Preview delivery behavior and require verification steps. |

## "Looks Done But Isn't" Checklist

- [ ] **Login:** Backend verifies ID tokens, not just frontend session state.
- [ ] **Encrypted fields:** Real ciphertext exists in MongoDB and plaintext is absent from logs.
- [ ] **Dashboard completeness:** Missing emergency contacts, thresholds, assets, and secrets are computed from backend records.
- [ ] **Voice capture:** User can see transcript, retry, skip, and delete.
- [ ] **AI extraction:** Suggestions are typed, reviewed, and audited before persistence.
- [ ] **Escalation:** State transitions are idempotent and auditable.
- [ ] **Notifications:** Failed provider sends are stored and visible.
- [ ] **Recipient unlock:** Backend checks state, actor, and scope before decrypting anything.

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| False release in demo data | MEDIUM | Disable delivery, audit event chain, reset state machine, add precondition tests. |
| Plaintext sensitive storage shipped | HIGH | Freeze writes, migrate encrypted fields, rotate keys/secrets, notify affected users if real data. |
| Provider lock-in | MEDIUM | Introduce adapter layer, migrate records to domain-owned schema. |
| Motor used in backend | LOW-MEDIUM | Replace with PyMongo Async before feature breadth expands. |
| Scheduler duplicates sends | MEDIUM | Add idempotency keys and provider attempt records, dedupe past attempts. |

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| False positive release | Backend foundation / escalation | Tests reject invalid transitions and direct release from missed check-in. |
| Secrets in LLM prompts | Encryption and AI phases | Prompt-building tests assert redaction. |
| Demo provider lock-in | Notification/voice phase | Domain models do not require provider-specific fields. |
| Deprecated Motor choice | Backend foundation | Static search for `motor` imports stays empty. |
| Weak key lifecycle | Encryption phase | Ciphertext, wrapped DEK, KMS key ID, and no plaintext logs verified. |
| Unsafe voice UX | UI/voice phase | Manual UI check confirms transcript, skip, delete, and confirmation states. |
| Non-idempotent scheduler | Escalation phase | Re-running job does not duplicate sends or advance state twice. |

## Sources

- https://www.mongodb.com/docs/drivers/motor/ - Motor deprecation.
- https://www.mongodb.com/docs/languages/python/pymongo-driver/current/reference/migration/ - PyMongo Async migration.
- https://www.mongodb.com/docs/manual/core/csfle/ - client-side field-level encryption.
- https://cloud.google.com/kms/docs/envelope-encryption - envelope encryption and key guidance.
- https://docs.cloud.google.com/secret-manager/docs/overview - secret lifecycle and versions.
- https://docs.cloud.google.com/run/docs/triggering/using-scheduler - scheduler to Cloud Run.
- https://cloud.google.com/run/docs/create-jobs - Cloud Run job retry/job model.
- https://firebase.google.com/docs/cloud-messaging - FCM server/client split.
- https://docs.cloud.google.com/storage/docs/access-control/iam - Cloud Storage IAM.
- https://www.twilio.com/docs/voice/api - call API/authentication patterns.
- https://docs.vapi.ai/getting_started - Vapi phone-call flow.
- https://docs.retellai.com/api-references/create-phone-call - Retell outbound-call API.

---
*Pitfalls research for: StillHere*
*Researched: 2026-06-06*
