---
phase: 06-journal-validation-ux-redesign-and-processing-latency
plan: 01
subsystem: backend
tags: [journal, latency, google-stt, gcs, instrumentation]
requires:
  - phase: 06-00
    provides: Optional caller-supplied temp audio artifact ids for upload_temp_audio
provides:
  - Google STT sync vs batch_fallback path logs
  - Concurrent temp-audio upload and STT transcription using a precomputed GCS URI
  - Tests for STT path logging, GCS URI correctness, and upload/STT overlap
affects: [journal-processing, voice-storage, google-stt, phase-06]
tech-stack:
  added: []
  patterns:
    - Precompute storage object identity before launching concurrent provider work
key-files:
  created:
    - .planning/phases/06-journal-validation-ux-redesign-and-processing-latency/06-01-SUMMARY.md
  modified:
    - backend/app/services/voice/google_stt.py
    - backend/app/services/journal_processing.py
    - backend/tests/test_journal_processing.py
key-decisions:
  - "Logged STT path tags without transcript or audio-content leakage."
  - "Used the same caller-generated artifact id for both the upload object path and the STT fallback GCS URI."
patterns-established:
  - "Latency-sensitive journal provider calls can overlap when object identity is deterministic before the async work starts."
requirements-completed: [JNL6-LATENCY]
duration: 10 min
completed: 2026-06-09
---

# Phase 06 Plan 01: Journal Latency Instrumentation Summary

**Path-tagged Google STT logging and concurrent journal temp-audio upload plus transcription**

## Performance

- **Duration:** 10 min
- **Started:** 2026-06-09T07:45:04Z
- **Completed:** 2026-06-09T07:55:18Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- Added deterministic `path=sync` and `path=batch_fallback` Google STT logs with GCS URI and byte-count metadata only.
- Precomputed journal temp-audio object paths from a caller-generated artifact id before starting provider work.
- Moved temp-audio upload and STT transcription into `asyncio.gather`, while keeping `attach_pending_audio` after upload completion.
- Added tests proving explicit STT path log collection, URI-to-upload matching, and STT start before upload completion.

## Task Commits

1. **Task 1: Add STT path-tag instrumentation to google_stt** - `b6669f6` (feat)
2. **Task 2: Pre-compute the GCS URI, then run upload concurrently with STT** - `3c2f6c8` (perf)

## Files Created/Modified

- `backend/app/services/voice/google_stt.py` - Logs returned STT path as sync or batch_fallback.
- `backend/app/services/journal_processing.py` - Uses precomputed artifact id/object path and gathers upload plus STT.
- `backend/tests/test_journal_processing.py` - Covers STT path logs, URI correctness, overlap ordering, and updated cleanup assertion.

## Decisions Made

- Kept the existing sync-recognize guard and fallback control flow; only logging changed in the provider.
- Used `asyncio.gather(..., return_exceptions=True)` so both coroutines settle and a successful upload can still be cleaned up if transcription later fails.

## Deviations from Plan

None - plan executed exactly as written.

**Total deviations:** 0 auto-fixed.
**Impact on plan:** No scope change.

## Issues Encountered

- The existing failure-cleanup test still expected the fake storage default `audio_1`. After this plan, `process_journal_recording` intentionally supplies a caller-generated artifact id, so the assertion was updated to verify deletion of the actual uploaded object path instead.

## Verification

- `cd backend && python -m pytest tests/test_journal_processing.py -k "stt_path_sync or stt_path_batch_fallback" --collect-only -q` - 2 tests collected.
- `cd backend && python -m pytest tests/test_journal_processing.py tests/test_journal_api.py tests/test_journal_proposals.py -q` - 26 passed, 1 xfailed.
- `rg -n "path=sync" backend/app/services/voice/google_stt.py` and `rg -n "path=batch_fallback" backend/app/services/voice/google_stt.py` confirm both path logs.
- `rg -n "asyncio.gather|artifact_id" backend/app/services/journal_processing.py` confirms concurrent scheduling and caller-generated artifact id.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plan 06-02 can focus on owner-context-driven entity resolution without touching STT/upload sequencing. Real journal runs should now self-report STT path and overlapping stage timings.

---
*Phase: 06-journal-validation-ux-redesign-and-processing-latency*
*Completed: 2026-06-09*
