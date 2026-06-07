---
phase: 02-real-account-isolation-and-clean-user-data
plan: "02"
subsystem: auth-audit
tags: [actor-context, mongodb, audit-logs, redaction, fastapi]

requires:
  - phase: 02-01
    provides: Fail-closed Firebase token verification for protected owner APIs
provides:
  - ActorContext dependencies for owner, emergency contact, recipient, and service/job actors
  - Owner route scoping through verified token subject instead of request payload owner fields
  - Redacted MongoDB audit events for protected snapshot, check-in, and readiness writes
  - Actor failure audit helper for scoped-token and service-job denial paths
affects: [phase-02, phase-03, backend-auth, audit-logs, mcp-evidence]

tech-stack:
  added: []
  patterns:
    - Protected API routes accept ActorContext and pass actor.owner_user_id to persistence
    - Audit events store field names/counts and hashed actor identifiers, not raw sensitive payload values

key-files:
  created:
    - backend/app/services/actors.py
    - backend/app/services/audit.py
    - backend/tests/test_actor_scope.py
    - backend/tests/test_audit.py
  modified:
    - backend/app/api/routes.py
    - backend/app/core/config.py
    - backend/app/core/database.py
    - backend/app/services/current_user.py
    - backend/tests/conftest.py
    - backend/README.md

key-decisions:
  - "Owner scope is represented by ActorContext.owner_user_id and comes from verified Firebase uid."
  - "Emergency contact and recipient actors use signed scoped HMAC tokens with action and expiry claims."
  - "Service/job actors are disabled unless an explicit service credential is configured; Cloud Scheduler OIDC remains the production extension point."
  - "Audit payloads store shape metadata and sensitive field names, never raw legacy values."

patterns-established:
  - "Backend tests seed fake MongoDB owner records and assert all route operations include the token subject as userId."
  - "Audit records include userId, actorType, actorIdHash, authMethod, action, route, result, requestId, createdAt, and payloadSummary."

requirements-completed:
  - AUTH-03
  - AUTH-04
  - DATA-01
  - DATA-02
  - DATA-03
  - DATA-05
  - OPS-04

duration: 7 min
completed: 2026-06-07
---

# Phase 02 Plan 02: Actor Scope and Audit Summary

**Actor-scoped FastAPI owner routes with redacted MongoDB audit records for protected writes**

## Performance

- **Duration:** 7 min
- **Started:** 2026-06-07T17:37:51-04:00
- **Completed:** 2026-06-07T17:44:28-04:00
- **Tasks:** 4 completed
- **Files modified:** 10

## Accomplishments

- Added owner isolation tests proving token subject scoping across bootstrap, snapshot save, check-in, and readiness report routes.
- Introduced `ActorContext` with owner, emergency contact, recipient, and service/job actor paths.
- Replaced owner route dependencies with `ActorContext` and preserved owner-scoped persistence.
- Added redacted audit logging for protected writes plus actor failure audit helpers.
- Documented actor classes, token sources, audit shape, and Phase 3 MCP/Agent Builder evidence boundaries.

## Task Commits

Each task was committed atomically:

1. **Task 1: Add actor-context and cross-owner isolation tests** - `73e7b0d` (test)
2. **Task 2: Implement ActorContext dependencies for all four actor classes** - `9d89307` (feat)
3. **Task 3: Add redacted audit logging for writes and actor failures** - `8f6b6e5` (feat)
4. **Task 4: Document actor and audit contracts for later MCP/Agent Builder evidence** - `92734f7` (docs)

**Plan metadata:** this summary commit

## Files Created/Modified

- `backend/app/services/actors.py` - ActorContext model, Firebase owner actor, scoped HMAC actor tokens, and service/job credential path.
- `backend/app/services/audit.py` - Audit event builder/writer with actor hashing and payload-shape redaction.
- `backend/tests/test_actor_scope.py` - Owner isolation and four-actor permission path coverage.
- `backend/tests/test_audit.py` - Protected write audit and sensitive-value redaction coverage.
- `backend/app/api/routes.py` - Owner routes now use ActorContext and write audit events after protected writes.
- `backend/app/core/config.py` - Added actor token and service job secret config fields.
- `backend/app/core/database.py` - Added audit indexes for request and actor investigation.
- `backend/app/services/current_user.py` - Kept compatibility wrapper over owner ActorContext.
- `backend/tests/conftest.py` - Added Firebase token fixture and audit fake DB wiring.
- `backend/README.md` - Documented actor and audit contracts.

## Verification

- `cd backend; python -m pytest -q` - passed, 19 tests.
- `cd backend; python -m pytest -q tests/test_actor_scope.py tests/test_audit.py` - passed, 11 tests.
- `rg -n "secretPassphrase|accessDetails|message" backend/tests/test_audit.py` - confirms negative assertions against raw sensitive values.
- `rg -n "record_audit_event|record_actor_failure|payloadSummary|actorIdHash|requestId|audit_logs" backend/app` - confirms audit write fields and indexes are present.

## Decisions Made

- Kept service/job support minimal but real: no service actor is available until `SERVICE_JOB_SECRET` or a future Cloud Scheduler OIDC validator is configured.
- Scoped contact/recipient tokens are action-bound and expiry-bound HMAC tokens rather than owner-equivalent credentials.
- Actor failure audit is best-effort when MongoDB is not configured, but writes audit evidence when a database is available.

## Deviations from Plan

None - plan executed as specified.

## Issues Encountered

- Test fixture initially patched the old `current_user.get_database` symbol after `current_user` became a compatibility wrapper. The fixture was corrected to patch `actors.get_database` and `audit.get_database`.

## User Setup Required

None performed during execution. Operators must provide `ACTOR_TOKEN_SECRET` and `SERVICE_JOB_SECRET` through local environment variables, Secret Manager, or Cloud Run secret bindings before using scoped actor or service/job paths outside tests.

## Next Phase Readiness

Wave 2 demo cleanup and blank-state work can now rely on owner-scoped API persistence and redacted audit evidence. Phase 3 can reuse `audit_logs` as a non-secret MongoDB MCP / Agent Builder evidence source.

---
*Phase: 02-real-account-isolation-and-clean-user-data*
*Completed: 2026-06-07*
