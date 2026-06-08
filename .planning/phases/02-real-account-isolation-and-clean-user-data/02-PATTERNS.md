# Phase 02: Pattern Map

**Generated:** 2026-06-07
**Status:** Complete

## Existing Patterns To Reuse

### FastAPI Dependency Boundary

- `backend/app/api/routes.py` protects owner routes with `Depends(get_current_user_id)`.
- `backend/app/core/auth.py` centralizes bearer-token parsing with `HTTPBearer(auto_error=False)`.
- Keep this dependency style, but replace `str user_id` with actor-aware dependencies after the Firebase token verifier fails closed.

### Async MongoDB Access

- `backend/app/core/database.py` already uses `pymongo.AsyncMongoClient`.
- `ensure_indexes()` already creates user-scoped indexes and unique `(userId, id)` indexes for setup collections.
- Keep PyMongo Async. Do not introduce Motor.

### Owner-Scoped Snapshot Store

- `backend/app/services/snapshot_store.py` already reads and writes setup collections with `{"userId": user_id}` filters.
- Preserve the collection map in `ENTITY_COLLECTIONS`.
- Add tests around the existing scoping behavior before changing route dependencies.

### Frontend Auth And API Calls

- `frontend/src/components/AuthContext.tsx` stores the Firebase ID token in `sessionStorage` as `firebase_id_token`.
- `frontend/src/lib/stillhere-data.ts` injects `Authorization: Bearer <token>` in `apiRequest`.
- Preserve this path for Phase 2. The issue is not token attachment; it is demo fallback, global demo storage, and default data backfill.

### Frontend App UI Primitives

- `frontend/src/components/AppUI.tsx` provides the owner route primitives used by Phase 1.
- `frontend/src/components/LegacySummary.tsx` already has section-level rendering and edit-sheet patterns for owner setup state.
- Add blank states inside these existing surfaces instead of redesigning the owner app shell.

### Browser Smoke Tests

- `frontend/tests/e2e/app-shell.spec.ts` already covers owner route navigation and copy.
- Extend this file for authenticated blank-state regressions if the Phase 2 frontend changes are visible there.

## Anti-Patterns To Remove

### Backend Demo Fallback

- `backend/app/core/auth.py` returns `settings.demo_user_id` when `APP_ENV=development` and `FIREBASE_PROJECT_ID` is missing.
- `backend/app/core/auth.py` also tries to initialize Firebase Admin with a dummy certificate after real initialization fails.
- `backend/app/core/config.py`, `backend/README.md`, and root `.env.example` still document `DEMO_USER_ID`.

### Global Demo State Backfill

- `frontend/src/lib/stillhere-data.ts` uses one global key: `stillhere.editable-demo.v1`.
- `mergeData()` fills missing arrays from `defaultStillHereData`, so a blank backend snapshot can become demo data.
- `chooseInitialSnapshot()` can upload the more complete local demo snapshot over a blank real account.

### Hardcoded Demo Names In Authenticated Owner Flow

- `frontend/src/lib/stillhere-data.ts` includes `contact_emma` and `contact_daniel`.
- `frontend/src/app/(main)/journal/page.tsx` includes static Emma journal copy.
- Onboarding pages include Emma/Daniel scripted conversation text that can bleed into real owner setup after login.

## Recommended Plan Boundaries

1. `02-01` should create the fail-closed Firebase auth baseline and backend test harness.
2. `02-02` should introduce actor context, owner scoping, and audit logging on protected writes/failures.
3. `02-03` should clean demo pollution, preserve blank real-user state, and update frontend blank states/docs.

This keeps the highest-risk security change isolated before the broader actor/audit and frontend/data cleanup work.

## Pattern Map Complete

