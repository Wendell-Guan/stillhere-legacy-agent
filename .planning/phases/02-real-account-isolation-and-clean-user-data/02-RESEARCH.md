# Phase 02: Authenticated Account Isolation and Clean User Data - Research

**Researched:** 2026-06-07
**Status:** Complete

## Research Question

What does the planner need to know to implement Phase 2 safely: Firebase-authenticated FastAPI APIs, actor isolation, MongoDB owner scoping/audit, demo data cleanup, and real-user blank state UI?

## Executive Summary

Phase 2 should be planned as three vertical slices matching the roadmap:

1. **Fail-closed Firebase auth foundation** — remove the current dev `demo_user` fallback, require Bearer ID tokens for protected routes, add test overrides only inside automated tests, and document local Firebase setup.
2. **Actor-scoped API and audit foundation** — replace `str user_id` dependencies with an actor context that can represent owner, emergency contact, recipient, and service/job actors; keep MongoDB writes owner-scoped; add redacted audit events for protected writes and actor failures.
3. **Data cleanup and blank-state frontend** — implement dry-run/apply cleanup tooling for demo names/IDs, remove Emma/Daniel/demo defaults from authenticated app state, isolate old demo localStorage, and add blank-state UI copy from `02-UI-SPEC.md`.

The highest-risk existing code is `backend/app/core/auth.py`: in development without `FIREBASE_PROJECT_ID`, it currently returns `settings.demo_user_id`. That directly conflicts with Phase 2 decisions D-01 through D-04 and must be removed before any data write work is considered secure.

## Source Findings

### Firebase ID Tokens

Official Firebase guidance for custom backends is to send the signed-in user's ID token to the backend over HTTPS, verify it with Firebase Admin SDK, and use the decoded `uid` as the authenticated user identity. The Admin SDK verification validates token format, signature, expiration, and project/audience constraints and returns the decoded token; revoked-token checks are available separately through `check_revoked=True`.

Relevant sources:

- https://firebase.google.com/docs/auth/admin/verify-id-tokens
- https://firebase.google.com/docs/reference/admin/python/firebase_admin.auth
- https://firebase.google.com/docs/auth/admin/manage-sessions

Planning implications:

- `verify_firebase_token` should call `firebase_admin.auth.verify_id_token(id_token)` only after a real bearer token is present.
- No normal runtime branch should synthesize a Firebase user or return `demo_user`.
- The backend should handle Firebase setup/config errors as protected-route auth/config failures, not by initializing fake credentials.
- Tests can override dependencies or monkeypatch token verification; ordinary local/dev API calls should use real Firebase/Auth emulator/test-project ID tokens per Phase 2 CONTEXT D-02.

### FastAPI Security Dependency Behavior

FastAPI's `HTTPBearer` returns `HTTPAuthorizationCredentials` with `scheme` and `credentials` and integrates with OpenAPI. FastAPI's current authentication-error behavior returns `401 Unauthorized` with `WWW-Authenticate` headers for not-authenticated cases.

Relevant source:

- https://fastapi.tiangolo.com/ko/reference/security/
- https://fastapi.tiangolo.com/es/how-to/authentication-error-status-code/

Planning implications:

- Keep a centralized dependency for bearer extraction, but make fail-closed behavior explicit and testable.
- `HTTPBearer(auto_error=False)` is acceptable if the dependency raises the exact project-specific `401` response for missing credentials.
- For cross-account or wrong actor access, use `403 Forbidden`, not `401`, so the UI can distinguish "sign in again" from "this actor cannot access that record."

### PyMongo Async And MongoDB Indexes

The project already uses `pymongo.AsyncMongoClient`, matching the stack decision to avoid Motor. MongoDB unique compound indexes enforce uniqueness across field combinations, and `createIndex` does not recreate an index that already exists with the same definition.

Relevant sources:

- https://www.mongodb.com/docs/languages/python/pymongo-driver/current/connect/
- https://www.mongodb.com/docs/languages/python/pymongo-driver/v4.12/reference/migration/
- https://www.mongodb.com/docs/manual/core/index-unique/create-compound/
- https://www.mongodb.com/docs/manual/reference/method/db.collection.createindex/

Planning implications:

- Preserve `AsyncMongoClient` and async DB access.
- Keep or add unique owner-scoped indexes for mutable user collections: `("userId", 1), ("id", 1)`.
- Add audit-oriented indexes for actor and request investigation, likely `("userId", 1), ("createdAt", -1)` and optionally `("requestId", 1)`.
- Cleanup script must not rely on runtime read-time dedupe. Use explicit MongoDB queries with dry-run/apply modes and print before/after counts.

### Cloud Scheduler / Service Actor Authentication

