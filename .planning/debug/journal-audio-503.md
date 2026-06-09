---
status: resolved
trigger: "Journal audio processing returns 503 StillHere could not process your audio."
created: 2026-06-09
updated: 2026-06-09
---

# Debug Session: journal-audio-503

## Symptoms
- Expected behavior: Voice journal recording processes into a review-ready draft.
- Actual behavior: Frontend shows `503 StillHere could not process your audio. Please check your connection and try again.`
- Error messages: Latest journal entry failure code is `runtimeerror`.
- Reproduction: Record and stop a new journal entry against the local backend.

## Current Focus
- hypothesis: ADK/Gemini sometimes returns no final text; current code does not read `output_key` session state and does not retry RuntimeError AI transient failures.
- test: Direct `JournalAiDraftProcessor.process_transient_transcript(...)` reproduced `RuntimeError: journal_ai_empty_response`.
- expecting: Robust ADK output extraction and retry should prevent transient empty final-text responses from surfacing as generic 503s.
- next_action: Patch AI processor output extraction/retry and add regression tests.

## Evidence
- timestamp: 2026-06-09
  observation: `/health` returns 200 and database connected.
- timestamp: 2026-06-09
  observation: Google ADC, GCS upload/delete, and direct `JournalAiProcessor` can succeed independently.
- timestamp: 2026-06-09
  observation: Direct `JournalAiDraftProcessor` reproduced `RuntimeError journal_ai_empty_response`.

## Eliminated
- hypothesis: Backend service or MongoDB is down.
  reason: `/health` reports ok/database connected.
- hypothesis: Root `.env` is not loaded.
  reason: Settings object sees the expected Google, speech, bucket, Firebase, and model variables.
- hypothesis: GCS is globally unavailable.
  reason: Probe uploaded and deleted a temporary object successfully.

## Resolution
- root_cause: ADK/Gemini can complete a run without final response text while the structured result is available through the configured `output_key` session state, or can transiently return an empty response. The journal draft wrapper only retried validation errors, so `RuntimeError("journal_ai_empty_response")` escaped as a generic 503 with `failureCode=runtimeerror`.
- fix: Recover `journal_processing_result` from ADK session state, retry `journal_ai_empty_response` once, classify it as `journal_ai_empty_response`, and log structured failure metadata.
- verification: `backend/.venv/Scripts/python.exe -m pytest tests/ -q` passed with 130 tests.
- files_changed: backend/app/services/journal_ai/adk_processor.py; backend/app/services/journal_processing.py; backend/tests/test_journal_processing.py
