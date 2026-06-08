---
phase: 04-implement-real-journal-system-and-replace-mock-journal-place
plan: 04-04
subsystem: api
tags: [journal, voice, gcs, audit, evals, promptfoo]

requires:
  - phase: 04-01
    provides: Shared voice service abstraction, Journal entry lifecycle, and temp audio metadata.
  - phase: 04-02
    provides: Journal AI proposal gates and owner-reviewed setup write path.
  - phase: 04-03
    provides: Backend-backed Journal frontend flow and E2E coverage.
provides:
  - Consent-gated durable Journal audio retention and owner-scoped reset cleanup.
  - Journal observability helpers that allowlist non-sensitive trace metadata.
  - Synthetic backend evals and Promptfoo cases for semantic formatting boundaries.
  - Real-Google UAT checklist and updated Journal API/UI docs.
affects: [phase-05-onboarding-voice, journal, voice-artifacts, account-reset, ai-evals]

tech-stack:
  added: [promptfoo-config]
  patterns:
    - Owner-scoped Journal audio paths under owners/{userId}/journal/.
    - Raw transcript canaries for audit, eval, and observability regression tests.
    - Promptfoo echo-provider synthetic JSON fixtures for no-network eval smoke tests.

key-files:
  created:
    - backend/app/services/journal_observability.py
    - backend/tests/test_journal_ai_evals.py
    - frontend/evals/journal.promptfoo.json
  modified:
    - backend/app/services/journal_store.py
    - backend/app/services/snapshot_store.py
    - backend/tests/test_voice_artifacts.py
    - backend/tests/test_audit.py
    - backend/README.md
    - Documents/BACKEND_API.md
    - Documents/UI_SPEC.md

key-decisions:
  - "Do not add Phoenix/OpenInference runtime dependencies yet; keep observability helpers deterministic and dependency-free for MVP tests."
  - "Use Promptfoo via npm exec instead of adding a dev dependency; pin 0.120.0 locally because latest currently rejects Node 22.19.x."
  - "Account reset deletes owner Journal/audio/proposal/memory metadata and owner-scoped GCS prefixes without exposing object paths in public payloads."

patterns-established:
  - "Journal cleanup is owner scoped and count-based: tests assert owner B records survive reset."
  - "Trace metadata must be allowlisted and must default rawTranscriptStored to false."
  - "Synthetic evals use fake structured outputs and never call Google STT, GCS, ADK, Gemini, or paid APIs."

requirements-completed: [DATA-04, DATA-05, AUTH-03, OPS-04, AI-01, AI-02, AI-03, AI-04, AI-05, AI-06, SEC-05]

duration: 80min
completed: 2026-06-08
---

# Phase 04-04: Retention, Audit, Evals, And UAT Summary

**Journal now has consent-gated audio retention, owner-scoped cleanup, non-sensitive observability helpers, and deterministic AI regression coverage.**

## Performance

- **Duration:** 80 min
- **Started:** 2026-06-08T13:00:00Z
- **Completed:** 2026-06-08T14:18:30Z
- **Tasks:** 3
- **Files modified:** 10

## Accomplishments

- Added owner reset cleanup for Journal entries, voice artifact metadata, linked proposals/memory, pending temp audio, durable audio, and owner Journal GCS prefixes.
- Added audit and observability safeguards for Journal-sensitive fields, raw transcript canaries, and zero-tolerance event names.
- Added 12 synthetic backend eval examples plus Promptfoo synthetic regression cases for uncertainty, legal boundary, no-invention, voice-clone boundary, and proposal-span linkage.
- Updated backend/API/UI docs with real Journal endpoint contracts, env vars, retention rules, and manual Real-Google UAT steps.

## Task Commits

1. **Task 1-3: retention cleanup, observability, evals, docs** - `7803bb0` (feat)

**Plan metadata:** pending in summary commit.

## Files Created/Modified

- `backend/app/services/journal_observability.py` - Allowlisted Journal trace metadata helpers and raw transcript persistence canary detection.
- `backend/app/services/journal_store.py` - Avoids initializing GCS storage when deleting entries with no durable artifacts.
- `backend/app/services/snapshot_store.py` - Resets owner-scoped Journal/audio/proposal/memory metadata and cleans GCS references.
- `backend/tests/test_voice_artifacts.py` - Covers cancel/delete cleanup, no-audio delete, and two-owner reset cleanup.
- `backend/tests/test_journal_ai_evals.py` - Adds synthetic structured-output eval and observability canary tests.
- `backend/tests/test_audit.py` - Covers Journal-sensitive audit field shape without values.
- `frontend/evals/journal.promptfoo.json` - Adds no-network Promptfoo synthetic regression cases.
- `backend/README.md`, `Documents/BACKEND_API.md`, `Documents/UI_SPEC.md` - Documents real Journal configuration, API contracts, retention behavior, and UAT checklist.

