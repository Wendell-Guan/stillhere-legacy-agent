# Roadmap: StillHere

## Overview

StillHere's roadmap is now being managed manually to match the team's actual collaboration progress. The tracked sequence keeps the completed UI foundation, then focuses on real account isolation and clean user data, followed by a MongoDB MCP / Agent Builder evidence chain for agent memory and audit credibility, a real Journal implementation to replace current mock placeholder behavior, and then real voice AI onboarding built on the shared Journal voice infrastructure.

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3, 4, 5): Manually added milestone work
- Decimal phases (2.1, 2.2): Urgent insertions marked with INSERTED

- [x] **Phase 1: UI Foundation and Product Shell** - Build the complete StillHere app surface from the reference frontend and docs. (completed 2026-06-06)
- [x] **Phase 2: Authenticated Account Isolation and Clean User Data** - Ensure backend writes require verified Firebase identity, remove `demo_user` fallback paths, dedupe demo records, and start real users with blank scoped data. (completed 2026-06-07)
- [x] **Phase 3: MongoDB MCP Agent Memory and Audit Evidence Chain** - Add a clear MVP evidence path for agent memory and audit activity through MongoDB MCP / Agent Builder, not only direct driver writes. (completed 2026-06-07)
- [x] **Phase 4: Implement real Journal system and replace mock Journal placeholders** - Replace the current mock Journal flow with authenticated, owner-scoped journal creation, draft review, and persistence.
 (completed 2026-06-08)
- [ ] **Phase 5: Implement real voice AI onboarding and replace onboarding mock flow** - Replace the current hard-coded onboarding conversation with an authenticated voice-guided AI setup flow that uses shared STT/TTS infrastructure, owner review gates, and backend-backed setup persistence.
- [x] **Phase 6: Journal validation UX redesign and processing latency** - Replace mandatory per-entity click-to-validate with agent-side validation against stored records, a non-blocking auto review panel for new/ambiguous items, optional click-to-enrich highlights, atomic commit at save, and reduced/instrumented post-stop latency. (completed 2026-06-09; depends on Phase 4; independent of Phase 5)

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

### Phase 2: Authenticated Account Isolation and Clean User Data

**Goal:** As a real StillHere owner, I want every protected backend read/write isolated to my verified Firebase identity, so that unauthenticated requests cannot write to `demo_user`, duplicated Emma/Daniel demo records do not pollute accounts, and new real users begin with blank scoped data.
**Mode:** mvp
**UI hint:** no
**Depends on:** Phase 1
**Requirements:** AUTH-01, AUTH-02, AUTH-03, AUTH-04, DATA-01, DATA-02, DATA-03, DATA-05, DATA-06, OPS-01, OPS-04
**Success Criteria** (what must be TRUE):

  1. Protected backend writes reject missing, invalid, or expired Firebase tokens and never fall back to `demo_user` outside explicit local/demo seed tooling.
  2. Backend data access derives owner scope from the verified token subject and prevents one authenticated user from reading or writing another user's records.
  3. Emma/Daniel demo records are deduped or seeded idempotently, and demo data is separated from real account initialization.
  4. A newly authenticated real user starts with empty owner-scoped setup, journal, check-in, and audit data while the UI/API handle blank states cleanly.

**Plans:** 3/3 plans complete

Plans:

**Wave 1**

- [x] 02-01: Firebase token verification, protected API dependency, and no-token rejection tests

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 02-02: User-scoped persistence, actor isolation, and no `demo_user` write guards
- [x] 02-03: Demo seed dedupe, blank real-user initialization, and regression coverage

**Cross-cutting constraints:**

- D-01: All protected owner API reads and writes require a verified Firebase ID token. Ordinary API paths must never fall back to demo_user.

### Phase 3: MongoDB MCP Agent Memory and Audit Evidence Chain

