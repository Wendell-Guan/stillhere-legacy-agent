---
quick_id: 260610-pcl
slug: standardize-backend-datetimes-on-utc-awa
date: 2026-06-10
status: planned
---

# Quick Task 260610-pcl: Standardize backend datetimes on UTC-aware at the DB boundary

## Problem

The backend creates tz-aware UTC datetimes everywhere (`datetime.now(timezone.utc)`),
but the Mongo client is created without `tz_aware=True`, so PyMongo reads datetimes
back **tz-naive**. Separately, a few inserts persisted datetimes as ISO strings via
`model_dump(mode="json")`. Mixing naive (BSON dates) and aware (parsed ISO strings)
in a sort raised `TypeError: can't compare offset-naive and offset-aware datetimes`
(the Journal list 500). Naive read-back also serializes to offset-less ISO strings,
which the frontend `new Date()` misreads as local time.

## Approach

Enforce UTC-aware at the single DB boundary, and stop persisting datetimes as strings.

### Task 1 — tz-aware Mongo client (core)
- **File:** `backend/app/core/database.py`
- **Action:** Construct `AsyncMongoClient(..., tz_aware=True, tzinfo=timezone.utc)` so
  every read returns tz-aware UTC datetimes. Import `timezone` from `datetime`.
- **Also commit** the already-staged `backend/app/services/journal_store.py` changes
  belonging to this effort: native-datetime insert (`model_dump()` not `mode="json"`),
  the `_as_aware_utc` helper, and the defensive sort key. These remain valuable as
  belt-and-suspenders for legacy rows.
- **Verify:** `python -c` loads settings; serialization probe shows `...Z` (aware).
- **Done:** Client is tz-aware; journal_store datetime changes committed.

### Task 2 — stop persisting datetimes as ISO strings
- **File:** `backend/app/services/agent_proposals.py`
- **Action:** Change the `agent_proposals` insert (`record.model_dump(mode="json")`)
  to `record.model_dump()` so `createdAt`/`updatedAt` store as native BSON dates.
  Audited safe: `AgentProposalRecord` has no non-BSON field types (Literals + nested
  models + datetimes). Left untouched (audited, out of scope/safe):
  `agent_proposals.py:268` (in-memory return only), `journal_store.py` source/annotation
  dumps (no datetime fields), `_upsert_setup_item` (`createdAt` via `$setOnInsert`).
- **Verify:** existing agent-proposal tests pass.
- **Done:** No remaining insert persists a top-level record datetime as a string.

### Task 3 — regression test + full suite
- **File:** `backend/tests/test_journal_processing.py` (or a focused store test)
- **Action:** Add a regression test asserting `list_journal_entries` tolerates a saved
  entry whose `createdAt` is tz-aware alongside one that is tz-naive (the mixed-tz sort
  that previously 500'd), and that `create_processing_entry` stores `createdAt` as a
  native `datetime` (not `str`).
- **Verify:** Run the **full** backend test suite (`python -m pytest -q`) — confirms
  nothing depends on the prior naive read-back behavior.
- **Done:** New test passes; full suite green.

## must_haves
- truths:
  - Mongo reads return tz-aware UTC datetimes (no naive/aware mixing).
  - No insert persists a top-level record datetime as an ISO string.
- artifacts:
  - `backend/app/core/database.py` constructs the client with `tz_aware=True, tzinfo=timezone.utc`.
  - `backend/app/services/agent_proposals.py` insert uses `model_dump()` (native datetimes).
- key_links:
  - `backend/app/core/database.py`
  - `backend/app/services/agent_proposals.py`
  - `backend/app/services/journal_store.py`
