# StillHere Backend API and Field Contract

Last verified: 2026-06-08

This document describes the current backend fields that the frontend can read or write. It is based on:

- `backend/app/api/routes.py`
- `backend/app/models/stillhere.py`
- `backend/app/services/snapshot_store.py`
- `backend/app/services/readiness.py`
- `backend/app/services/current_user.py`
- `frontend/src/lib/stillhere-data.ts`

The current frontend TypeScript types in `frontend/src/lib/stillhere-data.ts` match the backend Pydantic models in `backend/app/models/stillhere.py`. Treat this document as the shared contract until an OpenAPI-generated client or schema package is introduced.

## Summary

The backend currently exposes owner-scoped MVP endpoints:

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| `GET` | `/health` | Check database connectivity | No explicit user dependency |
| `GET` | `/api/me/bootstrap` | Load the current user's full editable snapshot | Firebase bearer token, or dev fallback |
| `DELETE` | `/api/me/account-data` | Delete the current owner's resettable setup/check-in/agent data | Firebase bearer token, or dev fallback |
| `PUT` | `/api/onboarding/snapshot` | Save the full current user's snapshot | Firebase bearer token, or dev fallback |
| `POST` | `/api/check-ins` | Record a daily check-in | Firebase bearer token, or dev fallback |
| `POST` | `/api/agent/readiness-report` | Generate a readiness report from saved snapshot data | Firebase bearer token, or dev fallback |
| `GET` | `/api/agent/proposals` | List pending agent setup proposals | Firebase bearer token, or dev fallback |
| `POST` | `/api/agent/proposals/{proposal_id}/review` | Confirm, edit-confirm, or ignore an agent proposal | Firebase bearer token, or dev fallback |
| `GET` | `/api/journal/entries` | List owner Journal entries | Firebase bearer token |
| `POST` | `/api/journal/entries/process` | Upload completed Journal audio for STT and AI review draft processing | Firebase bearer token |
| `GET` | `/api/journal/entries/{entry_id}` | Read one owner Journal entry | Firebase bearer token |
| `POST` | `/api/journal/entries/{entry_id}/save` | Save a reviewed Journal entry after generated proposals are resolved | Firebase bearer token |
| `POST` | `/api/journal/entries/{entry_id}/cancel` | Cancel a processed entry and clean temporary audio | Firebase bearer token |
| `DELETE` | `/api/journal/entries/{entry_id}` | Delete one Journal entry and associated audio metadata | Firebase bearer token |

All user-scoped endpoints resolve the user through `get_current_user_id()`. In production this verifies a Firebase ID token. In local development, if `APP_ENV=development` and `FIREBASE_PROJECT_ID` is not configured, the backend uses `DEMO_USER_ID`.

Frontend requests should send JSON and, when Firebase auth is active, include:

```txt
Authorization: Bearer <firebase_id_token>
Content-Type: application/json
```

## Shared Conventions

### JSON and Naming

The API uses camelCase JSON fields for frontend-facing payloads, for example `digitalAccounts`, `documentsLocation`, `beneficiaryContactId`, and `checkedInAt`.

MongoDB collection names are mostly snake_case, for example `digital_accounts` and `profile_settings`, but those collection names are not exposed to the frontend.

### Unknown Fields

All API models inherit from `APIModel`, which uses `extra="ignore"`. If the frontend sends unknown fields, Pydantic ignores them instead of storing them. This is useful for backwards compatibility, but it also means newly added frontend fields will silently disappear unless the backend model is updated.

### Datetimes

Datetime values are ISO 8601 strings in API JSON.

Examples:

```json
"2026-06-07T20:15:30.000Z"
```

The backend stores datetimes as MongoDB-compatible datetime values when they are added internally. Response models serialize them back to JSON.

### IDs

Every list item in the snapshot must have a stable `id` string. Current frontend IDs are generated with prefixes such as:

- `contact_...`
- `asset_...`
- `bill_...`
- `digital_...`
- `wish_...`
- `routine_...`
- `checkin_...`

The backend does not enforce a specific prefix, but it does require `id` for all snapshot list items.

### Full Snapshot Save Semantics

`PUT /api/onboarding/snapshot` is a full snapshot save, not a partial patch.

