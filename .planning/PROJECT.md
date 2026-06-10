# StillHere

## What This Is

StillHere is a check-in and legacy delivery agent that helps a living user configure what should happen if they become unreachable or die. The product uses daily check-ins, voice journaling, encrypted legacy setup, emergency-contact verification, and an AI agent to organize sensitive instructions, assets, messages, and future routines for trusted recipients.

The current repository contains documentation, a Next.js frontend, and a FastAPI backend foundation. Phase 1 converted the previous reference prototype into a validated UI foundation for the product shell, dashboard-first setup experience, public verification routes, recipient unlock preview, and frontend deployment guidance. Phase 2 and Phase 3 added authenticated backend ownership boundaries plus MongoDB-backed agent evidence paths. Later phases added authenticated Journal behavior, journal AI review flow improvements, and a Phase 06.1 UI polish pass covering tab-switch continuity, Profile activity panels, app-wide English language labels, and a full UI audit with fixes applied.

## Core Value

StillHere must let a user safely configure and control legacy instructions that can be verified and delivered only after the right trigger conditions are met.

## Requirements

### Validated

- [x] Phase 1 validated a complete product UI shell covering login, onboarding, owner check-in, dashboard, profile/setup, emergency-contact verification, and recipient unlock routes.
- [x] Phase 1 validated dashboard-first setup readiness, missing setup tasks, safe copy that StillHere is not a legal will replacement, and desktop/mobile browser route coverage.
- [x] Phase 1 documented the frontend deployment path: Next.js on Cloud Run, with Firebase Hosting rewrites as an optional CDN/routing layer.
- [x] Phase 2 validated Firebase-token fail-closed backend APIs, owner-scoped ActorContext routing, redacted audit logs, and no fallback current-user path.
- [x] Phase 2 validated blank authenticated owner initialization, uid-scoped frontend local state, and dry-run-first cleanup tooling for old sample records.
- [x] Phase 3 validated redacted MongoDB agent memory/proposal evidence, owner review gates for AI suggestions, state-only audit transitions, and reviewer-visible MongoDB MCP / Vector Search evidence with deterministic fallback.
- [x] Phase 06.1 validated tab-switch stale rendering for Journal/Profile, Profile Activity and recent check-in panels, English-only language labels across frontend/backend source, and resolution of all 13 UI audit fix actions.

### Active

- [ ] User can configure legacy profile settings, including agent persona, emergency contacts, disconnection thresholds, and unlock secrets.
- [ ] User can enter and protect sensitive legacy information, including structured assets, fallback text instructions, and private messages.
- [ ] User can use real voice features for onboarding or journaling through STT/TTS-capable flows.
- [ ] User can have journal or onboarding content processed by Gemini/Google ADK for intent extraction, asset detection, routine detection, and structured follow-up.
- [ ] User can manage a dashboard showing setup completeness, agent health, disconnection state, assets, routines, and missing configuration.
- [ ] System can model and simulate the escalation path from missed check-ins to strong reminders, emergency-contact verification, and legacy delivery.
- [ ] System can deliver notifications through the planned channels for demo/product use: Firebase Cloud Messaging, email, and voice providers such as Vapi, Retell, or Twilio.
- [ ] System can store app data and memory in MongoDB Atlas, including vector-search-backed memory where useful.
- [ ] System can store files in Google Cloud Storage.
- [ ] System can run scheduled checks and jobs using Cloud Scheduler and Cloud Run Job.
- [ ] System can be deployed primarily on Google Cloud Run and Firebase Hosting.

### Out of Scope

- Fully replacing a legal will - StillHere can deliver instructions and context, but it is not a legal instrument by itself.
- Unverified post-death execution - sensitive delivery requires explicit trigger and verification flow.
- Treating the current reference frontend as completed v1 UI - the real UI still needs to be built.
- Mobile native apps - the current direction is web-first.
- Long-term provider lock-in decisions for phone calls - Vapi/Retell may be short-term, while Twilio Voice plus a Python agent remains the longer-term direction.

## Context