Google Cloud guidance for Cloud Scheduler calling authenticated Cloud Run services uses OIDC authentication with an associated service account. Cloud Scheduler HTTP targets can attach OIDC tokens; Cloud Run scheduled service calls should use OIDC rather than unauthenticated calls.

Relevant sources:

- https://docs.cloud.google.com/run/docs/triggering/using-scheduler
- https://docs.cloud.google.com/scheduler/docs/http-target-auth
- https://docs.cloud.google.com/scheduler/docs/authentication

Planning implications:

- For Phase 2 service/job actor support, model the service/job actor now even if scheduled escalation execution is not fully implemented in this phase.
- A pragmatic MVP can accept a signed internal header for local/test and document Cloud Scheduler OIDC as the Cloud Run path, but plans must avoid treating unauthenticated cron calls as service actors.
- Audit service/job writes separately from owner writes.

## Existing Code Findings

### Backend

- `backend/app/core/auth.py` centralizes bearer-token auth but has two unsafe fallbacks:
  - fake Firebase initialization with dummy service-account material;
  - development mode no-project branch returning `settings.demo_user_id`.
- `backend/app/services/current_user.py` assumes every authenticated request is an owner and returns only `str user_id`. This is too narrow for Phase 2's four actor classes.
- `backend/app/api/routes.py` protects the current owner API routes through `get_current_user_id`, but no route writes audit logs.
- `backend/app/services/snapshot_store.py` already scopes core collections by `userId`; this should be preserved and tested for cross-owner isolation.
- `backend/app/core/database.py` already uses `AsyncMongoClient`, creates scoped collection indexes, and has an `audit_logs` index.
- `backend/requirements.txt` does not include test dependencies such as `pytest`, `pytest-asyncio`, `httpx`, or `mongomock`/test DB tooling. Phase 2 needs a test baseline.
- `.env.example` and `backend/README.md` still document `DEMO_USER_ID`; Phase 2 should remove this from normal backend setup.

### Frontend

- `frontend/src/components/AuthContext.tsx` already retrieves and stores Firebase ID tokens in `sessionStorage`.
- `frontend/src/lib/stillhere-data.ts` attaches `Authorization: Bearer <token>` when present, but silently runs local-only when protected API calls fail.
- `stillhere-data.ts` initializes and merges through `defaultStillHereData`, which contains Daniel and Emma records and will pollute authenticated blank accounts.
- `useStillHereData()` currently compares completeness of local and remote snapshots and may push the more complete local demo snapshot to the backend. This directly conflicts with Phase 2 CONTEXT D-08.
- `/journal` renders static entries including Emma. `LegacySummary` handles some empty sections but still has gaps for empty arrays and relies on demo data for a filled product feel.

## Recommended Implementation Shape

### Actor Model

Introduce an `ActorContext` instead of passing raw `user_id` strings:

- `actor_type`: `owner | emergency_contact | recipient | service_job`
- `actor_id`: Firebase `uid`, signed-token subject, token hash, or service account identifier
- `owner_user_id`: owner scope for data reads/writes
- `auth_method`: `firebase_id_token | signed_verification_token | signed_unlock_token | service_oidc | internal_service_secret`
- `claims`: minimal non-secret decoded metadata

Owner APIs should require `actor_type == "owner"` unless explicitly designed for another actor. Public verification/unlock routes can accept scoped signed tokens and resolve `owner_user_id`, but must not expose unrelated owner records.

### Audit Logging

Add a small audit service, not ad hoc inserts in every route:

- `record_audit_event(actor, action, result, route, request_id, payload_summary=None)`
- never store raw request bodies for secrets or legacy payloads;
- include field names/counts and redacted identifiers only;
- log protected writes and actor failures as required by CONTEXT D-16.

Minimum events:

- missing/invalid token attempts on protected routes;
- forbidden actor or wrong-owner attempts;
- snapshot save success/failure;
- check-in create success/failure;
- readiness/agent run success/failure;
- verification/unlock token attempt success/failure once routes exist;
- service/job write success/failure.

### Demo Cleanup Script

Create a standalone backend script, not an API route:

- likely path: `backend/scripts/cleanup_demo_records.py`;
- default mode: dry-run;
- explicit `--apply` required for mutation;
- required matching: `contact_emma`, `contact_daniel`, `Emma`, `Daniel`, and related demo identifiers chosen by the plan;
- emit collection-level before/after counts and matched document IDs;
- do not print private payload values;
- should be safe to rerun.

Because the user chose full-database demo name/ID matching, the plan must include safeguards:

- dry-run output first;
- clearly list matched collections and IDs;
- avoid deleting records where the match only appears inside free-text private payload fields;
- require `--apply` plus target DB confirmation if practical.

### Blank Account Frontend

Implement authenticated state separation:

