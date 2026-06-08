# Phase 04 Pattern Map - Real Journal System

**Phase:** implement-real-journal-system-and-replace-mock-journal-place  
**Generated:** 2026-06-08  
**Inputs read:** `04-CONTEXT.md`, `04-RESEARCH.md`, `04-UI-SPEC.md`, `04-AI-SPEC.md`

## Scope

This phase replaces the mock Journal with a real authenticated voice Journal workflow:

1. Browser records audio and uploads a completed `Blob` after stop.
2. Backend authenticates the owner, uploads temporary audio to owner-scoped GCS, transcribes through shared Google STT, and deletes temp audio unless a short review TTL is needed.
3. Gemini/ADK processes the transient transcript into a polished draft, paragraphs, structured annotations, and setup proposal drafts.
4. Backend persists only polished Journal state, annotation metadata, source metadata, and `agent_proposals` refs. Raw transcripts are transient only.
5. Owner reviews every proposal through the existing proposal review gate before saved Journal entries can be finalized.

## Likely File Impact Extracted From Phase Docs

### Backend Dependencies And Config

- `backend/requirements.txt`
- `.env.example`
- `backend/README.md`
- `backend/app/core/config.py`
- `backend/app/core/database.py`

### Backend Models And Routes

- `backend/app/models/stillhere.py`
- `backend/app/api/routes.py`
- Optional split route module if the planner keeps `routes.py` thin, for example `backend/app/api/journal_routes.py`.

### Backend Services

- `backend/app/services/voice/types.py`
- `backend/app/services/voice/google_stt.py`
- `backend/app/services/voice/google_tts.py`
- `backend/app/services/voice/fake_tts.py`
- `backend/app/services/voice/storage.py`
- `backend/app/services/journal_ai/schemas.py`
- `backend/app/services/journal_ai/prompts.py`
- `backend/app/services/journal_ai/adk_processor.py`
- `backend/app/services/journal_processing.py`
- `backend/app/services/journal_store.py`
- `backend/app/services/agent_extraction.py`
- `backend/app/services/agent_proposals.py`
- `backend/app/services/snapshot_store.py`
- Optional cleanup helper if GCS deletion grows beyond `snapshot_store.py`.

### Backend Tests And Evals

- `backend/tests/conftest.py`
- `backend/tests/test_voice_service.py`
- `backend/tests/test_voice_artifacts.py`
- `backend/tests/test_journal_processing.py`
- `backend/tests/test_journal_api.py`
- `backend/tests/test_journal_proposals.py`
- `backend/tests/test_journal_ai_evals.py`
- Existing tests likely extended: `backend/tests/test_actor_scope.py`, `backend/tests/test_audit.py`, `backend/tests/test_agent_proposal_review.py`, `backend/tests/test_frontend_snapshot_contract.py`.

### Frontend

- `frontend/src/lib/stillhere-data.ts`
- `frontend/src/lib/stillhere-contract.ts`
- `frontend/src/app/(main)/journal/page.tsx`
- `frontend/src/app/(main)/journal/new/page.tsx`
- `frontend/src/app/(main)/profile/plan/routines/page.tsx`
- `frontend/tests/e2e/app-shell.spec.ts`
- `frontend/package.json` / `frontend/package-lock.json` if Promptfoo is added.
- `frontend/evals/journal.promptfoo.json` if the planner accepts the AI spec eval recommendation.

### Documentation Likely Touched During Implementation

- `Documents/BACKEND_API.md`
- `Documents/UI_SPEC.md`
- `backend/README.md`
- Possibly `.planning/REQUIREMENTS.md` for traceability cleanup.

## Cross-Cutting Data Flow Pattern

Use this as the planning spine:

```text
/journal/new
  MediaRecorder.stop()
  FormData(audio, mimeType, durationMs, retention intent)
  apiRequest(... FormData-safe auth)
    -> POST /api/journal/entries/process
      require_owner_actor
      journal_entries: processing
      GCS temp object: owners/{userId}/journal/tmp/{processingId}/{artifactId}.webm
      shared voice.transcribe(gcs_uri)
      transient transcript local variable only
      JournalAiProcessor -> polishedDraft, paragraphs, annotations, proposal drafts
      validate schema/spans/no raw transcript/full Routine fields
      journal_entries: review_ready, polished content only
      agent_proposals: source="voice_journal", source refs
      audit ids/counts/states only
      cleanup temp audio or keep short TTL for consent-at-save
    <- review-ready Journal entry + proposals

Owner review
  tag/modal confirm | edit-confirm | ignore
    -> POST /api/agent/proposals/{proposal_id}/review
      existing proposal review writes contacts/assets/routines
      Journal annotation updated with status + setupRecordId

Save
  -> POST/PATCH /api/journal/entries/{entry_id}/save
      server checks every linked proposal is confirmed/edit_confirmed/ignored
      no-consent save deletes temp audio
      consent save creates durable voice_artifacts metadata
      journal_entries: saved
```