For each entity collection, the backend:

1. Reads all incoming item IDs.
2. Deletes existing documents for the user whose `id` is not in the incoming list.
3. Upserts each incoming item by `(userId, id)`.
4. Adds or updates server-owned metadata fields.

This means sending an empty list for `assets`, `contacts`, `bills`, `digitalAccounts`, `wishes`, or `routines` deletes all saved items in that category for the current user.

Frontend code should only call this endpoint with the complete intended snapshot.

## Authentication and User Metadata

For user-scoped endpoints, the backend uses Firebase token data to upsert a user record.

Server-owned `users` fields:

| Field | Type | Source | Frontend writable? | Notes |
| --- | --- | --- | --- | --- |
| `_id` | string | Firebase `uid` or `DEMO_USER_ID` | No | Also used as internal user ID |
| `authProvider` | string | Backend | No | Currently `"firebase"` |
| `displayName` | string | Firebase token `name`, fallback email, fallback `"Firebase User"` | No | Created on first sync |
| `email` | string or null | Firebase token `email` | No | Created on first sync |
| `createdAt` | datetime | Backend | No | Set on insert |
| `updatedAt` | datetime | Backend | No | Updated on each authenticated request |
| `lastCheckInAt` | datetime | Check-in endpoint | No | Updated by `POST /api/check-ins` |

These fields are not returned by the current MVP endpoints except indirectly through behavior.

## Endpoint: GET /health

Checks that the backend can ping MongoDB.

### Response

```json
{
  "ok": true,
  "database": "connected"
}
```

If MongoDB is not configured or not reachable, FastAPI will return an error before this success body is produced.

## Endpoint: GET /api/me/bootstrap

Loads the current user's full editable snapshot.

### Response Body: `StillHereSnapshot`

```ts
type StillHereSnapshot = {
  contacts: Contact[];
  assets: Asset[];
  bills: BillSubscription[];
  digitalAccounts: DigitalAccount[];
  wishes: PersonalWish[];
  routines: Routine[];
  settings: ProfileSettings;
};
```

When no settings document exists, the backend returns default `ProfileSettings`. When no list documents exist, the backend returns empty lists for those categories.

### Server Cleanup Before Response

When reading MongoDB documents for frontend use, `public_doc()` removes:

| Field | Reason |
| --- | --- |
| `_id` | MongoDB internal object ID is not part of the API contract |
| `userId` | User scope is inferred from auth |
| `createdAt` | Server metadata, not currently shown by frontend |
| `updatedAt` | Server metadata, not currently shown by frontend |

## Endpoint: PUT /api/onboarding/snapshot

Saves the current user's full onboarding and legacy plan snapshot.

### Request Body: `StillHereSnapshot`

The request body has the same shape as `GET /api/me/bootstrap`.

```json
{
  "contacts": [],
  "assets": [],
  "bills": [],
  "digitalAccounts": [],
  "wishes": [],
  "routines": [],
  "settings": {
    "agentPersonaMode": "first",
    "language": "English (US)",
    "dailyReminderEnabled": true,
    "checkInFrequencyDays": 1,
    "emergencyVerifyAfterDays": 7,
    "secretPassphrase": "",
    "billingApiQuotaStatus": "Active",
    "voiceCloneConsent": false
  }
}
```

Although many fields have backend defaults, the frontend should submit the complete snapshot shape to avoid accidental deletion or silent defaulting.

### Response Body: `SnapshotSaveResponse`

```ts
type SnapshotSaveResponse = {
  ok: boolean;
  userId: string;
  counts: Record<string, number>;
  snapshot: StillHereSnapshot;
};
```

Example:

```json
{
  "ok": true,
  "userId": "firebase-or-demo-user-id",
  "counts": {
    "contacts": 3,
    "assets": 2,
    "bills": 1,
    "digitalAccounts": 2,
    "wishes": 2,
    "routines": 1,
    "settings": 1
  },
  "snapshot": {
    "contacts": [],
    "assets": [],
    "bills": [],
    "digitalAccounts": [],
    "wishes": [],
    "routines": [],
    "settings": {
      "agentPersonaMode": "first",
      "language": "English (US)",
      "dailyReminderEnabled": true,
      "checkInFrequencyDays": 1,
      "emergencyVerifyAfterDays": 7,
      "secretPassphrase": "",
      "billingApiQuotaStatus": "Active",
      "voiceCloneConsent": false
    }
  }
}
```