- authenticated storage key should be user-scoped, e.g. `stillhere.owner.<uid>.snapshot.v1`;
- old global key `stillhere.editable-demo.v1` must not be used for authenticated users;
- backend blank snapshots should remain blank after merge;
- `defaultStillHereData` should not participate in authenticated state initialization or backfill.

UI work should follow `02-UI-SPEC.md`:

- keep existing `AppUI` primitives;
- add blank states with explicit action CTAs;
- no Emma/Daniel/demo-user copy in authenticated owner UI;
- clear auth/config/local-only messages.

## Risks And Planning Notes

- **Scope risk:** The user selected all four actor classes in Phase 2. Plans should keep emergency contact/recipient/service paths minimal but real: typed actor context, token verification path, route guards, tests, and audit events.
- **Testing risk:** No backend test baseline exists. The first plan should add test infrastructure before deep auth refactor.
- **Data-loss risk:** Full-database name/ID cleanup can false-positive. Keep dry-run default and require explicit apply.
- **UI pollution risk:** If frontend merge behavior is not changed before protected backend sync, old local demo data may be uploaded into real accounts.
- **Docs drift risk:** README and env examples still mention `DEMO_USER_ID`; execution must update docs so future collaborators do not reintroduce fallback writes.

## Validation Architecture

### Test Infrastructure

Backend needs pytest-based API tests before auth changes:

- add `pytest`, `pytest-asyncio`, and `httpx` or an equivalent FastAPI test client path to backend dev/test requirements;
- use FastAPI dependency overrides for token/actor dependencies in tests rather than fake runtime config;
- use an isolated fake or test database adapter for route and persistence tests; if direct MongoDB integration is used, require a test DB name and cleanup fixture.

Frontend verification should use existing npm scripts only when frontend files are touched:

- `cd frontend && npm run lint`
- `cd frontend && npm run build`
- `cd frontend && npm run test:e2e` when route-visible blank states change.

### Required Automated Coverage

- Missing Authorization header returns `401` and no MongoDB writes occur.
- Invalid/expired Firebase token returns `401` and no MongoDB writes occur.
- Missing Firebase config makes protected API fail closed; `/health` behavior remains intentional and documented.
- No code path returns or writes `demo_user` for ordinary protected APIs.
- Owner A cannot read/write Owner B records.
- Actor guards distinguish owner, emergency contact, recipient, and service/job actors.
- Protected writes emit redacted audit records.
- Audit records do not store raw `secretPassphrase`, private messages, or sensitive payload values.
- New authenticated user bootstrap returns empty lists and safe settings.
- Old global demo localStorage is not uploaded after Firebase login.
- Emma/Daniel/demo records are not rendered in authenticated blank owner UI.
- Cleanup script dry-run mutates nothing; `--apply` only mutates matched records and prints before/after evidence.

### Manual Verification

- Configure a local Firebase/Auth emulator or test project and confirm a real ID token can call protected APIs.
- Run cleanup script in dry-run mode against the intended MongoDB database and inspect counts before any `--apply`.
- Confirm UI copy does not imply private release, legal-will replacement, or demo-user behavior.

## Planner Guidance

The existing roadmap has three Phase 2 plans. Keep that structure but make the first plan test-heavy:

1. `02-01` should establish test scaffolding and fail-closed Firebase token verification.
2. `02-02` should introduce actor context, owner scoping, guarded routes, and redacted audit logging.
3. `02-03` should handle cleanup tooling, frontend blank-state isolation, Emma/Daniel removal, docs, and regression coverage.

## Sources

- Firebase Admin verify ID tokens: https://firebase.google.com/docs/auth/admin/verify-id-tokens
- Firebase Admin Python auth reference: https://firebase.google.com/docs/reference/admin/python/firebase_admin.auth
- Firebase session management: https://firebase.google.com/docs/auth/admin/manage-sessions
- FastAPI security tools: https://fastapi.tiangolo.com/ko/reference/security/
- FastAPI authentication error status behavior: https://fastapi.tiangolo.com/es/how-to/authentication-error-status-code/
- PyMongo Async connect docs: https://www.mongodb.com/docs/languages/python/pymongo-driver/current/connect/
- PyMongo Async migration notes: https://www.mongodb.com/docs/languages/python/pymongo-driver/v4.12/reference/migration/
- MongoDB compound unique indexes: https://www.mongodb.com/docs/manual/core/index-unique/create-compound/
- MongoDB createIndex behavior: https://www.mongodb.com/docs/manual/reference/method/db.collection.createindex/
- Cloud Run Scheduler OIDC: https://docs.cloud.google.com/run/docs/triggering/using-scheduler
- Cloud Scheduler HTTP target auth: https://docs.cloud.google.com/scheduler/docs/http-target-auth

## RESEARCH COMPLETE
