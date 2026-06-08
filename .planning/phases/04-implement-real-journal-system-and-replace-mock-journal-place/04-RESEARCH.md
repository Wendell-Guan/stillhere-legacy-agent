# Phase 04 Research - Real Journal System

**Phase:** implement-real-journal-system-and-replace-mock-journal-place  
**Researched:** 2026-06-08  
**Question:** What do we need to know to plan this phase well?

## Executive Summary

Phase 04 should be planned as a vertical Journal workflow plus shared voice infrastructure:

1. Browser records audio with `MediaRecorder`, uploads the completed blob after stop, and never shows a live transcript.
2. FastAPI receives authenticated multipart upload, stores a temporary GCS object because Speech-to-Text v2 batch recognition requires GCS input, transcribes through a shared Google STT provider, and deletes temporary audio unless the owner later saves with explicit retention consent.
3. Gemini/ADK turns the transient transcript into a polished Journal draft, paragraph spans, typed annotations, and `agent_proposals` for asset/contact/routine setup suggestions.
4. Journal persists polished draft and structured annotations only. Raw transcript must not be stored in journal records, memory chunks, vector indexes, proposals, or audit payloads.
5. Proposal review remains the durable setup gate. Confirm/edit-confirm/ignore actions use `agent_proposals.review_agent_proposal`; Journal annotations link to the proposal and then record final `setupRecordId` or ignored status.
6. Save is gated: if proposals exist, every proposal must be resolved before the Journal entry can move to `saved`.

The current codebase has the owner-scoped API dependency, redacted audit helpers, proposal persistence/review, and routine write path already in place. Missing pieces are voice dependencies/config, shared voice service modules, GCS artifact handling, Journal models/routes/collections/indexes, Journal-specific processing orchestration, frontend recording/upload/review/save code, and new tests.

## Locked Constraints To Preserve

- Real STT uses Google Cloud Speech-to-Text through a shared backend voice service, not a Journal-only helper.
- TTS gets a provider interface and test substitute only; no user-visible TTS endpoint in this phase.
- Recording is stop-after-recording batch transcription. No live streaming transcription.
- Default audio is not durable. Durable audio is owner-scoped GCS only after explicit consent for future voice-clone candidate use.
- Raw transcript is transient only. Persist polished draft content, structured annotations, proposal refs, setup refs, and non-sensitive processing metadata.
- Journal suggestions create `agent_proposals`; setup writes happen only after owner review.
- Routine proposal review must cover the full `Routine` contract: `title`, `recipient`, `recipientContactId`, `frequency`, `dateRule`, `channel`, `actionMessage`, `useVoiceClone`, `status`.
- Existing dirty worktree files include `.planning/PROJECT.md`, `.planning/STATE.md`, `.gitkeep`, and `04-UI-SPEC.md`; this research should not touch them.

## External API Findings

### Google Speech-to-Text v2

- Use the Python client package `google-cloud-speech`. The v2 samples instantiate `SpeechClient`, build `cloud_speech.RecognitionConfig`, create `BatchRecognizeFileMetadata(uri=...)`, and call `client.batch_recognize(...)`.
- `BatchRecognize` is the better fit for this phase because batch requests accept GCS URIs, can handle long files, and align with stop-after-recording upload. Google docs state synchronous `Recognize` is limited to 10 MB or 1 minute, while batch accepts GCS URI input and each file can be up to 8 hours.
- Batch recognition can return inline results with `InlineOutputConfig`, avoiding a second durable transcript output object. For MVP, prefer inline output and do not write transcript results to GCS.
- Recommended recognizer path can use the implicit recognizer initially: `projects/{GOOGLE_CLOUD_PROJECT}/locations/{location}/recognizers/_`.
- Browser-friendly audio is viable: Cloud Speech supports `WEBM_OPUS` and `OGG_OPUS`; `WEBM_OPUS` sample rates must be one of 8000, 12000, 16000, 24000, or 48000 Hz. Use `AutoDetectDecodingConfig` first, and capture/send the browser MIME type for diagnostics.
- Required IAM includes `speech.recognizers.recognize`, granted by `roles/speech.client`. Because batch input reads GCS objects, ensure the Speech-to-Text service agent and the backend service account can read the bucket/object.
- By default, Google says Speech-to-Text does not log customer audio or transcripts unless data logging is enabled. StillHere must still enforce its own retention/deletion guarantees.