## Endpoint: DELETE /api/me/account-data

Deletes the current owner's resettable records and writes an audit event. The frontend uses this from `/profile/settings` when the owner confirms account data reset.

### Response Body: `AccountDataResetResponse`

```ts
type AccountDataResetResponse = {
  ok: boolean;
  userId: string;
  counts: Record<string, number>;
};
```

The route does not delete the Firebase or Google account. It deletes StillHere-owned setup/check-in/agent data for the current authenticated owner and returns per-collection deletion counts.

## Snapshot Field Models

### `Contact`

Collection: `contacts`

Unique key: `(userId, id)`

| Field | Type | Required? | Default | Frontend writable? | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes | None | Yes | Stable item ID |
| `name` | string | No | `""` | Yes | Display name |
| `relationship` | string | No | `""` | Yes | Example: `Daughter`, `Sister` |
| `note` | string | No | `""` | Yes | Freeform note |
| `phone` | string | No | `""` | Yes | Used by readiness if contact is an emergency contact |
| `email` | string | No | `""` | Yes | Used by readiness if contact is an emergency contact |
| `whatsapp` | string | No | `""` | Yes | Used by readiness if contact is an emergency contact |
| `roles` | `ContactRole[]` | No | `["family_member"]` | Yes | Multiple roles allowed |
| `verified` | boolean | No | `false` | No in current owner UI | Backend-supported status field; current People setup page does not write it. Future contact verification workflows should own this value. |

Allowed `roles` values:

```ts
"family_member" | "emergency_contact" | "legacy_recipient"
```

Readiness logic treats the plan as having an emergency contact when at least one contact has:

- `roles` including `"emergency_contact"`
- at least one of `phone`, `email`, or `whatsapp`

### `Asset`

Collection: `assets`

Unique key: `(userId, id)`

| Field | Type | Required? | Default | Frontend writable? | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes | None | Yes | Stable item ID |
| `type` | `AssetType` | No | `"Other"` | Yes | Asset category |
| `title` | string | No | `""` | Yes | Used by readiness to detect whether assets exist |
| `address` | string | No | `""` | Yes | Useful for real estate or physical assets |
| `documentsLocation` | string | No | `""` | Yes | Location of documents or proof |
| `notes` | string | No | `""` | Yes | Freeform notes |
| `accessDetails` | string | No | `""` | Yes | Sensitive; should be encrypted before production use |
| `beneficiaryContactId` | string | No | `""` | Yes | Links to `Contact.id` |
| `sensitivityLevel` | `SensitivityLevel` | No | `"Medium"` | Yes | Drives readiness risk copy |
| `status` | `AssetStatus` | No | `"Draft"` | Yes | Current status label |

Allowed `type` values:

```ts
"Real Estate" | "Bank Account" | "Crypto Wallet" | "Vehicle" | "Other"
```

Allowed `sensitivityLevel` values:

```ts
"Low" | "Medium" | "High"
```

Allowed `status` values:

```ts
"Draft" | "Needs review" | "Verified" | "Secured"
```

Readiness logic:

- Any asset with a non-empty `title` satisfies the "asset exists" check.
- Any asset with a non-empty `beneficiaryContactId` satisfies the "asset recipient assigned" check.
- Any asset with `sensitivityLevel: "High"` adds a risk message about encryption before production storage.

### `BillSubscription`

Collection: `bills_subscriptions`

Unique key: `(userId, id)`

| Field | Type | Required? | Default | Frontend writable? | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes | None | Yes | Stable item ID |
| `serviceName` | string | No | `""` | Yes | Example: phone bill, storage unit |
| `category` | string | No | `""` | Yes | Freeform category |
| `billingCycle` | `BillCycle` | No | `"Unknown"` | Yes | Billing cadence |
| `amount` | string | No | `""` | Yes | String, not number, to allow currency text |
| `accountEmail` | string | No | `""` | Yes | Account email |
| `cancelInstructions` | string | No | `""` | Yes | Used by readiness |
| `notes` | string | No | `""` | Yes | Freeform notes |
| `status` | `BillStatus` | No | `"Review later"` | Yes | Current handling state |

