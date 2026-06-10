---
quick_id: 260610-pcl
slug: standardize-backend-datetimes-on-utc-awa
date: 2026-06-10
completed: 2026-06-10T22:25:00-04:00
status: complete
---

# Quick Task 260610-pcl: Standardize backend datetimes on UTC-aware at the DB boundary

## Result

The backend now enforces UTC-aware datetimes at the single DB boundary, and no
insert persists a top-level record datetime as an ISO string. This removes the
naive-vs-aware mismatch that 500'd the Journal list and the offset-less ISO
serialization the frontend misread as local time.

## Changes

- `backend/app/core/database.py`
  - `AsyncMongoClient(..., tz_aware=True, tzinfo=timezone.utc)` — every read now
    returns tz-aware UTC datetimes (verified: read-back `tzinfo=UTC`).
- `backend/app/services/journal_store.py`
  - `create_processing_entry` inserts native datetimes (`model_dump()` not
    `mode="json"`).
  - Added `_as_aware_utc` helper; `list_journal_entries` sorts by normalized
    aware-UTC `createdAt` (defensive for legacy rows).
- `backend/app/services/agent_proposals.py`
  - Proposal insert switched to `model_dump()` so `createdAt`/`updatedAt` store
    as native BSON dates.
- `backend/tests/test_journal_processing.py`
  - Regression tests: native-datetime storage on create, and mixed-tz list sort
    tolerance.

## Audit (model_dump(mode="json") inserts)

- Fixed: `agent_proposals.py:74`, `journal_store.py:44`.
- Left as-is (audited safe): `agent_proposals.py:268` (in-memory return, not
  persisted), `journal_store.py` source/annotation dumps (no datetime fields),
  `_upsert_setup_item` (`createdAt` set via `$setOnInsert`).

## Data repair

15 existing `journal_entries` documents that had string `createdAt` (from the
prior `mode="json"` insert) were converted to native datetimes in the live DB so
historical rows are uniform.

## Verification

- Live probe: Mongo reads return `datetime` with `tzinfo=UTC`; `list_journal_entries`
  succeeds for all users (previously-failing user returns 4 entries).
- Full backend suite: `155 passed, 1 failed`. The single failure
  (`test_onboarding_agent.py::test_onboarding_turn_falls_back_after_retryable_provider_failure`)
  is **pre-existing and unrelated** — it fails identically on the pre-change tree
  (Gemini retry-count assertion in `agent.py`, untouched by this task).

## Follow-ups (not in scope)

- The pre-existing onboarding retry-count test failure is worth a separate look.