Sources:
- https://docs.cloud.google.com/speech-to-text/docs/batch-recognize
- https://docs.cloud.google.com/speech-to-text/docs/quotas
- https://docs.cloud.google.com/speech-to-text/docs/encoding
- https://docs.cloud.google.com/iam/docs/roles-permissions/speech
- https://docs.cloud.google.com/speech-to-text/docs/v1/data-logging

### Google Cloud Storage

- Add `google-cloud-storage`. FastAPI can stream the uploaded file to a GCS object using `Blob.upload_from_file(...)`.
- Use object names that are unguessable and owner scoped, for example:
  - temp: `owners/{userId}/journal/tmp/{processingId}/{artifactId}.webm`
  - durable: `owners/{userId}/journal/audio/{journalEntryId}/{artifactId}.webm`
- Store object metadata in MongoDB, not in the journal body: artifact id, object path, MIME type, size, duration, purpose, consent version, created timestamp, and storage state.
- Deletion should call `blob.reload()` and `blob.delete(if_generation_match=blob.generation)` where possible, matching Google guidance for race-safe deletes.
- Add a bucket lifecycle rule for `journal/tmp/` prefixes as a backstop. Google notes lifecycle rules can take up to 24 hours to take effect, so code-level cleanup remains required on cancel, retake, STT failure, LLM failure, journal delete, and account reset.
- Durable consented artifacts should not rely on lifecycle deletion for normal operation; delete them explicitly when the owner deletes the Journal entry or resets account data.

Sources:
- https://docs.cloud.google.com/storage/docs/samples/storage-stream-file-upload
- https://docs.cloud.google.com/storage/docs/uploading-objects
- https://docs.cloud.google.com/storage/docs/deleting-objects
- https://docs.cloud.google.com/storage/docs/lifecycle
- https://docs.cloud.google.com/python/docs/reference/storage/latest/google.cloud.storage.blob.Blob

### TTS Boundary

- Add a TTS interface in the same voice service layer, but keep it unused by routes. The interface should be narrow, for example `synthesize(text, voice, audio_format) -> SynthesizedAudio`.
- Add a test substitute provider. Do not add user-visible TTS playback, endpoints, or generated audio storage in Phase 04.
- Google Cloud Text-to-Speech Python docs expose `TextToSpeechClient.synthesize_speech(...)`; keeping this behind an interface is enough for this phase.

Sources:
- https://docs.cloud.google.com/python/docs/reference/texttospeech/latest/google.cloud.texttospeech_v1.services.text_to_speech.TextToSpeechClient
- https://docs.cloud.google.com/text-to-speech/docs/samples/tts-quickstart

### Browser Recording And Upload

- `/journal/new` is already a Client Component. That is correct because Next.js says Client Components are needed for state, event handlers, effects, and browser APIs.
- Use `navigator.mediaDevices.getUserMedia({ audio: true })`. MDN notes this requires a secure context and user permission, and the promise may reject or remain pending if the user does not choose.
- Use `MediaRecorder`; when `MediaRecorder.stop()` is called, `dataavailable` delivers the captured media as a `Blob`. Keep a real elapsed timer instead of deriving duration from chunk count.
- Choose MIME type with `MediaRecorder.isTypeSupported(...)`, likely preference order:
  - `audio/webm;codecs=opus`
  - `audio/webm`
  - `audio/mp4`
  - browser default
- Upload with `FormData`. Current `apiRequest` always sets `Content-Type: application/json` when `body` exists; Phase 04 must adjust this for `FormData`, because MDN warns not to manually set multipart `Content-Type`.
- Send auth exactly like existing helpers: `Authorization: Bearer <firebase_id_token>` from session storage or explicit token.

Sources:
- https://nextjs.org/docs/app/getting-started/server-and-client-components
- https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
- https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder/dataavailable_event
- https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest_API/Using_FormData_Objects
- https://fastapi.tiangolo.com/tutorial/request-files/