**Goal:** As a hackathon reviewer or operator, I want a visible MongoDB MCP / Agent Builder-backed memory and audit trail, so that StillHere can demonstrate an agent memory/audit path beyond direct driver persistence while keeping sensitive data scoped and reviewable.
**Mode:** mvp
**UI hint:** no
**Depends on:** Phase 2
**Requirements:** DATA-02, DATA-05, AI-03, AI-04, AI-05, AI-06, SEC-05, OPS-04
**Success Criteria** (what must be TRUE):

  1. The MVP includes a documented Agent Builder or agent-service path that records non-secret memory/audit events through MongoDB MCP-compatible collections or operations.
  2. Agent memory records are owner-scoped, redact sensitive payloads, and are separate from protected legacy secrets.
  3. Audit events capture agent proposal, user review, accept/edit/reject decisions, and backend validation before any durable setup write.
  4. Demo evidence shows MongoDB-backed agent memory/audit behavior clearly enough for competition review, even if later phases expand full voice or delivery automation.

**Plans:** 3/3 plans complete

Plans:

**Wave 1**

- [x] 03-01: MongoDB MCP / Agent Builder evidence design, collections, and local demo path

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 03-02: Agent memory/audit write path with owner scoping, redaction, and backend validation

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 03-03: Review evidence, fixtures, documentation, and regression tests for agent memory/audit behavior

### Phase 4: Implement real Journal system and replace mock Journal placeholders

**Goal:** As a real StillHere owner, I want Journal entries and drafts to come from a shared Google-first voice pipeline and authenticated Journal workflow instead of static mock content, so that speech, transcripts, extracted intents, Journal-confirmed routines, and saved drafts are owner-scoped, persisted, and reusable for onboarding and future voice-first flows.
**Mode:** mvp
**UI hint:** yes
**Depends on:** Phase 3
**Requirements:** TBD
**Success Criteria** (what must be TRUE):

  1. The Journal UI no longer shows hard-coded mock draft content as if it were real user data.
  2. Authenticated owners can create, review, save, and revisit journal drafts or entries through backend APIs scoped to their verified identity.
  3. New real users start with an empty Journal state, while existing users see only their own saved Journal records.
  4. Any AI-assisted extraction or draft-review behavior records auditable, non-secret metadata through the existing agent memory/audit path where appropriate.
  5. The deferred Phase 03.1 Journal routine path is connected: confirming the routine entity in `/journal/new` creates a complete backend-backed `Routine` in the `routines` snapshot field via the current snapshot save contract, and that routine is manageable from the Routines module page.
  6. STT is implemented through a shared backend voice service abstraction, not a Journal-only helper, with Google as the first provider and deterministic/mock behavior available for local tests.
  7. The voice abstraction includes a TTS-facing interface boundary even if Phase 4 only wires STT, so onboarding, Journal, and future voice interactions can use the same provider contract.

**Interface carry-forward from Phase 03.1:**

- Source decision: Phase 03.1 D-17/D-18 deferred Journal routine persistence because Journal is still a mock surface.
- Required Phase 4 connection: map the Journal confirmation UI to the existing `Routine` field contract (`title`, `recipient`, `recipientContactId`, `frequency`, `dateRule`, `channel`, `actionMessage`, `useVoiceClone`, `status`) and persist it through `GET /api/me/bootstrap` / `PUT /api/onboarding/snapshot` owner-scoped snapshot behavior unless Phase 4 deliberately introduces a narrower Journal/Routine API.

**Voice service decision:**

- STT/TTS must be product-level infrastructure because Journal, onboarding, and future agent interactions will all use voice as a primary input/output path.
- Provider strategy is Google-first for STT and TTS. Phase 4 should design provider interfaces so later fallback providers can be added without changing Journal or onboarding page logic.
- The Journal implementation should call the shared voice API/service for transcription and then pass the resulting transcript into the existing Gemini/ADK extraction path for semantic reformatting, hashtag/entity tagging, and reviewable setup suggestions.

**Plans:** 4/4 plans complete

Plans:

- [ ] TBD (run /gsd-plan-phase 4 to break down)

### Phase 5: Implement real voice AI onboarding and replace onboarding mock flow

