# Feature Research

**Domain:** Legacy delivery agent with check-ins, encrypted legacy setup, voice AI, and verified delivery
**Researched:** 2026-06-06
**Confidence:** MEDIUM-HIGH; product category is unusual, but component patterns are established

## Feature Landscape

### Table Stakes (Users Expect These)

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Account sign-in | Users are storing personal and sensitive legacy data | MEDIUM | Google sign-in plus email/password is enough for launch. |
| Setup completeness dashboard | Users need confidence that the agent is actually configured | MEDIUM | Make missing emergency contacts, thresholds, assets, routines, and secrets obvious. |
| Emergency contact management | Trigger verification depends on trusted contacts | MEDIUM | Include contact methods, verification status, and escalation role. |
| Disconnection threshold settings | The product cannot act without user-defined timing | MEDIUM | Defaults such as 3-day reminder and 7-day contact check should be editable. |
| Agent persona settings | Delivery tone is part of trust | LOW-MEDIUM | First-person avatar vs third-person caretaker is a core documented choice. |
| Encrypted legacy payload entry | Users need to store sensitive instructions and assets | HIGH | Must use application-layer encryption and clear disclosure. |
| Structured asset forms | Legacy delivery needs precise asset data | HIGH | Real estate, vehicles, bank accounts, crypto, and fallback text. |
| Secret phrase / unlock checks | Recipients may need identity verification before private playback | MEDIUM | Store secret metadata safely; never expose phrase casually. |
| Daily check-in state | The trigger system depends on liveness/check-in evidence | MEDIUM | Can begin as simple check-in plus timestamp. |
| Escalation state machine | Missed check-ins must not immediately release data | HIGH | States: healthy, missed, reminded, contact pending, verified, delivery ready. |
| Audit log | Sensitive workflows need traceability | MEDIUM | Log setup changes, state transitions, delivery attempts, and agent proposals. |
| Notification channels | Reminders and contact verification need reliable outreach | MEDIUM-HIGH | FCM, email, and voice/SMS depending on verified contact methods. |

### Differentiators (Competitive Advantage)

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Voice-first onboarding | Makes difficult setup feel more humane and less like paperwork | HIGH | Real STT/TTS selected for v1. |
| AI intent extraction from journals | Turns ordinary life updates into structured legacy data and routines | HIGH | Gemini/ADK should produce reviewable structured suggestions, not direct writes. |
| Social routine extraction | Captures future birthday/holiday/thank-you/bye messages naturally | HIGH | Needs confirmation UI before scheduling. |
| Asset entity linking from journal text | Connects story context to structured assets | HIGH | Blue `#asset` style links from docs can become reviewable suggestions. |
| Recipient unlock portal | Gives recipients a guided, verified access experience | HIGH | Should initially be demo/sandbox unless verification is robust. |
| Voice-call delivery agent | Strong demo moment and product differentiator | HIGH | Use Vapi/Retell first; Twilio later for durable control. |
| Memory-backed agent | Lets the agent understand relationships and preferences over time | HIGH | MongoDB Atlas Vector Search fits this, but must avoid leaking secrets into prompts. |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| "Release everything after N missed days" | Simple smart-contract-like mental model | False positives can cause severe harm | Multi-step escalation and emergency-contact verification. |
| Full legal will replacement | Sounds like a complete legacy product | Legal risk and jurisdiction complexity | Position as legacy delivery/context, not legal execution. |
| Store raw secrets unencrypted for easier AI use | Easier implementation and richer agent context | Catastrophic privacy failure | Encrypt sensitive payloads; give AI redacted summaries only. |
| Fully autonomous irreversible agent actions | Feels futuristic | Unsafe and hard to audit | Human-configured rules plus backend validation and audit logs. |
| Voice cloning as first milestone | Emotionally powerful demo | Consent, safety, and quality risks | Start with controlled TTS/persona, defer cloning. |
| Too many notification providers at launch | Maximizes reach | Large integration/test surface | FCM + email + one phone path for v1. |

## Feature Dependencies

```text
Full UI foundation
    -> Authentication
        -> User profile and setup dashboard
            -> Emergency contacts and thresholds
                -> Escalation simulation
                    -> Recipient verification and unlock

Encrypted storage foundation
    -> Structured assets and private messages
        -> Legacy delivery payloads

Voice onboarding / journaling
    -> Transcript capture
        -> Gemini intent extraction
            -> User confirmation
                -> Assets, routines, and profile updates

Notification provider setup
    -> Reminder sending
    -> Emergency contact outreach
    -> Voice delivery demo
```

### Dependency Notes

- **Full UI foundation precedes v1:** The current frontend is a reference, not completed product UI.
- **Encrypted storage precedes real sensitive data:** Do not accept real secrets before encryption and access policy are implemented.
- **Agent extraction requires confirmation UI:** AI output should create suggestions, not silently mutate legacy instructions.
- **Escalation simulation precedes real delivery:** The v1 demo can prove the full flow without uncontrolled release.