## Recommended Architecture

### Backend Flow

Recommended request flow for a single recording:

1. `POST /api/journal/entries/process` receives multipart `audio`, `durationMs`, `mimeType`, and optional consent intent.
2. Route requires `require_owner_actor`.
3. Service creates a `journal_entries` record in `processing` state or creates a processing id.
4. Upload audio to temp GCS path.
5. Call shared `voice.transcribe(...)` with GCS URI and provider config.
6. Pass transient transcript into Journal processing service.
7. Journal processing returns polished paragraphs, typed annotations, redacted memories, and proposal drafts.
8. Persist:
   - `journal_entries`: polished draft only, annotations, source metadata, lifecycle `review_ready`, linked proposal ids.
   - `agent_proposals`: proposal records with `source="voice_journal"` and source refs to journal entry/annotation.
   - optional `memory_chunks`: redacted summaries only, never raw transcript.
   - `audit_logs`: state counts and ids only.
9. Delete temp audio immediately unless the draft is still awaiting owner save/retake decision. If audio must survive review so it can later be consent-saved, keep it under temp with TTL cleanup and persist only temp metadata marked non-durable.
10. On save with explicit audio retention consent, move/copy temp audio to durable owner path, create `voice_artifacts` metadata, and set journal source metadata to the artifact id. If no consent, delete temp audio before marking saved.

Planner should decide whether STT processing returns synchronously or returns a job id. For a hackathon MVP, synchronous HTTP processing with a processing UI is simpler, but set explicit upload size/duration caps and request timeouts. If likely recordings exceed Cloud Run/frontend timeout tolerance, plan a job-style `POST process -> GET status` flow.

### Shared Voice Service

Suggested modules:

- `backend/app/services/voice/types.py`: protocols and DTOs for STT/TTS.
- `backend/app/services/voice/google_stt.py`: Google Speech-to-Text v2 implementation.
- `backend/app/services/voice/tts.py`: TTS protocol plus fake/test implementation.
- `backend/app/services/voice/storage.py`: GCS upload/delete helpers for audio artifacts.
- `backend/app/services/journal_processing.py`: orchestration from transcript to polished journal result.
- `backend/app/services/journal_store.py`: journal CRUD, save gating, annotation status updates, artifact cleanup.

Keep `agent_extraction.py` involved for redacted proposal/memory generation, but do not use its deterministic fixture fallback in production Journal processing. Unit tests should inject fake STT/LLM providers. Real local UAT should require Google credentials, per locked decision D-05.

### Data Model

Add Pydantic models in `backend/app/models/stillhere.py` or a nearby journal model module matching current style:

- `JournalEntryStatus = Literal["processing", "review_ready", "saved", "archived", "deleted", "failed"]`
- `JournalAnnotationStatus = Literal["pending_review", "confirmed", "edit_confirmed", "ignored", "linked"]`
- `JournalAnnotationType = Literal["asset", "contact", "routine", "hashtag", "entity"]`
- `JournalParagraph`: `id`, `text`
- `JournalTextRange`: `paragraphId`, `start`, `end`
- `JournalAnnotation`: `id`, `type`, `range`, `displayLabel`, `confidence`, `status`, optional `proposalId`, `setupRecordId`, `targetRoute`
- `JournalSourceMetadata`: `inputType="voice"`, `sttProvider`, `sttModel`, `processingModel`, `promptVersion`, `redactionPolicyVersion`, `rawTranscriptStored=false`, optional `audioArtifactId`
- `JournalEntryRecord`: `id`, `userId`, `status`, `polishedDraft`, `paragraphs`, `annotations`, `proposalIds`, `source`, `createdAt`, `updatedAt`, optional `savedAt`, `failedReasonCode`
- `VoiceArtifactRecord`: `id`, `userId`, optional `journalEntryId`, `objectPath`, `mimeType`, `durationMs`, `sizeBytes`, `purpose="voice_clone_candidate"`, `consentVersion`, `createdAt`, optional `deletedAt`

Add indexes in `backend/app/core/database.py`:

