---
status: investigating
trigger: POST /api/agent/onboarding-turn returns 500 after user says "No, they are all my family" while trying to leave contact collection.
created: 2026-06-09
updated: 2026-06-09
---

# Debug Session: onboarding-turn-family-500

## Symptoms

- Expected behavior: user says no more contacts / all named people are family, agent should leave contact follow-up and continue into assets/documents.
- Actual behavior: frontend reports backend 500 and the agent appears disconnected.
- Error: `POST http://127.0.0.1:8000/api/agent/onboarding-turn 500 (Internal Server Error)`.
- Reproduction: complete several contact turns, then send `No, they are all my family`.
- Timeline: started after recent onboarding backend wire-up / merge fixes.

## Current Focus

- status: resolved
- hypothesis: Gemini can drift outside tool enum values during topic transitions, especially when moving from contacts into documents/assets, and Pydantic validation turns that into a 500.
- test: focused `_merge_into_snapshot` regression tests with generic family-contact payloads and invalid enum values.
- expecting: invalid model enum values are coerced to safe canonical values, and generic "they/all family" contact payloads are ignored.
- next_action: commit fix and restart backend service for UAT.

## Evidence

- 2026-06-09: `_merge_into_snapshot` reproduced Pydantic `ValidationError` for asset `type: "Insurance"` and `type: "Document"`, digital `sensitivityLevel: "Sensitive"`, and bill `status: "review later"`.
- 2026-06-09: `_merge_into_snapshot` did not crash on generic family-contact payloads, but incorrectly created blank/`they` contacts before the fix.
- 2026-06-09: Added model-output boundary sanitization for asset type, digital sensitivity, bill status, and boolean readiness.
- 2026-06-09: Added generic contact-name guard so `they`, `family`, `my family`, and similar transition payloads do not create phantom contacts.
- 2026-06-09: `python -m pytest backend\tests\test_onboarding_agent.py` passed, 6 tests.
- 2026-06-09: `python -m pytest backend\tests\test_onboarding_agent.py backend\tests\test_auth.py` passed, 16 tests.

## Eliminated

- Contact role drift alone is not the crashing cause; unknown role values already coerce to `family_member`.
- Missing backend listener was local to this Codex session; the code-level crash reproduces independently via Pydantic validation.

## Resolution

- root_cause: LLM function-call arguments were trusted as schema-valid, but Gemini can still emit semantically plausible values outside Pydantic Literal enums during conversation transitions. Those values raised validation exceptions inside `run_onboarding_turn`, which the API returned as 500.
- fix: Coerce model enum drift to safe canonical values before constructing snapshot models, ignore generic/non-identifying contact captures, and parse string booleans safely.
- verification: Focused onboarding agent tests and auth route tests passed.
- files_changed: `backend/app/services/agent.py`, `backend/tests/test_onboarding_agent.py`
