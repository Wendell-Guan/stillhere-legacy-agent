# Phase 04: Implement real Journal system and replace mock Journal placeholders - Context

**Gathered:** 2026-06-08T00:31:48.7480684-04:00
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 04 replaces the current mock Journal flow with a real authenticated, owner-scoped voice Journal workflow. The phase must deliver shared Google-first STT infrastructure, Journal recording and draft review, polished-draft persistence, structured annotations, and proposal-backed setup confirmation for extracted assets, contacts, and routines. TTS is included only as a shared service interface boundary for future onboarding and voice-first flows, not as a user-visible Phase 04 feature.

</domain>

<decisions>
## Implementation Decisions

### Voice Pipeline Depth
- **D-01:** Implement real Google-first STT through a shared backend voice service abstraction. Do not build a Journal-only STT helper.
- **D-02:** Include a TTS-facing provider interface and test substitute, but do not ship a user-visible TTS endpoint or flow in Phase 04.
- **D-03:** Journal recording uses stop-after-recording batch transcription. The recording UI remains immersive/blind while recording; audio is uploaded after the user stops.
- **D-04:** Google Cloud Speech-to-Text produces the transcript. Gemini/ADK then handles semantic reformatting, hashtag/entity tagging, and reviewable setup suggestions.
- **D-05:** Real local UAT and integration paths require Google credentials. Unit tests may mock the provider to validate the abstraction, error paths, and field contracts. Treat the roadmap's "mock behavior available for local tests" as unit-test-only provider substitution, not a product fallback.

### Audio And Transcript Retention
- **D-06:** Default Journal audio is not durably retained. It is used for STT and discarded unless the owner explicitly consents to preserve the recording as future voice clone candidate material.
- **D-07:** Consent-gated durable audio artifacts are owner-scoped GCS objects with MongoDB metadata such as artifact id, object path, MIME type, duration, purpose, consent version, and created timestamp. Phase 04 does not train voice clones or generate voice cloning keys.
- **D-08:** Persist polished Journal drafts only. Raw transcripts are transient processing input and must not be stored long-term in Journal entries, memory chunks, vector indexes, agent proposals, or audit payloads.
- **D-09:** On cancel, retake, STT failure, or LLM failure, discard temporary audio and transient transcript. Keep only minimal non-sensitive error metadata/audit.
- **D-10:** Deleting a Journal entry or resetting account data must delete associated GCS audio artifacts and MongoDB metadata.

### Journal Draft And Tags Model
- **D-11:** Persist each Journal entry as polished draft content plus structured annotations, paragraph/text spans, hashtags/entity tags, linked suggestion ids, source metadata, and confirmation state. Do not persist raw transcript.
- **D-12:** Typed spans with target refs are the source of truth for tags. Hashtags may display as markdown-like labels, but persisted annotations must include type, text range, display label, confidence, status, and optional `proposalId`, `setupRecordId`, or target route.
- **D-13:** Use a Journal lifecycle that supports `processing`, `review_ready`, `saved`, `archived` or `deleted`, and `failed` states.
- **D-14:** Journal owns narrative text and annotations. Agent proposals or setup records own asset/contact/routine suggestions and durable setup writes. Journal stores references rather than embedding full setup payloads.

### Suggestion Confirmation Path
- **D-15:** Journal extraction creates `agent_proposals` for extracted asset, contact, and routine setup suggestions. Journal annotations link to `proposalId`.
- **D-16:** No extracted setup record is written until the owner reviews the proposal and chooses confirm, edit-confirm, or ignore.
- **D-17:** The deferred Phase 03.1 Journal routine path closes through proposal review, not direct frontend snapshot writes. The Journal routine modal must display and allow editing the full `Routine` contract: `title`, `recipient`, `recipientContactId`, `frequency`, `dateRule`, `channel`, `actionMessage`, `useVoiceClone`, and `status`.
- **D-18:** Confirming or edit-confirming a routine proposal calls the proposal review endpoint; the backend validates and writes the `routines` record, and the Journal annotation records `setupRecordId` and confirmed status. The routine must then be manageable from `/profile/plan/routines`.
- **D-19:** Asset and contact tags use the same review modal pattern as routine tags. Confirm, edit-confirm, and ignore actions update proposal state and, when confirmed, write setup records and make annotations confirmed/linkable.
- **D-20:** If no proposals are generated, the owner can save the Journal entry directly. If extraction generates setup proposals, the owner must resolve every proposal with confirm, edit-confirm, or ignore before saving the Journal entry. The user rationale is that important legacy/setup information spoken into Journal is intentional and should not remain pending in the background.

### the agent's Discretion
No user-facing product decisions were delegated. Planners may choose endpoint names, exact collection names, and provider class names if they preserve the locked behavior above and match existing FastAPI/Next.js patterns.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project And Roadmap
- `.planning/ROADMAP.md` — Phase 04 goal, success criteria, Phase 03.1 carry-forward, and shared voice service decision.
- `.planning/PROJECT.md` — project value, Google Cloud/MongoDB/ADK stack constraints, and locked decisions for owner review, real voice, and shared STT/TTS abstraction.
- `.planning/REQUIREMENTS.md` — AI-01/AI-02 voice requirements, AI-03 through AI-06 extraction/review requirements, DATA-04 GCS artifact requirement, and SEC-05 redaction boundary.
- `.planning/STATE.md` — current project state and Phase 04 readiness notes.