Allowed `billingCycle` values:

```ts
"Monthly" | "Annual" | "One-time" | "Unknown"
```

Allowed `status` values:

```ts
"Active" | "Review later" | "Cancel after release"
```

Readiness logic treats bill instructions as present when at least one bill has both:

- non-empty `serviceName`
- non-empty `cancelInstructions`

### `DigitalAccount`

Collection: `digital_accounts`

Unique key: `(userId, id)`

| Field | Type | Required? | Default | Frontend writable? | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes | None | Yes | Stable item ID |
| `serviceName` | string | No | `""` | Yes | Example: Google account, Coinbase |
| `accountEmail` | string | No | `""` | Yes | Account email |
| `username` | string | No | `""` | Yes | Account username |
| `loginUrl` | string | No | `""` | Yes | Login URL |
| `recoveryInstructions` | string | No | `""` | Yes | Sensitive; avoid plaintext passwords |
| `sensitivityLevel` | `SensitivityLevel` | No | `"Medium"` | Yes | Same enum as assets |

Allowed `sensitivityLevel` values:

```ts
"Low" | "Medium" | "High"
```

Readiness logic adds a risk message if any digital account has a non-empty `serviceName`.

### `PersonalWish`

Collection: `wishes`

Unique key: `(userId, id)`

| Field | Type | Required? | Default | Frontend writable? | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes | None | Yes | Stable item ID |
| `title` | string | No | `""` | Yes | Wish title |
| `recipientContactId` | string | No | `""` | Yes | Links to `Contact.id` |
| `message` | string | No | `""` | Yes | Message body |
| `channel` | `WishChannel` | No | `"Text message"` | Yes | Delivery preference |
| `frequency` | `WishFrequency` | No | `"One-time"` | Yes | Delivery cadence |

Allowed `channel` values:

```ts
"Voice call" | "Text message" | "Email" | "WhatsApp"
```

Allowed `frequency` values:

```ts
"One-time" | "Annual" | "Monthly"
```

Readiness logic treats wishes as assigned when at least one wish has a non-empty `recipientContactId`.

### `Routine`

Collection: `routines`

Unique key: `(userId, id)`

| Field | Type | Required? | Default | Frontend writable? | Notes |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes | None | Yes | Stable item ID |
| `title` | string | No | `""` | Yes | Routine title |
| `recipient` | string | No | `""` | Yes | Freeform recipient label |
| `recipientContactId` | string | No | `""` | Yes | Links to `Contact.id` |
| `frequency` | `RoutineFrequency` | No | `"One-time"` | Yes | Routine cadence |
| `dateRule` | string | No | `"Immediate after verification"` | Yes | Human-readable scheduling rule |
| `channel` | `RoutineChannel` | No | `"Voice Call"` | Yes | Channel has title-case `Voice Call` |
| `actionMessage` | string | No | `""` | Yes | Message/action details |
| `useVoiceClone` | boolean | No | `false` | Yes | Must align with voice consent |
| `status` | `RoutineStatus` | No | `"Draft"` | Yes | Routine state |

Allowed `frequency` values:

```ts
"One-time" | "Annual" | "Monthly"
```

Allowed `channel` values:

```ts
"Voice Call" | "WhatsApp" | "SMS" | "Email"
```

Allowed `status` values:

```ts
"Active" | "Paused" | "Draft"
```

Readiness logic adds a risk message when:

- `settings.voiceCloneConsent` is `false`
- at least one routine has `useVoiceClone: true`

### `ProfileSettings`

Collection: `profile_settings`

Unique key: `userId`

