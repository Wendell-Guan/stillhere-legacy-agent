# Phase 2: Authenticated Account Isolation and Clean User Data - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-06-07
**Phase:** 02-Authenticated Account Isolation and Clean User Data
**Areas discussed:** Authentication enforcement boundary, Blank initial state for real users, Emma/Daniel dedupe and pollution cleanup, Actor isolation and audit minimum

---

## Authentication Enforcement Boundary

### Protected API Boundary

| Option | Description | Selected |
|--------|-------------|----------|
| Strict API | Except `/health` and explicit demo seed/dev tooling, all owner reads and writes require Firebase ID token verification; ordinary APIs never fall back to `demo_user`. | ✓ |
| Keep local fallback | Local development without a token can still write to `demo_user`; easier development but preserves the pollution path. | |
| Agent decides | Let the agent choose the safest boundary for Phase 2. | |

**User's choice:** Strict API.
**Notes:** Protected APIs must fail closed without a valid actor.

### Local/Demo Credentials

| Option | Description | Selected |
|--------|-------------|----------|
| Require real Firebase token | Local frontend and demo calls configure Firebase/Auth emulator or a test project and send an ID token. | ✓ |
| Allow test-only mock token | Only pytest or `APP_ENV=test` dependency overrides use mock identity. | |
| Use both | Manual local/demo uses Firebase; automated tests use overrides. | |

**User's choice:** Require real Firebase token.
**Notes:** Ordinary local/demo protected API calls cannot rely on `demo_user`.

### Missing Firebase Configuration

| Option | Description | Selected |
|--------|-------------|----------|
| Fail closed | Protected APIs return clear auth/config errors; `/health` may remain available. | ✓ |
| Fail startup | Service does not start without Firebase configuration. | |
| Downgrade to read-only demo | Allow no-token reads of demo state but block writes. | |

**User's choice:** Fail closed.
**Notes:** No protected route should downgrade into demo behavior.

### Demo User Path

| Option | Description | Selected |
|--------|-------------|----------|
| Explicit seed/tooling only | `demo_user` exists only through explicit local seed or migration tooling. | |
| Protected admin/demo endpoint | A guarded endpoint can reset or seed demo data. | |
| Remove `demo_user` completely | Backend no longer recognizes `demo_user` as a concept. | ✓ |

**User's choice:** Remove `demo_user` completely.
**Notes:** Demo data may remain only as frontend static reference, test fixture, or cleanup target if needed.

---

## Blank Initial State For Real Users

### First Bootstrap Response

| Option | Description | Selected |
|--------|-------------|----------|
| Fully blank snapshot | Lists are empty arrays and settings contain only safe defaults; no demo/starter records. | ✓ |
| Empty lists plus onboarding defaults | Lists are empty but settings keep fuller defaults. | |
| Minimal starter checklist | Create non-person/non-asset onboarding placeholders. | |

**User's choice:** Fully blank snapshot.
**Notes:** New users must not receive starter people, assets, routines, wishes, or journals.

### Frontend Demo Defaults

| Option | Description | Selected |
|--------|-------------|----------|
| Split by auth state | Authenticated backend snapshots use blank-safe merge; explicit demo/local-only mode uses demo defaults. | |
| Remove frontend demo defaults from app state | `defaultStillHereData` no longer initializes or backfills real app state. | ✓ |
| Keep merge but require complete backend fields | Backend always returns every field, reducing default use but leaving pollution risk. | |

**User's choice:** Remove frontend demo defaults from app state.
**Notes:** Demo defaults should be separated from authenticated owner state.

### Old Demo Local Storage

| Option | Description | Selected |
|--------|-------------|----------|
| Ignore and isolate old demo localStorage | Real authenticated users use user-scoped backend/local state; old global demo data is not uploaded. | ✓ |
| Ask whether to import | User can manually import old demo data after confirmation. | |
| Automatically choose more complete data | Preserve current completeness comparison. | |

**User's choice:** Ignore and isolate old demo localStorage.
**Notes:** Existing global demo storage must not contaminate real accounts.

### Blank-State UI Depth

| Option | Description | Selected |
|--------|-------------|----------|
| Only prevent crashes and show existing missing tasks | Minimal Phase 2 UI adjustment. | |
| Complete blank-state copy | Main owner data pages have clear empty-state guidance. | ✓ |
| Agent decides minimum scope | Let the agent patch only pollution/crash points. | |

