---
status: ready
created: 2026-06-09
quick_id: 260609-pqu
slug: wire-profile-check-in-health-liveness-en
---

# Quick Task 260609-pqu: Wire Profile Check-In Health Liveness Endpoints

## Goal

Fix the Profile page Check-in health card so it loads real owner-scoped liveness state, can run/simulate liveness checks, and can show recent audit summaries without backend 404/500 failures.

## Implementation Plan

1. Register missing owner-auth FastAPI routes for liveness state, manual liveness evaluation, missed-check-in simulation, and recent audit logs.
2. Make recent audit log loading robust against the existing mixed `audit_logs` collection shapes by normalizing generic audit events into safe `AuditLogRecord` summaries.
3. Extend backend test fakes enough to exercise liveness routes with sort/limit/projection behavior.
4. Add focused backend route tests for auth, owner scoping, state transitions, simulation, and audit compatibility.
5. Align frontend liveness state types with backend values and make Profile show an unavailable state instead of permanent loading when fetch fails.
6. Run focused backend and frontend checks, then commit code and GSD artifacts separately.

## Verification

- `python -m pytest backend/tests/test_liveness_api.py backend/tests/test_actor_scope.py backend/tests/test_audit.py`
- `python -m pytest backend/tests/test_auth.py`
- `npx eslint "src/app/(main)/profile/page.tsx" src/lib/stillhere-data.ts`