| Field | Type | Required? | Default | Frontend writable? | Notes |
| --- | --- | --- | --- | --- | --- |
| `agentPersonaMode` | `PersonaMode` | No | `"first"` | Yes | Agent phrasing preference |
| `language` | `Language` | No | `"English (US)"` | Yes | UI/agent language preference |
| `dailyReminderEnabled` | boolean | No | `true` | Yes | Reminder toggle |
| `checkInFrequencyDays` | number | No | `1` | Yes | Check-in interval in days |
| `emergencyVerifyAfterDays` | number | No | `7` | Yes | Escalation threshold |
| `secretPassphrase` | string | No | `""` | Yes | Sensitive; currently stored by snapshot model |
| `billingApiQuotaStatus` | `QuotaStatus` | No | `"Active"` | Yes | Demo/status field |
| `voiceCloneConsent` | boolean | No | `false` | Yes | Required before voice-clone routines should be considered safe |

Allowed `agentPersonaMode` values:

```ts
"first" | "third"
```

Allowed `language` values:

```ts
"English (US)" | "中文" | "Español"
```

Allowed `billingApiQuotaStatus` values:

```ts
"Active" | "Needs setup" | "Paused"
```

Readiness logic uses:

- `secretPassphrase`
- `voiceCloneConsent`

## Endpoint: POST /api/check-ins

Creates a daily check-in record and updates the current user's `lastCheckInAt`.

### Request Body: `CheckInCreate`

```ts
type CheckInCreate = {
  mood: "calm" | "hopeful" | "tired" | "grateful";
  note?: string;
  checkedInAt?: string;
};
```

Field details:

| Field | Type | Required? | Default | Notes |
| --- | --- | --- | --- | --- |
| `mood` | `Mood` | Yes | None | Must be one of the allowed values |
| `note` | string | No | `""` | Optional freeform note |
| `checkedInAt` | ISO datetime string | No | Server current time | Frontend currently sends current time |

Allowed `mood` values:

```ts
"calm" | "hopeful" | "tired" | "grateful"
```

### Response Body: `CheckInRecord`

```ts
type CheckInRecord = {
  id: string;
  mood: "calm" | "hopeful" | "tired" | "grateful";
  note: string;
  checkedInAt: string;
};
```

Example:

```json
{
  "id": "checkin_3f26b2a1b4d4460caed0c84c8b36fd27",
  "mood": "calm",
  "note": "Feeling steady today.",
  "checkedInAt": "2026-06-07T20:15:30.000Z"
}
```

### Server-Owned Check-in Fields

Stored in `checkins`, but not returned in the response:

| Field | Type | Source |
| --- | --- | --- |
| `userId` | string | Current authenticated user |
| `createdAt` | datetime | Server current time |

The endpoint also updates `users.lastCheckInAt` and `users.updatedAt`.

## Endpoint: POST /api/agent/readiness-report

Builds a readiness report from the saved snapshot and stores the agent run result.

### Request Body

No body is required.

### Response Body: `ReadinessReport`

```ts
type ReadinessReport = {
  userId: string;
  completionScore: number;
  missingItems: MissingItem[];
  risks: string[];
  nextActions: string[];
  generatedAt: string;
};

type MissingItem = {
  code: string;
  label: string;
  severity: "low" | "medium" | "high";
};
```

### Missing Item Checks

The current readiness implementation checks six conditions:

| Code | Passes when | Label | Severity |
| --- | --- | --- | --- |
| `emergency_contact` | At least one emergency contact has phone, email, or WhatsApp | `Add a reachable emergency contact` | `high` |
| `asset` | At least one asset has a non-empty title | `Add at least one important asset` | `medium` |
| `asset_recipient` | At least one asset has `beneficiaryContactId` | `Assign recipients to key assets` | `medium` |
| `bill_instruction` | At least one bill has both `serviceName` and `cancelInstructions` | `Add cancellation instructions for bills` | `medium` |
| `secret_phrase` | `settings.secretPassphrase.trim()` is non-empty | `Set an Open Sesame verification phrase` | `high` |
| `wish_recipient` | At least one wish has `recipientContactId` | `Attach wishes to recipients` | `low` |

`completionScore` is:

```txt
round(((6 - missingItems.length) / 6) * 100)
```

### Risk Messages

The current implementation can emit these risk messages:

| Condition | Risk message |
| --- | --- |
| Any asset has `sensitivityLevel: "High"` | `High-sensitivity assets should be encrypted before production storage.` |
| Any digital account has a non-empty `serviceName` | `Digital account recovery instructions should avoid plaintext passwords.` |
| `voiceCloneConsent` is false and any routine has `useVoiceClone: true` | `A routine uses voice clone, but voice clone consent is disabled.` |