## Backend Route Pattern

**Likely files:** `backend/app/api/routes.py`, optional `backend/app/api/journal_routes.py`  
**Role/data flow:** Thin HTTP boundary. It must authenticate the owner, validate request/response models, pass `ActorContext` and `request_id` into services, and return typed Pydantic responses.  
**Closest analog:** `backend/app/api/routes.py`

Current protected owner routes follow this shape:

```python
@router.get("/api/me/bootstrap", response_model=StillHereSnapshot)
async def bootstrap(actor: ActorContext = Depends(require_owner_actor)) -> StillHereSnapshot:
    return await load_snapshot(actor.owner_user_id)

@router.post("/api/agent/proposals/{proposal_id}/review", response_model=ProposalReviewResponse)
async def review_agent_proposal(
    proposal_id: str,
    payload: ProposalReviewRequest,
    request: Request,
    actor: ActorContext = Depends(require_owner_actor),
) -> ProposalReviewResponse:
    return await agent_proposals.review_agent_proposal(
        actor=actor,
        proposal_id=proposal_id,
        request=payload,
        request_id=request_id_from_headers(request.headers),
    )
```

Planner/executor should follow:

- Every Journal route uses `actor: ActorContext = Depends(require_owner_actor)`.
- Never accept a body `userId` as authorization. Owner scope is `actor.owner_user_id`.
- Use explicit `response_model=...` for list/process/save/delete responses.
- Keep multipart upload parsing in the route only far enough to validate the file presence and pass an `UploadFile`/request DTO to the service.
- For write routes, derive `request_id` through `request_id_from_headers(request.headers)`.
- Return 404 for cross-owner Journal/proposal/artifact access, matching proposal review.

Likely Journal route surface:

- `GET /api/journal/entries`
- `POST /api/journal/entries/process`
- `GET /api/journal/entries/{entry_id}`
- `POST` or `PATCH /api/journal/entries/{entry_id}/save`
- `DELETE /api/journal/entries/{entry_id}`
- Optional `POST /api/journal/entries/{entry_id}/cancel` or `/cleanup` for retake/cancel.

## Backend Model Pattern

**Likely file:** `backend/app/models/stillhere.py`  
**Role/data flow:** Shared Pydantic API/domain contracts for Journal entries, annotations, artifacts, voice processing responses, and proposal source refs.  
**Closest analog:** Existing `APIModel`, `Routine`, and proposal models in `backend/app/models/stillhere.py`

Current model conventions:

```python
class APIModel(BaseModel):
    model_config = ConfigDict(extra="ignore")

class Routine(APIModel):
    id: str
    title: str = ""
    recipient: str = ""
    recipientContactId: str = ""
    frequency: RoutineFrequency = "One-time"
    dateRule: str = "Immediate after verification"
    channel: RoutineChannel = "Voice Call"
    actionMessage: str = ""
    useVoiceClone: bool = False
    status: RoutineStatus = "Draft"

class AgentProposalRecord(AgentProposalDraft):
    id: str
    userId: str
    source: EvidenceSource
    visibility: EvidenceVisibility = "owner_private"
    status: ProposalStatus = "pending"
    schemaVersion: str = "agent_proposal.v1"
    redactionPolicyVersion: str = "redaction.v1"
```

Planner/executor should follow:

- Add Journal models in the same camelCase API style as existing models.
- Keep `extra="ignore"` for public API models unless AI-output-only schemas intentionally use `extra="forbid"`.
- Reuse `Routine` exactly for routine proposal payloads. Do not create a partial routine shape for Journal.
- Extend `EvidenceSource` if needed, but `voice_journal` already exists and should be reused for proposals/memory.
- Add source refs to `AgentProposalRecord` if the preferred path is chosen:
  - `sourceRecordId: str | None = None`
  - `sourceAnnotationId: str | None = None`
- Preserve proposal statuses: `pending`, `shown`, `confirmed`, `edit_confirmed`, `ignored`, `validation_failed`.

Suggested Journal model family:

```python
JournalEntryStatus = Literal["processing", "review_ready", "saved", "archived", "deleted", "failed"]
JournalAnnotationStatus = Literal["pending_review", "confirmed", "edit_confirmed", "ignored", "linked"]
JournalAnnotationType = Literal["asset", "contact", "routine", "hashtag", "entity"]

class JournalTextRange(APIModel):
    paragraphId: str
    start: int = Field(ge=0)
    end: int = Field(gt=0)

class JournalAnnotation(APIModel):
    id: str
    type: JournalAnnotationType
    range: JournalTextRange
    displayLabel: str
    confidence: float = Field(default=0.0, ge=0, le=1)
    status: JournalAnnotationStatus = "pending_review"
    proposalId: str | None = None
    setupRecordId: str | None = None
    targetRoute: str | None = None
```