### Prior Phase Context
- `.planning/phases/02-real-account-isolation-and-clean-user-data/02-CONTEXT.md` — Firebase-token owner scoping, real blank users, and protected API behavior.
- `.planning/phases/03-mongodb-mcp-agent-memory-and-audit-evidence-chain/03-CONTEXT.md` — redacted memory/proposals, no raw transcript persistence in memory/audit, owner review gates, and MCP evidence chain.
- `.planning/phases/03.1-frontend-backend-interface-synchronization-and-readiness-con/03.1-CONTEXT.md` — deferred Journal routine persistence and exact `Routine` field carry-forward.

### Product And Interface Docs
- `Documents/USER_FLOW.md` — blind/immersive Journal recording, AI reformatting, asset hashtagging, social delegation extraction, and routine confirmation behavior.
- `Documents/UI_SPEC.md` — current mock Journal UI, bottom nav, annotation visual language, and known gap that voice flows are simulated.
- `Documents/BACKEND_API.md` — existing snapshot contract, `Routine` fields, proposal endpoints, sensitive field caveats, and Journal routine persistence deferral.
- `Documents/SITE_MAP.md` — route-level map for `/journal`, `/journal/new`, and `/profile/plan/routines`.

### Provider Docs
- `https://docs.cloud.google.com/speech-to-text/v2/docs/reference/rest` — Google Cloud Speech-to-Text v2 API surface for real STT provider planning.
- `https://ai.google.dev/gemini-api/docs/audio` — Gemini audio capability reference; Phase 04 chooses Speech-to-Text for transcript generation and Gemini for semantic processing.
- `https://docs.cloud.google.com/text-to-speech/docs/chirp3-instant-custom-voice` — Google custom voice/voice cloning constraints; Phase 04 only stores consented candidate audio and does not train a voice.
- `https://docs.cloud.google.com/storage/docs/lifecycle` — GCS lifecycle controls relevant to future audio artifact retention and cleanup.
- `https://docs.cloud.google.com/speech-to-text/docs/v1/data-logging` — Google STT data logging behavior; StillHere still owns retention responsibility for any audio it stores.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `frontend/src/app/(main)/journal/new/page.tsx`: current Journal mock surface with recording state, review draft, inline asset/routine tags, and routine modal. Replace hardcoded setTimeout/draft/tag behavior with real recording, API calls, proposal-backed review, and persistence.
- `frontend/src/app/(main)/journal/page.tsx`: current static empty/list surface and FAB for new entry. Replace with backend-backed owner Journal list.
- `frontend/src/lib/stillhere-data.ts`: existing authenticated API helper attaches `Authorization: Bearer <firebase_id_token>` and exposes snapshot helpers. New Journal/voice client helpers should reuse this auth pattern.
- `frontend/src/app/(main)/profile/plan/routines/page.tsx`: current Phase 03.1 routine module page edits backend-backed `Routine` records and defines the management surface confirmed Journal routines must appear in.
- `backend/app/services/agent_extraction.py`: existing Gemini/deterministic extraction service with redaction assertions. Extend or layer it so Journal processing returns polished drafts and structured annotations without persisting raw transcript.
- `backend/app/services/agent_proposals.py`: existing proposal persistence and review flow writes validated contacts/assets/routines and records audit events. Journal suggestion confirmation should reuse this path.

### Established Patterns
- Protected owner APIs use `ActorContext` via `require_owner_actor`; Journal, voice, proposal review, artifact metadata, and deletion endpoints must follow that pattern.
- Existing API models use Pydantic v2 with `extra="ignore"` and explicit response models in `backend/app/models/stillhere.py`.
- Frontend data calls use `apiRequest` in `stillhere-data.ts`, backend base URL from `NEXT_PUBLIC_API_BASE_URL`, and browser `sessionStorage` token lookup.
- Sensitive agent paths already prefer redacted summaries, owner-private proposal records, and state-only audit payloads.

### Integration Points
- Add backend Journal/voice routes under `backend/app/api/routes.py` or split route modules if planning chooses to restructure.
- Add shared voice provider/service modules for Google STT and TTS boundary; TTS should be interface/test boundary only.
- Add Journal models for entries, annotations, processing state, and audio artifact metadata in `backend/app/models/stillhere.py` or nearby model modules.
- Extend account reset and Journal deletion flows so any consented durable audio metadata and GCS objects are cleaned up.
- Wire `/journal/new` to browser recording/upload, STT/LLM processing status, annotation rendering, proposal review modals, and save gating.
- Wire `/journal` to load only the authenticated owner's saved Journal entries.

</code_context>

<specifics>
## Specific Ideas

- The user wants the Journal to stay blind/immersive while recording; visible transcript is not desired in Phase 04.
- Hashtag visuals can remain natural and markdown-like for owners, but the backend model must be structured enough to track proposal/setup state.
- Voice clone candidate audio is valuable, but only with explicit consent. Phase 04 should not imply that a saved Journal recording has already trained or enabled voice cloning.
- When proposals exist, saving the Journal requires resolving them because the owner intentionally spoke important legacy/setup information into the Journal.

</specifics>

<deferred>
## Deferred Ideas

- User-visible TTS playback or generated spoken responses.
- Voice clone training, voice cloning key generation, or voice clone delivery.
- Live streaming transcription while recording.
- Browser Web Speech API fallback.
- Durable storage of all Journal audio by default.
- Soft-delete/recovery windows for Journal/audio artifacts.

</deferred>

---

*Phase: 04-implement-real-journal-system-and-replace-mock-journal-place*
*Context gathered: 2026-06-08T00:31:48.7480684-04:00*