### Next Actions

For every missing item, the report appends the missing item's label to `nextActions`.

If no items are missing, `nextActions` contains:

```txt
Core setup is ready for the MVP demo.
```

### Server-Owned Agent Run Fields

The endpoint stores a document in `agent_runs`:

| Field | Type | Source |
| --- | --- | --- |
| `userId` | string | Current authenticated user |
| `type` | string | Currently `"readiness_report"` |
| `result` | object | Serialized `ReadinessReport` |
| `createdAt` | datetime | Server current time |

## Endpoint: GET /api/agent/proposals

Lists pending agent proposals for the current owner. These records are backend-supported Phase 03 agent memory/audit infrastructure, not Phase 03.1 module-page fields.

### Response Body: `PendingProposalListResponse`

```ts
type PendingProposalListResponse = {
  userId: string;
  proposals: AgentProposalRecord[];
};
```

## Endpoint: POST /api/agent/proposals/{proposal_id}/review

Reviews one pending proposal for the current owner and records the result through the backend proposal/audit path.

### Request Body: `ProposalReviewRequest`

```ts
type ProposalReviewRequest = {
  action: "confirm" | "edit_confirm" | "ignore";
  editedPayload?: ProposalPayload | null;
};
```

### Response Body: `ProposalReviewResponse`

```ts
type ProposalReviewResponse = {
  ok: boolean;
  userId: string;
  proposalId: string;
  status:
    | "pending"
    | "shown"
    | "confirmed"
    | "edit_confirmed"
    | "ignored"
    | "validation_failed";
  warnings: string[];
  setupCollection?: string | null;
  setupRecordId?: string | null;
  proposal?: AgentProposalRecord | null;
};
```

Journal-generated proposals include optional source fields:

```ts
type AgentProposalRecord = {
  sourceRecordId?: string | null;
  sourceAnnotationId?: string | null;
  sourceExcerpt?: string | null;
};
```

For `source: "voice_journal"`, `sourceRecordId` is the Journal entry id and
`sourceAnnotationId` is the supporting annotation id. Proposal review synchronizes
the linked Journal annotation. Confirm and edit-confirm write setup records;
ignore writes no setup record.

## Journal API

Journal endpoints are authenticated owner routes. The backend derives user scope
from the Firebase bearer token and never accepts client-side `userId`.

### `POST /api/journal/entries/process`

Request type: multipart form data.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `audio` | file | Yes | Completed browser recording blob |
| `durationMs` | integer | Yes | Recording duration |
| `mimeType` | string | Yes | Supported: `audio/webm`, `audio/webm;codecs=opus`, `audio/mp4`, `audio/mpeg`, `audio/wav` |

The frontend must not manually set multipart `Content-Type`; the browser must
add the boundary.

Response:

```ts
type JournalProcessResponse = {
  ok: boolean;
  userId: string;
  entry: JournalEntry;
};
```

### Journal Entry Shape

```ts
type JournalEntry = {
  id: string;
  status: "processing" | "review_ready" | "saved" | "archived" | "deleted" | "failed";
  title: string;
  paragraphs: { id: string; text: string }[];
  annotations: JournalAnnotation[];
  source?: JournalSourceMetadata | null;
  proposalIds: string[];
  failureCode?: string | null;
  createdAt: string;
  updatedAt: string;
  savedAt?: string | null;
};
```

`JournalSourceMetadata.rawTranscriptStored` is always `false`. Raw transcripts
are transient local variables and are not API fields. Internal `pendingAudio`
metadata is never included in process, list, read, save, cancel, delete, audit,
or frontend response payloads.

### Save Gate

`POST /api/journal/entries/{entry_id}/save` accepts:

```ts
type JournalSaveRequest = {
  retainAudioForVoiceCloneCandidate?: boolean;
  voiceCloneConsentVersion?: string | null;
};
```

Entries with generated proposals cannot be saved until every linked proposal is
`confirmed`, `edit_confirmed`, or `ignored`. The backend returns `409` with:

```txt
Resolve all generated suggestions before saving this journal entry.
```

No setup record is written by Journal save. Setup records are written only by
the proposal review endpoint.