Hard model boundary:

- `JournalEntryRecord` may store polished draft/paragraphs/annotations/source metadata.
- It must include `rawTranscriptStored: False` in source metadata.
- It must not have `rawTranscript`, `transcript`, `prompt`, or provider output blob fields.

## Mongo Index And Collection Pattern

**Likely file:** `backend/app/core/database.py`  
**Role/data flow:** Ensure owner-scoped query performance and uniqueness.  
**Closest analog:** `ensure_indexes()` in `backend/app/core/database.py`

Current pattern:

```python
scoped_collections = [
    "contacts",
    "assets",
    "routines",
    "checkins",
    "agent_runs",
    "audit_logs",
    "memory_chunks",
    "agent_proposals",
]

for name in scoped_collections:
    await db[name].create_index([("userId", 1)])

await db["agent_proposals"].create_index([("userId", 1), ("status", 1), ("createdAt", -1)])
await db["agent_proposals"].create_index([("userId", 1), ("proposalType", 1)])
await db["agent_proposals"].create_index([("userId", 1), ("source", 1)])
```

Planner/executor should follow:

- Add `journal_entries` and `voice_artifacts` to `scoped_collections`.
- Add unique compound indexes, not global IDs:
  - `journal_entries`: unique `("userId", 1), ("id", 1)`
  - `voice_artifacts`: unique `("userId", 1), ("id", 1)`
- Add list/status indexes:
  - `journal_entries`: `("userId", 1), ("createdAt", -1)` and `("userId", 1), ("status", 1)`
  - `voice_artifacts`: `("userId", 1), ("createdAt", -1)` and `("userId", 1), ("journalEntryId", 1)`
- If proposal source refs are added, add an index such as `("userId", 1), ("sourceRecordId", 1)`.

## Config And Dependency Pattern

**Likely files:** `backend/app/core/config.py`, `backend/requirements.txt`, `.env.example`, `backend/README.md`  
**Role/data flow:** Centralize Google STT/GCS/Journal AI settings and keep local/test defaults fail-closed for production paths.  
**Closest analog:** Existing `Settings` in `backend/app/core/config.py`

Current config style:

```python
class Settings(BaseModel):
    mongodb_uri: str = Field(default_factory=lambda: os.getenv("MONGODB_URI", ""))
    gemini_api_key: str = Field(default_factory=lambda: os.getenv("GEMINI_API_KEY", ""))
    stillhere_gemini_model: str = Field(
        default_factory=lambda: os.getenv("STILLHERE_GEMINI_MODEL", "gemini-3.5-flash")
    )
    cors_origins: list[str] = Field(
      default_factory=lambda: _csv_env("CORS_ORIGINS", "http://localhost:3000")
    )
```

Planner/executor should follow:

- Add env fields as explicit `Settings` properties. Avoid ad hoc `os.getenv` in services.
- Use `_csv_env` for `STILLHERE_SPEECH_LANGUAGE_CODES`.
- Add dependency packages:
  - `google-cloud-speech`
  - `google-cloud-storage`
  - `google-cloud-texttospeech`
  - `python-multipart`
  - Optional eval/tracing deps if accepted from AI spec: `arize-phoenix-otel`, `openinference-instrumentation-google-genai`.
- Production Journal processing must fail closed when required Google/STT/GCS config is missing. Existing deterministic extraction fallback is not a product fallback.

Likely settings:

```text
GOOGLE_CLOUD_PROJECT
STILLHERE_SPEECH_LOCATION
STILLHERE_SPEECH_RECOGNIZER
STILLHERE_SPEECH_MODEL
STILLHERE_SPEECH_LANGUAGE_CODES
STILLHERE_AUDIO_BUCKET
STILLHERE_AUDIO_TEMP_TTL_DAYS
STILLHERE_VOICE_CONSENT_VERSION
JOURNAL_AI_MODEL
JOURNAL_AI_PROMPT_VERSION
JOURNAL_AI_MAX_OUTPUT_TOKENS
JOURNAL_MAX_RECORDING_SECONDS
JOURNAL_STT_TIMEOUT_SECONDS
```

## Shared Voice Service Pattern

**Likely files:** `backend/app/services/voice/*`  
**Role/data flow:** Shared provider boundary for STT/TTS and GCS audio storage. Journal calls this layer; no Journal-only STT helper.  
**Closest analog:** Existing service modules under `backend/app/services/` use typed functions and dependency-injected fakes in tests.

Planner/executor should follow:

