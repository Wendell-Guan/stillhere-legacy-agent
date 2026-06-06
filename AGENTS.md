<!-- GSD:project-start source:PROJECT.md -->
## Project

**StillHere**

StillHere is a check-in and legacy delivery agent that helps a living user configure what should happen if they become unreachable or die. The product uses daily check-ins, voice journaling, encrypted legacy setup, emergency-contact verification, and an AI agent to organize sensitive instructions, assets, messages, and future routines for trusted recipients.

The current repository contains documentation and a reference Next.js frontend prototype. The real product UI is not yet considered started; the frontend directory is useful as design and implementation reference, not as validated v1 product functionality.

**Core Value:** StillHere must let a user safely configure and control legacy instructions that can be verified and delivered only after the right trigger conditions are met.

### Constraints

- **Frontend**: Next.js; deploy via Cloud Run or Firebase Hosting.
- **Backend**: Python FastAPI deployed on Cloud Run.
- **Agent**: Google ADK plus Gemini.
- **Data and memory**: MongoDB Atlas, MongoDB MCP Server, and Atlas Vector Search.
- **Scheduled execution**: Cloud Scheduler plus Cloud Run Job.
- **File storage**: Google Cloud Storage.
- **Notifications**: Firebase Cloud Messaging, email, and phone providers including Vapi, Retell, and Twilio.
- **Phone strategy**: Short-term Vapi/Retell; long-term Twilio Voice plus Python agent.
- **Authentication**: Firebase Auth or Google Identity Platform.
- **Deployment**: Google Cloud Run and Firebase Hosting are the primary targets.
- **Security**: v1 includes encrypted sensitive storage in scope; the product must be explicit that networked secrets can reduce risk but cannot guarantee zero leakage.
- **Product positioning**: Build for both hackathon credibility and a plausible real product MVP.
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

