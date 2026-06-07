# Phase 2: Authenticated Account Isolation and Clean User Data - Context

**Gathered:** 2026-06-07
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 2 delivers protected backend identity, owner-scoped persistence, and clean real-user initial data. All ordinary protected backend reads/writes must derive scope from a verified actor, unauthenticated requests must fail closed, `demo_user` must be removed as a backend concept, existing Emma/Daniel/demo pollution must be cleaned, and new real Firebase users must start with blank scoped data.

</domain>

<decisions>
## Implementation Decisions

### Authentication Enforcement Boundary
- **D-01:** All protected owner API reads and writes require a verified Firebase ID token. Ordinary API paths must never fall back to `demo_user`.
- **D-02:** Local development and hackathon demo protected API calls must also use a real Firebase ID token from a configured Firebase/Auth emulator or test project path.
- **D-03:** If Firebase configuration is missing or Firebase Admin cannot initialize, protected APIs fail closed with a clear auth/config error. `/health` may remain available for basic liveness.
- **D-04:** Remove `demo_user` as a backend concept in Phase 2. Demo data may exist only as test fixtures or migration cleanup targets, not as a normal backend user.

### Blank Initial State For Real Users
- **D-05:** A new authenticated user's first `/api/me/bootstrap` response returns a fully blank snapshot: list fields are empty arrays and settings contain only safe defaults.
- **D-06:** Do not create starter contacts, assets, routines, wishes, journals, or demo records for real users.
- **D-07:** Frontend demo defaults must not initialize or backfill authenticated owner app state. `defaultStillHereData` may remain only as a separated fixture/reference if still needed by tests, not as real app state.
- **D-08:** After real Firebase login, old global demo `localStorage` must be ignored and isolated. Authenticated users use user-scoped local keys or backend snapshots; old demo data must not auto-upload into real accounts.
- **D-09:** Phase 2 should include clear blank-state copy for main owner data pages such as contacts, assets, routines, and journal so empty accounts do not rely on demo records.

### Emma/Daniel Dedupe And Pollution Cleanup
- **D-10:** Include a one-time cleanup/migration script plus idempotent seed fixes. The cleanup must be safe to rerun.
- **D-11:** Cleanup should match demo names/IDs across the database, including `contact_emma`, `contact_daniel`, Emma, and Daniel. Planning must explicitly call out false-positive risk and include safeguards.
- **D-12:** Cleanup defaults to dry-run. Only an explicit `--apply` flag may modify MongoDB, and the script must emit before/after evidence.
- **D-13:** Fully remove Emma/Daniel from project demo/reference data after Phase 2. They should not remain in backend app state, frontend fixtures, or reference demo data.

### Actor Isolation And Audit Minimum
- **D-14:** Phase 2 implements permission paths for all four actor classes: owner, emergency contact, recipient, and service/job.
- **D-15:** Actor authentication sources are:
  - owner: Firebase ID token
  - emergency contact: scoped signed verification token
  - recipient: scoped signed unlock token
  - service/job: internal service credential or Cloud Scheduler/OIDC path
- **D-16:** Audit logging covers all protected writes and actor failures, including snapshot saves, check-ins, readiness/agent runs, verification/unlock token attempts, service/job writes, auth failures, and forbidden attempts.
- **D-17:** Audit logs record minimal identity metadata and redacted payload context only: actor type, actor id or hash, owner scope, route/action, result, request id, timestamp, and redacted payload summary/field names. Do not store legacy secrets, unlock phrases, private messages, or raw sensitive payloads.

### Agent Discretion
No areas were delegated to the agent. The user selected concrete decisions for each discussed ambiguity.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planning And Requirements
- `.planning/ROADMAP.md` — Authoritative Phase 2 goal, success criteria, and plan titles.
- `.planning/PROJECT.md` — Project constraints, product trust boundary, and stack decisions.
- `.planning/REQUIREMENTS.md` — Requirement definitions for AUTH, DATA, OPS, and audit expectations.

### Backend Identity And Persistence
- `backend/app/core/auth.py` — Current Firebase verification dependency and the dev-mode `demo_user` fallback that Phase 2 must remove.
- `backend/app/services/current_user.py` — Current Firebase user sync path; likely needs actor-aware replacement or extension.
- `backend/app/api/routes.py` — Protected API integration points for bootstrap, snapshot save, check-ins, and readiness/agent run.
- `backend/app/services/snapshot_store.py` — Current user-scoped snapshot load/save logic.
- `backend/app/core/database.py` — MongoDB client, scoped indexes, and existing `audit_logs` index setup.
- `backend/app/models/stillhere.py` — Pydantic API/data models for snapshots, check-ins, and readiness reports.
- `backend/README.md` — Currently documents `DEMO_USER_ID`; must be updated after Phase 2.

### Frontend Auth And Data State
- `frontend/src/components/AuthContext.tsx` — Firebase client auth state and ID token persistence.
- `frontend/src/lib/stillhere-data.ts` — Current app state, backend sync, global demo storage key, demo defaults, and merge behavior that can pollute real accounts.
- `frontend/src/lib/stillhere-demo-data.ts` — Demo/reference data source to inspect for Emma/Daniel removal.
- `Documents/UI_SPEC.md` — Current frontend behavior and known auth/demo-state gaps.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `verify_firebase_token` already centralizes protected route auth dependency, but currently includes an unsafe development fallback to `demo_user`.
- `get_current_user_id` already syncs Firebase user metadata into MongoDB and can seed the owner branch of a broader actor context.
- `load_snapshot` and `save_snapshot` already scope collection reads/writes by `userId`; planning should preserve and harden that boundary.
- `ensure_indexes` already creates `userId` and `audit_logs` indexes, giving Phase 2 a place to build audit evidence.

### Established Patterns
- Backend routes use FastAPI `Depends(...)` for protected identity.
- Backend data access uses PyMongo Async and Pydantic response models.
- Frontend API calls attach `Authorization: Bearer <firebase_id_token>` when a token exists in `sessionStorage`.
- Current frontend state chooses the more complete local or remote snapshot and uses global demo defaults; this pattern must change for authenticated users.

### Integration Points
- `/api/me/bootstrap` should return a blank authenticated snapshot for new users.
- `/api/onboarding/snapshot`, `/api/check-ins`, and `/api/agent/readiness-report` must reject unauthenticated or wrong-actor requests and write audit records.
- Emergency contact and recipient scoped-token paths need backend actor validation even if their full UX remains narrow.
- Cleanup tooling should live outside ordinary API paths and must be explicit dry-run/apply.

</code_context>

<specifics>
## Specific Ideas

The user intentionally chose a broader Phase 2 actor scope than the smallest owner-only path. Planning should account for all four actor classes rather than deferring emergency contact, recipient, or service/job identity entirely.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within Phase 2 scope.

</deferred>

---

*Phase: 2-Authenticated Account Isolation and Clean User Data*
*Context gathered: 2026-06-07*