**Goal:** As a first-time StillHere owner, I want onboarding to be a real voice-guided AI setup flow instead of static mock conversation content, so that my spoken setup details can be transcribed, transformed into reviewable suggestions, confirmed or edited by me, and saved into my owner-scoped legacy plan.
**Mode:** mvp
**UI hint:** yes
**Depends on:** Phase 4
**Requirements:** AI-01, AI-02, SEC-05, SETUP-01
**Success Criteria** (what must be TRUE):

  1. `/onboarding/live` no longer depends on hard-coded transcript, extraction chips, or review rows for the primary onboarding flow.
  2. Agent prompts use the shared TTS/provider boundary from Phase 4, with visible transcript text as fallback and accessibility support.
  3. User speech is captured through the shared STT pipeline and processed by Gemini/Google ADK into structured onboarding suggestions.
  4. Onboarding suggestions become `agent_proposals` with `source="onboarding_transcript"` and require owner confirm, edit-confirm, or ignore before formal setup writes.
  5. Confirmed onboarding suggestions appear in `/onboarding/summary` and later in `/profile/plan` through the existing owner-scoped backend snapshot.
  6. Raw transcripts and sensitive spoken payloads are not persisted in Journal entries, memory chunks, vector indexes, proposals, or audit logs.
  7. The UI keeps the current StillHere onboarding visual style while replacing mock state with real loading, recording, processing, error, review, and saved states.

**Phase 4 dependency:** Phase 5 must consume the shared Google-first STT/TTS provider contract and agent extraction/review infrastructure established in Phase 4. It should not build a separate onboarding-only voice or LLM stack.

**Owner review boundary:** Elderly owners interact only with simple confirmation sheets/cards. MongoDB MCP remains developer/reviewer evidence infrastructure and is not exposed as an owner workflow.

**Plans:** 5 plans

Plans:

**Wave 0**

- [ ] 05-01-PLAN.md — Wave 0 contracts + failing-test scaffolds (persona type, streaming Protocol + fake, the four Critical gates)

**Wave 1** *(blocked on Wave 0)*

- [ ] 05-02-PLAN.md — Persona proposal slice: review write to singleton profile_settings + review-gate/early-exit gates
- [ ] 05-03-PLAN.md — Streaming STT provider + onboarding_ai extraction + orchestrator with SEC-05 echo guard

**Wave 2** *(blocked on Wave 1)*

- [ ] 05-04-PLAN.md — WebSocket onboarding route (auth + owner isolation + bridge) + TTS cache route

**Wave 3** *(blocked on Wave 2)*

- [ ] 05-05-PLAN.md — Real /onboarding/live (streaming + non-blocking TTS + proposal review) + Cloud Run WS config + human verify

### Phase 6: Journal validation UX redesign and processing latency

**Goal:** As a StillHere owner reviewing a journal draft, I want the agent to validate the people, assets, and routines it detected against my existing records and surface only genuinely new or ambiguous ones in a gentle, non-blocking review panel, so that I can save my entry without hunting for hidden controls, optionally enrich an item by tapping it, and not wait an unreasonable time after I stop recording.
**Mode:** mvp
**UI hint:** yes
**Depends on:** Phase 4 (independent of Phase 5 — may execute before or after it)
**Requirements:** JNL6-LATENCY, JNL6-RESOLVE, JNL6-PII, JNL6-SAVE, JNL6-STAGE, JNL6-PANEL (phase-local tags derived from success criteria)
**Success Criteria** (what must be TRUE):

  1. Saving a journal entry is never blocked by unreviewed suggestions; the draft saves whenever it is ready (the old "resolve all suggestions before Save" gate is removed).
  2. The journal AI receives the owner's existing contacts/assets/routines as context and tags each detected entity as `match` (with the existing record id), `new`, or `ambiguous` (with candidate ids); confident matches link silently with no prompt.
  3. Detected entities remain clickable highlights that open an optional per-entity detail panel for enrichment (e.g. adding a street address to a detected home); tapping is never required to save.
  4. A dismissible review panel auto-appears only when at least one `new` or `ambiguous` item exists — opening directly to the item's detail when there is one, or an onboarding-style list when there are several — and Save remains available beneath it.
  5. Add / update / ignore decisions stage client-side and commit atomically when the entry is saved; Retake/cancel discards them with no orphaned records. An "update existing record" proposal kind exists so enrichment of a matched contact/asset/routine is supported.
  6. No sensitive payloads (access details, account numbers, recovery instructions, seed phrases) are sent to the model as owner context; only identifying fields (names, relationships, asset titles/types/locations, routine titles) are included.
  7. Post-stop processing latency is reduced and instrumented: the temp-audio GCS upload is off the STT critical path for the synchronous path, and logs record the STT path actually taken (sync vs batch fallback) alongside per-stage elapsed milliseconds (gcs_upload, stt, gemini_draft).