## Recommended Stack
### Core Technologies
| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Next.js | 16.2.7 | Product UI and frontend app shell | Matches the existing reference app, supports App Router, server/client component split, and deploys as Node/Docker/static/adapted output. |
| React | 19.2.7 | UI runtime | Required by current Next.js 16 line and supports modern interactive UI patterns. |
| TypeScript | 5.x | Frontend type safety | Already configured; needed for complex flows with auth, form state, and API contracts. |
| Tailwind CSS | 4.3.0 | UI styling system | Existing frontend uses Tailwind v4 import style; v4 supports CSS-first theme variables and fast builds. |
| lucide-react | 1.17.0 | Icons | Already present; tree-shakable icon set suitable for dense app UI controls. |
| Firebase JS SDK | 12.14.0 | Client auth and FCM integration | Official web SDK path for Firebase Auth/Identity Platform and client messaging. |
| Python | 3.12+ | Backend runtime | Good Cloud Run support, mature FastAPI/Gemini/MongoDB SDKs, strong async ecosystem. |
| FastAPI | 0.136.3 | Backend API | Current FastAPI release; produces OpenAPI docs and fits typed API development. |
| Uvicorn | 0.49.0 | ASGI server | Standard runtime for FastAPI services. |
| Pydantic | 2.13.4 | API and domain models | FastAPI-native validation layer for request/response schemas. |
| Google ADK | 2.2.0 | Agent orchestration | Google-native agent framework optimized for Gemini, tools, workflows, and deployment paths. |
| google-genai | 2.8.0 | Gemini API client | Direct access to Gemini text, multimodal, and voice-related APIs. |
| MongoDB Atlas | current managed service | Operational data, agent memory, vector search | Fits document-shaped profiles, assets, routines, journals, embeddings, and agent context. |
| PyMongo | 4.17.0 | MongoDB Python driver | Use `AsyncMongoClient` for FastAPI async paths; Motor is deprecated. |
| Cloud Run | current Google Cloud managed runtime | Backend services, API containers, worker services | Handles HTTP APIs, event-driven services, and AI workloads without Kubernetes overhead. |
| Cloud Run Jobs | current Google Cloud managed runtime | One-off and scheduled background jobs | Better fit than an always-on service for periodic checks and delivery sweeps. |
| Cloud Scheduler | current Google Cloud service | Cron-like triggering | Official pattern for securely triggering Cloud Run services/jobs on a schedule. |
| Cloud Storage | current Google Cloud service | Voice files, attachments, encrypted blobs | Bucket/object model with IAM, HTTPS/TLS, and server-side encryption by default. |
| Cloud KMS | current Google Cloud service | Key encryption keys and envelope encryption | Required for application-layer encryption of sensitive legacy payloads. |
| Secret Manager | current Google Cloud service | API keys and provider credentials | Versioned, audited storage for service secrets and rollback. |
| Firebase Auth / Identity Platform | current Google Cloud service | User auth and token issuance | Supports Google sign-in, email/password, OAuth/OIDC, MFA paths, and backend token verification. |
| Firebase Cloud Messaging | current Firebase service | Push notifications | Cross-platform client notifications; useful for strong check-in reminders. |
| Twilio Programmable Voice | current API | Long-term programmable phone delivery | Mature API for outbound calls, call control, recordings, and Python integration. |
| Vapi or Retell | current APIs | Short-term voice-agent phone demo | Faster path to a hackathon-grade voice agent than hand-building telephony/media streaming. |
### Supporting Libraries
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| firebase-admin | 7.4.0 | Backend token verification and FCM sending | FastAPI validates Firebase/Identity Platform ID tokens and sends reminder messages. |
| google-cloud-storage | 3.11.0 | GCS client | Store audio, attachments, and encrypted binary artifacts. |
| google-cloud-kms | 3.13.0 | KMS client | Wrap/unwrap data encryption keys for envelope encryption. |
| google-cloud-secret-manager | 2.29.0 | Secret Manager client | Read provider API keys at runtime. |
| cryptography | 48.0.0 | Local encryption primitives | Use AES-GCM or library-supported envelope encryption for application-layer sensitive data. |
| pymongo | 4.17.0 | MongoDB sync/async driver | Use both sync migrations/scripts and `AsyncMongoClient` in FastAPI request paths. |
| pytest | latest compatible | Backend tests | API, encryption, scheduler, and agent-contract testing. |
| ruff | latest compatible | Python lint/format | Fast feedback for backend code quality. |
| Playwright | latest compatible | UI smoke and flow tests | Required for full UI build verification. |
### Development Tools
| Tool | Purpose | Notes |
|------|---------|-------|
| npm | Frontend package management | Existing frontend uses `package-lock.json`; continue with npm unless there is a deliberate switch. |
| Google Cloud CLI | Deploy and manage Cloud Run, Scheduler, Storage, KMS | Keep deployment scripts repeatable. |
| Firebase CLI | Hosting/Auth/FCM project setup | Needed if Firebase Hosting is selected for frontend. |
| MongoDB Atlas UI/CLI/MCP Server | Data modeling, indexes, schema inspection | MCP Server is useful for agent-assisted development, not for end-user runtime access. |
## Installation
# Frontend
# Backend, once backend/ exists
## Alternatives Considered
| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Cloud Run backend | Firebase Functions | Use Functions only for small event handlers; FastAPI service is cleaner for a real API. |
| Firebase Hosting + Cloud Run rewrite or Cloud Run frontend | Static-only Firebase Hosting | Static-only hosting is fine if the UI does not need Next server features. |
| Google ADK + Gemini | LangChain/LangGraph | Use only if Google ADK blocks a needed tool or deployment model. |
| MongoDB Atlas + Vector Search | Firestore + separate vector DB | Firestore is simpler for Firebase-native apps, but MongoDB fits rich document profiles and Atlas Vector Search. |
| PyMongo Async | Motor | Motor is deprecated and should not be used for new async backend code. |
| Vapi/Retell for demo voice | Twilio Voice + custom media pipeline | Twilio is better long-term control; Vapi/Retell are faster for demo-grade voice agents. |
## What NOT to Use
| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Motor for new async MongoDB code | Official docs mark Motor deprecated in favor of PyMongo Async | `pymongo.AsyncMongoClient` |
| Plaintext secrets in MongoDB/GCS | Product scope includes sensitive legacy data | Application-layer encryption plus KMS/Secret Manager |
| A single all-powerful agent endpoint | Hard to audit and unsafe for irreversible actions | Agent proposes structured actions; backend validates policy and state transitions |
| Direct delivery after missed check-ins | Dangerous false positives | Escalation state machine with reminders, emergency-contact verification, and explicit release gates |
| Static mock-only AI/voice as v1 | User selected real voice and real intent extraction | Build real but bounded voice/AI flows with simulated trigger execution where needed |
## Stack Patterns by Variant
- Use Vapi or Retell for the phone-call agent.
- Keep delivery execution simulated, but log every proposed action and state transition.
- Use Twilio Voice plus backend-owned call orchestration.
- Require explicit recipient verification and audit logs before any private payload is released.
- Deploy Next.js as a Node/Docker service on Cloud Run or Firebase App Hosting.
- Use Firebase Hosting mainly as CDN/routing layer.
- Deploy static output on Firebase Hosting.
- Keep all sensitive operations behind the FastAPI Cloud Run backend.
## Version Compatibility
| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| Next.js 16.2.7 | React 19.2.7 | Current frontend package set already matches this line. |
| Tailwind CSS 4.3.0 | `@import "tailwindcss"` | Keep v4 CSS-first setup; do not add v3-style `@tailwind` directives. |
| FastAPI 0.136.3 | Pydantic 2.13.4 | Use Pydantic v2 model patterns. |
| PyMongo 4.17.0 | MongoDB Atlas | Use `AsyncMongoClient` for async FastAPI paths. |
| MongoDB Vector Search | Atlas clusters with supported MongoDB versions | Verify cluster tier/version before implementing vector indexes. |
| MongoDB MCP Server | Node 20.19+, Node 22.12+, or Node 23+ | Development tooling dependency, not runtime app dependency. |
## Sources
- https://nextjs.org/docs/app - App Router and Server/Client Component model.
- https://nextjs.org/docs/app/guides/upgrading/version-16 - Next.js 16 / React 19.2 compatibility and Node requirements.
- https://nextjs.org/docs/app/getting-started/deploying - Next.js deployment options.
- https://tailwindcss.com/blog/tailwindcss-v4 - Tailwind v4 capabilities and CSS-first setup.
- https://tailwindcss.com/docs/compatibility - Tailwind v4 browser/tooling constraints.
- https://firebase.google.com/docs/auth - Firebase Authentication capabilities.
- https://cloud.google.com/identity-platform/docs/concepts-authentication - Identity Platform capabilities.
- https://firebase.google.com/docs/hosting - Firebase Hosting with Cloud Run/Functions integration.
- https://firebase.google.com/docs/cloud-messaging - FCM architecture and capabilities.
- https://cloud.google.com/run/docs/overview/what-is-cloud-run - Cloud Run services and jobs.
- https://docs.cloud.google.com/run/docs/quickstarts/build-and-deploy/deploy-python-fastapi-service - FastAPI on Cloud Run.
- https://docs.cloud.google.com/run/docs/triggering/using-scheduler - Cloud Scheduler triggering Cloud Run.
- https://cloud.google.com/run/docs/create-jobs - Cloud Run Jobs behavior.
- https://google.github.io/adk-docs/get-started/about/ - ADK concepts.
- https://google.github.io/adk-docs/agents/models/ - ADK model integration.
- https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models - Gemini model options.
- https://ai.google.dev/gemini-api/docs/speech-generation - Gemini TTS capability.
- https://www.mongodb.com/docs/atlas/atlas-vector-search/vector-search-overview/ - Atlas Vector Search.
- https://www.mongodb.com/docs/mcp-server/ - MongoDB MCP Server.
- https://www.mongodb.com/docs/languages/python/pymongo-driver/current/get-started/ - PyMongo Async.
- https://www.mongodb.com/docs/drivers/motor/ - Motor deprecation.
- https://www.mongodb.com/docs/manual/core/csfle/ - MongoDB Client-Side Field Level Encryption.
- https://cloud.google.com/kms/docs/envelope-encryption - Cloud KMS envelope encryption.
- https://docs.cloud.google.com/secret-manager/docs/overview - Secret Manager.
- https://docs.cloud.google.com/storage/docs/buckets - Cloud Storage buckets.
- https://docs.cloud.google.com/storage/docs/access-control/iam - Cloud Storage IAM.
- https://docs.cloud.google.com/storage/docs/encryption/default-keys - Cloud Storage encryption.
- https://www.twilio.com/docs/voice/api - Twilio Programmable Voice API.
- https://docs.vapi.ai/getting_started - Vapi phone-call quickstart.
- https://docs.retellai.com/api-references/create-phone-call - Retell outbound phone-call API.
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