- Create a narrow provider interface in `voice/types.py`.
- Keep STT and TTS in the same voice package, but expose no user-visible TTS route in Phase 04.
- Isolate blocking Google SDK calls with `asyncio.to_thread(...)`.
- Prefer GCS URI batch recognition for stop-after-recording upload.
- Use owner-scoped object paths:
  - temp: `owners/{userId}/journal/tmp/{processingId}/{artifactId}.webm`
  - durable: `owners/{userId}/journal/audio/{journalEntryId}/{artifactId}.webm`
- Unit tests inject fake STT/TTS/storage providers. Real local UAT requires Google credentials.

Sketch:

```python
class SpeechToTextProvider(Protocol):
    async def transcribe_gcs_audio(self, request: TranscriptionRequest) -> TranscriptionResult: ...

class TextToSpeechProvider(Protocol):
    async def synthesize(self, request: SynthesisRequest) -> SynthesizedAudio: ...
```

Storage rules:

- Upload original browser MIME and size metadata.
- Delete temp objects on cancel, retake, STT failure, LLM failure, no-consent save, Journal delete, and account reset.
- Durable audio artifact metadata exists only after explicit owner consent.

## Journal AI Processing Pattern

**Likely files:** `backend/app/services/journal_ai/*`, `backend/app/services/journal_processing.py`, `backend/app/services/agent_extraction.py`  
**Role/data flow:** Convert transient transcript into a faithful owner-review draft and setup proposal drafts.  
**Closest analog:** `backend/app/services/agent_extraction.py`, but with stricter production behavior.

Existing extraction has redaction checks:

```python
def assert_redacted_extraction(raw_transcript: str, extraction: TranscriptExtraction) -> None:
    serialized = extraction.model_dump_json().lower()
    normalized_transcript = " ".join(raw_transcript.split()).lower()
    if normalized_transcript and len(normalized_transcript) > 24:
        if normalized_transcript in " ".join(serialized.split()):
            raise ValueError("extraction contains the raw transcript")

    for marker in FORBIDDEN_TEXT_MARKERS:
        if marker in serialized:
            raise ValueError(f"extraction contains forbidden marker: {marker}")
```

But existing extraction also has a test-friendly fallback:

```python
if not use_gemini or not get_settings().gemini_api_key:
    return deterministic_fixture_extraction(transcript)
```

Planner/executor should follow:

- Reuse or extend the redaction assertion pattern.
- Do not reuse the deterministic fixture fallback for production Journal processing.
- The Journal AI output schema should be stricter than public API models, likely `ConfigDict(extra="forbid")`.
- Validate:
  - JSON/schema shape.
  - Annotation ranges against polished paragraphs.
  - Quote/range agreement if a quote field is used.
  - Proposal refs link to annotations.
  - Routine proposals include the full `Routine` contract.
  - No raw transcript echo or forbidden markers in persisted output.
- Retry only schema/span/enum/field validation failures, with compact non-sensitive error summaries.
- Never store ADK session history, prompts containing transcript text, raw transcript, or transcript-derived vector memory.

AI spec pattern to preserve:

```text
JournalProcessingService.process_recording(...)
1. Create owner-scoped journal_entries record in processing.
2. Upload temp audio.
3. Call shared STT provider and keep transcript local.
4. Call JournalAiProcessor.process_transient_transcript(...).
5. Validate schema, no-raw-transcript echo, spans, proposal links, full routine fields.
6. Persist polished draft only.
7. Create agent_proposals with source refs.
8. Delete temp audio unless short TTL review handling needs it.
9. Audit ids/counts/states only.
```

## Journal Store Pattern

**Likely file:** `backend/app/services/journal_store.py`  
**Role/data flow:** Owner-scoped CRUD, lifecycle transitions, annotation updates, save gating, artifact cleanup.  
**Closest analogs:** `snapshot_store.py` for owner-scoped collection access and reset; `agent_proposals.py` for state transitions.

Current owner-scoped persistence pattern:

```python
await db[collection_name].update_one(
    {"userId": user_id, "id": item.id},
    {
        "$set": document,
        "$setOnInsert": {"createdAt": now},
    },
    upsert=True,
)
```

Current reset pattern:

```python
for collection_name in OWNER_DATA_COLLECTIONS:
    result = await db[collection_name].delete_many({"userId": user_id})
    counts[collection_name] = _deleted_count(result)
```

Planner/executor should follow:

- Query/mutate `journal_entries` by `{"userId": user_id, "id": entry_id}`.
- Save transitions:
  - `processing` -> `review_ready`
  - `review_ready` -> `saved`
  - any cleanup failure path -> `failed` with a non-sensitive `failedReasonCode`
  - delete can hard-delete or mark `deleted`, but phase docs require associated artifacts deleted.
