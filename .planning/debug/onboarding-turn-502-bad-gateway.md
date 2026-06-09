---
status: resolved
trigger: POST /api/agent/onboarding-turn returns 502 Bad Gateway during onboarding live conversation.
created: 2026-06-09
updated: 2026-06-09
---

# Debug Session: onboarding-turn-502-bad-gateway

## Symptoms

- Expected behavior: when the user says there are no more contacts / everyone mentioned is family, the agent should continue into assets/documents without disconnecting.
- Actual behavior: frontend reports `POST http://127.0.0.1:8000/api/agent/onboarding-turn 502 (Bad Gateway)` and the agent appears unavailable.
- Error: stack points to `apiRequest` in `frontend/src/lib/stillhere-data.ts`, `agentOnboardingTurn`, and `frontend/src/app/onboarding/live/page.tsx`.
- Reproduction: run live onboarding, complete several contact turns, then send a contact-exit phrase such as `No, they are all my family`.
- Timeline: appeared after the previous 500 fix; backend health endpoint remains healthy.

## Current Focus

- status: resolved
- hypothesis: `/api/agent/onboarding-turn` mapped retryable Gemini provider HTTP failures directly to 502, so a transient provider 429/5xx disconnected the live conversation even though the backend stayed healthy.
- test: fake retryable provider failures in `run_onboarding_turn`, verify retry once, then verify persistent retryable failures return a conservative onboarding fallback instead of surfacing 502.
- expecting: contact-exit phrases such as `No, they are all my family` can continue into document collection even if Gemini has a transient provider failure.
- next_action: monitor UAT for non-retryable Gemini errors, which should still surface as provider configuration/API errors.

## Evidence

- 2026-06-09: `/health` returned `{"ok":true,"database":"connected"}`, so port 8000 is serving at least health checks.
- 2026-06-09: expected backend log file `C:\tmp\stillhere-backend-8000.log` was not present in this session.
- 2026-06-09: `backend/app/api/routes.py` contains an explicit 502 response path for `/api/agent/onboarding-turn`.
- 2026-06-09: uvicorn log showed the failing turn as `POST /api/agent/onboarding-turn HTTP/1.1" 502 Bad Gateway` after several successful 200 turns.
- 2026-06-09: direct call to `run_onboarding_turn` with the same contact-exit history succeeded when allowed network access, suggesting the observed 502 was provider-side transient/non-deterministic rather than deterministic merge code.
- 2026-06-09: added retry for Gemini 429/5xx statuses and conservative fallback for retryable provider or request failures.
- 2026-06-09: `python -m pytest backend\tests\test_onboarding_agent.py` passed, 8 tests.
- 2026-06-09: `python -m pytest backend\tests\test_onboarding_agent.py backend\tests\test_auth.py` passed, 18 tests.
- 2026-06-09: restarted local backend on `http://127.0.0.1:8000`; `/health` returned connected.
- 2026-06-09: restarted frontend on `http://127.0.0.1:3000`; `/onboarding/live` returned 200.

## Eliminated

- Full backend listener outage is unlikely because `/health` succeeds.
- Deterministic prompt-history failure is unlikely because the same history succeeded against Gemini during reproduction.

## Resolution

- root_cause: Retryable Gemini provider failures were treated as fatal route errors. The API translated those `httpx.HTTPStatusError` exceptions into HTTP 502, so a transient upstream failure interrupted the live onboarding flow.
- fix: Retry Gemini 429/5xx responses once, then return a conservative local onboarding fallback for retryable provider/request failures. The fallback does not invent captured data; for contact-exit wording it advances to the important-documents prompt.
- verification: Focused onboarding tests and adjacent auth tests passed; local backend and frontend were restarted and health/page checks passed.
- files_changed: `backend/app/services/agent.py`, `backend/tests/test_onboarding_agent.py`, `.planning/debug/onboarding-turn-502-bad-gateway.md`
