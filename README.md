# StillHere

> A compassionate digital heartbeat and legacy delivery agent that ensures your voice, wishes, and care remain present, even when you are no longer here.

---

## 🌟 Elevator Pitch

StillHere is a digital heartbeat and legacy agent that uses daily check-ins, emergency verification, and Gemini AI to securely deliver your final wishes, assets, and voice messages to loved ones.

---

## 🧭 Core Value Proposition

- **Empathetic & Gentle Entrypoint:** Replaces morbid or cold legacy planners with a warm, daily self-reflection / mood tracking and voice-journaling experience.
- **AI-Driven Structuring:** Uses Gemini to dynamically parse unstructured voice journals, extract user intentions, tag assets (e.g., `#real-estate`), and schedule future routines (e.g., `#birthday-wish` for a recipient).
- **Fail-Safe Verification:** Avoids dangerous false-positives by requiring multi-step notification reminders followed by manual, dual-verification from emergency contacts before releasing any sensitive data.
- **Actionable Execution:** Moves beyond static documents. StillHere is an active agent capable of performing automated, recurring future routines (such as synthetic voice calls or data transfers) governed by a robust state machine.

---

## 🛠️ Key Features

1. 🧡 **Daily Heartbeat (Mood Check-ins)**
   - A soft, warm daily check-in (Calm, Hopeful, Tired, Grateful, etc.) that serves as the user's "heartbeat" to reset the backend inactivity countdown timer.
2. 🎙️ **Speech-First Voice Journaling**
   - A minimalist, immersive journaling experience centered around audio recordings. Gemini refines the transcripts, routes intents, and links entities in the background.
3. 🔒 **Encrypted Legacy Vault**
   - Structured onboarding forms for assets (Real Estate, Vehicles, Bank Cards, Cryptocurrencies) with local envelope encryption using Cloud KMS.
   - Text fallback inputs for complex wishes and unstructured personal documentation.
4. 🤝 **Safe Dual-Verification Escalation**
   - Multi-phase state machine: Inactivity triggers warning notifications, then escalates to emergency contact verification links to prevent false releases.
5. 📞 **Automated Future Routines (Legacy Delivery)**
   - Pre-scheduled message triggers and annual phone calls (using Twilio or Vapi/Retell) delivering synthesized final voice messages and instructions to designated recipients.

---

## 💻 Technology Stack

StillHere is built on a modern, robust, and highly secure cloud architecture:

- **Frontend:** Next.js 16.2.7 (App Router), React 19.2.7, Tailwind CSS 4.3.0, Lucide React, Firebase JS SDK.
- **Backend:** Python 3.12+, FastAPI 0.136.3, Pydantic 2.13.4, PyMongo (Async) 4.17.0.
- **AI & Agent Orchestration:** Google ADK 2.2.0, google-genai 2.8.0 (Gemini 2.5/3.0 models).
- **Data & Vector Search:** MongoDB Atlas & Atlas Vector Search.
- **Infrastructure & Compute:** Google Cloud Run (Services & Jobs), Cloud Scheduler (cron triggers).
- **Storage & Security:** Google Cloud Storage (blobs), Cloud KMS (key encryption keys), Secret Manager (secrets), Firebase Auth.
- **Telephony & Notifications:** Twilio Voice / Vapi & Retell, Firebase Cloud Messaging (FCM).

---

## 📂 Project Structure

```txt
StillHere/
├── backend/            # FastAPI python application
│   ├── app/
│   │   ├── api/        # API route handlers (health, bootstrap, snapshot, etc.)
│   │   ├── core/       # Configuration & database integration
│   │   ├── models/     # Pydantic schemas/models
│   │   ├── services/   # Business logic (readiness scoring, snapshot store)
│   │   └── main.py     # FastAPI entry point
│   ├── requirements.txt
│   └── README.md
├── frontend/           # Next.js web application
│   ├── src/
│   │   ├── app/        # App Router pages, layouts, and style globals
│   │   ├── components/ # Reusable UI components
│   │   └── lib/        # Utility functions, API/Auth clients
│   ├── tests/          # Playwright End-to-End checks
│   ├── package.json
│   └── DEPLOYMENT.md
├── Documents/          # Design specifications, sitemaps, and flows
│   ├── UI_SPEC.md      # UI color variables and layout preferences
│   ├── USER_FLOW.md    # Detailed multi-stage user onboarding and transition flows
│   └── PROJECT_DESIGN_DRAFT.md
├── AGENTS.md           # Developer context and system rules
└── README.md           # Root README (this file)
```

---

## 🚀 Getting Started

### 📋 Prerequisites
- **Node.js** v20+
- **Python** v3.12+
- **MongoDB Atlas** database URI

---

### 🖥️ Frontend Setup

1. Navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
   The local app runs at [http://localhost:3000](http://localhost:3000).

4. Run lint and E2E verification tests:
   ```bash
   npm run lint
   npm run build
   npm run test:e2e
   ```

---

### ⚙️ Backend Setup

1. Navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Create and configure your environment variables by copying `.env.example`:
   ```bash
   cp .env.example .env
   ```
   *Make sure to configure your `MONGODB_URI` and `MONGODB_DB`.*

3. Create a virtual environment and install dependencies:
   ```bash
   python3 -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # macOS/Linux:
   source .venv/bin/activate

   python -m pip install -r requirements.txt
   ```
4. Start the FastAPI local API:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   The local API runs at [http://127.0.0.1:8000](http://127.0.0.1:8000).

---

## 📈 MVP Endpoints

The backend currently exposes the following endpoints:
- `GET  /health` - Check backend database connectivity status.
- `GET  /api/me/bootstrap` - Load current state snapshot for the authenticated user.
- `PUT  /api/onboarding/snapshot` - Save the user's latest onboarding choices and configurations.
- `POST /api/check-ins` - Record daily mood check-ins.
- `POST /api/agent/readiness-report` - Generate a readiness checklist report evaluating completeness of assets, contacts, and configurations.