- `journal_entries`: `(userId, createdAt desc)`, unique `(userId, id)`, `(userId, status)`
- `voice_artifacts`: `(userId, createdAt desc)`, unique `(userId, id)`, `(userId, journalEntryId)`
- `agent_proposals`: extend model/indexes if adding `sourceRecordId`/`sourceAnnotationId`

### Proposal Review Integration

Current `agent_proposals.review_agent_proposal` already validates setup payloads and writes `contacts`, `assets`, or `routines`. Phase 04 should extend around it rather than bypass it.

Planning options:

- Preferred: add source refs to `AgentProposalRecord` (`sourceRecordId`, `sourceAnnotationId`) and have proposal review update the linked Journal annotation after confirmation/edit-confirm/ignore. This gives atomic backend state and avoids frontend-only annotation mutation.
- Acceptable for MVP if atomicity is hard: frontend calls proposal review, then calls a Journal annotation update endpoint. This needs careful tests for partial failure and save gating.

The preferred path is cleaner because save gating can be enforced server-side by checking linked proposal statuses and annotation statuses before `journal_entries.status` becomes `saved`.

## File Impact For Planning

Backend likely touched:

- `backend/requirements.txt`: add `google-cloud-speech`, `google-cloud-storage`, `google-cloud-texttospeech`, `python-multipart`.
- `backend/app/core/config.py`: add voice/storage settings:
  - `GOOGLE_CLOUD_PROJECT`
  - `STILLHERE_SPEECH_LOCATION`
  - `STILLHERE_SPEECH_RECOGNIZER`
  - `STILLHERE_SPEECH_MODEL`
  - `STILLHERE_SPEECH_LANGUAGE_CODES`
  - `STILLHERE_AUDIO_BUCKET`
  - `STILLHERE_AUDIO_TEMP_TTL_DAYS`
  - `STILLHERE_VOICE_CONSENT_VERSION`
- `backend/app/core/database.py`: add indexes.
- `backend/app/models/stillhere.py`: journal, annotation, artifact, voice request/response models.
- `backend/app/api/routes.py`: add journal routes or split into route module if planner wants to keep the file maintainable.
- `backend/app/services/agent_extraction.py`: add Journal processing schema or require real Gemini path for Journal.
- `backend/app/services/agent_proposals.py`: add source refs and annotation update hook, or expose enough response data for Journal store.
- `backend/app/services/snapshot_store.py`: include journal/audio cleanup in reset, but avoid treating journal entries as snapshot fields.
- New `backend/app/services/voice/*` and `backend/app/services/journal_*`.
- Backend tests under `backend/tests/`.

Frontend likely touched:

- `frontend/src/lib/stillhere-data.ts`: export Journal types/helpers; make `apiRequest` FormData-safe.
- `frontend/src/app/(main)/journal/page.tsx`: backend-backed owner list, loading/error/empty states, delete confirmation.
- `frontend/src/app/(main)/journal/new/page.tsx`: real recording, upload, processing state, annotation rendering, typed proposal review modals, retake/cancel cleanup, save gating.
- `frontend/src/app/(main)/profile/plan/routines/page.tsx`: update footer note after Journal routine persistence becomes real.
- `frontend/tests/e2e/app-shell.spec.ts`: remove assertions for hardcoded David/mock draft; add no-mock and save-gating coverage with route mocks.

Docs likely touched during implementation but not by this research:

- `Documents/BACKEND_API.md`
- `Documents/UI_SPEC.md`
- `backend/README.md`
- possibly `.planning/REQUIREMENTS.md` traceability, because current Phase 04 roadmap/context voice requirements do not line up cleanly with the requirements table.

## Risks And Planning Notes