**Locked design decisions (from 2026-06-09 discussion — treat as fixed):**

- Entity resolution is **Gemini-driven**: feed the owner's existing contacts/assets/routines into the journal AI (today it gets empty `owner_context={}`) and let the model classify each detected entity as new/match/ambiguous. Replaces the idea of reusing `agent.py`'s deterministic `_find_matching_contact` as the primary matcher.
- Enrichment of an existing match is **staged as a pending update-proposal**, not an immediate live patch.
- Confirmed additions/updates **commit atomically at journal Save**, not at panel-confirm time (reworks today's immediate-apply `reviewAgentProposal` semantics).
- **Scope:** contacts + assets + routines.
- **Latency is folded into this phase** (not a separate task).

**Riskiest area:** the save-flow rearchitecture — moving from immediate-apply proposals to staged-decisions-committed-at-Save, plus the new update-existing proposal kind. Plan should sequence this with failing-test scaffolds first.

**Plans:** 5/5 plans executed

Plans:

**Wave 0**

- [x] 06-00-PLAN.md — Preflight shims: optional artifact_id on upload_temp_audio, owner_context kwarg on all fake processors, 409 gate test rewritten as strict xfail

**Wave 1** *(blocked on Wave 0)*

- [x] 06-01-PLAN.md — STT path instrumentation + temp-audio GCS upload off the sync STT critical path (pre-computed gcs_uri)

**Wave 2** *(blocked on Wave 0 + Wave 1)*

- [x] 06-02-PLAN.md — Gemini-driven resolution: identifying-fields-only owner context + new/match/ambiguous tags through to the frontend type

**Wave 3** *(blocked on Wave 0 + Wave 2)*

- [x] 06-03-PLAN.md — Remove the 409 save gate; staged add/update/ignore decisions committed atomically at Save (update-existing kind)

**Wave 4** *(blocked on Wave 2 + Wave 3)*

- [x] 06-04-PLAN.md — Save always enabled, auto review panel for new/ambiguous, per-entity detail panel + candidate picker, decisions staged to save payload

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6 (Phase 6 depends only on Phase 4 and may run before or after Phase 5)

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. UI Foundation and Product Shell | 3/3 | Complete   | 2026-06-06 |
| 2. Authenticated Account Isolation and Clean User Data | 3/3 | Complete   | 2026-06-07 |
| 3. MongoDB MCP Agent Memory and Audit Evidence Chain | 3/3 | Complete   | 2026-06-07 |
| 4. Implement real Journal system and replace mock Journal placeholders | 4/4 | Complete    | 2026-06-08 |
| 5. Implement real voice AI onboarding and replace onboarding mock flow | 0/5 | Planned    |  |
| 6. Journal validation UX redesign and processing latency | 5/5 | Complete | 2026-06-09 |
| 06.1. UI polish — tab flicker fix, Profile page refactor, language normalization, and full UI audit | 5/5 | Complete | 2026-06-10 |
| 7. Demo-ready admin multi-agent visualization | 0/7 | Planned | |

## Backlog

Backlog items are tracked separately and may be promoted with `$gsd-review-backlog`.

_No active backlog items. (Phase 999.1 was promoted to Phase 06.1 on 2026-06-09.)_

### Phase 03.1: Frontend/backend interface synchronization and readiness contract alignment (INSERTED)

**Goal:** Align the frontend with the current backend field contract, use backend readiness as source of truth, split profile plan editing into module pages, wire settings/secret fields, and document/test the final interface mapping.
**Requirements**: TBD
**Depends on:** Phase 3
**Status:** Needs Review (manual real Firebase UAT pending after 03.1-06)
**Plans:** 6/6 plans complete

Plans:

- [x] 03.1-01: Contract baseline and frontend mapping metadata
- [x] 03.1-02: Backend readiness integration
- [x] 03.1-03: Dedicated profile plan module pages
- [x] 03.1-04: Settings and unlock phrase field wiring
- [x] 03.1-05: Final documentation, contract tests, and E2E verification
- [x] 03.1-06: UAT gap closure for auth token retest and contact verification UX

### Phase 06.1: UI polish — tab flicker fix, Profile page refactor, language normalization, and full UI audit (INSERTED)

**Goal:** Apply four cross-cutting UI polish passes to the existing Next.js frontend — fix the tab-switch empty-state flash, refactor the Profile page (remove extra consent sections, fold in an activity + check-in history panel), normalize all Chinese characters to English app-wide, and run a 6-pillar UI audit with fixes applied.
**Requirements:** none (promoted backlog item; must_haves derived from the 4 captured items)
**Depends on:** Phase 6
**Status:** Complete (verified 2026-06-10; promoted from backlog 999.1 on 2026-06-09; plans reconciled to the 2026-06-09 origin/main merge `456e166` — see the CONTEXT merge-reconciliation note)
**Plans:** 5/5 plans complete

Captured items:
1. Fix flicker during refresh/switching tabs
2. Refactor Profile page UI (eliminate extra consent sections, fold in new activity sections)
3. Language normalization: replace all Chinese characters with English throughout the entire app
4. Run a full UI audit for the entire project

Plans:

**Wave 1**

- [x] 06.1-01-PLAN.md — Language normalization: LANGUAGES constant, language union type + mergeData shim, delete dead LandingPage `chinese:` fields (admin already English post-merge — verify-only)
- [x] 06.1-02-PLAN.md — Profile refactor: remove 2 consent sections, add Activity panel (new `/api/activity/summary` + lib/activity.ts) with folded-in Connect-Google button + check-in timeline (Profile Google strings already English post-merge)

**Wave 2** *(blocked on 06.1-02 — shares profile/page.tsx)*

- [x] 06.1-03-PLAN.md — Tab-flicker fix: StillHereDataProvider in (main)/layout.tsx (stale-while-revalidate, preserves the merge's activity-ping effect) + Profile AND Journal consume shared context

**Wave 3** *(blocked on 06.1-01/02/03 — audits final state)*

- [x] 06.1-04-PLAN.md — 6-pillar UI audit across all routes → scored UI-REVIEW.md + prioritized by-route fix list

**Wave 4** *(blocked on 06.1-04)*

- [x] 06.1-05-PLAN.md — Apply UI-audit fixes to flagged routes (AppUI/brand baseline) + human-verify checkpoint

### Phase 7: Demo-ready admin multi-agent visualization — realtime liveness state-machine map, live per-agent decision feed from audit_logs, and operator driver controls on /admin for a hackathon demo

**Goal:** As a hackathon operator/judge, I want `/admin` to be a single-user spotlight that shows a live 11-state liveness map, a real per-agent decision feed from `audit_logs`, and operator driver controls, so that I can demonstrate the multi-agent system's real reasoning and side-effects (gentle→firm escalation) live and honestly.
**Requirements:** none mapped (decision-driven: CONTEXT.md D-01..D-13)
**Depends on:** Phase 6
**Status:** Planned (2026-06-10)
**Plans:** 7 plans

Plans:

**Wave 0**

- [x] 07-00-PLAN.md — Failing test stubs + conftest patches (reminder-audit D-12, agent-feed D-04/D-05 contracts)

**Wave 1** *(blocked on Wave 0)*

- [x] 07-01-PLAN.md — D-12 prerequisite: reminder_agent writes masked ReminderAgent audit rows on L2/L3/L4 success
- [x] 07-02-PLAN.md — agent-feed endpoint (D-04/05/06) + real budget-snapshot endpoint (D-13) + demo-seed driver (D-10 clean run)

**Wave 2** *(blocked on Wave 1)*

- [ ] 07-03-PLAN.md — Spotlight shell + user picker (D-08) + useAgentFeed polling hook (D-11) + shared types/prop interfaces + stub components

**Wave 3** *(blocked on Wave 2 — three parallel component plans, distinct files)*

- [ ] 07-04-PLAN.md — StateMachineMap: 11-state pipeline+branches, dim/marked/lit, travelling token (D-01/D-02/D-03)
- [ ] 07-05-PLAN.md — LiveLogFeed + six real-emitter roster chips, inline evidence/reason/confidence, raw agentName (D-04/D-05/D-06/D-07)
- [ ] 07-06-PLAN.md — OperatorControls: four drivers + incremental simulate (D-09/D-10) + force-poll (D-11) + real budget tile (D-13)