- Save gating is server-side. The frontend disabled state is UX only.
- When proposals exist, fetch linked proposal statuses and require all to be `confirmed`, `edit_confirmed`, or `ignored`.
- Annotation state should update close to proposal review. Preferred path: `agent_proposals.review_agent_proposal` calls a Journal update hook in the same backend flow after status change.
- Do not store setup payloads inside Journal annotations. Store `proposalId`, `setupRecordId`, `status`, and `targetRoute`.

## Proposal Review Integration Pattern

**Likely file:** `backend/app/services/agent_proposals.py`  
**Role/data flow:** Existing durable setup gate for contacts/assets/routines. Journal suggestions must use this path.  
**Closest analog:** `review_agent_proposal()`

Current review pattern:

```python
proposal_doc = await db["agent_proposals"].find_one({"userId": user_id, "id": proposal_id})
if proposal_doc is None:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Proposal not found")

review_payload = proposal.reviewPayload if request.action == "confirm" else request.editedPayload
collection_name, setup_item = _validated_setup_item(proposal.proposalType, review_payload)

await db[collection_name].update_one(
    {"userId": user_id, "id": setup_item.id},
    {"$set": document, "$setOnInsert": {"createdAt": now}},
    upsert=True,
)
```

Current audit payload is state-only:

```python
payload={
    "proposalId": proposal.id,
    "proposalType": proposal.proposalType,
    "status": proposal.status,
    "setupCollection": setup_collection,
    "setupRecordId": setup_record_id,
    "warningCount": warning_count,
}
```

Planner/executor should follow:

- Keep confirm/edit-confirm/ignore as the only setup write actions.
- Do not let Journal route code write `contacts`, `assets`, or `routines` directly from AI output.
- Add Journal source refs to proposal records so the review service can update the linked annotation.
- Preserve duplicate warning behavior. Warnings do not block writes and do not auto-merge.
- Validation failure writes no setup record and updates proposal status to `validation_failed`.
- For routine proposals, `_validated_setup_item()` already returns `Routine.model_validate(...)`; ensure edited routine payloads include all current fields:
  - `title`
  - `recipient`
  - `recipientContactId`
  - `frequency`
  - `dateRule`
  - `channel`
  - `actionMessage`
  - `useVoiceClone`
  - `status`

## Audit Redaction Pattern

**Likely files:** `backend/app/services/audit.py`, all Journal write services/routes  
**Role/data flow:** Record operational evidence without sensitive values.  
**Closest analog:** `record_audit_event()` and `summarize_payload()`

Current sensitive field allowlist:

```python
SENSITIVE_FIELD_NAMES = {
    "accessDetails",
    "actionMessage",
    "cancelInstructions",
    "documentsLocation",
    "message",
    "notes",
    "privateMessage",
    "recoveryInstructions",
    "secretPassphrase",
    "unlockPhrase",
}
```

Current summary behavior:

```python
summary = {
    "topLevelFields": [],
    "fieldNames": [],
    "sensitiveFieldNames": [],
    "listCounts": {},
}
```

Planner/executor should follow:

- Extend `SENSITIVE_FIELD_NAMES` for Journal-specific sensitive fields if introduced:
  - `polishedDraft`
  - `paragraphs`
  - `displayLabel` if labels may contain private people/assets
  - `transcript`
  - `rawTranscript`
  - `audioObjectPath`
  - `gcsUri`
- Prefer custom state-only payloads for Journal audit events:
  - `journalEntryId`
  - `processingId`
  - `status`
  - `proposalCount`
  - `annotationCount`
  - `audioDurationMs`
  - `sttProvider`
  - `sttModel`
  - `processingModel`
  - `promptVersion`
  - `rawTranscriptStored: false`
  - `errorCode`
- Never audit:
  - raw transcript
  - polished draft text
  - paragraph text
  - full proposal payload values
  - GCS object URI/path if it is sensitive
  - contact details, private messages, asset access details, passphrases.

Test pattern to copy:

```python
serialized = str(fake_db["audit_logs"].documents)
assert "private check-in note" not in serialized
assert "raw transcript" not in serialized.lower()
assert "password" not in serialized.lower()
```

## Fake Mongo Test Pattern

**Likely files:** `backend/tests/conftest.py`, new Journal tests  
**Role/data flow:** Unit/API tests use in-memory fake collections and monkeypatch service modules to the same fake DB.  
**Closest analog:** `backend/tests/conftest.py`

Current fake collection supports:

```python
async def insert_one(self, document: dict) -> object:
    self.operations.append(("insert_one", dict(document)))
    self.documents.append(dict(document))
    return object()

async def update_one(self, query: dict, update: dict, upsert: bool = False) -> object:
    self.operations.append(("update_one", {"query": dict(query), "update": dict(update), "upsert": upsert}))
    for document in self.documents:
        if _matches(document, query):
            if "$set" in update:
                document.update(update["$set"])
            return object()
```