## Decisions Made

- Kept observability dependency-free for this phase because the acceptance criteria require deterministic tests without Phoenix running locally.
- Used Promptfoo via `npm exec` rather than package installation. `promptfoo@latest` currently rejects local Node `v22.19.0`; `promptfoo@0.120.0` ran the same config successfully.
- Left durable audio UI consent toggle documented but not exposed in current frontend; `/journal/new` still saves with `retainAudioForVoiceCloneCandidate: false`.

## Deviations from Plan

### Auto-fixed Issues

**1. Delete without artifacts should not require GCS configuration**
- **Found during:** Task 1 code review
- **Issue:** `_cleanup_durable_audio()` initialized storage even when no voice artifacts existed, which could fail local delete paths without `STILLHERE_AUDIO_BUCKET`.
- **Fix:** Return early when no artifacts are found and added a regression test.
- **Files modified:** `backend/app/services/journal_store.py`, `backend/tests/test_voice_artifacts.py`
- **Verification:** `python -m pytest tests/test_voice_artifacts.py ... -q`
- **Committed in:** `7803bb0`

**2. Promptfoo latest was blocked by local Node runtime**
- **Found during:** Task 3 verification
- **Issue:** `promptfoo@latest` requires Node `^20.20.0 || >=22.22.0`; local Node is `v22.19.0`.
- **Fix:** Verified with `promptfoo@0.120.0`, documented the pin, and adjusted the echo-provider config to output structured JSON directly.
- **Files modified:** `frontend/evals/journal.promptfoo.json`, `backend/README.md`
- **Verification:** `npm exec promptfoo@0.120.0 -- eval -c evals/journal.promptfoo.json` passed 5/5.
- **Committed in:** `7803bb0`

---

**Total deviations:** 2 auto-fixed.
**Impact on plan:** Both fixes improved local correctness and reproducibility without changing Phase 4 scope.

## Issues Encountered

- Promptfoo config initially expected provider response templating that the echo provider did not use. The config now emits the structured JSON as the prompt, which the echo provider returns for assertion.
- One synthetic routine fixture had a hardcoded text range that excluded the final period; changed to `len(text)` and validation passed.

## Verification

- `cd backend; python -m pytest tests/test_voice_artifacts.py tests/test_journal_api.py tests/test_actor_scope.py tests/test_journal_processing.py tests/test_journal_ai_evals.py tests/test_audit.py -q` - 44 passed.
- `cd backend; python -m pytest tests/test_journal_ai_evals.py tests/test_journal_processing.py tests/test_journal_proposals.py tests/test_journal_api.py tests/test_voice_artifacts.py tests/test_agent_proposal_review.py tests/test_audit.py tests/test_actor_scope.py -q` - 56 passed.
- `cd backend; python -m pytest -q` - 91 passed.
- `cd frontend; npm run lint` - passed.
- `cd frontend; npm run test:e2e -- --grep Journal` - 8 passed.
- `cd frontend; npm exec promptfoo@0.120.0 -- eval -c evals/journal.promptfoo.json` - 5 passed, 0 failed.
- Static contract checks with `rg` confirmed promotion/delete hooks, reset cleanup collections, raw transcript canary hooks, and Promptfoo semantic formatter cases.

## User Setup Required

Manual Real-Google UAT still requires external credentials/configuration:

- `GOOGLE_CLOUD_PROJECT`
- `GOOGLE_APPLICATION_CREDENTIALS`
- `GOOGLE_GENAI_USE_VERTEXAI`
- `STILLHERE_AUDIO_BUCKET`
- `STILLHERE_SPEECH_LOCATION`
- `STILLHERE_SPEECH_RECOGNIZER`
- `STILLHERE_SPEECH_MODEL`
- `STILLHERE_SPEECH_LANGUAGE_CODES`
- Firebase real owner ID token
- Speech-to-Text API enabled and bucket read/write/delete IAM for the backend identity

## Next Phase Readiness

Phase 05 can reuse the shared STT/TTS abstraction and Journal cleanup patterns for real voice onboarding. Remaining work is manual Real-Google UAT and frontend exposure of explicit durable audio consent when the product is ready to collect voice clone candidate material.

---
*Phase: 04-implement-real-journal-system-and-replace-mock-journal-place*
*Completed: 2026-06-08*
