# Phase 05: Implement real voice AI onboarding and replace onboarding mock flow - Context

**Gathered:** 2026-06-08
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 05 replaces the hard-coded `/onboarding/live` conversation (scripted agent
messages, fake extraction chips, and static review rows in `live/page.tsx`) with
a real voice-guided AI onboarding flow. Spoken setup details are captured through
the shared STT pipeline, processed by Gemini/Google ADK into structured
onboarding suggestions, reviewed by the owner (confirm / edit-confirm / ignore),
and saved into the owner-scoped snapshot — reusing Phase 04's shared voice
service, agent extraction, and `agent_proposals` review infrastructure rather
than building any onboarding-only voice or LLM stack.

This phase introduces the first **user-audible TTS** (Phase 04 shipped only the
TTS interface) and the first **continuous/streaming listening** experience
(Phase 04's journal is batch upload→STT). Both are net-new capabilities layered
on the Phase 04 voice boundary.

Out of phase: building a separate voice/LLM stack, persisting raw transcripts,
exposing MCP to owners, voice cloning, and phone/delivery providers.

</domain>

<decisions>
## Implementation Decisions

### Agent Conversation Model
- **D-01:** Use a **scripted stage backbone with optional light AI follow-ups**
  (hybrid). The stage sequence is fixed and predictable; Gemini may insert at
  most a single gentle clarifying follow-up per stage when an answer is thin,
  then the flow advances to the next fixed stage. The agent does not freely
  drive the whole conversation.
- **D-02:** Onboarding covers **full setup**: five stages in order —
  (1) welcome, (2) persona/tone, (3) people, (4) legacy & assets,
  (5) routines, then wrap-up → summary. (Persona is a capture stage here, see
  D-05.)
- **D-03:** **Every stage is skippable and the owner can finish/exit to the app
  at any point.** Whatever was confirmed is saved; un-configured items remain
  empty and surface as missing setup on the dashboard. Matches the mock's
  "skip anything" gentle tone. The owner is never trapped in onboarding.
- **D-04:** **Everything spoken goes through the same extract→review path** —
  there is no special-cased deterministic stage. Each stage's transcript is
  extracted by Gemini into reviewable proposals.
- **D-05:** **Persona/tone is captured by voice + proposal**, exactly like the
  other stages (not a quick tap setting). The owner speaks about how they want
  the agent to sound; Gemini extracts a persona suggestion that the owner
  confirms/edit-confirms. **Implication for research/planning:** Phase 04's
  proposal set covers contacts/assets/routines only — a **persona / profile-fact
  proposal type likely needs to be added**, and confirmation must write the
  snapshot persona field (SETUP-01: first-person avatar vs third-person
  caretaker).

### Spoken Agent Voice (TTS)
- **D-06:** Agent prompts are **synthesized via the shared Phase 04 TTS provider
  boundary and autoplay aloud** as each stage opens, with the **transcript text
  always visible** alongside (criterion 2). Provide mute and replay controls.
- **D-07:** **Audio never blocks the owner.** Text prompt and the ability to
  respond are available immediately; audio plays when/if ready. Any TTS failure,
  latency, or browser autoplay block is handled silently with a fall back to
  text-only — no blocking spinners or "audio loading" gates. Audio is an
  enhancement, never a gate.

### Turn-Taking & Recording
- **D-08:** Use a **continuous open-mic listening session** (not per-turn
  push-to-talk batch recording). This is a deliberate divergence from Phase 04's
  journal stop-to-submit batch model.
- **D-09:** **Pause-based auto-advance** — the agent detects a natural speech
  pause to end the owner's turn and advance, with a **persistent listening
  indicator** and **always-visible Pause/Mute and "Redo my answer" controls** so
  the owner can stop or correct at any moment.
- **D-10:** **Implication for research/planning (headline technical item):**
  continuous listening + pause detection requires **streaming STT and
  voice-activity / turn detection**, which is an *extension* to Phase 04's batch
  `transcribe_gcs_audio` contract. Planning must extend the shared voice service
  with a streaming interface rather than forking an onboarding-only pipeline.
  Raw streamed transcript stays transient (see D-14).

### Review Timing & Save Gate
- **D-11:** **Inline per-stage review sheets.** After each stage, a bottom sheet
  shows that stage's extracted suggestions for confirm / edit-confirm / ignore
  before continuing — wire up the existing `ReviewBottomSheet` mock pattern in
  `live/page.tsx` (the user explicitly called the current mock frontend a good
  reference for this UX).
- **D-12:** **No save gate.** Nothing must be resolved to finish onboarding and
  enter the app (consistent with D-03 "exit anytime"). This intentionally
  differs from Phase 04 journal, which forced resolving all proposals before
  save.
- **D-13:** **Unresolved suggestions persist as pending `agent_proposals`** with
  `source="onboarding_transcript"` and surface on the dashboard ("review
  suggestions" / missing-setup) so the owner can finish them later via the
  existing `/api/agent/proposals` review flow. Nothing the owner spoke is
  discarded.

### Locked carry-forward (not re-discussed — already decided upstream)
- **D-14:** No raw transcript or sensitive spoken payload is persisted in journal
  entries, memory chunks, vector indexes, proposals, or audit logs
  (D-08 from Phase 04, SEC-05, criterion 6). Streamed/transcribed text is
  transient processing input only.
- **D-15:** Onboarding proposals require owner confirm / edit-confirm / ignore
  before any durable setup write (Phase 03 review gates, criterion 4). Confirmed
  suggestions flow to `/onboarding/summary` and `/profile/plan` through the
  existing owner-scoped snapshot contract (criterion 5).
- **D-16:** Keep the current StillHere onboarding visual style; replace mock
  state only with real loading, recording, processing, error, review, and saved
  states (criterion 7). Elderly owners interact only with simple confirmation
  sheets/cards; MCP stays developer/reviewer evidence (owner review boundary).
- **D-17:** Consume the Phase 04 shared Google-first STT/TTS provider contract
  and agent extraction/review infrastructure — no separate onboarding-only voice
  or LLM stack (roadmap Phase 4 dependency).

### Gemini's Discretion
- TTS synthesis caching strategy (pre-generate fixed stage prompts vs synthesize
  AI follow-ups on demand) is an implementation detail for research/planning.
- Specific Google STT/TTS voice/model selection, endpoint/route names, collection
  names, and provider class names — provided locked behavior above is preserved
  and existing FastAPI/Next.js patterns are matched.
- Exact pause-detection thresholds and the streaming transport mechanism.
- Fate of the other static onboarding pages (`/onboarding/legacy`, `/property`,
  `/review`, `/final-review`, `/success`), whether onboarding is forced vs
  optional for new users, mid-conversation STT/Gemini error-retry UX, and
  resuming an interrupted onboarding were raised but left to planning — the user
  chose to proceed to context after the four core areas.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project, Roadmap, and Requirements
- `.planning/ROADMAP.md` — Phase 05 goal, success criteria 1-7, Phase 4 dependency note, and owner review boundary.
- `.planning/PROJECT.md` — project value, Google Cloud/MongoDB/ADK stack constraints, and locked decisions for owner review, real voice, and shared STT/TTS abstraction.
- `.planning/REQUIREMENTS.md` — AI-01/AI-02 (real voice onboarding), AI-03–AI-06 (extraction/review), SEC-05 (redaction boundary), SETUP-01 (persona), DATA-04 (GCS artifacts).
- `.planning/STATE.md` — current project state and Phase 04/05 readiness notes.

### Prior Phase Context (most relevant: Phase 04 is the infrastructure source)
- `.planning/phases/04-implement-real-journal-system-and-replace-mock-journal-place/04-CONTEXT.md` — shared voice service abstraction, STT/TTS boundary, Gemini extraction, agent_proposals reuse, no-raw-transcript retention, and proposal-backed review pattern that Phase 05 extends.
- `.planning/phases/03-mongodb-mcp-agent-memory-and-audit-evidence-chain/03-CONTEXT.md` — redacted memory/proposals, owner review gates, MCP-as-reviewer-evidence boundary.
- `.planning/phases/03.1-frontend-backend-interface-synchronization-and-readiness-con/03.1-CONTEXT.md` — backend field contract, snapshot/readiness source of truth, profile plan module pages.
- `.planning/phases/02-real-account-isolation-and-clean-user-data/02-CONTEXT.md` — Firebase-token owner scoping and blank real-user state.

### Product and Interface Docs
- `Documents/USER_FLOW.md` — immersive voice onboarding intent, AI reformatting, extraction, and review behavior.
- `Documents/UI_SPEC.md` — current onboarding/live UI, visual language, and known gap that voice flows are simulated.
- `Documents/BACKEND_API.md` — snapshot save contract, proposal endpoints, `Routine` fields, and sensitive-field caveats.
- `Documents/SITE_MAP.md` — route-level map for `/onboarding/live`, `/onboarding/summary`, and `/profile/plan`.

### Provider Docs (Google-first voice)
- `https://docs.cloud.google.com/speech-to-text/v2/docs/reference/rest` — Google Cloud Speech-to-Text v2; check streaming/`StreamingRecognize` support for continuous listening (D-08/D-10).
- `https://ai.google.dev/gemini-api/docs/audio` — Gemini audio capability reference for semantic extraction.
- `https://docs.cloud.google.com/text-to-speech/docs/` — Google Cloud Text-to-Speech for the user-audible agent voice (D-06).

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `backend/app/services/voice/` — shared voice abstraction from Phase 04: `types.py` (`SpeechToTextProvider`/`TextToSpeechProvider` Protocols, `TranscriptionRequest/Result`, `SynthesisRequest`/`SynthesizedAudio`), `google_stt.py`, `google_tts.py`, `fakes.py`. Phase 05 reuses TTS for real audio (D-06) and must add a **streaming STT** path (D-10) alongside the existing batch `transcribe_gcs_audio`.
- `backend/app/services/agent_extraction.py` — Gemini/deterministic extraction with redaction assertions. Extend for onboarding-transcript extraction producing structured suggestions (and a persona/profile-fact suggestion type, D-05).
- `backend/app/services/agent_proposals.py` — proposal persistence + review flow; reuse for `source="onboarding_transcript"` proposals and the confirm/edit-confirm/ignore writes (D-11, D-13, D-15).
- `backend/app/api/routes.py` — existing journal/proposal endpoints (`/api/journal/entries/process`, `/api/agent/proposals`, `/api/agent/proposals/{id}/review`, `PUT /api/onboarding/snapshot`, `GET /api/me/bootstrap`) are the pattern for new onboarding voice/processing/review routes.
- `frontend/src/app/onboarding/live/page.tsx` — the mock onboarding surface the user named as the **reference UX**: conversation thread, listening dock, extraction chips, and the `ReviewBottomSheet` per-stage review pattern (D-11). Replace scripted `buildMessages()`/static rows with real streaming, TTS, and proposal-backed review.
- `frontend/src/app/onboarding/summary/page.tsx` — post-conversation summary surface confirmed suggestions flow into (criterion 5).
- `frontend/src/lib/stillhere-data.ts` — `apiRequest` helper attaching `Authorization: Bearer <firebase_id_token>` + snapshot helpers; reuse for new onboarding voice/proposal client calls.

### Established Patterns
- Protected owner APIs use `ActorContext` via `require_owner_actor`; all onboarding voice/processing/review routes must follow it.
- API models use Pydantic v2 (`extra="ignore"`) with explicit response models in `backend/app/models/stillhere.py`.
- Sensitive agent paths prefer redacted summaries, owner-private proposals, and state-only audit payloads.
- Frontend uses `NEXT_PUBLIC_API_BASE_URL` and browser `sessionStorage` token lookup.

### Integration Points
- Add a streaming STT interface to `backend/app/services/voice/` and wire the onboarding live flow to it (continuous mic, pause/turn detection).
- Add onboarding processing/proposal routes under `backend/app/api/routes.py` (or a split module).
- Persona confirmation writes the snapshot persona field; routine/contact/asset confirmations reuse the Phase 04 snapshot/proposal write paths.
- Dashboard must surface pending `onboarding_transcript` proposals as review/missing-setup (D-13).

</code_context>

<specifics>
## Specific Ideas

- The existing mock onboarding frontend (`/onboarding/live` and related pages) is explicitly a **good reference** to preserve — keep its visual style and the per-stage `ReviewBottomSheet` interaction, swapping mock state for real behavior.
- Onboarding should feel gentle and unhurried: continuous listening with pause-based advance, always-visible Pause/Redo, and audio that never makes the owner wait.
- The owner is never trapped — finish anytime, and spoken-but-unreviewed suggestions are never lost (they wait as pending proposals on the dashboard).
- Consistency principle the user emphasized: everything the owner says (persona included) goes through the same extract→review path rather than special-casing any stage.

</specifics>

<deferred>
## Deferred Ideas

- Tap-only persona setting (user chose voice+proposal instead) — could be reconsidered if voice persona extraction proves unreliable.
- Continuous-session technical fallbacks (e.g., per-turn push-to-talk batch mode) if streaming STT proves infeasible — research should confirm streaming support before committing.
- Pre-generating/caching TTS for fixed prompts — optimization, not required for v1.
- Forcing onboarding for new users, mid-conversation error-retry UX detail, resuming interrupted onboarding, and the fate of the other static onboarding pages — raised but left for planning; revisit if they become blocking.
- Phone-call / delivery providers (NOTF-03, DELIV-*) — separate future phase, out of Phase 05 scope.

</deferred>

---

*Phase: 05-implement-real-voice-ai-onboarding-and-replace-onboarding-mo*
*Context gathered: 2026-06-08*
