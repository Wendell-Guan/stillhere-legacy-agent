<div align="center">

<img src="docs/assets/banner.png" alt="StillHere" width="100%" />

<br/>

[![Live App](https://img.shields.io/badge/🪻%20Live%20App-stillhere--ai.vercel.app-a68bf7?style=for-the-badge&logo=vercel&logoColor=white)](https://stillhere-ai.vercel.app)
[![Backend API](https://img.shields.io/badge/Backend%20API-Cloud%20Run-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white)](https://stillhere-backend-576625740548.us-central1.run.app/health)
[![License: MIT](https://img.shields.io/badge/License-MIT-6aa139?style=for-the-badge)](LICENSE)
[![Google Cloud Hackathon](https://img.shields.io/badge/Google%20Cloud%20Rapid%20Agent-Hackathon%202026-EA4335?style=for-the-badge&logo=google&logoColor=white)](https://cloud.google.com)

<br/>

### **StillHere is a self-preserving agent runtime for long-term human intent.**

*You encode your intentions, contacts, trigger conditions, authorized tasks, and safety rules — once.*
*The system monitors your liveness indefinitely, wakes the right agents when conditions are met,*
*passes human verification gates, and executes exactly what you authorized — nothing more.*

</div>

---

## 🪻 The Problem

Every legacy planning tool assumes the hard part is paperwork. It isn't.

The hard part is **conditional execution under uncertainty** — knowing *when* someone is truly gone (not just offline), *who* to contact and in what order, *what* to verify before releasing anything sensitive, and *how* to deliver a final message with the same care it was recorded.

No existing system solves this end-to-end. StillHere does.

---

## 🪻 The App

<img src="docs/assets/product-showcase.png" alt="StillHere App Showcase" width="100%" />

<br/>

<img src="docs/assets/app-mockup.png" alt="StillHere App Screens" width="100%" />

<br/>

StillHere treats a person's legacy as a **stateful, long-running program**. The user defines the intent graph at setup. The runtime monitors, reasons, escalates, verifies, and delivers — autonomously, safely, and only when the conditions are truly met.

```
User Intent Graph
│
├── Contacts          → who gets what, in what format, under what conditions
├── Assets            → property, accounts, documents, digital identities
├── Trigger Rules     → inactivity thresholds, verification requirements
├── Authorized Tasks  → pre-signed delivery actions (emails, calls, unlocks)
└── Safety Gates      → human confirmation required before any execution
```

| 🪻 | Feature | Description |
|----|---------|-------------|
| 🌿 | **Daily Check-ins** | A warm mood check-in resets your inactivity timer each day |
| 🎙️ | **Voice Journal** | Speak your memories; Gemini extracts people, wishes, and intentions |
| 📋 | **Legacy Vault** | Contacts, assets, documents, and last wishes — all in one place |
| 🤖 | **7 AI Agents** | From status detection to escalation to delivery — fully automated |
| 📞 | **Voice Calls** | Vapi-powered outbound calls to verify, escalate, and deliver |
| 💌 | **Email Delivery** | Resend-powered branded legacy emails to your loved ones |
| 🔐 | **Safe Execution** | Multi-step human verification before any legacy is released |

---

## 🪻 Architecture

<img src="docs/assets/architecture.png" alt="StillHere Architecture" width="100%" />

<br/>

The system is built as a **multi-agent pipeline on Google Cloud**, where each agent has a single responsibility, a defined input condition, and an explicit handoff protocol.

```
Frontend PWA  ──►  Firebase Auth  ──►  Cloud Run API
                                            │
                                     Google ADK Runtime
                                            │
                          ┌─────────────────┼─────────────────┐
                          ▼                 ▼                 ▼
                   MongoDB MCP         Gemini 2.0          Vapi / Resend
                   (Agent reads)       (Reasoning)         (Execution)
                          │
                   motor (pymongo)
                   (Transactional writes)
```

**Key architectural decision:** All AI reasoning reads flow through the [MongoDB MCP Server](https://www.mongodb.com/docs/atlas/mcp/) (`mongodb-mcp-server` npm), exposing the full Atlas document model to Gemini as structured tools. Motor handles all writes — keeping AI reads and transactional logic cleanly separated.

---

## 🪻 The 7-Agent State Machine

<img src="docs/assets/demo-flow.png" alt="StillHere Demo Flow" width="100%" />

<br/>

StillHere implements a **7-agent orchestration layer** on top of Google ADK. Each agent is an `LlmAgent` backed by Gemini 2.0 Flash, with access to the MongoDB MCP Server toolset and a set of Python closure tools that capture decisions and write results back through motor.

```
ACTIVE
  │  🪻 Agent 2: liveness score drops
  ▼
CHECKIN_MISSED ──► L2: Email reminder (48h cooldown)
  │  🪻 Agent 2: sustained inactivity
  ▼
AT_RISK ──────────► L3: Email + phone call to owner
  │  🪻 Agent 2: no response
  ▼
UNRESPONSIVE ─────► L4: Email + call to emergency contact
  │  🪻 Agent 2: threshold crossed
  ▼
VERIFYING ────────► L5: Agent 6 calls all death_verifier contacts via Vapi
  │  🪻 Agent 6: confirmation ≥ 0.7
  ▼
CONFIRMED_UNAVAILABLE ──► Agent 3 + Agent 4 triggered in parallel
  │  🪻 Agent 3: Open Sesame voice verification passed
  ▼
LEGACY_EXECUTION_READY ──► Legacy tasks unlocked, delivered, archived 🪻
```

| # | Agent | Trigger | Technology |
|---|-------|---------|------------|
| **1** | 🪻 **Onboarding Agent** | New user signup | Google ADK · Gemini · Vapi live conversation |
| **2** | 🔍 **Status Detection** | Scheduler (hourly) | ADK `LlmAgent` · MongoDB MCP · custom tool closure |
| **3** | 🔐 **Open Sesame** | `CONFIRMED_UNAVAILABLE` | Dual Gemini agents · Vapi webhook · coercion detection |
| **4** | 💌 **Legacy Delivery** | Agent 3 pass | Resend · HTML templates · per-contact delivery methods |
| **5** | 👁️ **Activity Monitor** | Every API request | FastAPI middleware · login/pageview signals |
| **6** | 📞 **Human Escalation** | `VERIFYING` state | ADK · Vapi outbound · SSE streaming · motor fallback |
| **7** | 💰 **Budget Monitor** | Daily scheduler | ADK · GCP Monitoring API · Vapi cost API · Gemini decision |

### 🪻 MCP Tool Pattern

Every Gemini agent reads MongoDB through the official MCP Server — Gemini sees collections as tools, issues `find` and `aggregate` calls, and reasons over live data without pre-computed summaries:

```python
async with mongo_mcp() as mcp:
    agent = LlmAgent(
        name="status_detection_agent",
        model="gemini-2.0-flash",
        tools=[mcp, update_liveness_state],   # MCP reads + closure write
    )
    # Gemini queries liveness_state, check_ins, activity_events via MCP
    # Calls update_liveness_state() → captured by closure → motor writes
```

---

## 🪻 Signal Sources

Agent 2 doesn't rely on a single signal. It aggregates across multiple dimensions before deciding to escalate:

- 🪻 **Daily check-ins** — explicit mood-based heartbeat
- 🎙️ **Voice journal activity** — passive engagement signal
- 📱 **App logins & page views** — middleware-tracked session events
- 🔗 **Google signals** — Calendar, Gmail, Drive, Fit, Photos (OAuth-connected)

Only when all signals go dark — across all sources, across the configured threshold — does the state machine advance.

---

## 🪻 Safety Design

StillHere is built around the principle that **false positives are catastrophic**. Every escalation gate includes deliberate friction:

- 🪻 **Cooldown windows** — L2 (48h), L3/L4 (72h) — no alert spam
- 🔍 **Multi-source liveness scoring** — one missed check-in never triggers escalation
- 📞 **Human confirmation gate** — Agent 6 requires ≥ 0.7 confidence from a live phone conversation before advancing state
- 🔐 **Dual-agent verification** — Agent 3 runs identity verification (Agent A) and coercion/injection detection (Agent B) in parallel before any legacy unlock
- 📋 **Audit trail** — every state transition, agent decision, and tool call is logged to `audit_logs` with evidence arrays

---

## 🪻 Tech Stack

<div align="center">

![Next.js](https://img.shields.io/badge/Next.js_16-black?style=flat-square&logo=nextdotjs)
![Python](https://img.shields.io/badge/Python_3.12-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![Google ADK](https://img.shields.io/badge/Google_ADK_2.2-4285F4?style=flat-square&logo=google&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_2.0_Flash-8E44AD?style=flat-square&logo=google&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white)
![MCP](https://img.shields.io/badge/MongoDB_MCP_Server-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Cloud Run](https://img.shields.io/badge/Cloud_Run-4285F4?style=flat-square&logo=googlecloud&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase_Auth-FFCA28?style=flat-square&logo=firebase&logoColor=black)
![Vercel](https://img.shields.io/badge/Vercel-black?style=flat-square&logo=vercel)
![Vapi](https://img.shields.io/badge/Vapi-Voice_AI-6C63FF?style=flat-square)
![Resend](https://img.shields.io/badge/Resend-Email-000000?style=flat-square)

</div>

| Layer | Technology | Role |
|-------|-----------|------|
| Frontend | Next.js 16 · React 19 · Tailwind CSS 4 | Mobile-first PWA |
| Auth | Firebase Auth | Google / email sign-in |
| Backend | FastAPI · Python 3.12 · Pydantic 2 | API + agent orchestration |
| AI Runtime | Google ADK 2.2 · `LlmAgent` · `McpToolset` | Agent execution |
| AI Model | Gemini 2.0 Flash | Reasoning, extraction, decisions |
| Data (AI reads) | MongoDB MCP Server (`mongodb-mcp-server`) | Gemini tool access to Atlas |
| Data (writes) | Motor (async PyMongo 4.17) | Transactional state writes |
| Infra | Google Cloud Run · Cloud Scheduler | Serverless + cron agents |
| Voice | Vapi | Outbound calls · live conversation webhooks |
| Email | Resend | Branded HTML legacy delivery |

---

## 🪻 Live Deployment

| | URL |
|-|-----|
| 🪻 **Frontend** | [stillhere-ai.vercel.app](https://stillhere-ai.vercel.app) |
| ⚙️ **Backend** | [stillhere-backend-576625740548.us-central1.run.app](https://stillhere-backend-576625740548.us-central1.run.app/health) |

---

## 🪻 Quick Start

```bash
git clone https://github.com/Wendell-Guan/StillHere.git && cd StillHere

# Backend
cd backend
cp .env.example .env            # Add MONGODB_URI + GEMINI_API_KEY
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend
cd ../frontend
cp .env.example .env.local      # Firebase config pre-filled
npm install && npm run dev
```

→ App at `localhost:3000` · API at `localhost:8000/health`

---

## 🪻 Project Structure

```
StillHere/
├── backend/app/
│   ├── services/
│   │   ├── mongo_mcp.py              # Shared MongoDB MCP Server factory
│   │   ├── status_detection.py       # Agent 2 — liveness state machine
│   │   ├── escalation_agent.py       # Agent 6 — human verification calls
│   │   ├── budget_agent.py           # Agent 7 — cost monitoring
│   │   ├── legacy_advisor_agent.py   # Legacy plan scoring
│   │   ├── reminder_agent.py         # L2 / L3 / L4 lifecycle reminders
│   │   ├── email_agent.py            # Agent 4 — Resend delivery
│   │   └── activity_monitor.py       # Agent 5 — signal aggregation
│   └── Dockerfile                    # Python 3.12 + Node.js 20 (for MCP)
├── frontend/src/app/
│   ├── (main)/                       # Check-in · Journal · Profile
│   ├── onboarding/                   # Voice-first setup conversation
│   ├── admin/                        # State control dashboard
│   └── renew/                        # Subscription renewal page
├── docs/assets/                      # 🪻 Design assets
└── LICENSE                           # MIT
```

---

## 🪻 Hackathon Compliance

Built for the **Google Cloud Rapid Agent Hackathon 2026**.

- 🪻 **Google ADK 2.2** — `LlmAgent` + `McpToolset` + `StdioConnectionParams` (new API)
- 🪻 **MongoDB MCP Server** — `mongodb-mcp-server` npm integrated into all 4 Gemini agents
- 🪻 **Gemini 2.0 Flash** — reasoning, extraction, and decision-making across all agents
- 🪻 **Google Cloud Run** — containerized backend with auto-scaling
- 🪻 **Google Cloud Scheduler** — hourly liveness detection + daily budget monitoring
- 🪻 **Firebase Auth** — production-grade authentication
- 🪻 **MIT License** — OSI-approved open source

---

<div align="center">

<img src="docs/assets/logo.png" alt="" width="48" />

<br/>

*The people you love deserve more than a document.* 🪻
*They deserve to still hear from you.*

</div>
