# Phase 05: Implement real voice AI onboarding and replace onboarding mock flow - Research

**Researched:** 2026-06-08
**Domain:** Real-time voice AI (streaming STT + autoplay TTS) layered on an existing Google ADK / Gemini extraction + proposal-review pipeline (FastAPI / Cloud Run + Next.js)
**Confidence:** HIGH (codebase + provider docs verified); MEDIUM on a few streaming-transport and ADK-API details flagged inline

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Scripted stage backbone with optional light AI follow-ups (hybrid). Fixed, predictable stage sequence; Gemini may insert at most ONE gentle clarifying follow-up per stage when an answer is thin, then advance. The agent does not freely drive the conversation.
- **D-02:** Full setup — five stages in order: (1) welcome, (2) persona/tone, (3) people, (4) legacy & assets, (5) routines → wrap-up → summary.
- **D-03:** Every stage is skippable; owner can finish/exit to the app at any point. Whatever was confirmed is saved; unconfigured items stay empty and surface as missing setup on the dashboard. Never trapped.
- **D-04:** Everything spoken goes through the same extract→review path — no special-cased deterministic stage.
- **D-05:** Persona/tone is captured by voice + proposal exactly like other stages (not a quick-tap setting). A **persona / profile-fact proposal type likely needs adding**; confirmation must write the snapshot persona field (SETUP-01: first-person avatar vs third-person caretaker).
- **D-06:** Agent prompts synthesized via the shared Phase 04 TTS provider boundary and autoplay aloud as each stage opens, with transcript text always visible. Provide mute + replay controls.
- **D-07:** Audio never blocks the owner. Text prompt + ability to respond available immediately; audio plays when/if ready. Any TTS failure/latency/autoplay block handled silently → text-only fallback. Audio is an enhancement, never a gate.
- **D-08:** Continuous open-mic listening session (NOT per-turn push-to-talk batch). Deliberate divergence from Phase 04 journal.
- **D-09:** Pause-based auto-advance — detect natural speech pause to end the turn and advance; persistent listening indicator; always-visible Pause/Mute and "Redo my answer" controls.
- **D-10:** (Headline) Continuous listening + pause detection requires **streaming STT + voice-activity/turn detection** — an *extension* to Phase 04's batch `transcribe_gcs_audio`. Extend the shared voice service; do NOT fork an onboarding-only pipeline. Raw streamed transcript stays transient.
- **D-11:** Inline per-stage review sheets — after each stage a bottom sheet shows that stage's extracted suggestions for confirm / edit-confirm / ignore before continuing. Reuse the existing `ReviewBottomSheet` pattern in `live/page.tsx`.
- **D-12:** No save gate. Nothing must be resolved to finish onboarding (consistent with D-03). Intentionally differs from Phase 04 journal which forced resolving all proposals.
- **D-13:** Unresolved suggestions persist as pending `agent_proposals` with `source="onboarding_transcript"` and surface on the dashboard (review/missing-setup) for later resolution via the existing `/api/agent/proposals` flow. Nothing spoken is discarded.
- **D-14:** No raw transcript or sensitive spoken payload persisted in journal entries, memory chunks, vector indexes, proposals, or audit logs (SEC-05, criterion 6). Streamed/transcribed text is transient processing input only.
- **D-15:** Onboarding proposals require owner confirm/edit-confirm/ignore before any durable setup write. Confirmed suggestions flow to `/onboarding/summary` and `/profile/plan` through the existing owner-scoped snapshot.
- **D-16:** Keep current StillHere onboarding visual style; replace mock state only with real loading, recording, processing, error, review, saved states. Elderly owners interact only with simple confirmation sheets/cards; MCP stays developer/reviewer evidence.
- **D-17:** Consume Phase 04 shared Google-first STT/TTS provider contract and agent extraction/review infrastructure — no separate onboarding-only voice or LLM stack.

### Gemini's Discretion
- TTS synthesis caching strategy (pre-generate fixed stage prompts vs synthesize AI follow-ups on demand).
- Specific Google STT/TTS voice/model selection, endpoint/route names, collection names, provider class names — provided locked behavior preserved and existing FastAPI/Next.js patterns matched.
- Exact pause-detection thresholds and the streaming transport mechanism.
- Fate of the other static onboarding pages (`/onboarding/legacy`, `/property`, `/review`, `/final-review`, `/success`), whether onboarding is forced vs optional for new users, mid-conversation STT/Gemini error-retry UX, resuming an interrupted onboarding — left to planning.

