# StillHere Backend

FastAPI service for the StillHere MVP.

## Local Setup

From the repository root, copy `.env.example` to `.env` and fill in the backend
values:

```bash
MONGODB_URI="mongodb+srv://<user>:<password>@<cluster>/?appName=StillHere"
MONGODB_DB="stillhere"
APP_ENV="development"
FIREBASE_PROJECT_ID="your-firebase-project-id"
CORS_ORIGINS="http://localhost:3000"
```

Then install and run the API:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

On Windows PowerShell, activate the environment with:

```powershell
.\.venv\Scripts\Activate.ps1
```

## Firebase Auth

Protected StillHere API routes require a Firebase ID token in the bearer header.
Local development should use one of these supported paths:

1. Use a Firebase test project and sign in through the frontend.
2. Use the Firebase Auth emulator with the same `FIREBASE_PROJECT_ID`.

The backend verifies Firebase ID tokens against Firebase public certificates and
does not require a local service account JSON or Application Default Credentials
for owner-route token verification.

The frontend stores the signed-in user's token in `sessionStorage` as
`firebase_id_token` and sends it as:

```txt
Authorization: Bearer <firebase-id-token>
```

For a direct backend check, get a Firebase ID token from the frontend session or
test tooling and run:

```bash
curl -H "Authorization: Bearer $ID_TOKEN" \
  http://localhost:8000/api/me/bootstrap
```

If `FIREBASE_PROJECT_ID` is missing, or the token signature/issuer/audience is
invalid, protected routes fail closed with `401`. The public `/health` endpoint
remains available for Cloud Run liveness and database readiness checks.

## Cloud Run Configuration

Configure these environment variables on the Cloud Run backend service:

```bash
APP_ENV="production"
MONGODB_URI="mongodb+srv://<user>:<password>@<cluster>/?appName=StillHere"
MONGODB_DB="stillhere"
FIREBASE_PROJECT_ID="your-firebase-project-id"
CORS_ORIGINS="https://your-frontend-origin.example"
```

The current owner-token verification path does not require Firebase Admin
credentials. Future Firebase Admin operations, such as FCM sends or user admin
lookups, should use the Cloud Run service account and Application Default
Credentials. If a local key file is ever used only for development, keep it out
of git and point `GOOGLE_APPLICATION_CREDENTIALS` at the local file path.

## Actor and Audit Contract

Protected code uses `ActorContext` instead of trusting request-body owner fields.
The current actor classes are:

| Actor class | Current auth source | Scope |
|-------------|---------------------|-------|
| `owner` | Verified Firebase ID token | `owner_user_id` is the Firebase `uid`. |
| `emergency_contact` | Signed scoped verification token using `ACTOR_TOKEN_SECRET` | May verify contact-specific actions for one owner scope. |
| `recipient` | Signed scoped unlock token using `ACTOR_TOKEN_SECRET` | May attempt recipient unlock actions for one owner scope. |
| `service_job` | `X-StillHere-Service-Secret` matched against `SERVICE_JOB_SECRET` | Internal job actor; Cloud Scheduler OIDC validation is the production extension point. |

`ACTOR_TOKEN_SECRET` and `SERVICE_JOB_SECRET` must be provided through local
environment variables, Secret Manager, or Cloud Run secret bindings. Do not
commit real values.

Owner routes currently require the `owner` actor:

- `GET /api/me/bootstrap`
- `PUT /api/onboarding/snapshot`
- `POST /api/check-ins`
- `POST /api/agent/readiness-report`

The backend ignores client-supplied owner identifiers for authorization. Owner
scope comes from `ActorContext.owner_user_id`.

### Audit Logs

Protected writes create documents in `audit_logs` with this shape:

```txt
userId
actorType
actorIdHash
authMethod
action
route
result
requestId
createdAt
payloadSummary
reason
```

`payloadSummary` contains field names, top-level field names, list counts, and
sensitive field names. It must not contain raw legacy payload values, unlock
phrases, private messages, asset access details, or passphrases.

Phase 3 MongoDB MCP / Agent Builder evidence should reuse non-secret
`audit_logs` records and future non-secret memory records. Agent memory and
review evidence must remain owner-scoped and should reference redacted metadata
or audit event IDs instead of storing sensitive setup payloads.

## MongoDB MCP and Agent Evidence

Phase 03 evidence lives in `../demos/mongodb-mcp/README.md`. That runbook covers
the fixture, dry-run seed script, read-only query script, MongoDB MCP query
examples, Vector Search `ran/skipped/fallback` language, and the permission
boundary that keeps MCP away from elderly owners.

Additional optional environment variables:

```bash
GEMINI_API_KEY=""
STILLHERE_GEMINI_MODEL="gemini-3.5-flash"
STILLHERE_EMBEDDING_MODEL="gemini-embedding-2"
STILLHERE_VECTOR_SEARCH_INDEX="stillhere_memory_vector_v1"
STILLHERE_AI_PROMPT_VERSION="phase03.v1"
STILLHERE_REDACTION_POLICY_VERSION="redaction.v1"
```

Local tests and deterministic fixtures pass without `GEMINI_API_KEY`. Real
Vector Search evidence requires MongoDB Atlas and a matching Vector Search index.
Do not put provider keys or MongoDB credentials in source files.

## Demo Cleanup Script

Use `backend/scripts/cleanup_demo_records.py` to remove known old sample records
from MongoDB. The script is dry-run by default:

```bash
cd backend
python -m scripts.cleanup_demo_records --format text
```

Review the dry-run evidence before any mutation. Evidence includes collection
names, owner scope, matched ids, duplicate counts, and before/after counts. It
does not print private payload values.

Apply mode requires explicit operator intent:

```bash
cd backend
python -m scripts.cleanup_demo_records --apply --user-id "$OWNER_UID"
```

Use `--user-id` whenever possible to reduce false-positive risk. Use
`--collection contacts` only when narrowing an investigation. Do not run apply
against production until the dry-run matched ids and counts have been reviewed.

## MVP Endpoints

```txt
GET  /health
GET  /api/me/bootstrap
PUT  /api/onboarding/snapshot
POST /api/check-ins
POST /api/agent/readiness-report
GET  /api/agent/proposals
POST /api/agent/proposals/{proposal_id}/review
```

Only `/health` is public. All owner data reads and writes require a verified
Firebase ID token. Sample seed or cleanup data must be handled by explicit
scripts and test fixtures, not by normal backend authentication.