### Retention and Cleanup

Temporary Journal audio is owner-scoped under:

```txt
owners/{userId}/journal/tmp/{processingId}/{artifactId}.webm
```

Durable audio is owner-scoped under:

```txt
owners/{userId}/journal/audio/{journalEntryId}/{artifactId}.webm
```

Durable audio is allowed only after explicit owner consent for voice clone
candidate material with the current consent version. Delete and account reset
clean associated Journal entries, `voice_artifacts`, linked proposals/memory,
and owner-scoped GCS objects.

## Internal Collections and Indexes

The backend currently creates indexes for more collections than it exposes through public API fields.

### Public Snapshot Collections

These collections are directly tied to frontend fields:

| Collection | Frontend snapshot field | Main indexes |
| --- | --- | --- |
| `contacts` | `contacts` | `userId`, unique `(userId, id)` |
| `assets` | `assets` | `userId`, unique `(userId, id)` |
| `bills_subscriptions` | `bills` | `userId`, unique `(userId, id)` |
| `digital_accounts` | `digitalAccounts` | `userId`, unique `(userId, id)` |
| `wishes` | `wishes` | `userId`, unique `(userId, id)` |
| `routines` | `routines` | `userId`, unique `(userId, id)` |
| `profile_settings` | `settings` | unique `userId` |

### Public Non-Snapshot Collections

| Collection | API path | Main indexes |
| --- | --- | --- |
| `checkins` | `POST /api/check-ins` | `userId`, `(userId, checkedInAt desc)` |
| `agent_runs` | `POST /api/agent/readiness-report` | `userId` |
| `users` | Auth side effect | unique sparse `firebaseUid`, `_id` as user ID |

Note: `users.firebaseUid` has a unique sparse index, but current user sync stores the Firebase UID in `_id`; it does not currently set a separate `firebaseUid` field.

### Indexed But Not Yet Public API

These collections have indexes but no frontend-facing model or route in the current MVP code:

| Collection | Current state | Notes |
| --- | --- | --- |
| `liveness_state` | unique `userId` index | Intended for check-in/escalation state, but no route/model yet |
| `audit_logs` | `userId`, `(userId, createdAt desc)` indexes | Intended for audit trail, but no route/model yet |
| `notification_attempts` | `userId` index | Intended for reminder/notification attempts, but no route/model yet |
| `memory_chunks` | `userId` index | Intended for agent memory/vector search, but no route/model yet |

Do not build frontend screens against these fields until backend models and routes exist.

## Frontend Integration Notes

Current frontend integration lives in `frontend/src/lib/stillhere-data.ts`.

Important behavior:

- `NEXT_PUBLIC_API_BASE_URL` defaults to `http://127.0.0.1:8000`.
- Firebase ID token is read from `sessionStorage.getItem("firebase_id_token")`.
- Snapshot saves are debounced by `SNAPSHOT_SYNC_DELAY_MS = 650`.
- On bootstrap, the frontend loads the backend snapshot and mirrors it into owner-scoped local storage.
- If the backend is unavailable, the frontend falls back to local-only mode.

Because snapshot save is destructive for omitted list items, frontend code should avoid sending partially loaded snapshots.

## Phase 03.1 Frontend Field and Page Mapping

This is the Phase 03.1 frontend field/page mapping for the backend snapshot contract.

Phase 03.1 treats the backend snapshot models as the source of truth for frontend field coverage. The lightweight contract lives in `frontend/src/lib/stillhere-contract.ts`, and the drift test lives in `backend/tests/test_frontend_snapshot_contract.py`. This phase does not introduce OpenAPI generation or a generated client.

`/profile/plan` is the summary and backend-readiness hub. It links into dedicated module pages instead of acting as a large all-fields editor.

