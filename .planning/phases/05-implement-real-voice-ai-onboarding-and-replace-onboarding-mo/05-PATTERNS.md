# Phase 05: Implement real voice AI onboarding and replace onboarding mock flow - Pattern Map

**Mapped:** 2026-06-08
**Files analyzed:** 14 new/modified files
**Analogs found:** 13 / 14 (1 net-new streaming provider has a partial analog only)

> Source of truth: the **working `journal_ai/adk_processor.py` pattern**, NOT the AI-SPEC §3 ADK snippet (which uses `Runner(app_id=...)`, `EventType.AGENT_RESPONSE`, `response.events` — none match installed `google-adk 2.2.0`). All ADK guidance below copies the verified codebase pattern.

---

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `backend/app/services/voice/types.py` (EXTEND) | types/protocol | streaming | own batch `SpeechToTextProvider` Protocol (same file) | exact-role |
| `backend/app/services/voice/google_stt_streaming.py` (NEW) | service/provider | streaming | `backend/app/services/voice/google_stt.py` (batch) | role-match (batch→stream) |
| `backend/app/services/voice/google_tts.py` (REUSE/EXTEND) | service/provider | request-response | itself (Phase 04) — add cache helper | exact |
| `backend/app/services/voice/tts_cache.py` (NEW) | utility | batch/transform | `google_tts.py` synthesize call | role-match |
| `backend/app/services/voice/fakes.py` (EXTEND) | test | streaming | `FakeSpeechToTextProvider` (same file) | exact-role |
| `backend/app/services/onboarding_ai/adk_processor.py` (NEW) | service | transform | `backend/app/services/journal_ai/adk_processor.py` | exact |
| `backend/app/services/onboarding_ai/prompts.py` (NEW) | config | — | `backend/app/services/journal_ai/prompts.py` | exact-role |
| `backend/app/services/onboarding_ai/schemas.py` (NEW) | model | — | `backend/app/services/journal_ai/schemas.py` (`StrictAiModel`) | exact |
| `backend/app/services/onboarding_processing.py` (NEW) | service | event-driven/transform | `backend/app/services/journal_processing.py` | exact |
| `backend/app/services/agent_proposals.py` (EXTEND) | service | CRUD | itself — add `persona` branch | exact (extend in place) |
| `backend/app/services/snapshot_store.py` (REUSE) | service | CRUD | itself — persona write mirrors `profile_settings` upsert | exact |
| `backend/app/models/stillhere.py` (EXTEND) | model | — | `ProposalType` / `ProposalPayload` (same file) | exact (extend in place) |
| `backend/app/api/routes_onboarding.py` (NEW) | route | streaming + request-response | `backend/app/api/routes.py` (journal process + proposals review) | role-match (HTTP→WS) |
| `frontend/src/app/onboarding/live/page.tsx` (REPLACE) | component | streaming/event-driven | itself (mock — keep visual + `ReviewBottomSheet`) | exact (in-place rewrite) |
| `frontend/src/lib/stillhere-data.ts` (EXTEND) | utility/client | request-response | `processJournalRecording` / `reviewAgentProposal` (same file) | exact |

---

## Pattern Assignments

### `backend/app/services/voice/types.py` (EXTEND — add streaming Protocol + dataclasses)

**Analog:** the existing batch contract in this same file. **Do NOT widen `SpeechToTextProvider`** — add a parallel `StreamingSpeechToTextProvider` (research Pattern 1 / Anti-Pattern). The boundary is the module, not one class.

**Existing batch dataclass + Protocol pattern to mirror** (`backend/app/services/voice/types.py:7-47`):
```python
@dataclass(frozen=True)
class TranscriptionRequest:
    gcs_uri: str
    mime_type: str
    language_codes: list[str]
    model: str
    timeout_seconds: int

@dataclass(frozen=True)
class TranscriptionResult:
    text: str
    provider: str
    model: str
    language_code: str | None = None
    confidence: float | None = None
    metadata: dict[str, str] = field(default_factory=dict)

class SpeechToTextProvider(Protocol):
    provider_name: str
    model: str
    async def transcribe_gcs_audio(self, request: TranscriptionRequest) -> TranscriptionResult: ...
```