## MVP Definition

### Launch With (v1)

- [ ] Full product UI shell for login, dashboard, profile/setup, assets, routines, check-in, and escalation demo.
- [ ] Firebase Auth / Identity Platform login with backend token verification.
- [ ] FastAPI backend on Cloud Run with typed API contracts and health checks.
- [ ] MongoDB Atlas data model for users, setup status, contacts, assets, routines, check-ins, audit events, and delivery state.
- [ ] Application-layer encryption for sensitive payloads, with KMS-backed key wrapping.
- [ ] Legacy setup dashboard: emergency contacts, thresholds, persona, secret phrases, assets, fallback instructions, and setup completeness.
- [ ] Real voice capture or voice interaction for onboarding/journal.
- [ ] Gemini/ADK intent extraction that returns structured, reviewable suggestions.
- [ ] Escalation simulation from missed check-in through reminder, emergency-contact verification, and delivery preview.
- [ ] Notification proof path using FCM/email and one phone provider.
- [ ] Audit log visible to the user/admin for sensitive state changes.

### Add After Validation (v1.x)

- [ ] More provider coverage: WhatsApp/Meta, additional email/SMS redundancy.
- [ ] Recipient legacy portal with stronger identity and evidence upload.
- [ ] Routine scheduler editing, pausing, and delivery dry-runs.
- [ ] Vector-search memory for non-secret summaries and relationship context.
- [ ] Better operational monitoring for agent/API cost and delivery reliability.

### Future Consideration (v2+)

- [ ] Voice cloning with consent and safety controls.
- [ ] Payment/recharge workflow for model/provider balances.
- [ ] Subscription cancellation and donation execution workflows.
- [ ] Jurisdiction-aware legal document integrations.
- [ ] Native mobile apps.

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Full UI foundation | HIGH | HIGH | P1 |
| Auth and backend token verification | HIGH | MEDIUM | P1 |
| Setup dashboard | HIGH | MEDIUM | P1 |
| Emergency contacts and thresholds | HIGH | MEDIUM | P1 |
| Encrypted sensitive storage | HIGH | HIGH | P1 |
| Structured assets and fallback text | HIGH | HIGH | P1 |
| Escalation simulation | HIGH | HIGH | P1 |
| Real voice onboarding/journal | HIGH | HIGH | P1 |
| AI intent extraction | HIGH | HIGH | P1 |
| FCM/email notification path | HIGH | MEDIUM | P1 |
| Phone-call delivery demo | MEDIUM-HIGH | HIGH | P2 |
| Recipient unlock portal | MEDIUM-HIGH | HIGH | P2 |
| Atlas Vector Search memory | MEDIUM | MEDIUM-HIGH | P2 |
| Voice cloning | MEDIUM | HIGH | P3 |
| Legal will integrations | MEDIUM | HIGH | P3 |

## Competitor Feature Analysis

| Feature | Existing adjacent products | Our Approach |
|---------|----------------------------|--------------|
| Liveness check-in | "Dead man's switch" services and reminder apps | Gentler daily check-in tied to setup completeness and verified escalation. |
| Password/secret transfer | Password managers and digital vaults | Legacy-specific encrypted payloads plus emergency verification and delivery context. |
| Legacy messages | Scheduled email/message tools | AI-assisted routines, future voice calls, and recipient unlock controls. |
| AI memory | Personal AI/journal apps | Use memory to organize legacy setup, not to expose secrets directly to prompts. |

## Sources

- Project docs: `README.md`, `SITEMAP.md`, `Documents/PROJECT_DESIGN_DRAFT.md`, `Documents/USER_FLOW.md`, `Documents/SITE_MAP.md`, `Documents/TECH_STACK.md`.
- https://firebase.google.com/docs/auth - user authentication expectations.
- https://firebase.google.com/docs/cloud-messaging - reminder/notification capabilities.
- https://google.github.io/adk-docs/get-started/about/ - agent/workflow/tool concepts.
- https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models - Gemini model capabilities.
- https://ai.google.dev/gemini-api/docs/speech-generation - Gemini TTS fit and preview status.
- https://www.mongodb.com/docs/atlas/atlas-vector-search/vector-search-overview/ - vector memory option.
- https://www.mongodb.com/docs/manual/core/csfle/ - encrypted sensitive fields.
- https://cloud.google.com/kms/docs/envelope-encryption - envelope encryption model.
- https://www.twilio.com/docs/voice/api - programmable voice long-term path.
- https://docs.vapi.ai/getting_started - quick voice-agent phone calls.
- https://docs.retellai.com/api-references/create-phone-call - Retell phone-call API.

---
*Feature research for: StillHere*
*Researched: 2026-06-06*
