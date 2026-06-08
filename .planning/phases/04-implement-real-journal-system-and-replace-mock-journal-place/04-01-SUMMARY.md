---
phase: 04-implement-real-journal-system-and-replace-mock-journal-place
plan: 01
subsystem: backend
tags: [fastapi, mongodb, google-stt, gcs, journal, voice]
requires:
  - phase: 03.1
    provides: authenticated owner-scoped backend contracts and proposal review routes
provides:
  - Shared voice STT/TTS provider contracts with Google-first implementations
  - Owner-scoped Journal entry and voice artifact persistence models
  - Multipart Journal process/list/read/cancel/delete/save API skeleton
  - Fake STT/GCS test providers with transcript containment tests
affects: [phase-04, journal, voice, onboarding, agent-proposals]
tech-stack:
  added: [google-cloud-speech, google-cloud-storage, google-cloud-texttospeech, python-multipart]
  patterns: [lazy-google-sdk-imports, owner-scoped-journal-store, non-public-pending-audio]
key-files:
  created:
    - backend/app/services/voice/types.py
    - backend/app/services/voice/google_stt.py
    - backend/app/services/voice/google_tts.py
    - backend/app/services/voice/fakes.py
    - backend/app/services/voice/storage.py
    - backend/app/services/journal_store.py
    - backend/app/services/journal_processing.py
    - backend/tests/test_voice_service.py
    - backend/tests/test_voice_artifacts.py
    - backend/tests/test_journal_api.py
    - backend/tests/test_journal_processing.py
  modified:
    - backend/requirements.txt
    - backend/app/core/config.py
    - backend/app/core/database.py
    - backend/app/models/stillhere.py
    - backend/app/api/routes.py
    - backend/app/services/audit.py
    - backend/tests/conftest.py
key-decisions:
  - "Google SDK imports are lazy so unit tests can use fakes and never call external Google APIs."
  - "Plan 01 production Journal AI processor fails closed until Plan 02 supplies the ADK/Gemini processor."
  - "pendingAudio is persisted only on internal Journal records and excluded from public response models."
patterns-established:
  - "Journal store functions query by userId plus id for owner-scoped lifecycle changes."
  - "Audio cleanup uses pendingAudio.objectPath plus generation preconditions when available."
requirements-completed: [DATA-04, AUTH-02, AUTH-03, DATA-02, DATA-05, AI-01, AI-02, SEC-05]
duration: 22 min
completed: 2026-06-08
---

# Phase 04 Plan 01: Voice Journal Foundation Summary

**Shared Google-first voice provider boundary with owner-scoped Journal persistence and transient transcript containment**

## Performance

- **Duration:** 22 min
- **Started:** 2026-06-08T13:22:00Z
- **Completed:** 2026-06-08T13:44:37Z
- **Tasks:** 3
- **Files modified:** 19

## Accomplishments

- Added shared STT/TTS contracts, Google STT/TTS provider classes, and deterministic fake providers for backend tests.
- Added Journal entry, annotation, source metadata, pending audio, and voice artifact models with owner-scoped MongoDB indexes.
- Added Journal process/list/read/cancel/delete/save routes guarded by `require_owner_actor`.
- Added GCS audio storage helpers with owner-scoped temp/durable object paths and generation-aware delete.
- Added tests proving fake-provider processing, pending audio cleanup, owner scoping, and raw transcript canary containment.

## Task Commits

1. **Task 1: Add shared Google-first voice provider contracts and config** - `5289cb6`
2. **Task 2: Add Journal, annotation, source metadata, artifact models, indexes, and store** - `5289cb6`
3. **Task 3: Add authenticated Journal process, list, read, cancel, and delete API slice** - `5289cb6`

**Plan metadata:** this summary commit.

## Files Created/Modified

- `backend/app/services/voice/types.py` - Shared STT/TTS DTOs and protocols.
- `backend/app/services/voice/google_stt.py` - Google Speech-to-Text v2 batch provider using inline output.
- `backend/app/services/voice/google_tts.py` - TTS provider boundary without any public route.
- `backend/app/services/voice/storage.py` - GCS/fake audio storage with temp, durable, and owner cleanup paths.
- `backend/app/services/journal_store.py` - Owner-scoped Journal lifecycle persistence and cleanup helpers.
- `backend/app/services/journal_processing.py` - Multipart audio processing flow with injected fake provider support.
- `backend/app/api/routes.py` - Journal owner routes.
- `backend/tests/test_voice_service.py` - Voice provider and fail-closed config coverage.
- `backend/tests/test_voice_artifacts.py` - Pending audio and artifact cleanup coverage.
- `backend/tests/test_journal_api.py` - Auth, owner-scope, serialization, and route cleanup coverage.
- `backend/tests/test_journal_processing.py` - Raw transcript canary and failure cleanup coverage.

## Decisions Made

- Google provider classes fail closed when required config is missing.
- The default Journal draft processor is unavailable until Plan 02 installs the ADK/Gemini path; tests inject a fake processor explicitly.
- `pendingAudio` remains available internally for save/delete/reset cleanup but is never serialized through public response models.

## Deviations from Plan

None - plan executed as written.

## Issues Encountered

- Local test environment did not have `python-multipart`; dependency was added to `backend/requirements.txt` and installed locally so FastAPI multipart routes can register.

## Verification

- `cd backend; python -m pytest tests/test_voice_service.py tests/test_voice_artifacts.py tests/test_journal_api.py tests/test_journal_processing.py tests/test_actor_scope.py -q` passed: 20 passed.
- `rg -n "SpeechToTextProvider|TextToSpeechProvider" backend/app/services/voice` confirmed shared provider contracts.
- `rg -n "rawTranscriptStored" backend/app/models/stillhere.py backend/tests/test_journal_processing.py` confirmed source metadata and canary assertions.
- `rg -n "/api/journal/entries" backend/app/api/routes.py` confirmed Journal routes.

## User Setup Required

External services require manual configuration before real Google UAT:

- `GOOGLE_CLOUD_PROJECT`
- `STILLHERE_SPEECH_LOCATION`
- `STILLHERE_SPEECH_RECOGNIZER`
- `STILLHERE_SPEECH_MODEL`
- `STILLHERE_SPEECH_LANGUAGE_CODES`
- `STILLHERE_AUDIO_BUCKET`
- `STILLHERE_AUDIO_TEMP_TTL_DAYS`
- `STILLHERE_VOICE_CONSENT_VERSION`

## Next Phase Readiness

Ready for Plan 02 to replace the fail-closed draft processor with the real ADK/Gemini semantic formatter, proposal creation, annotation linking, and save gating.

---
*Phase: 04-implement-real-journal-system-and-replace-mock-journal-place*
*Completed: 2026-06-08*