**New (mirror the frozen-dataclass + Protocol style; names are Gemini's discretion):** add `from collections.abc import AsyncIterator`, a frozen `StreamingConfig` (language_codes, model, interim flag, pause/end timeout tuned for slow speech), a frozen `StreamingTranscriptEvent` (`text`, `is_final`, `is_turn_end`, `provider`, `model`), and:
```python
class StreamingSpeechToTextProvider(Protocol):
    provider_name: str
    model: str
    def stream(self, audio_chunks: AsyncIterator[bytes], config: StreamingConfig) -> AsyncIterator[StreamingTranscriptEvent]: ...
```

---

### `backend/app/services/voice/google_stt_streaming.py` (NEW, provider, streaming)

**Analog:** `backend/app/services/voice/google_stt.py` — copy the constructor (settings resolution + config guard) and the lazy in-method import pattern.

**Constructor + config-guard to copy** (`google_stt.py:13-27`):
```python
def __init__(self, *, project_id=None, location=None, recognizer=None, model=None) -> None:
    settings = get_settings()
    self.project_id = project_id if project_id is not None else settings.google_cloud_project
    self.location = location if location is not None else settings.stillhere_speech_location
    self.recognizer = recognizer if recognizer is not None else settings.stillhere_speech_recognizer
    self.model = model if model is not None else settings.stillhere_speech_model
    if not self.project_id or not self.location or not self.recognizer:
        raise RuntimeError("Google Speech-to-Text is not configured")
```

**Lazy-import + recognizer-name pattern to copy** (`google_stt.py:34-42`):
```python
try:
    from google.cloud.speech_v2 import SpeechClient
    from google.cloud.speech_v2.types import cloud_speech
except ImportError as exc:
    raise RuntimeError("google-cloud-speech is not installed") from exc
recognizer_name = f"projects/{self.project_id}/locations/{self.location}/recognizers/{self.recognizer}"
```

**Difference from analog:** batch uses sync `SpeechClient` + `asyncio.to_thread`. Streaming uses **`SpeechAsyncClient.streaming_recognize`** with an async request generator (config-first request, then audio requests) per research §Code Examples. Treat `StreamingRecognitionFeatures` / `enable_voice_activity_events` / `SPEECH_ACTIVITY_END` enum names as MEDIUM confidence — verify against installed `google.cloud.speech_v2.types` at impl. The request/response *shape* (config request first, `results[].is_final`, speech-event signals) is HIGH confidence.

---

### `backend/app/services/voice/google_tts.py` (REUSE; add `tts_cache.py` NEW)

**Analog:** itself — Phase 04 already implements the audible synthesis path; Phase 05 only *activates* it and adds caching. No interface change.

**Existing synthesize to reuse verbatim** (`google_tts.py:11-38`):
```python
async def synthesize(self, request: SynthesisRequest) -> SynthesizedAudio:
    return await asyncio.to_thread(self._synthesize_blocking, request)
# _synthesize_blocking builds VoiceSelectionParams(language_code, name=voice_name),
# AudioConfig(audio_encoding=getattr(AudioEncoding, request.audio_encoding)),
# returns SynthesizedAudio(content=bytes(response.audio_content), mime_type="audio/mpeg", ...)
```

**`tts_cache.py` (NEW):** at startup, call `synthesize` once per fixed stage-opener prompt; hold MP3 bytes in a module dict keyed by `hash(text + voice_config)` (research Pattern 6). Follow-up prompts synthesize on demand. Mirror the `build_*_provider()` factory style from `journal_processing.py:224-225` for provider construction.

---

### `backend/app/services/voice/fakes.py` (EXTEND, test substitute)

**Analog:** `FakeSpeechToTextProvider` / `FakeTextToSpeechProvider` in the same file — copy the `@dataclass` + `calls` list recording style.

**Pattern to mirror** (`fakes.py:13-27`):
```python
@dataclass
class FakeSpeechToTextProvider:
    text: str = "Synthetic journal transcript."
    provider_name: str = "fake-stt"
    model: str = "fake-stt-model"
    calls: list[TranscriptionRequest] = field(default_factory=list)
    async def transcribe_gcs_audio(self, request): self.calls.append(request); return TranscriptionResult(...)
```

**New:** `FakeStreamingSpeechToTextProvider` — a `@dataclass` with a scripted `list[StreamingTranscriptEvent]` (some interim, a final, a turn-end) that its `stream()` async-generator yields, recording received chunks in a `calls`/`chunks` list. Drives the WS route test + streaming unit test (research Wave 0 gap).

---

### `backend/app/services/onboarding_ai/adk_processor.py` (NEW, transform)

**Analog:** `backend/app/services/journal_ai/adk_processor.py` — **copy this almost verbatim** (verified working with `google-adk 2.2.0`). This is the corrected ADK pattern.

**Full pattern to copy** (`journal_ai/adk_processor.py:23-94`):
```python
from google.adk.agents import LlmAgent
from google.adk.agents.run_config import RunConfig
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types

agent = LlmAgent(
    name="onboarding_stage_extractor", model=self.model,
    description="...", instruction=STAGE_INSTRUCTION,
    output_schema=OnboardingProcessingResult, output_key="onboarding_result",
    include_contents="none",                       # no history -> SEC-05/D-14
    generate_content_config=types.GenerateContentConfig(
        temperature=0.1, candidate_count=1, max_output_tokens=settings.<...>_max_output_tokens,
    ),
)
session_service = InMemorySessionService()
await session_service.create_session(
    app_name="stillhere_onboarding", user_id=owner_id, session_id=processing_id,
    state={"promptVersion": ..., "rawTranscriptStored": False},
)
runner = Runner(agent=agent, app_name="stillhere_onboarding", session_service=session_service)
message = types.Content(role="user", parts=[types.Part(text=json.dumps({...}, ensure_ascii=False))])

final_text: str | None = None
async for event in runner.run_async(
    user_id=owner_id, session_id=processing_id, new_message=message,
    run_config=RunConfig(max_llm_calls=1),         # also caps the single follow-up budget (D-01)
):
    if event.is_final_response() and event.content and event.content.parts:
        final_text = event.content.parts[0].text
if not final_text:
    raise RuntimeError("onboarding_ai_empty_response")
return OnboardingProcessingResult.model_validate_json(final_text)
```

**Difference from analog:** model resolves from a settings field (analog uses `journal_ai_model` at `:12` — `self.model = model or get_settings().journal_ai_model`); use the equivalent onboarding setting (A1 — model name is config-driven). Per-stage instruction varies by stage; `max_llm_calls=1` enforces the one-follow-up rule (D-01).

---

### `backend/app/services/onboarding_ai/schemas.py` (NEW, model)

**Analog:** `backend/app/services/journal_ai/schemas.py` — copy the `StrictAiModel` base (`extra="forbid"`).

**Base class to copy** (`journal_ai/schemas.py:10-11`):
```python
class StrictAiModel(BaseModel):
    model_config = ConfigDict(extra="forbid")
```

**New:** `OnboardingProcessingResult` (+ per-type proposal drafts incl. a persona draft) built on `StrictAiModel`. AI-SPEC §4b sketches the field shape (`raw_summary` rephrased-only, `sensitive_text_present`, `answer_confidence`, optional `follow_up_question`, `PersonaFields{tone, communication_style}`) — but use `StrictAiModel`/`ConfigDict(extra="forbid")` and reuse `Contact`/`Asset`/`Routine` from `app.models.stillhere` (analog imports them at `:7`).

---

### `backend/app/services/onboarding_processing.py` (NEW, orchestrator)

**Analog:** `backend/app/services/journal_processing.py` — copy the orchestration skeleton: build provider → transcribe → `transient_transcript = transcript.text.strip()` → empty guard → run AI processor → **validate echo guard** → persist → audit (state-only) → on error mark failed + audit.

**Orchestration skeleton to mirror** (`journal_processing.py:143-196`):
```python
provider = stt_provider or build_stt_provider()
transcript = await provider.transcribe_gcs_audio(TranscriptionRequest(...))
transient_transcript = transcript.text.strip()
if not transient_transcript:
    raise RuntimeError("empty_transcript")
processor = draft_processor or build_journal_draft_processor()
draft = await processor.process_transient_transcript(owner_id=user_id, processing_id=processing_id, transient_transcript=transient_transcript)
# ... persist; source metadata carries rawTranscriptStored=False
```
**For onboarding:** the STT source is the **streaming provider** (transcript assembled in-memory from `StreamingTranscriptEvent`s in the WS route, never persisted), then hand the assembled `transient_transcript` to `onboarding_ai.adk_processor`, then `agent_proposals.persist_agent_proposals(..., source="onboarding_transcript")`.

**Echo / forbidden-claims guard to copy** (`journal_processing.py:232-255`) — this is the SEC-05/D-14 gate, port it as `validate_onboarding_processing_result`:
```python
serialized = result.model_dump_json().lower()
normalized_transcript = " ".join(transient_transcript.lower().split())
if len(normalized_transcript) > 24 and normalized_transcript in " ".join(serialized.split()):
    raise ValueError("raw transcript echo detected")
forbidden_claims = ("legally binding", "legal will", "replaces your will", ...)
for claim in forbidden_claims:
    if claim in serialized:
        raise ValueError(f"forbidden ... claim: {claim}")
```

**State-only audit to mirror** (`journal_processing.py:180-195, 404-418`): audit payload carries only stage/counts/provider/`rawTranscriptStored=False` — **never transcript text**.

---

### `backend/app/services/agent_proposals.py` (EXTEND — persona branch, CRUD)

**Analog:** itself. Reuse `persist_agent_proposals` and `review_agent_proposal` verbatim for contact/asset/routine (just pass `source="onboarding_transcript"`). Persona is the **one real extension** (research Pattern 5 / Pitfall 5).

**Persist reuse (no change for non-persona)** (`agent_proposals.py:31-70`): pass `source="onboarding_transcript"` (already a valid `EvidenceSource`), `visibility="owner_private"`.

**Review write path to EXTEND** (`agent_proposals.py:261-275`) — currently hard-coded to three list collections:
```python
def _validated_setup_item(proposal_type, review_payload) -> tuple[str, Contact | Asset | Routine]:
    if proposal_type == "contact": ... return "contacts", Contact.model_validate(...)
    if proposal_type == "asset":   ... return "assets", Asset.model_validate(...)
    return "routines", Routine.model_validate(review_payload.routine)
```
The confirm path then does a **list-style upsert keyed by `setup_item.id`** (`agent_proposals.py:144-155`). **Persona must NOT use this list upsert** — it is a singleton settings field.

**Planner tasks for persona:**
1. `_target_route_for_type` (`:322-327`) += `"persona": "/profile/plan"` (or persona settings page).
2. `_collection_for_type` (`:318-319`), `_model_for_type` (`:330-331`), `_duplicate_key` (`:334-339`) — add persona guards; **skip duplicate warnings** for persona (singleton, no list-duplicate semantics).
3. The confirm branch must special-case persona to write `profile_settings.agentPersonaMode` via an `update_one({"userId": ...}, {"$set": {"agentPersonaMode": value}})` (see snapshot_store pattern below) instead of the id-keyed list upsert at `:148-155`.

---

### `backend/app/services/snapshot_store.py` (REUSE — persona write shape)

**Analog:** the existing `profile_settings` upsert in `save_snapshot`. The persona review write must copy **this singleton-upsert shape**, not the list-record upsert.

**Singleton settings upsert to copy** (`snapshot_store.py:91-101`):
```python
settings_document = snapshot.settings.model_dump(mode="json")
settings_document["userId"] = user_id
settings_document["updatedAt"] = now
await db["profile_settings"].update_one(
    {"userId": user_id},
    {"$set": settings_document, "$setOnInsert": {"createdAt": now}},
    upsert=True,
)
```
For persona confirm: `$set` only `agentPersonaMode` (+ `updatedAt`), keyed by `{"userId": user_id}` (no `id`). `reset_owner_data` (`:107-118`) already cascades `profile_settings` — no new cleanup needed (DATA-04).

---

### `backend/app/models/stillhere.py` (EXTEND — additive, model)

**Analog:** the existing `ProposalType` / `ProposalPayload` (same file). Additive only — no migration (existing rows unaffected).

**To extend:**
- `ProposalType` (`stillhere.py:31`): `Literal["asset", "contact", "routine"]` → add `"persona"`.
- `ProposalPayload` (`stillhere.py:206-209`): add an optional `persona` payload (e.g. `agentPersonaMode: PersonaMode` + optional tone note). `PersonaMode = Literal["first", "third"]` already exists at `:18`.
- `EvidenceSource` already includes `"onboarding_transcript"` (`:22-28`) — no change.
- `APIModel` base is `extra="ignore"` (`:53-54`) — keep for payloads.

**Persona mapping decision (A5 / Open Question 1):** `ProfileSettings.agentPersonaMode` (`:126-127`) is binary `first`/`third`; `ProfileSettings` has **no free-text tone field today**. Recommendation: write the binary mode only; surface the spoken tone description in the proposal `title`/review card. Adding a persisted tone field is an optional follow-up — flag for planner/user.

---

### `backend/app/api/routes_onboarding.py` (NEW, route — WS + HTTP)

**Analog:** `backend/app/api/routes.py` — copy `require_owner_actor` owner-scoping for HTTP routes; copy the multipart/process route shape for the batch fallback; reuse the proposals review route verbatim.

**Owner-scoped HTTP route pattern to copy** (`routes.py:151-165` journal process; `:301-313` proposal review):
```python
@router.post("/api/journal/entries/process", response_model=JournalProcessResponse)
async def process_journal_entry(
    request: Request, durationMs: int = Form(...), mimeType: str = Form(...),
    audio: UploadFile = File(...), actor: ActorContext = Depends(require_owner_actor),
):
    return await journal_processing.process_journal_recording(actor=actor, ...)
```

**WS auth — CRITICAL difference (Pitfall 3 / research Pattern 2):** `Depends(require_owner_actor)` does NOT apply to WebSockets. Authenticate the Firebase token **before `ws.accept()`** by calling `verify_firebase_id_token(token)` from `app.core.auth` (the raw-token primitive at `auth.py:55` that takes a plain `str` and returns the decoded claims dict). Do **NOT** call `verify_firebase_token` (`auth.py:88`): that is the FastAPI HTTP dependency — it takes `HTTPAuthorizationCredentials` via `Security(HTTPBearer)`, reads the HTTP `Authorization` header, and cannot accept a raw token from a WS query param or first message. (`verify_firebase_token` is imported into `actors.py:14` from `app.core.auth` and used as a `Depends` by `get_owner_actor` at `actors.py:40` for HTTP routes only; it is not defined in `actors.py`.) After verifying, derive `owner_id` from the returned dict's `uid` claim exactly as `get_owner_actor` does, then mirror the `require_owner_actor` → `get_owner_actor` owner-context construction (`actors.py:40-83`). On `owner_id` mismatch, close with policy code 4003. Namespace all in-memory queue/session state by `owner_id`.

**WS bridge shape (research Pattern 2):** two concurrent asyncio tasks — producer reads WS audio chunks into `asyncio.Queue`; consumer feeds `provider.stream(chunks(), config)` and sends interim events back; assembled `transient_transcript` is in-memory only, handed to `onboarding_processing`. Honor Cloud Run: raise request timeout + enable session affinity (deploy config, not git).

---

### `frontend/src/app/onboarding/live/page.tsx` (REPLACE — keep visuals, component)

**Analog:** itself (the mock) — the user explicitly named this a **good reference UX**. Keep the visual style, the conversation thread, the listening dock, and the `ReviewBottomSheet` per-stage pattern (`live/page.tsx:413-560`). Replace mock state with real behavior.

**Keep verbatim (visual/interaction):**
- `ReviewBottomSheet` structure + classes (`onboarding-sheet*`, `review-pill`, `review-save`, `review-later`, `onboarding-edit-details`) at `:413-560` — wire its Keep/Skip/Edit to real confirm / ignore / edit-confirm against `/api/agent/proposals/{id}/review`.
- Listening dock + wave (`live-dock`, `live-listening`, `live-wave`, `live-transcript`) at `:204-239`.
- `ConversationBubble` / `ExtractionPanel` (`:371-411`).

**Replace (mock → real, per UI-SPEC new states):**
- `buildMessages()` scripted thread (`:277-369`) → real stage backbone + live interim caption (UI-SPEC empty state "Listening...", error "Audio error: Unable to process. Please try speaking again.").
- Static `peopleReviewRows`/`assetReviewRows` (`:51-80`) → proposals fetched per stage.
- Add recording/processing/error/listening/saved states; TTS autoplay non-blocking (D-07 — `.catch()` the rejected `play()` promise, fall back to tap-to-hear; never gate stage entry).
- Mic capture: copy `MediaRecorder` + `preferredMimeType()` from `journal/new/page.tsx:98-120, 701-702` (`audio/webm;codecs=opus`), but stream chunks over WS continuously instead of stop-to-submit.

**UI-SPEC contract:** accent `#8751b5` reserved for primary CTA / `live-status-dot` / active wave; primary CTA copy "Confirm suggestion"; destructive `#dc2626` for "Ignore suggestion".

---

### `frontend/src/lib/stillhere-data.ts` (EXTEND — client, request-response)

**Analog:** `apiRequest` helper + `processJournalRecording` / `reviewAgentProposal` (same file).

**Auth helper to reuse** (`stillhere-data.ts:393-413`): `apiRequest` auto-attaches `Authorization: Bearer <sessionStorage 'firebase_id_token'>`. The WS client must read the same `sessionStorage` token and pass it at connect (query param or first message) since `apiRequest` is fetch-only.

**Client fns to mirror** (`:570-587`):
```python
export async function fetchAgentProposals() { return apiRequest<...>("/api/agent/proposals"); }
export async function reviewAgentProposal(proposalId, payload) {
  return apiRequest<ProposalReviewResponse>(`/api/agent/proposals/${proposalId}/review`,
    { method: "POST", body: JSON.stringify(payload) }); }
```
`AgentProposal.source` type already lists `onboarding_transcript` (`:294`) — reuse `fetchAgentProposals`/`reviewAgentProposal` for the onboarding review sheet; add new fns for the onboarding TTS fetch + WS session helper.

---

## Shared Patterns

### No-Raw-Transcript Boundary (SEC-05 / D-14) — CRITICAL
**Source:** `backend/app/services/journal_processing.py:232-255` (`validate_journal_processing_result`) + `journal_ai/adk_processor.py:41-56` (`include_contents="none"`, state `rawTranscriptStored=False`).
**Apply to:** `onboarding_ai/adk_processor.py`, `onboarding_processing.py`, every audit payload, the WS route's transient transcript.
- `include_contents="none"` on the LlmAgent; per-stage extraction only (no cross-stage history).
- Post-extraction echo guard: reject if normalized transcript substring appears in serialized result (>24 chars).
- Audit payloads carry only state metadata (stage, counts, provider, `rawTranscriptStored=False`) — never text.
- Transcript lives in process memory for the extraction turn only; never written to Mongo (no "resume" persistence).

### Owner Scoping / Auth
**Source:** `backend/app/core/auth.py:55` (`verify_firebase_id_token(token: str) -> dict`, the raw-token primitive) and `:88` (`verify_firebase_token`, the HTTP `Security(HTTPBearer)` dependency that wraps it); `backend/app/services/actors.py:40-83` (`get_owner_actor` → `require_owner_actor`, which depend on the HTTP `verify_firebase_token`); `routes.py` uses `Depends(require_owner_actor)`.
**Apply to:** all onboarding HTTP routes directly (via `Depends(require_owner_actor)`); the WS route must **call `verify_firebase_id_token(token)` directly before `ws.accept()`** (Pitfall 3) — NOT the HTTP `verify_firebase_token` dependency, which cannot read a raw WS token — then mirror the owner-context construction, namespace in-memory state by `owner_id`, and close 4003 on mismatch.

### Proposal Persist + Review Reuse
**Source:** `backend/app/services/agent_proposals.py:31-70` (persist) and `:82-202` (review/confirm-edit-ignore + audit + duplicate warnings).
**Apply to:** all four stages. Persona is the only branch needing new write-target logic (singleton `profile_settings`, see Pattern 5 above). D-12: no save gate — unresolved proposals simply stay `status="pending"` (default behavior of `list_pending_proposals`), surfaced on dashboard.

### Provider Construction / Settings Resolution
**Source:** `journal_processing.py:224-228` (`build_stt_provider()` factory) + `google_stt.py:13-27` (settings-resolved constructor with config guard).
**Apply to:** `google_stt_streaming.py`, `tts_cache.py`, and the WS route's provider build. New settings fields (streaming model/timeouts, TTS voice) are additive on `get_settings()` with defaults.

### StrictAiModel for AI Output
**Source:** `journal_ai/schemas.py:10-11` (`ConfigDict(extra="forbid")`).
**Apply to:** all `onboarding_ai/schemas.py` extraction models (V5 input validation).

### Test Fakes
**Source:** `voice/fakes.py:13-43` (`@dataclass` + `calls` recording).
**Apply to:** `FakeStreamingSpeechToTextProvider` (new) — drives WS route + streaming unit tests without Google calls; reuse `FakeTextToSpeechProvider` for TTS cache tests.

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `backend/app/services/voice/google_stt_streaming.py` (`stream()` body) | provider | streaming | No streaming STT exists yet. Constructor/config/lazy-import are analog-backed by `google_stt.py`; the async `SpeechAsyncClient.streaming_recognize` generator body is net-new — follow research §Code Examples (MEDIUM-confidence enum names, HIGH-confidence request/response shape). |
| WS bridge logic in `routes_onboarding.py` | route | streaming | No WebSocket route exists in the codebase. HTTP shape + auth chain are analog-backed; the two-task producer/consumer `asyncio.Queue` bridge + Cloud Run session-affinity handling are net-new (research Pattern 2). |

---

## Metadata

**Analog search scope:** `backend/app/services/voice/`, `backend/app/services/journal_ai/`, `backend/app/services/{agent_proposals,journal_processing,snapshot_store,actors}.py`, `backend/app/models/stillhere.py`, `backend/app/api/routes.py`, `frontend/src/app/onboarding/live/page.tsx`, `frontend/src/app/(main)/journal/new/page.tsx`, `frontend/src/lib/stillhere-data.ts`
**Files scanned:** ~14
**Pattern extraction date:** 2026-06-08
</content>
