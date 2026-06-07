# StillHere Backend

FastAPI service for the StillHere MVP.

## Local Setup

From the repository root, make sure `.env` contains:

```bash
MONGODB_URI="mongodb+srv://guanwendell_db_user:<password>@stillhere.0s9rlug.mongodb.net/?appName=StillHere"
MONGODB_DB="stillhere"
APP_ENV="development"
DEMO_USER_ID="demo_user"
CORS_ORIGINS="http://localhost:3000"
```

Then run:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## MVP Endpoints

```txt
GET  /health
GET  /api/me/bootstrap
PUT  /api/onboarding/snapshot
POST /api/check-ins
POST /api/agent/readiness-report
```

The first MVP uses `DEMO_USER_ID` as the current user. Replace
`app.services.current_user.get_current_user_id` with Firebase/Identity Platform
token verification when auth is ready.
