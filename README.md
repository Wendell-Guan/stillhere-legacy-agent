# StillHere

StillHere is a check-in and legacy delivery agent for the Google Cloud Rapid Agent Hackathon.

## Project Structure

```txt
frontend/   Next.js app
backend/    FastAPI service, planned
```

## Frontend

```bash
cd frontend
npm install
npm run dev
```

The local app runs at `http://localhost:3000`.

## Backend

Create `.env` from `.env.example`, then fill in `MONGODB_URI`.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The local API runs at `http://127.0.0.1:8000`.

Current MVP endpoints:

```txt
GET  /health
GET  /api/me/bootstrap
PUT  /api/onboarding/snapshot
POST /api/check-ins
POST /api/agent/readiness-report
```

## MVP Flow

The current frontend implements the first StillHere check-in screen from the design draft:

- mood check-in dashboard
- selectable mood cards
- saved check-in state
- bottom app navigation shell

Next screens to add:

- life profile
- legacy message setup
- trigger timeline
- recipient unlock

## API Direction

The frontend should later call the FastAPI backend through `NEXT_PUBLIC_API_BASE_URL`.

Planned core endpoints:

```txt
POST /api/check-in
GET  /api/status
POST /api/profile/generate
POST /api/profile/confirm
POST /api/wishes
POST /api/trigger/simulate
POST /api/deliveries/:id/unlock
```
