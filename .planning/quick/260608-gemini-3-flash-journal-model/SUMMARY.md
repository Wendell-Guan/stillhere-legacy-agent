---
quick_id: 260608-gemini-3-flash-journal-model
slug: gemini-3-flash-journal-model
status: complete
completed: 2026-06-08T15:50:00-04:00
---

# Quick Task Summary: Use Gemini 3 Flash for Journal AI

## Result

Journal AI local runtime now uses `gemini-3-flash-preview`.

## Changes

- `.env`
  - Updated local `JOURNAL_AI_MODEL` to `gemini-3-flash-preview`.
- `backend/app/core/config.py`
  - Updated the fallback default from `gemini-2.5-flash` to `gemini-3-flash-preview`.
- `backend/README.md`
  - Updated the Journal voice/AI setup example.

## Verification

- `python -c "from app.core.config import get_settings; ..."` confirmed `journal_ai_model=gemini-3-flash-preview`.
- `python -m pytest tests/test_journal_processing.py tests/test_journal_api.py tests/test_journal_ai_evals.py` passed: 28 tests.
- Local backend restarted on `http://127.0.0.1:8000`; `/health` returned OK.