**User's choice:** Complete blank-state copy.
**Notes:** Contacts, assets, routines, journal, and similar pages should not rely on demo records to look usable.

---

## Emma/Daniel Dedupe And Pollution Cleanup

### Existing MongoDB Pollution

| Option | Description | Selected |
|--------|-------------|----------|
| One-time cleanup script plus idempotent seed fix | Safe rerunnable migration/cleanup and future seed dedupe. | ✓ |
| Only fix future writes | Do not touch existing MongoDB pollution. | |
| Runtime automatic cleanup | Deduplicate on reads. | |

**User's choice:** One-time cleanup script plus idempotent seed fix.
**Notes:** Cleanup should produce a stronger evidence chain than manual deletion.

### Cleanup Match Rules

| Option | Description | Selected |
|--------|-------------|----------|
| Only clean explicit demo scope | Only `userId == demo_user`, demo storage, or explicitly marked demo records. | |
| Clean by demo name/ID across the database | Match `contact_emma`, `contact_daniel`, Emma, Daniel, and similar demo identifiers across the DB. | ✓ |
| Report only | Generate suspected pollution report without deleting. | |

**User's choice:** Clean by demo name/ID across the database.
**Notes:** This has false-positive risk, so the plan must include safeguards.

### Cleanup Execution Mode

| Option | Description | Selected |
|--------|-------------|----------|
| Dry-run first, explicit apply | Default report-only; `--apply` required for MongoDB writes; emit before/after evidence. | ✓ |
| Direct apply | Script modifies data whenever run. | |
| Apply only in local/test DBs | Production DB only gets a report. | |

**User's choice:** Dry-run first, explicit apply.
**Notes:** This is mandatory because cleanup matches across the database.

### Retaining Demo People

| Option | Description | Selected |
|--------|-------------|----------|
| Keep only frontend static demo/reference | Emma/Daniel remain as isolated reference data only. | |
| Keep isolated demo database/collection | MongoDB can hold demo data in a separate database or collection. | |
| Remove Emma/Daniel completely | Project no longer keeps these people in demo/reference data. | ✓ |

**User's choice:** Remove Emma/Daniel completely.
**Notes:** Phase 2 should eliminate these names from project demo/reference data.

---

## Actor Isolation And Audit Minimum

### Actor Scope

| Option | Description | Selected |
|--------|-------------|----------|
| Owner complete plus other actor placeholders | Owner isolation complete; other actor classes get interfaces and deny-by-default rules. | |
| Owner only | Phase 2 only implements owner Firebase identity. | |
| Four actor classes implemented | Owner, emergency contact, recipient, and service/job all get permission paths. | ✓ |

**User's choice:** Four actor classes implemented.
**Notes:** Planning must account for the larger scope.

### Actor Authentication Sources

| Option | Description | Selected |
|--------|-------------|----------|
| Firebase owner plus scoped signed links plus service secret/OIDC | Owner uses Firebase; emergency contact/recipient use scoped signed tokens; service/job uses internal credential or Scheduler/OIDC. | ✓ |
| All Firebase Auth | Every actor signs into Firebase. | |
| Owner-only Firebase, others simulated | Non-owner actors remain demo paths. | |

**User's choice:** Firebase owner plus scoped signed links plus service secret/OIDC.
**Notes:** Matches MVP needs without forcing contacts/recipients into Firebase accounts.

### Audit Event Coverage

| Option | Description | Selected |
|--------|-------------|----------|
| All protected writes plus actor failures | Snapshot saves, check-ins, readiness/agent runs, token attempts, service/job writes, auth failures, and forbidden attempts. | ✓ |
| Sensitive writes only | Only settings/assets/wishes and similar sensitive writes. | |
| Collection/index only | Establish audit storage but defer event coverage. | |

**User's choice:** All protected writes plus actor failures.
**Notes:** Phase 2 audit evidence must be concrete.

### Audit Payload Detail

| Option | Description | Selected |
|--------|-------------|----------|
| Minimal identity metadata plus redacted payload | Store actor metadata, route/action/result/request id/time, and redacted summary/field names only. | ✓ |
| Complete payload | Store full audit payloads. | |
| Action/result only | Avoid payload context entirely. | |

**User's choice:** Minimal identity metadata plus redacted payload.
**Notes:** Audit must not store legacy secrets, unlock phrases, private messages, or raw sensitive payloads.

---

## Agent Discretion

None. The user made explicit selections for all discussed decisions.

## Deferred Ideas

None.
