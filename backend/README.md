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
3. Use Application Default Credentials or `GOOGLE_APPLICATION_CREDENTIALS` for
   Firebase Admin when running outside Cloud Run.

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

If `FIREBASE_PROJECT_ID` is missing, or Firebase Admin cannot initialize,
protected routes fail closed with `401`. The public `/health` endpoint remains
available for Cloud Run liveness and database readiness checks.

## Cloud Run Configuration

Configure these environment variables on the Cloud Run backend service:

```bash
APP_ENV="production"
MONGODB_URI="mongodb+srv://<user>:<password>@<cluster>/?appName=StillHere"
MONGODB_DB="stillhere"
FIREBASE_PROJECT_ID="your-firebase-project-id"
CORS_ORIGINS="https://your-frontend-origin.example"
```

Prefer the Cloud Run service account and Application Default Credentials for
Firebase Admin. If a local key file is used only for development, keep it out of
git and point `GOOGLE_APPLICATION_CREDENTIALS` at the local file path.

## MVP Endpoints

```txt
GET  /health
GET  /api/me/bootstrap
PUT  /api/onboarding/snapshot
POST /api/check-ins
POST /api/agent/readiness-report
```

Only `/health` is public. All owner data reads and writes require a verified
Firebase ID token. Sample seed or cleanup data must be handled by explicit
scripts and test fixtures, not by normal backend authentication.