Current fixture patches service-level imports:

```python
monkeypatch.setattr(database, "get_database", lambda: db)
monkeypatch.setattr(actors, "get_database", lambda: db)
monkeypatch.setattr(audit, "get_database", lambda: db)
monkeypatch.setattr(snapshot_store, "get_database", lambda: db)
monkeypatch.setattr(routes, "get_database", lambda: db)
```

Planner/executor should follow:

- Patch every new service module that imports `get_database`, for example `journal_store`, `journal_processing`, `agent_proposals`, and route modules.
- Extend `FakeCollection` only as needed. Journal tests may need:
  - `delete_one`
  - `$in`
  - `$setOnInsert` on existing upserts if behavior matters
  - sort/limit if list order is asserted.
- Prefer service-level tests for orchestration and route tests for auth/serialization.
- Use two-owner fixtures for all Journal entry/artifact/proposal routes.
- Use canary raw transcript strings and assert absence from:
  - `journal_entries`
  - `agent_proposals`
  - `memory_chunks`
  - `agent_runs`
  - `audit_logs`
  - fake traces if implemented.

## Owner Scope Test Pattern

**Likely files:** `backend/tests/test_journal_api.py`, `backend/tests/test_actor_scope.py`  
**Role/data flow:** Prove every route/query ignores client owner IDs and only uses Firebase token owner.  
**Closest analogs:** `test_actor_scope.py`, `test_agent_proposal_review.py`

Current route test pattern:

```python
firebase_tokens["owner-a-token"] = {"uid": "owner_a", "email": "a@example.com"}
response = client.get(
    "/api/me/bootstrap",
    headers={"Authorization": "Bearer owner-a-token"},
)
assert fake_db["contacts"].operations[-1] == ("find", {"userId": "owner_a"})
```

Current cross-owner proposal test:

```python
with pytest.raises(HTTPException) as exc:
    await agent_proposals.review_agent_proposal(
        actor=_owner_actor("owner_b"),
        proposal_id="proposal_owner_a",
        request=ProposalReviewRequest(action="confirm"),
    )

assert exc.value.status_code == 404
assert fake_db["contacts"].documents == []
```

Planner/executor should add tests for:

- Owner B cannot list/read/save/delete Owner A Journal entries.
- Owner B cannot confirm a proposal linked to Owner A Journal.
- Owner B cannot read/delete Owner A voice artifact metadata.
- Owner B cannot cause setup writes from Owner A proposal.
- Account reset deletes only Owner A Journal/audio metadata and leaves Owner B data.

## Frontend API Helper Pattern

**Likely file:** `frontend/src/lib/stillhere-data.ts`  
**Role/data flow:** Typed API client for Journal and proposal helpers, with existing Firebase bearer token behavior.  
**Closest analog:** `apiRequest<T>()`

Current auth behavior:

```ts
if (typeof window !== "undefined") {
  const token = sessionStorage.getItem("firebase_id_token");
  if (!authToken && token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
}
```

Current JSON body behavior is unsafe for `FormData`:

```ts
if (requestInit.body && !headers.has("Content-Type")) {
  headers.set("Content-Type", "application/json");
}
```

Planner/executor should follow:

- Keep all Journal helpers in `stillhere-data.ts` unless the file becomes unmanageable.
- Make `apiRequest` FormData-safe:

```ts
const isFormData =
  typeof FormData !== "undefined" && requestInit.body instanceof FormData;

if (requestInit.body && !isFormData && !headers.has("Content-Type")) {
  headers.set("Content-Type", "application/json");
}
```

- Do not manually set multipart `Content-Type`; the browser must set the boundary.
- Export typed Journal helpers:
  - `fetchJournalEntries()`
  - `processJournalRecording(formData)`
  - `saveJournalEntry(entryId, payload)`
  - `deleteJournalEntry(entryId)`
  - `cancelJournalEntry(entryId)` if planned.
  - `reviewAgentProposal(...)` if not already exported.
- Preserve `StillHereApiError`, `stillHereErrorMessage`, and auth-session handling.

## Frontend Routine Contract Pattern

**Likely files:** `frontend/src/lib/stillhere-data.ts`, `frontend/src/lib/stillhere-contract.ts`, `frontend/src/app/(main)/profile/plan/routines/page.tsx`  
**Role/data flow:** Journal routine proposal modal must edit the same full `Routine` shape the backend manages.  
**Closest analogs:** `Routine` type and Routines module page.

Current frontend `Routine` type:

```ts
export type Routine = {
  id: string;
  title: string;
  recipient: string;
  recipientContactId: string;
  frequency: "One-time" | "Annual" | "Monthly";
  dateRule: string;
  channel: "Voice Call" | "WhatsApp" | "SMS" | "Email";
  actionMessage: string;
  useVoiceClone: boolean;
  status: "Active" | "Paused" | "Draft";
};
```

