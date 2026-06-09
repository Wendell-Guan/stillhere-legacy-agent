<div align="center">

<img src="docs/assets/banner.png" alt="StillHere" width="100%" />

<br/>

[![Live App](https://img.shields.io/badge/Live%20App-stillhere--ai.vercel.app-a68bf7?style=for-the-badge&logo=vercel&logoColor=white)](https://stillhere-ai.vercel.app)
[![Backend API](https://img.shields.io/badge/Backend%20API-Cloud%20Run-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white)](https://stillhere-backend-576625740548.us-central1.run.app/health)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)
[![Google Cloud](https://img.shields.io/badge/Google%20Cloud%20Rapid%20Agent-Hackathon%202026-EA4335?style=for-the-badge&logo=google&logoColor=white)](https://cloud.google.com)

<br/>

> *What if the people you love most could still hear from you — long after you're gone?*
>
> **StillHere** is a compassionate AI legacy agent that watches over you through gentle daily check-ins, and when the time comes, delivers your voice, wishes, and care to the people who matter most.

</div>

---

## ✨ What It Does

<img src="docs/assets/app-mockup.png" alt="StillHere App" width="100%" />

<br/>

StillHere is not a will. It's not a cold legal document.

It's a **daily heartbeat** — a 30-second check-in that says *"I'm still here."* And behind that gentle ritual, a full AI agent system quietly watches, learns, and prepares. When life changes, it acts.

| | Feature | Description |
|--|---------|-------------|
| 🌿 | **Daily Check-ins** | A warm mood check-in resets your inactivity timer each day |
| 🎙️ | **Voice Journal** | Speak your memories; Gemini extracts people, wishes, and intentions |
| 📋 | **Legacy Vault** | Contacts, assets, documents, and last wishes — all in one place |
| 🤖 | **7 AI Agents** | From status detection to escalation to delivery — fully automated |
| 📞 | **Voice Calls** | Vapi-powered outbound calls to verify, escalate, and deliver |
| 💌 | **Email Delivery** | Resend-powered branded legacy emails to your loved ones |
| 🔐 | **Safe Execution** | Multi-step human verification before any legacy is released |

---

## 🏗️ Architecture

<img src="docs/assets/architecture.png" alt="StillHere Architecture" width="100%" />

<br/>

Every component is purpose-built for reliability and compassion:

- **Frontend PWA** — Mobile-first Next.js app, works on any device
- **Firebase Auth** — Secure Google sign-in
- **Cloud Run API** — Stateless, auto-scaling FastAPI backend
- **Gemini + Google ADK** — 7 orchestrated agents with MCP tool access
- **MongoDB Atlas + MCP Server** — All agent reads flow through the official MongoDB MCP Server; motor handles transactional writes
- **Vapi** — Outbound phone calls for L3/L5 reminders and Open Sesame voice verification
- **Resend** — Branded HTML email delivery for L2/L4/L6 lifecycle events

---

## 🤖 The 7 Agents

```
ACTIVE ──► CHECKIN_MISSED ──► AT_RISK ──► UNRESPONSIVE ──► VERIFYING ──► CONFIRMED_UNAVAILABLE ──► LEGACY_EXECUTION_READY
             (Agent 2)         (L2 email)    (L3 call)       (Agent 6)       (Agent 3+4)
```

| Agent | Name | Role |
|-------|------|------|
| **1** | Onboarding Agent | Voice-first guided setup via live conversation |
| **2** | Status Detection | ADK + MongoDB MCP evaluates liveness from check-ins & activity |
| **3** | Open Sesame | Dual-agent Vapi voice verification before legacy unlock |
| **4** | Email Delivery | Resend-powered personal legacy emails to contacts |
| **5** | Activity Monitor | Tracks logins, page views, Google signals for liveness scoring |
| **6** | Human Escalation | Calls death_verifier contacts via Vapi; handles conversation |
| **7** | Budget Monitor | Gemini monitors API spend; alerts family if renewal needed |

---

## 🎬 Demo Flow

<img src="docs/assets/demo-flow.png" alt="StillHere Demo Flow" width="100%" />

---

## 🚀 Live Deployment

| Service | URL |
|---------|-----|
| 🌐 **Frontend** | [stillhere-ai.vercel.app](https://stillhere-ai.vercel.app) |
| ⚙️ **Backend API** | [stillhere-backend-576625740548.us-central1.run.app](https://stillhere-backend-576625740548.us-central1.run.app/health) |

---

## 🛠️ Tech Stack

<div align="center">

![Next.js](https://img.shields.io/badge/Next.js_16-black?style=flat-square&logo=nextdotjs)
![Python](https://img.shields.io/badge/Python_3.12-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![Google ADK](https://img.shields.io/badge/Google_ADK_2.2-4285F4?style=flat-square&logo=google&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_2.0_Flash-8E44AD?style=flat-square&logo=google&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Cloud Run](https://img.shields.io/badge/Cloud_Run-4285F4?style=flat-square&logo=googlecloud&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase_Auth-FFCA28?style=flat-square&logo=firebase&logoColor=black)
![Vercel](https://img.shields.io/badge/Vercel-black?style=flat-square&logo=vercel)
![Vapi](https://img.shields.io/badge/Vapi-Voice_AI-6C63FF?style=flat-square)
![Resend](https://img.shields.io/badge/Resend-Email-000000?style=flat-square)

</div>

---

## 📂 Project Structure

```
StillHere/
├── backend/                    # FastAPI Python application
│   ├── app/
│   │   ├── api/                # Route handlers (check-ins, journal, escalation, etc.)
│   │   ├── core/               # Config, database, scheduler
│   │   ├── models/             # Pydantic schemas
│   │   └── services/           # 7 AI agents + MCP + reminders
│   │       ├── mongo_mcp.py    # Shared MongoDB MCP Server factory
│   │       ├── status_detection.py   # Agent 2
│   │       ├── escalation_agent.py   # Agent 6
│   │       ├── budget_agent.py       # Agent 7
│   │       ├── legacy_advisor_agent.py
│   │       └── reminder_agent.py     # L2/L3/L4 lifecycle
│   ├── Dockerfile              # Python 3.12 + Node.js 20 (for MCP Server)
│   └── requirements.txt
├── frontend/                   # Next.js 16 PWA
│   └── src/app/
│       ├── (main)/             # Check-in, Journal, Profile pages
│       ├── onboarding/         # Voice-first setup flow
│       ├── admin/              # Admin dashboard
│       └── renew/              # Budget renewal page
├── docs/assets/                # Design assets & screenshots
├── LICENSE                     # MIT
└── README.md
```

---

## ⚡ Quick Start

**Prerequisites:** Node.js 20+, Python 3.12+, MongoDB Atlas URI

```bash
# Clone
git clone https://github.com/Wendell-Guan/StillHere.git
cd StillHere

# Backend
cd backend
cp .env.example .env          # Fill in your keys
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
cp .env.example .env.local    # Firebase config already included
npm install && npm run dev
```

App → [http://localhost:3000](http://localhost:3000) · API → [http://localhost:8000](http://localhost:8000)

---

## 🔑 Key Environment Variables

| Variable | Description |
|----------|-------------|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `GEMINI_API_KEY` | Google Gemini API key |
| `FIREBASE_PROJECT_ID` | Firebase project for auth |
| `VAPI_API_KEY` | Vapi voice call API |
| `RESEND_API_KEY` | Resend email delivery |

> See `.env.example` and `frontend/.env.example` for the full list.

---

## 🏆 Hackathon

Built for the **[Google Cloud Rapid Agent Hackathon 2026](https://cloud.google.com)** — demonstrating multi-agent orchestration with Google ADK, Gemini, MongoDB MCP Server, and Cloud Run.

**Key compliance notes:**
- ✅ Google ADK 2.2 with `LlmAgent` + `McpToolset`
- ✅ MongoDB MCP Server (`mongodb-mcp-server` npm) integrated into all 4 Gemini agents
- ✅ Deployed on Google Cloud Run
- ✅ MIT License

---

<div align="center">

<img src="docs/assets/logo.png" alt="StillHere" width="60" />

*Made with care — because what matters most deserves to last.*

</div>