| Frontend route | Backend snapshot key | Backend entity | Editable fields |
| --- | --- | --- | --- |
| `/profile/plan/people` | `contacts` | `Contact` | Owner-editable: `id` read-only display, `name`, `relationship`, `note`, `phone`, `email`, `whatsapp`, `roles`. Not owner-editable in current UI: `verified` (`Contact.verified`), which is reserved for server-owned or future verification workflow state. |
| `/profile/plan/assets` | `assets` | `Asset` | `id`, `type`, `title`, `address`, `documentsLocation`, `notes`, `accessDetails`, `beneficiaryContactId`, `sensitivityLevel`, `status` |
| `/profile/plan/digital-accounts` | `digitalAccounts` | `DigitalAccount` | `id`, `serviceName`, `accountEmail`, `username`, `loginUrl`, `recoveryInstructions`, `sensitivityLevel` |
| `/profile/plan/bills` | `bills` | `BillSubscription` | `id`, `serviceName`, `category`, `billingCycle`, `amount`, `accountEmail`, `cancelInstructions`, `notes`, `status` |
| `/profile/plan/routines` | `routines` | `Routine` | `id`, `title`, `recipient`, `recipientContactId`, `frequency`, `dateRule`, `channel`, `actionMessage`, `useVoiceClone`, `status` |
| `/profile/plan/wishes` | `wishes` | `PersonalWish` | `id`, `title`, `recipientContactId`, `message`, `channel`, `frequency` |

Settings are split by sensitivity:

| Frontend route | Backend entity | Behavior |
| --- | --- | --- |
| `/profile/settings` | `ProfileSettings` | Edits `language`, `dailyReminderEnabled`, `checkInFrequencyDays`, `emergencyVerifyAfterDays`, and `voiceCloneConsent`; displays `billingApiQuotaStatus` as a system status. |
| `/profile/secret` | `ProfileSettings` | Edits `secretPassphrase` only after the explicit `Update phrase` action. |

Frontend crypto taxonomy for Phase 03.1:

- The backend still accepts `Asset.type = "Crypto Wallet"` for compatibility with the current schema.
- The frontend Assets UI does not create `Crypto Wallet` assets in Phase 03.1.
- Crypto-related accounts, exchanges, wallet access notes, and recovery instructions belong in Digital Accounts.
- No migration or compatibility UI is required because this project is still in MVP development and has no real saved user content.

Typed asset details such as VIN, license plate, bank branch, card number, seed phrase, crypto network, and wallet address are not frontend fields in this phase. The backend model would ignore those unknown fields today, so they should wait for an explicit backend schema expansion.

Journal routine persistence is deferred. The current Journal surface remains mock-only; future real Journal confirmation should create a backend-backed `Routine` that is manageable from `/profile/plan/routines`.

## Security and Product Caveats

The current model includes sensitive user-provided fields:

- `settings.secretPassphrase`
- `assets.accessDetails`
- `assets.documentsLocation`
- `digitalAccounts.recoveryInstructions`
- `bills.cancelInstructions`
- `wishes.message`
- `routines.actionMessage`
- freeform `notes` fields

The product requirements say sensitive storage must be encrypted for v1. The current MVP field model can accept these values, but the current snapshot store writes them as normal MongoDB document fields. Before production use, the backend should introduce application-layer encryption and explicit redaction rules for logs and agent prompts.

Recommended near-term rule:

- Treat the current API as hackathon/MVP persistence.
- Do not ask users for raw passwords, seed phrases, or private keys.
- Add encryption before storing actual legacy secrets.
- Add interface documentation and tests before adding irreversible delivery or release behavior.

## Recommended Interface Documentation Next Steps

Yes, this API should have explicit interface documentation. The current backend and frontend are already coupled through a large shared shape. Without a written contract, small model changes can silently break persistence or cause frontend fields to disappear because unknown fields are ignored by Pydantic.

Recommended follow-up documents or artifacts:

1. Generate OpenAPI JSON from FastAPI in CI and keep it as a review artifact.
2. Add a shared TypeScript schema generated from backend models, or add contract tests comparing frontend types against backend OpenAPI.
3. Split full snapshot save into narrower endpoints once product behavior stabilizes, for example `PATCH /api/contacts/{id}` or `PUT /api/assets/{id}`.
4. Continue adding ownership labels for fields that should be server-owned, including routine execution status, audit logs, notification attempts, and liveness state. `Contact.verified` is already documented as not owner-editable in the current People UI.
5. Add encryption status fields when secure storage is implemented, for example `encrypted: true`, `keyVersion`, or a backend-only encryption metadata envelope.