StillHere began as "Legacy Agent," a digital agent that continues executing a user's wishes after death or prolonged unreachability. The product should feel gentle and check-in-centered rather than morbid: the daily entry point is mood/life confirmation, while deeper legacy configuration lives in dashboard and profile areas.

The product is both a Google Cloud Rapid Agent Hackathon demo and a product-shaped MVP. The demo should prove the core loop credibly, but architecture decisions should not block a real product path.

The intended v1 priority is legacy setup and dashboard configuration, not only daily mood check-in. A full UI is needed first, but that UI work may be considered pre-v1 foundation. The v1 product should prioritize the user being able to configure the agent, protected legacy data, emergency contacts, thresholds, routines, and delivery/verification behavior.

The documented user flow includes login, immersive voice onboarding, daily check-in, voice-first journal capture, AI rewriting and intent extraction, dashboard setup tasks, structured asset management, routine scheduling, persona configuration, emergency-contact verification, secret phrase unlock, and a legacy recipient portal.

The existing frontend is a Next.js reference with a login screen and mood check-in prototype. It uses Next.js 16, React 19, TypeScript, Tailwind CSS v4, and lucide-react. It also includes generated image assets and brand direction.

## Constraints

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

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Treat existing frontend as reference, not completed product UI | The user clarified that the UI had not really started yet and the prior frontend should not define v1 completion | Phase 1 replaced this with a validated UI foundation |
| Prioritize legacy setup/dashboard for v1 | The user selected the legacy setup/dashboard direction as the v1 priority | - Pending |
| Optimize for demo first while staying product-shaped | The project is still relevant to the Google Cloud Rapid Agent Hackathon, but should not become a throwaway demo | - Pending |
| Include encrypted sensitive storage in v1 scope | Real secrets/assets are part of the intended product value and cannot be deferred entirely | - Pending |
| Include real voice and real AI intent extraction | The user selected both real voice capability and real intent extraction for v1 | - Pending |
| Use Google Cloud-centered architecture | The selected stack is Cloud Run/Firebase, Google ADK/Gemini, Cloud Scheduler, Cloud Storage, and Google auth | - Pending |
| Deploy the Phase 1 frontend on Cloud Run first | Next.js App Router routes and future backend integration are safer behind a Node service; Firebase Hosting can rewrite to Cloud Run when CDN/custom-domain behavior is needed | Phase 1 deployment guidance documented |
| Require verified actor scope before protected backend writes | Phase 2 removed fallback identity paths and made owner scope derive from Firebase uid / ActorContext | Phase 2 backend auth, actor isolation, and audit logs verified |
| Keep real authenticated accounts blank by default | Old sample records must not pollute real owner data or upload from browser storage | Phase 2 blank backend/frontend state and cleanup tooling verified |
| Keep MongoDB MCP out of the elderly-owner workflow | MCP is useful for reviewer/developer inspection, but owners need simple cards rather than database tooling | Phase 3 runbook and evidence scripts verified |
| Require owner review before AI suggestions become setup records | Agent extraction can propose contacts, assets, and routines, but durable setup writes must wait for confirm/edit-confirm plus backend validation | Phase 3 proposal review endpoints and tests verified |
| Build voice as a shared Google-first STT/TTS service abstraction | Journal, onboarding, and future agent interactions all need voice, so STT/TTS must not be page-specific plumbing | Phase 4 planning input |
| Use English-only language labels in app contracts | The UI should not surface Chinese labels, while legacy stored snapshots can still be normalized safely | Phase 06.1 frontend/backend language contract and migration shims verified |
| Preserve loaded tab data during sibling route switches | Journal and Profile should not flash empty/loading states after data has already been fetched in the current owner session | Phase 06.1 owner-scoped in-memory stale caches verified |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `$gsd-transition`):
1. Requirements invalidated? -> Move to Out of Scope with reason
2. Requirements validated? -> Move to Validated with phase reference
3. New requirements emerged? -> Add to Active
4. Decisions to log? -> Add to Key Decisions
5. "What This Is" still accurate? -> Update if drifted

**After each milestone** (via `$gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check - still the right priority?
3. Audit Out of Scope - reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-06-10 after Phase 06.1 completion*