Current contract list:

```ts
export const ROUTINE_FIELDS = [
  "id",
  "title",
  "recipient",
  "recipientContactId",
  "frequency",
  "dateRule",
  "channel",
  "actionMessage",
  "useVoiceClone",
  "status",
] as const satisfies readonly (keyof Routine)[];
```

Current module page fields:

```tsx
<ModuleField label="Title">...</ModuleField>
<ModuleField label="Recipient">...</ModuleField>
<ModuleField label="Recipient contact">...</ModuleField>
<ModuleField label="Frequency">...</ModuleField>
<ModuleField label="Date rule">...</ModuleField>
<ModuleField label="Channel">...</ModuleField>
<ModuleField label="Status">...</ModuleField>
<ModuleField label="Use voice clone">...</ModuleField>
<ModuleField label="Action message">...</ModuleField>
```

Planner/executor should follow:

- Journal routine proposal modal must expose the full routine contract, not only frequency/recipient/action.
- Reuse `ROUTINE_FREQUENCIES`, `ROUTINE_CHANNELS`, and `ROUTINE_STATUSES`.
- Use `ModuleTextInput`, `ModuleSelect`, `ModuleContactSelect`, `ModuleToggle`, and `ModuleTextArea` where the modal needs editable controls.
- After confirm/edit-confirm, the routine must appear under `/profile/plan/routines` because the backend wrote to `routines` through proposal review.
- Update the current footer note in `profile/plan/routines/page.tsx`; it currently says Journal routine confirmation is deferred.

## Journal List Page Pattern

**Likely file:** `frontend/src/app/(main)/journal/page.tsx`  
**Role/data flow:** Backend-backed owner list, blank state for new users, delete confirmation, FAB to `/journal/new`.  
**Closest analog:** Current `journal/page.tsx` plus E2E smoke test.

Current list page uses:

```tsx
<AppScreen aria-label="Journal entries">
  <AppHeader
    icon={Leaf}
    iconLabel="Journal themes"
    subtitle="A gentle record of your days"
    title="Journal"
  />
  ...
  <AppFab href="/journal/new" icon={Plus} label="Create journal entry" />
</AppScreen>
```

UI spec copy to preserve:

```text
No journal entries yet
Record a note when you are ready. Nothing is sent to AI or saved as a legacy instruction until you review it.
```

Planner/executor should follow:

- Replace static list with `fetchJournalEntries()` on mount.
- Keep blank users blank. Do not seed Emma/Daniel/demo text.
- Show loading, error, empty, and saved-entry states.
- Saved entries should show polished draft excerpts only.
- Delete action should use the existing confirmation modal pattern and copy:
  - "Delete entry"
  - "This will permanently delete this journal entry and its associated audio."
- Delete must call backend and remove only after success or show an error.

## Journal New Page Pattern

**Likely file:** `frontend/src/app/(main)/journal/new/page.tsx`  
**Role/data flow:** Browser recording, upload/process state, review draft, annotation chips/tags, proposal review modals, retake/cancel cleanup, save gate.  
**Closest analog:** Current mock page, but replace every timer/static draft path.

Current mock behavior to remove:

```tsx
const timer = window.setTimeout(() => {
  setIsRecording(false);
  setShowReview(true);
}, 4000);

await new Promise((resolve) => window.setTimeout(resolve, 800));
```

Current inline annotation style to preserve as a visual pattern:

```tsx
const entityStyle: CSSProperties = {
  WebkitBoxDecorationBreak: "clone",
  boxDecorationBreak: "clone",
};

const entityClass =
  "journal-entity inline cursor-pointer rounded-[0.35em] px-[0.18em] py-[0.04em] font-semibold transition-colors";
```

Planner/executor should follow:

- Keep recording blind/immersive. Do not show live transcript.
- Use `navigator.mediaDevices.getUserMedia({ audio: true })` and `MediaRecorder`.
- Track elapsed duration with a real timer.
- Pick MIME type with `MediaRecorder.isTypeSupported(...)`, likely:
  - `audio/webm;codecs=opus`
  - `audio/webm`
  - `audio/mp4`
  - browser default.
- On stop:
  - collect the blob,
  - create `FormData`,
  - append `audio`, `durationMs`, `mimeType`, and retention consent intent if present,
  - call the Journal processing helper.
- `Processing...` means backend processing, not a hardcoded timeout.
- Render returned paragraphs and annotations from backend ranges.
- If proposals exist, disable "Save journal entry" until every proposal is confirmed/edit-confirmed/ignored.
- Retake/cancel should call cleanup when an entry/process exists, then discard local blob/state.
- Save without audio retention consent should complete with no durable audio artifact.
- If audio retention consent is offered, copy must be explicit that it stores candidate audio only and does not create a voice clone.