- **Silent mock fallback risk:** current `agent_extraction.extract_transcript` can fall back to deterministic output when Gemini is unavailable. Journal product processing should fail closed or require injected test providers, not silently produce fixture suggestions.
- **Raw transcript leakage risk:** all tests should search serialized DB/audit/proposal/memory records for the raw transcript and sensitive markers. Do not put transcript in `agent_runs.result`.
- **Multipart header risk:** existing `apiRequest` will set JSON content type for `FormData` unless changed.
- **Timeout risk:** batch recognition is long-running. MVP can block on `operation.result(timeout=...)` for short recordings, but planner should cap recording duration and define error UX. Longer-term should use job/status polling.
- **Audio temp orphan risk:** if users close the tab after processing, temp audio can linger. Use code cleanup plus GCS lifecycle TTL for temp prefixes.
- **Proposal annotation consistency risk:** proposal review and annotation state can diverge unless the backend updates both or save gating joins proposal status at save time.
- **Account reset cleanup risk:** current `reset_owner_data` only deletes MongoDB collections. Phase 04 must delete GCS objects before or during reset and include cleanup counts/errors in audit-safe metadata.
- **Requirement traceability risk:** `.planning/REQUIREMENTS.md` currently maps AI voice requirements to a later phase while Phase 04 context/roadmap makes real voice central. Planner should treat `04-CONTEXT.md` and `ROADMAP.md` as authoritative for this phase and optionally add a traceability cleanup task.

## Validation Strategy

Backend unit tests:

- STT provider abstraction with fake provider returns transcript and error cases.
- Google STT provider request construction can be tested by monkeypatching `SpeechClient`; real Google calls stay out of unit tests.
- Upload endpoint rejects missing auth, missing file, unsupported MIME, oversized/duration-over-limit audio, and missing provider config.
- Journal processing persists polished draft, paragraphs, annotations, proposal refs, and no raw transcript.
- Proposal review confirm/edit-confirm/ignore updates proposal state and linked Journal annotation, including `setupRecordId`.
- Save gating rejects unresolved proposals and allows save when all proposal refs are confirmed/edit-confirmed/ignored.
- Owner B cannot read, save, review-linked-update, delete, or list owner A journal entries/artifacts.
- Retake/cancel/STT failure/LLM failure deletes temp audio and persists only minimal non-sensitive error metadata.
- Journal delete and account reset delete GCS artifacts and MongoDB metadata.
- Audit payloads contain state/counts/ids only, not transcript or polished sensitive values.

Frontend tests:

- `/journal` shows empty state for new user and no Emma/Daniel/demo text.
- `/journal/new` does not show mock draft text before or after stop when backend is mocked.
- MediaRecorder flow can be component-tested with mocked browser APIs or E2E route interception.
- Upload uses `FormData` and includes bearer auth without manually setting multipart content type.
- Review modal covers asset/contact/routine actions; routine modal exposes all full `Routine` fields.
- Save button disabled while proposals are unresolved; enabled after all confirm/edit-confirm/ignore actions.
- Retake/cancel calls cleanup endpoint for processed draft.

Integration/UAT requiring Google credentials:

- Preconditions: ADC or Cloud Run service account, Speech-to-Text API enabled, GCS bucket configured, `roles/speech.client`, bucket object permissions, Gemini key if using API-key path, and Firebase token for owner routes.
- Record a short browser audio clip, stop, upload, get polished draft and annotations, resolve proposals, save, revisit `/journal`, and confirm any routine appears in `/profile/plan/routines`.
- Verify GCS: no temp object remains after save without consent; durable artifact exists only when explicit retention consent was selected.
- Verify account reset deletes the durable artifact.

## Open Questions For The Planner

1. Should the processing endpoint block until STT and Gemini finish, or should Phase 04 implement a polling job state? For MVP, blocking is simpler if recording duration is capped.
2. Should consent to preserve audio be collected before recording, during review, or only at final save? Recommended: during review/final save so retake/cancel still deletes temp audio.
3. Should redacted `memory_chunks` be persisted for every Journal entry, or only when extraction confidence crosses a threshold? Requirements allow non-secret memory, but raw/polished sensitive text must not be embedded by default.
4. Should Journal entries support edit-after-save in Phase 04? Locked scope requires create/review/save/revisit; editing saved narrative can be deferred unless the planner sees low cost.
5. Should `agent_proposals` gain explicit `sourceRecordId`/`sourceAnnotationId` fields now? Recommended yes, because it simplifies Journal annotation consistency and audit traceability.

## RESEARCH COMPLETE