### Deferred Ideas (OUT OF SCOPE)
- Tap-only persona setting (voice+proposal chosen instead).
- Per-turn push-to-talk batch fallback — only if streaming STT proves infeasible (research below: streaming IS feasible; fallback kept as documented contingency).
- Pre-generating/caching TTS for fixed prompts — optimization, not required for v1.
- Forcing onboarding, mid-conversation error-retry UX detail, resuming interrupted onboarding, fate of other static onboarding pages — left for planning.
- Phone-call / delivery providers (NOTF-03, DELIV-*) — separate future phase.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| AI-01 / AI-02 | Real voice onboarding (capture spoken setup, transform into reviewable suggestions) | Streaming STT extension (§Architecture Pattern 1) + reuse of Phase 04 Gemini/ADK extraction (§Architecture Pattern 3) |
| AI-03–AI-06 | Extraction → reviewable proposals → confirm/edit/ignore → durable write | Reuse `agent_proposals.persist_agent_proposals` + `review_agent_proposal` with `source="onboarding_transcript"` (§Don't Hand-Roll, §Pattern 4). **Gap:** persona proposal type must be added (§Pattern 5) |
| SEC-05 / D-14 | No raw transcript / sensitive payload persisted anywhere | Mirror Phase 04 `journal_processing` redaction discipline: transient transcript, `rawTranscriptStored=False`, raw-echo similarity check, `include_contents="none"` (§Pattern 3, §Pitfall 4, §Security Domain) |
| SETUP-01 | Persona: first-person avatar vs third-person caretaker | Maps to `ProfileSettings.agentPersonaMode` Literal["first","third"] in `profile_settings` collection — persona proposal must write THIS field, not contacts/assets/routines (§Pattern 5, §Don't Hand-Roll) |
| DATA-04 | GCS artifacts owner-scoped + cleanup | Streaming onboarding does NOT need durable audio (no GCS upload); transient only. Reuse Phase 04 `reset_owner_data` cascade unchanged (§Runtime State Inventory) |
</phase_requirements>

## Summary

Phase 05 is **integration-heavy, not greenfield**. Nearly every backend capability already exists in the Phase 04 voice/extraction/proposal stack; Phase 05 layers two net-new runtime capabilities on top: (1) **streaming STT with pause/turn detection** for a continuous open-mic session, and (2) **first user-audible TTS autoplay**. Both must extend the shared `backend/app/services/voice/` boundary rather than fork. The extraction and review machinery (`agent_extraction` / `journal_ai`, `agent_proposals.py`, the snapshot/`/profile/plan` write path) is reusable almost verbatim — with one real schema gap: **the proposal system today only supports `asset`/`contact`/`routine` and writes only to those three collections. The locked persona-by-voice decision (D-05/SETUP-01) requires adding a `persona` proposal type whose confirmation writes `ProfileSettings.agentPersonaMode` in the separate `profile_settings` collection.**

The streaming question is fully resolved: **Google Cloud Speech-to-Text v2 `StreamingRecognize` is viable and is the right tool.** It supports interim results and built-in endpointing/voice-activity detection (`single_utterance` + `voice_activity_timeout`) so pause detection can run server-side at Google's endpoint rather than being hand-rolled. The hard constraint is a **5-minute maximum per stream** (409 error past that) — fine for per-stage turns but requires stream recycling if a single stage runs long. Transport: Cloud Run **does support WebSockets** (up to a 60-minute request timeout with session affinity), so a per-stage WebSocket bridging browser `MediaRecorder` Opus chunks → an `asyncio.Queue` → Google's async `StreamingRecognize` generator is the cleanest fit and matches the async-first FastAPI patterns already in the codebase. The documented push-to-talk batch fallback (reuse Phase 04 `transcribe_gcs_audio` per turn) remains available but is NOT needed.

**Primary recommendation:** Add a parallel `StreamingSpeechToTextProvider` Protocol (do NOT bolt a streaming method onto the existing batch Protocol), build a per-stage WebSocket route that uses Google STT v2 server-side endpointing for VAD, reuse the existing ADK/Gemini extraction pattern (`run_async` async-iterator + `output_schema` + `include_contents="none"`) for per-stage proposal extraction, extend the proposal type system with `persona`, and pre-synthesize the 5 fixed stage-opener TTS clips in-memory at startup with on-demand synthesis for AI follow-ups. Treat **no-raw-transcript** and **no-pre-review-write** as the two hardest gates and verify them with automated tests mirroring Phase 04's `validate_journal_processing_result` echo check.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Mic capture + Opus chunking | Browser (MediaRecorder) | — | Identical to Phase 04 journal recorder; only difference is continuous streaming vs stop-to-submit |
| Audio transport to backend | Browser ↔ FastAPI (WebSocket) | — | Streaming requires a persistent bidirectional channel; Cloud Run supports WS |
| Streaming transcription + VAD/endpointing | Google STT v2 (`StreamingRecognize`) | API/Backend (stream lifecycle) | Server-side endpointing is more reliable than client-side silence heuristics; keeps the transcript transient on the backend (SEC-05) |
| Turn-end decision (pause → advance) | Google STT endpointing (primary) | Backend timeout guard | Google emits `END_OF_SINGLE_UTTERANCE` / speech-event signals; backend enforces a max-turn cap and the 5-min stream recycle |
| Per-stage proposal extraction | API/Backend (ADK + Gemini) | — | Reuse Phase 04 extraction agent pattern; bounded per-stage transcript |
| Persona/contact/asset/routine proposal persistence | Database (MongoDB `agent_proposals`) | API/Backend | Reuse `agent_proposals.persist_agent_proposals` |
| Review gate (confirm/edit/ignore) + durable write | API/Backend (`review_agent_proposal`) | Database (`contacts`/`assets`/`routines`/**`profile_settings`**) | Reuse review path; EXTEND write target for persona |
| TTS synthesis | API/Backend (Google TTS) | CDN/static (cached clip delivery) | Pre-synthesize fixed prompts; serve as cached audio bytes; never block UI |
| TTS autoplay + mute/replay | Browser (`HTMLAudioElement`) | — | Audio is a browser-tier enhancement, decoupled from text render (D-07) |
| Owner scoping / auth | API/Backend (`require_owner_actor`) | — | Every onboarding route reuses `ActorContext`; WS must authenticate the Firebase token at connect |

## Standard Stack

All core dependencies are **already present** in `backend/requirements.txt` [VERIFIED: backend/requirements.txt]. Phase 05 adds NO new core runtime packages — it activates streaming/TTS paths in libraries already installed.

### Core (already installed — verify, do not reinstall)
| Library | Installed Range | Latest | Purpose | Why Standard |
|---------|-----------------|--------|---------|--------------|
| `google-cloud-speech` | `>=2.40.0,<3.0.0` | 2.40.0 | STT v2 batch (Phase 04) + **`StreamingRecognize`** (Phase 05) | Same client lib already in use; v2 `SpeechAsyncClient.streaming_recognize` is the streaming entry point [VERIFIED: PyPI] [CITED: docs.cloud.google.com/speech-to-text/docs/reference/rpc/google.cloud.speech.v2] |
| `google-cloud-texttospeech` | `>=2.36.0,<3.0.0` | 2.36.0 | TTS synthesis (Phase 04 interface; Phase 05 activates audible output) | Already wired in `google_tts.py` [VERIFIED: PyPI / backend/app/services/voice/google_tts.py] |
| `google-adk` | `>=2.2.0,<3.0.0` | 2.2.0 | Agent runner for per-stage extraction | Project constraint; Phase 04 `journal_ai/adk_processor.py` is the working reference [VERIFIED: PyPI / codebase] |
| `google-genai` | `>=2.8.0,<3.0.0` | 2.8.0 | Gemini SDK + `types.Content`/`GenerateContentConfig` used by ADK | Already imported in `adk_processor.py` [VERIFIED: PyPI / codebase] |
| `pydantic` | `>=2.8.0,<3.0.0` | — | Structured extraction schemas + API models | Existing convention (`extra="ignore"` / `extra="forbid"` for AI output) [VERIFIED: codebase] |
| `python-multipart` | `>=0.0.20,<1.0.0` | — | Multipart audio (batch fallback path) | Already present [VERIFIED: requirements.txt] |
| `fastapi` / `uvicorn[standard]` | `>=0.115.0` / `>=0.30.0` | — | WebSocket route support (`uvicorn[standard]` includes `websockets`) | `uvicorn[standard]` already pulls the WS stack [VERIFIED: requirements.txt] |

### Supporting (eval / monitoring — per AI-SPEC §5; NEW dev/test deps, NOT runtime)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `arize-phoenix` | 17.2.0 | ADK OpenTelemetry trace visualization for per-stage extraction | If Phase 03/04 monitoring is actually wired; otherwise defer (see Open Questions) [VERIFIED: PyPI, slopcheck OK] |
| `jiwer` | 4.0.0 | Automated STT word-error-rate measurement in evals | Validation Architecture §STT WER dimension [VERIFIED: PyPI, slopcheck OK] |
| `promptfoo` | 0.121.15 (npm) | CLI prompt-regression for extraction quality in CI | Optional CI eval; pytest-based extraction tests are the minimum bar [VERIFIED: npm registry] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Google STT v2 `StreamingRecognize` | Browser Web Speech API | Zero backend cost, but inconsistent across browsers, no server-side transcript control (raw text would live client-side), and breaks the shared-provider boundary (D-17). Phase 04 explicitly deferred this. |
| Server-side Google endpointing (VAD) | Client-side silence detection (Web Audio `AnalyserNode` RMS threshold) | Client VAD is simpler to demo but less reliable for elderly slow/halting speech (premature cut-off — a flagged domain failure). Google endpointing is the recommendation; client RMS can be a UI-only "listening" animation driver. |
| WebSocket transport | Chunked HTTP streaming / gRPC-Web proxy | WS is natively supported on Cloud Run and FastAPI; chunked HTTP can't easily carry bidirectional interim results; gRPC-Web adds a proxy layer. WS wins. |
| `gemini-2.0-flash` extraction | Gemini multimodal audio (skip STT) | Gemini-audio could extract directly from audio, but loses the explicit transcript→redaction checkpoint and diverges from the Phase 04 STT-then-Gemini split. Keep STT separate. [ASSUMED — model name carry-over from AI-SPEC; use whatever `journal_ai_model` setting resolves to] |

**Installation:** No new core install. For evals/dev only:
```bash
pip install jiwer arize-phoenix          # eval/monitoring (dev)
npm install -g promptfoo                  # optional CI eval
```

**Version verification:** All packages confirmed on the correct registry on 2026-06-08 (commands and outputs in research session). The four Google libs are already pinned in `backend/requirements.txt` — **do not change pins** unless a streaming API needs a newer minor; `google-cloud-speech 2.40.0` already supports v2 streaming.

## Package Legitimacy Audit

| Package | Registry | Age | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-------------|-----------|-------------|
| google-cloud-speech | PyPI | mature (2.x, many releases) | github.com/googleapis/google-cloud-python | not re-run (already installed) | Approved — first-party Google |
| google-cloud-texttospeech | PyPI | mature | github.com/googleapis/google-cloud-python | not re-run | Approved — first-party Google |
| google-adk | PyPI | mature (2.2.0) | github.com/google/adk-python | not re-run | Approved — first-party Google |
| google-genai | PyPI | mature (2.8.0) | github.com/googleapis/python-genai | not re-run | Approved — first-party Google |
| jiwer | PyPI | mature (4.0.0) | (none linked) | [OK] | Approved (no source repo linked — verified via slopcheck OK + known WER tool) |
| arize-phoenix | PyPI | mature (17.2.0) | github.com/Arize-ai/phoenix | [OK] | Approved |
| promptfoo | npm | mature (0.121.x) | github.com/promptfoo/promptfoo | not run (npm) | Approved — verified via `npm view` |

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none. (`jiwer` has no linked source repo — slopcheck noted this but rated [OK]; it is a well-known established WER library, low risk.)

## Architecture Patterns

### System Architecture Diagram

```
                         BROWSER (Next.js /onboarding/live)
  ┌──────────────────────────────────────────────────────────────────────┐
  │  Stage opens                                                          │
  │   ├─ render text prompt + Pause/Mute/Redo controls  (IMMEDIATE)       │
  │   ├─ <audio> autoplay cached TTS clip  (best-effort, never blocks) ───┼──► GET /api/onboarding/tts/{stageId}  (cached bytes)
  │   └─ MediaRecorder(audio/webm;opus) ── 100-250ms chunks ──┐           │
  └───────────────────────────────────────────────────────────┼──────────┘
                                                               │ WebSocket (Firebase-auth at connect)
                                                               ▼
                         FASTAPI / Cloud Run (require_owner_actor)
  ┌──────────────────────────────────────────────────────────────────────┐
  │  WS /api/onboarding/voice/stream?stage=people                         │
  │   ├─ producer task: WS recv → asyncio.Queue (audio chunks)            │
  │   ├─ consumer task: Queue → Google STT v2 StreamingRecognize ─────────┼──► Google Cloud STT v2
  │   │      • interim results stream back over WS (live caption)         │    (server-side endpointing /
  │   │      • END_OF_SINGLE_UTTERANCE / pause → turn end                 │     voice_activity_timeout)
  │   │      • 5-min cap → transparent stream recycle                     │
  │   └─ on turn end: transient_transcript (IN MEMORY ONLY) ──────────┐   │
  │                                                                   ▼   │
  │  Per-stage extraction (ADK Runner.run_async, include_contents=none)──┼──► Gemini (gemini-flash)
  │   • output_schema = OnboardingProposalSet (Pydantic)                  │
  │   • raw-echo similarity guard (reject if transcript leaks)            │
  │   • clear InMemorySession after extraction                            │
  │        │                                                              │
  │        ▼                                                              │
  │  agent_proposals.persist_agent_proposals(source="onboarding_transcript")──► MongoDB agent_proposals
  └──────────────────────────────────────────────────────────────────────┘
                                                               │
        ReviewBottomSheet (confirm / edit-confirm / ignore)    │
            POST /api/agent/proposals/{id}/review ─────────────┘
                 │ confirm → review_agent_proposal()
                 ▼
   contacts / assets / routines  (existing)   +   profile_settings.agentPersonaMode  (NEW write target)
                 │
                 ▼
   /onboarding/summary  →  /profile/plan  (existing owner-scoped snapshot)
```

### Recommended Project Structure (extends Phase 04 — additions marked NEW)
```
backend/app/
├── services/
│   ├── voice/
│   │   ├── types.py              # ADD: StreamingSpeechToTextProvider Protocol, StreamingChunk/StreamingResult types
│   │   ├── google_stt.py         # batch (Phase 04) unchanged
│   │   ├── google_stt_streaming.py   # NEW: GoogleStreamingSpeechToTextProvider (StreamingRecognize)
│   │   ├── google_tts.py         # unchanged interface; Phase 05 ADDS prompt-cache helper
│   │   ├── tts_cache.py          # NEW: pre-synthesize fixed stage prompts at startup
│   │   └── fakes.py              # ADD: FakeStreamingSpeechToTextProvider for tests
│   ├── onboarding_ai/            # NEW (mirror journal_ai/ structure)
│   │   ├── adk_processor.py      # OnboardingAiProcessor — copy journal_ai pattern
│   │   ├── prompts.py            # per-stage extraction instructions + few-shot
│   │   └── schemas.py            # OnboardingProcessingResult, PersonaProposalDraft, etc.
│   ├── onboarding_processing.py  # NEW: orchestrates stream→extract→persist (mirror journal_processing.py)
│   └── agent_proposals.py        # EXTEND: persona type → profile_settings write target
├── api/
│   └── routes_onboarding.py      # NEW: WS stream route + TTS route + (reuse) review route
└── models/
    └── stillhere.py              # EXTEND: ProposalType += "persona"; ProposalPayload += persona field
```

### Pattern 1: Streaming STT as a PARALLEL provider Protocol (not a method on the batch Protocol)
**What:** Add a separate `StreamingSpeechToTextProvider` Protocol alongside the existing batch one. Do not widen `SpeechToTextProvider`.
**When to use:** Always for D-10. The batch contract (`transcribe_gcs_audio(request) -> TranscriptionResult`) is request/response over a GCS URI; streaming is an async generator of partial results over a live byte stream — a fundamentally different shape. Forcing both onto one Protocol pollutes the batch contract and every existing fake/implementer.
**Why this preserves the shared boundary (satisfies D-10/D-17):** both Protocols live in `voice/types.py`, both have `google_*` implementations and `fakes.py` substitutes, both are owned by the shared voice service. The boundary is the *module*, not a single class.
```python
# backend/app/services/voice/types.py  (ADD — illustrative, names are Gemini's discretion)
from collections.abc import AsyncIterator

@dataclass(frozen=True)
class StreamingConfig:
    language_codes: list[str]
    model: str
    enable_interim_results: bool = True
    # server-side endpointing for VAD/pause detection (Google STT v2)
    speech_start_timeout_s: float = 10.0
    speech_end_timeout_s: float = 1.2   # pause threshold — tune for elderly speech (Pitfall 2)

@dataclass(frozen=True)
class StreamingTranscriptEvent:
    text: str
    is_final: bool
    is_turn_end: bool            # set when Google emits END_OF_SINGLE_UTTERANCE / endpoint
    provider: str
    model: str

class StreamingSpeechToTextProvider(Protocol):
    provider_name: str
    model: str
    def stream(
        self, audio_chunks: AsyncIterator[bytes], config: StreamingConfig
    ) -> AsyncIterator[StreamingTranscriptEvent]: ...
```
**Source pattern:** Google STT v2 `SpeechAsyncClient.streaming_recognize` consumes an async iterator of `StreamingRecognizeRequest` (first request = config, subsequent = audio) and yields `StreamingRecognizeResponse` with `results[].is_final` and speech-event signals. [CITED: docs.cloud.google.com/speech-to-text/docs/reference/rpc/google.cloud.speech.v2]

### Pattern 2: WebSocket bridge with two concurrent asyncio tasks
**What:** Per-stage WebSocket endpoint. A producer task reads browser audio chunks into an `asyncio.Queue`; a consumer task feeds the queue into the Google streaming generator and pushes interim/turn-end events back over the WS.
**When to use:** The transport for D-08 continuous listening on Cloud Run.
```python
# backend/app/api/routes_onboarding.py  (illustrative)
@router.websocket("/api/onboarding/voice/stream")
async def onboarding_voice_stream(ws: WebSocket):
    actor = await authenticate_ws_owner(ws)        # validate Firebase token from first WS message/query
    await ws.accept()
    stage = ws.query_params["stage"]
    queue: asyncio.Queue[bytes | None] = asyncio.Queue()

    async def producer():
        try:
            while True:
                msg = await ws.receive()
                if msg["type"] == "websocket.disconnect": break
                if (data := msg.get("bytes")) is not None: await queue.put(data)
                elif msg.get("text") == "turn_end": break    # client Pause/Redo
        finally:
            await queue.put(None)                  # sentinel closes the STT stream

    async def chunks() -> AsyncIterator[bytes]:
        while (item := await queue.get()) is not None:
            yield item

    provider = build_streaming_stt_provider()
    transient_text_parts: list[str] = []
    prod = asyncio.create_task(producer())
    async for ev in provider.stream(chunks(), streaming_config_for(stage)):
        if not ev.is_final:
            await ws.send_json({"type": "interim", "text": ev.text})   # transient caption
        else:
            transient_text_parts.append(ev.text)
        if ev.is_turn_end:
            break
    await prod
    transient_transcript = " ".join(transient_text_parts).strip()     # NEVER persisted
    # → hand off to onboarding extraction (Pattern 3); send proposals back over WS or via follow-up POST
```
**Cloud Run constraints to honor:**
- Set the service request timeout high enough to cover a stage (default 5 min; extendable to 60 min). [CITED: docs.cloud.google.com/run/docs/configuring/request-timeout]
- Enable **session affinity** so the WS connection sticks to one instance. [CITED: docs.cloud.google.com/run/docs/triggering/websockets]
- WS clients must handle reconnect on timeout/disconnect. [CITED: docs.cloud.google.com/run/docs/triggering/websockets]

### Pattern 3: Per-stage ADK extraction — copy the WORKING Phase 04 pattern, not the AI-SPEC snippet
**What:** Mirror `backend/app/services/journal_ai/adk_processor.py` exactly: `LlmAgent(output_schema=..., include_contents="none", output_key=...)`, `InMemorySessionService.create_session(...)`, `Runner(app_name=...)`, then iterate `runner.run_async(...)` and read `event.is_final_response()`.
**When to use:** All per-stage extraction.
**Critical correction:** The **AI-SPEC §3 entry-point snippet is illustrative and does NOT match the installed ADK API.** It uses `Runner(app_id=...)`, `EventType.AGENT_RESPONSE`, and `response.events` — none of which match `google-adk 2.2.0` as used in the codebase. **Plan against `journal_ai/adk_processor.py`, the verified working pattern**, not the AI-SPEC code block. [VERIFIED: backend/app/services/journal_ai/adk_processor.py vs 05-AI-SPEC.md §3]
```python
# Mirror of the verified journal_ai pattern (names adapted)
async for event in runner.run_async(
    user_id=owner_id, session_id=processing_id, new_message=message,
    run_config=RunConfig(max_llm_calls=1),       # caps the single follow-up budget too
):
    if event.is_final_response() and event.content and event.content.parts:
        final_text = event.content.parts[0].text
result = OnboardingProcessingResult.model_validate_json(final_text)
```
**SEC-05 discipline to copy:** `include_contents="none"` (no conversation history), state `{"rawTranscriptStored": False}`, and a post-extraction **raw-echo similarity guard** like `validate_journal_processing_result` (rejects output if the normalized transcript appears in the serialized result). Use `StrictAiModel(extra="forbid")` for AI output schemas (per `journal_ai/schemas.py`).

### Pattern 4: Reuse the proposal persistence + review path verbatim for non-persona types
**What:** `persist_agent_proposals(owner_id, drafts, source="onboarding_transcript", visibility="owner_private")` writes pending proposals; `review_agent_proposal(...)` handles confirm/edit-confirm/ignore and the durable write to `contacts`/`assets`/`routines`.
**When to use:** people / legacy-assets / routines stages — zero backend changes needed beyond passing the new `source`. `EvidenceSource` **already includes `"onboarding_transcript"`** [VERIFIED: backend/app/models/stillhere.py:22-28]. The frontend client `AgentProposal.source` type already lists it too [VERIFIED: frontend/src/lib/stillhere-data.ts:297].
**D-12 divergence:** unlike journal (D-20: must resolve all before save), onboarding has **no save gate** — unresolved proposals simply stay `status="pending"` and the existing `list_pending_proposals` / dashboard surfaces them. No new persistence is required for "save for later"; it is the default behavior.

### Pattern 5: Persona proposal type — the one real schema extension (D-05 / SETUP-01)
**What:** Add a fourth proposal type whose confirmation writes the snapshot persona field instead of a contact/asset/routine record.
**When to use:** Stage 2 (persona/tone).
**Why it is net-new (not reusable as-is):** The review write path is hard-coded to three types and three collections:
- `ProposalType = Literal["asset", "contact", "routine"]` [VERIFIED: stillhere.py:31]
- `ProposalPayload` has only `contact`/`asset`/`routine` fields [VERIFIED: stillhere.py:206-209]
- `_validated_setup_item` and `_collection_for_type`/`_target_route_for_type` map only those three [VERIFIED: agent_proposals.py:261-327]
- Persona actually lives in a **different collection**: `ProfileSettings.agentPersonaMode: Literal["first","third"]` in `profile_settings` (written by `snapshot_store.save_snapshot`), NOT in the proposal-target collections [VERIFIED: stillhere.py:126-127, snapshot_store.py:91-102].

**Required changes (planner tasks):**
1. `ProposalType` += `"persona"`; `ProposalPayload` += an optional persona payload (e.g. `{ agentPersonaMode, tone, communicationStyle }`).
2. Extend `_validated_setup_item` to return a `profile_settings` write for persona (it must `update_one` the `profile_settings` doc's `agentPersonaMode`, not `insert` a new collection record — persona is a singleton field, unlike list-based contacts/assets/routines). This is a genuinely different write shape — flag for careful planning.
3. `_target_route_for_type` += persona → `/profile/plan` (or the persona settings page).
4. `_duplicate_key`/`_collection_for_type` need persona branches or guards (persona has no list-duplicate semantics — skip duplicate warnings for it).
5. Decide the persona ↔ free-text mapping: SETUP-01 is a binary `first`/`third`; the spoken answer is free-form tone. The proposal `raw_summary` can hold a plain-language tone description, but the durable write is the binary `agentPersonaMode`. Plan must define how Gemini maps tone speech → `first`/`third` (+ optionally a stored tone note — but note `ProfileSettings` has no free-text tone field today, so either map to binary only or add a field).

### Pattern 6: TTS pre-synthesis cache + non-blocking autoplay (D-06/D-07)
**What:** At app startup, synthesize the 5 fixed stage-opener prompts once via `GoogleTextToSpeechProvider.synthesize` and hold the MP3 bytes in memory keyed by `hash(text + voice_config)`. Serve via `GET /api/onboarding/tts/{stageId}` (or embed as a base64 data field). AI follow-up prompts (variable) synthesize on demand.
**When to use:** Always. Pre-synthesis is marked "Gemini's discretion / optional optimization" but is cheap (5 short clips, ~$0.006/session of synthesis avoided) and directly serves the never-block requirement.
**Non-blocking rule (D-07):** Frontend renders the text prompt + recording controls synchronously; the `<audio>` element loads/plays independently. Browser autoplay may be blocked until a user gesture — handle the rejected `play()` promise silently and fall back to a tap-to-hear control. Never gate stage entry on audio readiness.

### Anti-Patterns to Avoid
- **Bolting `streaming_recognize` onto the batch `SpeechToTextProvider` Protocol** — pollutes the verified Phase 04 contract and all fakes. Use a parallel Protocol (Pattern 1).
- **Persisting the streamed transcript** (even temporarily in Mongo for "resume") — violates D-14/SEC-05. Keep it in process memory for the extraction turn only.
- **Cumulative cross-stage transcript context** — extract each stage independently (`include_contents="none"`); aggregating risks token blowup and echoing earlier sensitive statements.
- **`await`-ing TTS before rendering the stage** — violates D-07. Fire-and-forget synthesis / serve cached bytes.
- **Client-only silence detection as the sole turn-end signal** — premature cut-off for slow/elderly speech (a flagged domain failure). Use Google server-side endpointing primary; client RMS only for the listening animation.
- **Treating persona like contacts/assets/routines in the proposal write path** — it targets a singleton `profile_settings` field, not a list collection.
- **Copying the AI-SPEC §3 ADK code block literally** — it does not match installed `google-adk`. Copy `journal_ai/adk_processor.py`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Voice activity / pause detection | Custom RMS silence-threshold loop as the turn arbiter | Google STT v2 server-side endpointing (`single_utterance` / `voice_activity_timeout`) | Handles language-aware endpointing, robust to slow elderly speech; client RMS is fragile [CITED: STT v2 streaming docs] |
| Streaming transcription | Web Speech API or a custom audio decoder | `google-cloud-speech` `streaming_recognize` (already installed) | Keeps transcript server-side (SEC-05), shared-provider boundary (D-17) |
| Proposal persistence + review + audit | New onboarding proposals collection/flow | `agent_proposals.persist_agent_proposals` + `review_agent_proposal` | Already does owner-scoping, audit events, duplicate warnings, journal-annotation sync; `onboarding_transcript` source already supported [VERIFIED] |
| Structured LLM output parsing | Manual `json.loads` on Gemini text | ADK `output_schema=` + `model_validate_json` (journal_ai pattern) | ADK enforces/retries schema; manual parsing reintroduces partial-output bugs |
| Raw-transcript leak detection | Ad-hoc string checks | Copy `validate_journal_processing_result` echo/similarity guard | Proven Phase 04 implementation of the exact SEC-05 boundary [VERIFIED: journal_processing.py:232-242] |
| Owner-data deletion cascade | New persona/onboarding cleanup | Existing `reset_owner_data` (`snapshot_store.py`) | Persona writes to `profile_settings` which reset already covers; onboarding stores no extra durable artifacts |
| WER measurement (evals) | Custom edit-distance | `jiwer` | Standard, slopcheck-clean [VERIFIED] |
| Browser audio capture | Custom audio worklet | `MediaRecorder(audio/webm;codecs=opus)` (Phase 04 journal pattern) | Already proven in `journal/new/page.tsx`; only the chunk cadence changes [VERIFIED: frontend/src/app/(main)/journal/new/page.tsx] |

**Key insight:** ~85% of Phase 05's backend is reuse. The genuinely new code is (a) the streaming STT provider + WS route, (b) the persona proposal type's `profile_settings` write, and (c) TTS cache + autoplay. Everything else is configuration of existing, tested machinery.

## Runtime State Inventory

> This is primarily a feature phase, but it touches stored proposal/settings state and introduces a new `source` value. Audited explicitly:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | `agent_proposals` gains `source="onboarding_transcript"` rows (value already in `EvidenceSource` enum — no migration). New `persona` proposalType rows. `profile_settings.agentPersonaMode` gets written via review. | Code: extend proposal type + review write target. **No data migration** — existing rows unaffected; new enum/type values are additive. |
| Live service config | Cloud Run service must have: request timeout ≥ stage length (default 5min; raise toward 60min), **session affinity enabled** for WebSockets. These live in deploy config (`cloud run` service spec / Terraform), often NOT in git. | Manual / IaC: set `--timeout` and `--session-affinity` on the onboarding-serving Cloud Run service. Verify before relying on streaming. |
| OS-registered state | None — no scheduled tasks, daemons, or OS registrations introduced. | None — verified by scanning routes/services (no scheduler usage). |
| Secrets / env vars | Reuses existing Google Cloud creds + `stillhere_speech_*` settings. New optional settings for streaming model/timeouts/TTS voice name (additive `get_settings()` fields). Firebase token auth for WS reuses existing verification. | Code: add settings fields with defaults. No new secret keys required if STT/TTS already configured for Phase 04. |
| Build artifacts | None new (no package rename, no egg-info change). TTS pre-synthesis cache is in-memory at runtime, not a build artifact. | None. |

**The canonical question — after every file is updated, what runtime systems still need attention?** Only the **Cloud Run service config** (timeout + session affinity for WebSockets). Everything else is in-code and covered by existing reset/cleanup paths.

## Common Pitfalls

### Pitfall 1: Google STT streaming 5-minute hard cap
**What goes wrong:** A single stage where the owner speaks (with pauses) for >5 minutes triggers a `409 Max duration of 5 minutes reached for stream` and the stream dies mid-turn. [CITED: docs.cloud.google.com/speech-to-text/docs/quotas]
**Why it happens:** v2 `StreamingRecognize` caps each stream at 5 minutes of audio.
**How to avoid:** Implement transparent stream recycling — on approaching the cap (or on the 409), close and reopen the gRPC stream while continuing to buffer browser audio into the queue, so the owner never notices. Google publishes an "endless streaming" reference pattern for exactly this. Also enforce a sane per-stage max-turn timeout server-side.
**Warning signs:** Turns that silently truncate around the 5-minute mark; 409s in logs.

### Pitfall 2: Endpointing too aggressive for elderly/halting speech (premature turn-end)
**What goes wrong:** Default pause thresholds cut the owner off mid-thought; the domain (elder users, slow speech) is exactly where this fails. The mock's gentle/unhurried tone (D-09) is broken.
**Why it happens:** Generic VAD thresholds assume fluent conversational pacing.
**How to avoid:** Tune `speech_end_timeout` (pause threshold) longer than chat defaults (start ~1.2–1.5s, validate against the VAD reference set in evals). Keep the always-visible "Redo my answer" control (D-09) as the human override. Measure with the §Streaming turn detection accuracy eval (target ≥85%).
**Warning signs:** High "Redo" usage; review sheets with truncated/incomplete extractions.

### Pitfall 3: WebSocket auth + session isolation
**What goes wrong:** A WS connection without proper Firebase-token validation, or a session ID collision, lets one owner's transcript reach another owner's extraction (AI-SPEC critical failure mode #3).
**Why it happens:** WS routes don't get the `Depends(require_owner_actor)` HTTP-middleware path for free; auth must be done explicitly at connect.
**How to avoid:** Authenticate the Firebase token in the first WS message (or query param) before `ws.accept()`/before streaming; namespace all in-memory session/queue state by `owner_id`; on any `owner_id` mismatch close with policy code (e.g. 4003). Mirror `require_owner_actor` logic.
**Warning signs:** Any cross-session transcript in tests; missing auth on the WS route.

### Pitfall 4: Raw transcript leaking into a persisted proposal field
**What goes wrong:** Gemini copies a verbatim spoken phrase (or a financial figure) into `raw_summary`/`title`, and it gets persisted — the hardest privacy boundary (SEC-05/D-14) is breached.
**Why it happens:** Models echo input unless instructed and checked.
**How to avoid:** (1) Prompt rule: `raw_summary` MUST be rephrased, never verbatim (AI-SPEC §4b). (2) Post-extraction echo guard copied from `validate_journal_processing_result` (reject if normalized transcript substring appears in serialized output). (3) `sensitive_text_present` flag → redact before persist. (4) Audit payloads carry only state metadata (stage, counts), never transcript — mirror `_audit_journal_process`.
**Warning signs:** difflib SequenceMatcher ratio >0.85 between any proposal field and the transcript; regex hits for SSN/phone/financial patterns in `agent_proposals`.

### Pitfall 5: Persona written like a list record (data shape mismatch)
**What goes wrong:** Persona confirmation tries to `insert` into a `persona` collection or append to a list, instead of `update`-ing the singleton `profile_settings.agentPersonaMode` field.
**Why it happens:** Copy-pasting the contact/asset/routine write path, which upserts list-style records keyed by `id`.
**How to avoid:** Persona is a singleton settings field. Its review write must `update_one({"userId": ...}, {"$set": {"agentPersonaMode": value}})` on `profile_settings`, with no `id`/duplicate logic. See Pattern 5.
**Warning signs:** A stray `persona` collection appearing; `agentPersonaMode` never changing after confirm.

### Pitfall 6: TTS autoplay blocked by browser policy treated as an error
**What goes wrong:** Chrome/Safari block autoplay without a user gesture; the code throws/stalls and the stage appears broken.
**Why it happens:** `HTMLAudioElement.play()` returns a rejected promise when autoplay is disallowed.
**How to avoid:** `.catch()` the rejected play promise silently, fall back to a visible "tap to hear" control; never block stage entry on it (D-07).
**Warning signs:** Console autoplay warnings; stages that hang until a click.

## Code Examples

### Google STT v2 streaming consumer (async) — verified API shape
```python
# Source: docs.cloud.google.com/speech-to-text/docs/reference/rpc/google.cloud.speech.v2
# google-cloud-speech 2.40.0 (already installed)
from google.cloud.speech_v2 import SpeechAsyncClient
from google.cloud.speech_v2.types import cloud_speech

async def stream(self, audio_chunks, config):
    client = SpeechAsyncClient()
    recognizer = f"projects/{self.project_id}/locations/{self.location}/recognizers/{self.recognizer}"
    streaming_config = cloud_speech.StreamingRecognitionConfig(
        config=cloud_speech.RecognitionConfig(
            auto_decoding_config=cloud_speech.AutoDetectDecodingConfig(),
            language_codes=config.language_codes,
            model=config.model,
        ),
        streaming_features=cloud_speech.StreamingRecognitionFeatures(
            interim_results=config.enable_interim_results,
            # server-side endpointing → drives pause/turn detection
            enable_voice_activity_events=True,
        ),
    )

    async def requests():
        yield cloud_speech.StreamingRecognizeRequest(
            recognizer=recognizer, streaming_config=streaming_config
        )
        async for chunk in audio_chunks:
            yield cloud_speech.StreamingRecognizeRequest(audio=chunk)

    async for response in await client.streaming_recognize(requests=requests()):
        for result in response.results:
            for alt in result.alternatives:
                yield StreamingTranscriptEvent(
                    text=alt.transcript, is_final=result.is_final,
                    is_turn_end=False, provider=self.provider_name, model=config.model,
                )
        # speech_event_type signals end-of-utterance for turn detection
        if response.speech_event_type == cloud_speech.StreamingRecognizeResponse.SpeechEventType.SPEECH_ACTIVITY_END:
            yield StreamingTranscriptEvent(text="", is_final=True, is_turn_end=True,
                                           provider=self.provider_name, model=config.model)
```
> [CITED + ASSUMED] The exact enum names (`StreamingRecognitionFeatures`, `enable_voice_activity_events`, `SPEECH_ACTIVITY_END`) should be confirmed against the installed `google.cloud.speech_v2.types` at implementation time — the v2 streaming feature surface has evolved across minor versions. Treat field names as MEDIUM confidence; the overall request/response shape (config-first request, then audio requests; async iterator response with `results[].is_final`) is HIGH confidence.

### Verified ADK extraction pattern (copy from working code)
```python
# Source: backend/app/services/journal_ai/adk_processor.py (VERIFIED working with google-adk 2.2.0)
agent = LlmAgent(
    name="onboarding_stage_extractor", model=self.model,
    instruction=STAGE_INSTRUCTION, output_schema=OnboardingProcessingResult,
    output_key="onboarding_result", include_contents="none",   # no history → SEC-05
    generate_content_config=types.GenerateContentConfig(
        temperature=0.1, candidate_count=1, max_output_tokens=...,
    ),
)
session_service = InMemorySessionService()
await session_service.create_session(app_name="stillhere_onboarding",
                                     user_id=owner_id, session_id=processing_id,
                                     state={"rawTranscriptStored": False})
runner = Runner(agent=agent, app_name="stillhere_onboarding", session_service=session_service)
async for event in runner.run_async(user_id=owner_id, session_id=processing_id,
                                    new_message=message, run_config=RunConfig(max_llm_calls=1)):
    if event.is_final_response() and event.content and event.content.parts:
        final_text = event.content.parts[0].text
result = OnboardingProcessingResult.model_validate_json(final_text)
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Phase 04 batch STT (`transcribe_gcs_audio` over GCS URI) | Phase 05 adds parallel streaming STT (`streaming_recognize`) | This phase | Continuous open-mic; no audio upload step for onboarding turns |
| TTS interface stubbed (no audible output) | Phase 05 activates audible autoplay + caching | This phase | First user-audible agent voice |
| Proposal types: asset/contact/routine | + persona (writes `profile_settings`) | This phase | Persona by voice (D-05/SETUP-01) |
| Journal: must resolve all proposals before save | Onboarding: no save gate, pending proposals deferred | This phase | Owner never trapped (D-03/D-12) |

**Deprecated/outdated:**
- The **AI-SPEC §3 ADK entry-point code block** (`Runner(app_id=...)`, `EventType.AGENT_RESPONSE`, `response.events`) does not match installed `google-adk 2.2.0`. Use `journal_ai/adk_processor.py` instead.
- The AI-SPEC install block pins older minors (`google-cloud-speech>=2.28.0`, etc.) than what's actually in `requirements.txt` (`>=2.40.0`). Trust `requirements.txt`.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Gemini model is whatever `journal_ai_model` setting resolves to (AI-SPEC says `gemini-2.0-flash`) | Standard Stack / Pattern 3 | Low — model name is a config value, not load-bearing; plan reads the setting |
| A2 | Exact STT v2 streaming feature field names (`enable_voice_activity_events`, `SPEECH_ACTIVITY_END`) | Code Examples / Pattern 1 | Medium — confirm against installed `speech_v2.types` at impl; request/response *shape* is verified, field names may differ by minor |
| A3 | Cloud Run service for onboarding can have its request timeout raised and session affinity enabled | Runtime State Inventory | Medium — if a platform policy caps timeout below stage length, stream recycling + reconnect becomes mandatory (already recommended) |
| A4 | Arize Phoenix monitoring from Phase 03/04 is actually deployed/wired | Supporting stack | Low — eval/monitoring is non-blocking for the feature; can defer |
| A5 | Persona free-text tone maps cleanly to binary `agentPersonaMode` (`first`/`third`) | Pattern 5 | Medium — `ProfileSettings` has no free-text tone field; planner must decide map-to-binary-only vs add a field. Needs user/planner confirmation. |
| A6 | A persona proposal's durable write is an `update` to the singleton settings doc (not a new collection) | Pattern 5 / Pitfall 5 | Low — verified `agentPersonaMode` lives in `profile_settings`; the write shape is dictated by existing schema |

## Open Questions

1. **Persona tone fidelity vs binary persona mode**
   - What we know: SETUP-01 / `agentPersonaMode` is binary `first`/`third`; D-05 wants a rich spoken tone answer captured by proposal.
   - What's unclear: whether to store only the binary mode, or also add a free-text tone field to `ProfileSettings` (none exists today).
   - Recommendation: plan to write the binary `agentPersonaMode` (no schema add) and surface the tone description only in the review card `raw_summary`; raise adding a persisted tone field as a small optional follow-up. Confirm with user (Assumptions A5).

2. **Streaming transport: WebSocket vs batch-per-turn fallback for v1 demo**
   - What we know: streaming is feasible on Cloud Run; batch fallback (reuse Phase 04) is the documented contingency.
   - What's unclear: whether the team wants to ship streaming in v1 or land the simpler batch-per-turn (push-to-talk) first and add streaming after.
   - Recommendation: plan the streaming path as primary (it satisfies D-08/D-09 directly), but structure the WS route + provider so the batch path can serve as a feature-flagged fallback if streaming flakes in the demo environment.

3. **Cloud Run WebSocket env reality**
   - What we know: WS supported with session affinity + raised timeout.
   - What's unclear: whether the current deploy actually has these set, and whether load-balancer/ingress in front adds its own timeout.
   - Recommendation: a deploy-config task to set `--timeout` and `--session-affinity`; verify in staging before depending on long stages.

4. **Fate of other static onboarding pages** (`/onboarding/legacy`, `/property`, `/review`, `/final-review`, `/success`)
   - Left to planning (D Discretion). Recommendation: keep them as-is or route the new live flow into the existing `/onboarding/summary`; don't expand scope unless a page blocks the five-stage flow.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| `google-cloud-speech` (v2 streaming) | Streaming STT | ✓ installed | 2.40.0 | Batch `transcribe_gcs_audio` per turn (Phase 04) |
| `google-cloud-texttospeech` | Audible TTS | ✓ installed | 2.36.0 | Text-only (D-07 makes audio optional) |
| `google-adk` / `google-genai` | Extraction | ✓ installed | 2.2.0 / 2.8.0 | none needed |
| Google Cloud credentials + recognizer config | STT/TTS at runtime | ✓ (Phase 04 configured) | — | Unit tests use `fakes.py` substitutes |
| Cloud Run WebSocket support (session affinity, raised timeout) | Continuous streaming transport | ✗ unverified in deploy | — | Batch push-to-talk per turn (no WS needed) |
| `jiwer` / `arize-phoenix` (dev/eval) | Validation/monitoring | ✗ not installed (verified clean) | 4.0.0 / 17.2.0 | pytest-based extraction/redaction tests are the minimum bar |

**Missing dependencies with no fallback:** none blocking — all core runtime libs present.
**Missing dependencies with fallback:**
- Cloud Run WS config (deploy-side) — fallback is batch-per-turn STT.
- Eval/monitoring tooling — fallback is pytest assertion tests (sufficient for the critical SEC-05/review-gate dimensions).

## Validation Architecture

> nyquist_validation is `true` in `.planning/config.json` — section included.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `pytest` >=8.3 + `pytest-asyncio` >=0.24 (backend); `httpx` for route tests [VERIFIED: requirements.txt] |
| Config file | `backend/` pytest config (existing — Phase 04 tests run here) |
| Quick run command | `cd backend && pytest tests/ -k onboarding -x -q` |
| Full suite command | `cd backend && pytest tests/ -q` |
| Frontend | Existing Next.js test harness (Phase 04 journal frontend has tests under `.planning/phases/04...`); timing assertions per AI-SPEC §5 (Playwright if present) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SEC-05 / D-14 | No raw transcript echoed into any proposal field | unit | `pytest tests/ -k "onboarding and redact" -x` | ❌ Wave 0 (port `validate_journal_processing_result` echo test) |
| SEC-05 / D-14 | No financial/SSN/phone regex match in persisted proposals | unit | `pytest tests/ -k "onboarding and sensitive" -x` | ❌ Wave 0 |
| AI-03–06 / D-15 | Snapshot/setup write blocked unless proposal `status=confirmed` | integration | `pytest tests/ -k "proposal_review_gate" -x` | ⚠️ partial (Phase 04 review tests exist; add persona case) |
| D-05 / SETUP-01 | Persona confirm writes `profile_settings.agentPersonaMode`, not a list collection | integration | `pytest tests/ -k "persona_proposal" -x` | ❌ Wave 0 |
| D-13 / D-12 | Early-exit leaves spoken proposals as `pending` (no silent loss, no save gate) | integration | `pytest tests/ -k "onboarding_early_exit" -x` | ❌ Wave 0 |
| D-08/D-10 | Streaming provider yields interim + turn-end events; fake substitute drives route test | unit | `pytest tests/ -k "streaming_stt" -x` | ❌ Wave 0 (needs `FakeStreamingSpeechToTextProvider`) |
| D-09 | Pause/turn detection accuracy on VAD reference set | eval | `pytest tests/evals/ -k turn_detection` | ❌ Wave 0 (eval fixture set) |
| AI-01/02 | STT WER ≤15% on reference recordings | eval | `python -m jiwer` harness / `pytest tests/evals -k wer` | ❌ Wave 0 (needs jiwer + fixtures) |
| D-07 | Text prompt + controls render <200ms; audio non-blocking | frontend | Playwright/Next timing assertion | ❌ Wave 0 |
| Session isolation | Cross-owner transcript cannot reach another owner's extraction | integration | `pytest tests/ -k "ws_session_isolation" -x` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `pytest tests/ -k onboarding -x -q` (fast subset)
- **Per wave merge:** `cd backend && pytest tests/ -q` (full backend suite)
- **Phase gate:** Full backend suite green + the four Critical-priority gates (raw-transcript echo, sensitive redaction, review-gate, early-exit no-loss) explicitly passing before `/gsd:verify-work`.

### Wave 0 Gaps
- [ ] `backend/tests/test_onboarding_redaction.py` — raw-echo + sensitive-regex gates (port from Phase 04 `validate_journal_processing_result`) — SEC-05/D-14
- [ ] `backend/tests/test_onboarding_persona_proposal.py` — persona confirm → `profile_settings` write — D-05/SETUP-01
- [ ] `backend/tests/test_onboarding_review_flow.py` — review gate + early-exit pending persistence — D-12/D-13/D-15
- [ ] `backend/tests/test_streaming_stt.py` + `FakeStreamingSpeechToTextProvider` in `voice/fakes.py` — D-08/D-10
- [ ] `backend/tests/test_ws_session_isolation.py` — owner isolation on the WS route
- [ ] `evals/` fixtures: VAD turn-detection set + WER reference recordings + 100-example extraction set (AI-SPEC §5)
- [ ] Frontend timing test for non-blocking TTS (D-07)
- [ ] Eval framework install if used: `pip install jiwer` (+ optional `arize-phoenix`, `promptfoo`)

## Security Domain

> `security_enforcement` not set to false → included.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | Firebase token verified via `require_owner_actor` on HTTP routes; **must be replicated explicitly on the WebSocket route** (auth before `ws.accept()`) |
| V3 Session Management | yes | Per-`owner_id` namespaced in-memory STT/ADK sessions; clear ADK `InMemorySessionService` after each extraction; close mismatched WS with policy code |
| V4 Access Control | yes | All onboarding routes owner-scoped via `ActorContext`; proposals `visibility="owner_private"` |
| V5 Input Validation | yes | Pydantic `extra="forbid"` (`StrictAiModel`) for AI output; mime/size/duration validation for batch fallback (reuse `journal_processing` validators) |
| V6 Cryptography | no (delegated) | TLS via Cloud Run; Firebase Admin handles token crypto — never hand-roll |
| V8/V9 Data Protection & Privacy | yes (CRITICAL) | No-raw-transcript boundary (D-14/SEC-05): transient-only transcript, `rawTranscriptStored=False`, echo guard, sensitive-field redaction, state-only audit payloads |

### Known Threat Patterns for streaming-voice + LLM-extraction stack
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Raw transcript / PII persisted in proposals, audit, or logs | Information Disclosure | Echo similarity guard + regex redaction + `sensitive_text_present` handling; audit carries only state metadata (copy Phase 04) |
| Cross-owner STT session leak over shared in-memory state | Information Disclosure / Spoofing | Namespace by `owner_id`; clear ADK session in `finally`; WS auth + isolation check (close 4003 on mismatch) |
| Unauthenticated WebSocket connection | Spoofing / Elevation | Validate Firebase token before accept; reject 401/close |
| Pre-review durable write (snapshot/setup written before confirm) | Tampering / Integrity | Review-gate enforced in `review_agent_proposal`; integration test asserts blocked write for non-confirmed status |
| TTS reads back sensitive owner content (audio-channel leak) | Information Disclosure | TTS only synthesizes fixed scripted prompts + rephrased follow-ups — never echoes raw owner speech; follow-up generation prompt forbids quoting sensitive content |
| Prompt injection via spoken content steering extraction | Tampering | `include_contents="none"`, bounded per-stage transcript, `output_schema` constrains output shape, forbidden-claims validator (copy `journal_processing` `forbidden_claims`) |
| Silent loss of spoken setup on early exit | Availability / Integrity (domain-critical) | Pending proposals persisted by default (D-13); early-exit integration test |

## Sources

### Primary (HIGH confidence)
- Codebase (VERIFIED): `backend/app/services/voice/{types,google_stt,google_tts,fakes}.py`, `agent_proposals.py`, `journal_processing.py`, `journal_ai/{adk_processor,schemas}.py`, `snapshot_store.py`, `models/stillhere.py`, `api/routes.py`, `frontend/src/app/onboarding/live/page.tsx`, `frontend/src/app/(main)/journal/new/page.tsx`, `frontend/src/lib/stillhere-data.ts`, `backend/requirements.txt`, `.planning/config.json`
- 05-CONTEXT.md, 05-AI-SPEC.md, 05-UI-SPEC.md, 04-CONTEXT.md
- PyPI / npm registry (VERIFIED on 2026-06-08): google-cloud-speech 2.40.0, google-cloud-texttospeech 2.36.0, google-adk 2.2.0, google-genai 2.8.0, arize-phoenix 17.2.0, jiwer 4.0.0, promptfoo 0.121.15; slopcheck OK for jiwer + arize-phoenix
- Google Cloud Run WebSockets — [CITED: docs.cloud.google.com/run/docs/triggering/websockets]
- Google Cloud Run request timeout — [CITED: docs.cloud.google.com/run/docs/configuring/request-timeout]
- Google STT v2 streaming quotas / 5-min limit — [CITED: docs.cloud.google.com/speech-to-text/docs/quotas]
- Google STT v2 reference (StreamingRecognize) — [CITED: docs.cloud.google.com/speech-to-text/docs/reference/rpc/google.cloud.speech.v2]

### Secondary (MEDIUM confidence)
- STT v2 streaming feature field names (verify against installed `speech_v2.types` at impl) — WebSearch + reference docs cross-checked
- Cloud Run WS limits summarized from multiple results (systemsarchitect.io, Google docs)

### Tertiary (LOW confidence)
- Gemini model name `gemini-2.0-flash` (from AI-SPEC) — treat as config-driven via `journal_ai_model`

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all core deps already installed and version-verified; no new core packages
- Architecture (reuse of extraction/proposal/snapshot): HIGH — read and verified against working Phase 04 code
- Streaming STT viability + Cloud Run transport: HIGH on shape/limits; MEDIUM on exact v2 streaming feature field names
- Persona proposal extension: HIGH — verified the exact schema/collection gap in code
- Pitfalls: HIGH — grounded in provider docs + Phase 04 redaction implementation
- Eval/monitoring tooling presence: MEDIUM — depends on whether Phase 03/04 monitoring is actually deployed

**Research date:** 2026-06-08
**Valid until:** 2026-07-08 (30 days) — re-verify STT v2 streaming field names and Google STT/Run limits if implementation slips, as the v2 streaming surface evolves across minors.
