---
status: resolved
trigger: "Journal process shows browser CORS Failed to fetch while backend returns 500"
created: "2026-06-08T19:05:00Z"
updated: "2026-06-08T19:13:30Z"
---

# Debug Session: journal-process-cors-500

## Symptoms

- Expected: creating a Journal entry should either process successfully or return a JSON API error visible to the frontend.
- Actual: browser console showed `Access to fetch ... has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present` and `POST ... net::ERR_FAILED 500`.
- Reproduction: record a new Journal entry from `http://localhost:3000` against backend `http://127.0.0.1:8000`.

## Current Focus

- hypothesis: The route was raising an unhandled 500 before FastAPI/CORS could produce a normal error response, and local CORS settings were too narrow for `127.0.0.1` frontend origins.
- test: Install Google dependencies, catch Journal provider/config failures inside `process_journal_recording`, allow common local origins, then verify live preflight and JSON error responses.
- expecting: Browser no longer sees `Failed to fetch`; instead it receives a typed backend error such as `503 Journal voice processing is not configured...`.
- next_action: Await real Google STT/GCS/Gemini configuration for full Journal processing UAT.

## Evidence

- timestamp: 2026-06-08T19:05:00Z
  observation: `google-adk`, `google-genai`, and `google-cloud-speech` were initially missing from the active Python environment.
- timestamp: 2026-06-08T19:08:00Z
  observation: After `python -m pip install -r requirements.txt`, imports for `google.adk`, `google.genai`, `google.cloud.speech_v2`, and `google.cloud.storage` all succeeded.
- timestamp: 2026-06-08T19:09:00Z
  observation: Root `.env` had `CORS_ORIGINS="http://localhost:3000"`, overriding the code default and excluding `http://127.0.0.1:3000`.
- timestamp: 2026-06-08T19:12:00Z
  observation: Backend tests passed with `94 passed, 1 warning`.
- timestamp: 2026-06-08T19:13:00Z
  observation: Live preflight now returns 200 for both `http://localhost:3000` and `http://127.0.0.1:3000`.
- timestamp: 2026-06-08T19:13:00Z
  observation: Live unauthenticated POST returns JSON 401 with `access-control-allow-origin: http://localhost:3000`, proving browser-visible error responses now carry CORS headers.

## Eliminated

- hypothesis: ADK was running and producing a bad result.
  reason: ADK was not being reached; missing/empty Google STT/GCS configuration can fail before AI processing.
- hypothesis: Backend CORS middleware was entirely absent.
  reason: `/health` worked and preflight for `http://localhost:3000` already passed; the problem was unhandled route failure plus local origin coverage.

## Resolution

- root_cause: Journal processing built GCS storage before entering its failure-handling block. Missing `STILLHERE_AUDIO_BUCKET` could therefore escape as an unhandled 500. Separately, local CORS was configured only for `localhost:3000`, not `127.0.0.1:3000`.
- fix: Move audio storage construction inside the guarded Journal processing block, return a public 503 configuration error for missing provider setup, expand default/example/local CORS origins, and install required Google/ADK dependencies.
- verification: `python -m pytest -q` passed; live preflight passed for both local origins; live POST errors now include CORS headers.
- files_changed: `.env.example`, `backend/app/core/config.py`, `backend/app/services/journal_processing.py`, `backend/tests/test_journal_api.py`, `backend/tests/test_journal_processing.py`
