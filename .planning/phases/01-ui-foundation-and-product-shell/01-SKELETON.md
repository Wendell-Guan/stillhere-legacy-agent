# Walking Skeleton - StillHere

**Phase:** 1
**Generated:** 2026-06-06

## Capability Proven End-to-End

A user can enter the StillHere frontend, navigate the owner product shell, see setup status, and open simulated verification and recipient unlock screens without backend delivery behavior.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Next.js 16 App Router in `frontend/` | Matches project stack and existing prototype; supports route groups and Cloud Run/Firebase hosting options. |
| Data layer | Phase 1 local typed demo state only; MongoDB Atlas starts in Phase 2 | Roadmap assigns backend/data foundation to Phase 2, so Phase 1 should not invent persistence contracts prematurely. |
| Auth | Simulated entry routes only; Firebase Auth/Identity Platform starts in Phase 2 | Phase 1 validates UI paths, not real identity boundaries. |
| Deployment target | Document Cloud Run standalone and Firebase Hosting rewrite options | OPS-03 requires a frontend deployment path decision; final runtime choice depends on Next server feature needs. |
| Directory layout | App Router route groups under `src/app`, shared demo data under `src/lib`, browser tests under `tests/e2e` | Keeps owner app routes, public verification/unlock routes, demo state, and validation artifacts discoverable. |

## Stack Touched in Phase 1

- [x] Project scaffold: existing Next.js frontend, npm lockfile, lint/build scripts
- [ ] Routing: all required owner, verification, and unlock routes
- [ ] Data read/write: local typed demo state only, with real backend/database deferred to Phase 2
- [ ] UI interaction: check-in, setup task navigation, verification submit simulation, recipient unlock simulation
- [ ] Deployment: documented local full-stack frontend run and selected Cloud Run/Firebase path

## Out of Scope (Deferred to Later Slices)

- Firebase Auth or Google Identity Platform token verification
- FastAPI backend, MongoDB Atlas, Cloud Storage, audit logs, and real encrypted persistence
- Real escalation transitions, notifications, phone calls, AI extraction, or private payload delivery
- Legal will replacement workflows

## Subsequent Slice Plan

- Phase 2: Backend, auth, data, storage, audit, and health foundation
- Phase 3: Encrypted legacy setup dashboard wired to real records
- Phase 4: Check-in, escalation, notifications, and emergency-contact verification state
- Phase 5: Voice, AI extraction, recipient unlock, and safe delivery demo