Use UI spec copy:

```text
Primary CTA: Save journal entry
Error: StillHere could not process your audio. Please check your connection and try again.
```

## Proposal Review Modal Pattern

**Likely file:** `frontend/src/app/(main)/journal/new/page.tsx`, optional extracted component  
**Role/data flow:** Owner reviews an annotation-linked proposal and chooses confirm, edit-confirm, or ignore.  
**Closest analogs:** Current Journal bottom modal, onboarding `ReviewBottomSheet`, settings confirmation modal.

Current accessible app modal pattern:

```tsx
<div
  aria-labelledby="reset-account-title"
  aria-modal="true"
  className="app-modal-overlay"
  role="dialog"
>
  <div className="app-confirm-dialog">
    ...
    <div className="app-confirm-actions">
      <AppButton variant="secondary">Cancel</AppButton>
      <AppButton variant="danger">Reset data</AppButton>
    </div>
  </div>
</div>
```

Current onboarding review bottom sheet pattern:

```tsx
<section
  aria-label={title}
  aria-modal="true"
  className="onboarding-sheet"
  role="dialog"
>
  ...
  <button className="onboarding-edit-details" onClick={onEdit} type="button">
    <Pencil size={17} strokeWidth={2.2} />
    Edit details
  </button>
  <button className="review-save" onClick={onKeep} type="button">
    Keep these people
  </button>
</section>
```

Planner/executor should follow:

- Use `role="dialog"`, `aria-modal="true"`, and an accessible label/title.
- Prefer shared `AppButton`, `IconBadge`, and lucide icons.
- Confirm, edit-confirm, and ignore are explicit actions.
- Edit mode must show typed fields matching proposal type:
  - contact fields from `Contact`
  - asset fields from `Asset`
  - full routine fields from `Routine`.
- Do not use modal state to directly mutate snapshot arrays. Call backend proposal review and then update local Journal annotation/proposal state from the response.
- Keep the current natural inline hashtag style for tags, but the data source is structured annotations.

## Frontend E2E Pattern

**Likely file:** `frontend/tests/e2e/app-shell.spec.ts`  
**Role/data flow:** Smoke routes, no demo leaks, Journal flow assertions with route mocks.  
**Closest analog:** Existing Journal test.

Current Journal smoke:

```ts
await page.goto("/journal");
await expect(page.getByText("No journal entries yet")).toBeVisible();
await expect(page.getByText(/Emma|Daniel|demo_user/i)).toHaveCount(0);

await page.getByRole("link", { name: "Create journal entry" }).click();
await expect(page).toHaveURL(/\/journal\/new$/);
await expect(page.getByRole("heading", { name: "Record your entry" })).toBeVisible();
```

Planner/executor should update/add tests for:

- `/journal` empty state is backend-backed and has no mock names/text.
- `/journal/new` does not show hardcoded draft text after stop.
- Upload uses `FormData` and bearer auth without manual multipart content-type.
- Save is disabled while proposals are unresolved.
- Confirm/edit-confirm/ignore proposal flow enables save.
- Routine proposal modal exposes full `Routine` fields.
- Confirmed routine appears at `/profile/plan/routines` with backend route mocks.
- Retake/cancel calls cleanup endpoint when a processed entry exists.

## Backend Test Coverage Checklist

Add focused tests for:

- Missing auth on every Journal route returns 401.
- Owner scoping on list/read/process/save/delete/artifact/proposal-linked actions.
- Multipart upload rejects missing file, unsupported MIME, oversized upload, over-duration recording, missing provider config.
- Fake STT returns transcript; fake STT error deletes temp audio and stores only non-sensitive failure metadata.
- Journal AI processing persists polished draft/paragraphs/annotations/proposal refs and no raw transcript.
- Annotation range validation rejects invalid spans.
- Proposal review confirm/edit-confirm/ignore updates linked Journal annotation.
- Save gate rejects unresolved proposals and allows save after every linked proposal is resolved.
- No setup record is written during processing.
- Delete and account reset delete voice artifact metadata and call GCS deletion.
- Audit payloads contain ids/counts/states and exclude transcript/draft/private values.

## Anti-Patterns To Block In Planning

- Adding a Journal-only STT helper instead of shared `services/voice`.
- Persisting raw transcript anywhere durable.
- Storing full prompt text if it contains owner transcript.
- Creating contacts/assets/routines directly from Journal processing.
- Letting frontend snapshot writes stand in for proposal review.
- Treating deterministic fixture extraction as a production Journal fallback.
- Manually setting `Content-Type` for `FormData`.
- Showing live transcript during recording.
- Saving Journal entries with unresolved proposals.
- Retaining audio by default or implying saved audio has trained/enabled a voice clone.

## PATTERN MAPPING COMPLETE
