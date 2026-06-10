# Agent System Upgrade: Findings & Proposal

## Purpose

This document captures an evaluation of StillHere's multi-agent system as actually
implemented, measured against two references:

1. The intended design in `Documents/AGENT_DESIGN.md` (5-layer, 7-agent,
   state-driven, self-preserving agent runtime).
2. Current multi-agent best practice (Anthropic "Building Effective Agents",
   plus 2025–2026 multi-agent architecture and human-in-the-loop literature).

It is written so a colleague can decide whether to greenlight a dedicated phase,
and at what scope. It proposes — but does not implement — the work. **No code has
been changed.**

---

## TL;DR for the decision-maker

- The **foundations** best practice cares most about are well built: audit-first
  logging and actor-level (identity) permissions.
- The **safety architecture** that makes this design distinctive and trustworthy
  is mostly missing: a Policy gate, risk levels, human-gated irreversible
  execution, the Guardian self-health layer, and durable scheduling.
- For a product whose core action is **releasing a dead person's private legacy
  data**, those gaps are the highest real-world risk in the system.
- There is also **one concrete bug** that silently corrupts auto-escalation today
  (a misspelled collection name), and **two competing liveness engines** that can
  disagree on a user's state.

Recommended decision: approve a phase. Suggested scope options are in
[Section 7](#7-proposed-phase-scope-options).

---

## 1. What the design specifies

`AGENT_DESIGN.md` describes a **state-driven, self-preserving agent runtime** —
explicitly *not* "a few agents chatting." Key elements:

- **5 layers**: Intent → State → Agent → Guardian → Execution.
- **7 specialized agents**, each with hard permission boundaries (can / cannot):
  Liveness, Verification, Guardian, Policy, Executor, Human Escalation,
  Memory/Audit.
- **First-class `legacy_task` objects** carrying `risk_level`,
  `requires_human_approval`, `allowed_channels`, `forbidden_actions`,
  `audit_required`.
- **4 risk levels** (L0 system → L3 high-risk), with human approval and waiting
  periods scaling up with risk. MVP should demo L0–L2 only.
- **Activated agents, not always-running agents**: state change → event → wake
  the right agent → bounded task → write state → exit.
- **Guardian layer as the stated differentiator**: the system monitors *its own*
  health, not just the user's, and pauses high-risk tasks when degraded.
- **Durable workflows** (Cloud Scheduler + Cloud Run Jobs now; Temporal later).
- **Audit-first memory** with structured `agent_decisions` / `audit_logs`.

This design is well-aligned with current best practice (specialized workers,
maker-checker verification, policy-driven permission boundaries scaling with risk,
and human checkpoints before irreversible actions). See
[Section 8](#8-references) for sources.

---

## 2. What is actually implemented

| Design agent | Implemented as | Real LLM agent? | Status |
|---|---|---|---|
| **Intent Layer** | `services/agent.py` (Gemini onboarding + `capture` tool), `services/agent_proposals.py` (human-reviewed setup writes) | Yes | Solid; no first-class `legacy_task` |
| **A. Liveness** | **Two competing impls**: `services/liveness.py` (deterministic) + `services/status_detection.py` (ADK+MCP "Agent 2") | Mixed | Conflicting |
| **B. Verification** | Folded into `services/escalation_agent.py` phone confirmation | Partial | No distinct agent |
| **C. Guardian** | `services/budget_agent.py` only (cost slice) | Yes | Largely missing |
| **D. Policy** | *None* — no policy/risk gate exists | — | Missing |
| **E. Executor** | `services/email_agent.py`, `api/unlock.py` (Agents A/B), `services/reminder_agent.py` | Mixed | Works, but ungated |
| **F. Human Escalation** | `services/escalation_agent.py` (Vapi + ADK + MongoDB MCP) | Yes | Good |
| **G. Memory/Audit** | `services/audit.py`, `services/agent_memory.py` (vector search + fallback) | N/A | Strong |

### What is genuinely good (keep / build on)

- **Audit-first** is largely honored — every agent writes `audit_logs`;
  `audit.py` summarizes payload shape with a `SENSITIVE_FIELD_NAMES` redaction set
  so secrets never land in logs.
- **Actor-level permissions** (`services/actors.py`) are strong: owner /
  emergency_contact / recipient / service_job, with HMAC-signed scoped tokens and
  signature + expiry checks. Real identity-level enforcement.
- **Maker-checker exists in the unlock flow**: Agent A (identity) + Agent B
  (anti-coercion) run in parallel and both must pass — matches the recommended
  separate-guardrail-model pattern.
- **Onboarding agent** has honest provider-failure fallbacks and never invents
  data.

---

## 3. Significant gaps (design + best-practice violations)

### 3.1 No Policy Agent / no risk-gated execution — the biggest divergence

The design is emphatic: *"you cannot let the Executor Agent decide whether it can
execute."* In the code, state transitions in `status_detection.py` fire delivery
**directly** via fire-and-forget
`asyncio.create_task(send_legacy_emails_for_user)` /
`create_unlock_sessions_for_user`. There is no Policy gate, no `risk_level`, no
`requires_human_approval`, no `allowed_channels` / `forbidden_actions`. The data
model has assets/contacts/wishes but **no first-class `legacy_task`** with risk
metadata. Risk Levels 0–3 are unimplemented — everything executes the moment state
flips.

### 3.2 Irreversible delivery on a single confirmation, no waiting period

`escalation_agent.handle_escalation_turn`: one phone verifier saying "yes" at
`confidence >= 0.7` writes `CONFIRMED_UNAVAILABLE`, which immediately triggers
legacy emails + unlock calls. The design requires a waiting period (e.g. 72h),
second-contact confirmation, and human approval for higher-risk releases. This
violates both the design and the cross-cutting best-practice rule: **human
checkpoint before irreversible actions.**

### 3.3 Guardian layer — the stated differentiator — is roughly 10% built

Only budget monitoring exists. There is no scheduler-heartbeat check, no
provider-health monitoring, no dead-letter handling, no stuck/duplicate-workflow
detection, and no "pause high-risk tasks when the system is unhealthy." The
`PAUSED` state is defined but never set by any health logic. The pitch sentence
the whole design is built around ("it also checks whether the agent system itself
is still healthy enough to act") is not yet backed by code.

### 3.4 Not durable — contradicts "self-preserving"

`core/scheduler.py` is an in-process `while True: asyncio.sleep()` loop inside the
FastAPI app. On Cloud Run this dies on scale-to-zero or restart; all triggers
chain through fire-and-forget `create_task` with no retry, no persistence, no
dead-letter. The design explicitly calls for Cloud Scheduler + Cloud Run Jobs +
durable workflows. A crash mid-escalation silently drops the workflow — the exact
failure the Guardian is meant to catch.

### 3.5 Two competing liveness engines that disagree

- `services/liveness.py`: deterministic, frequency-relative (1 missed window →
  `CHECKIN_MISSED`, ≤3 → `AT_RISK`, >3 → `UNRESPONSIVE`). Used by owner endpoints.
- `services/status_detection.py`: Gemini reasons over hardcoded day thresholds
  (3 / 7 / 14 / 21 / 30). Run by the scheduler.

Both write the same `liveness_state` collection with different logic, so the
owner-facing state and the scheduler's state can disagree. Recommend one source of
truth: the deterministic state machine as the authority; the LLM only for
interpreting soft signals (Google/Calendar/Gmail activity).

---

## 4. Concrete bug found

`services/status_detection.py:54` instructs the agent to query the **`check_ins`**
collection, but the entire codebase uses **`checkins`** (no underscore — confirmed
in `routes.py`, `admin.py`, `liveness.py`, and the `database.py` indexes). The LLM
agent therefore reads an empty/nonexistent collection, so its liveness reasoning
runs on missing check-in data and can **wrongly escalate** a user who is actually
checking in. The same prompt references `activity_events`, which *is* correct.

This is a one-line fix and should be done regardless of the larger phase decision.

---

## 5. Taxonomy drift

Code comments say "Agent 2 / 3 / 4 / 5 / 6"; the design says "Agent A–G." They do
not map cleanly (e.g. the design's Verification Agent has no code home; the code's
"Agent 5" is the activity-tracking middleware in `main.py`). Reconcile the
numbering, or confusion will keep accumulating across handoffs.

---

## 6. Honest framing note

Several "agents" are plain Python (`reminder_agent`, `email_agent`, deterministic
`liveness`). That is *fine* — best practice says use the simplest thing that works
and add agent complexity only when it pays. But it means "multi-agent runtime" is
partly aspirational over what is currently a **state machine + a handful of Gemini
function-calling calls + scheduled jobs**. That is a perfectly good MVP. The gap
between the pitch and the build is essentially **Policy + Guardian + durability**.

---

## 7. Proposed phase scope options

Three scope tiers. They are additive — Option B includes A, Option C includes B.

### Option A — Safety-critical minimum (recommended floor)

Goal: stop the system from doing the wrong irreversible thing.

1. Fix the `check_ins` → `checkins` bug.
2. Collapse to one liveness source of truth (deterministic state machine
   authoritative; LLM advisory only).
3. Insert a **Policy gate** (even a synchronous function) between any
   state-transition and any Executor action. It checks risk level + approval state
   + system health before `send_legacy_emails` / `create_unlock_sessions`.
4. Add a **human-approval checkpoint + waiting period** before irreversible
   delivery (no auto-deliver on a single 0.7 confirmation).

### Option B — Design-aligned core (recommended target)

Everything in A, plus:

5. Introduce a first-class **`legacy_task`** model with `risk_level` and
   `requires_human_approval`, so Levels 0–2 are real and the Executor only runs
   approved, in-scope tasks.
6. Make scheduling **durable** (Cloud Scheduler → endpoint, or a persisted job
   queue) so chained triggers survive restarts and scale-to-zero.

### Option C — Full differentiator (stretch)

Everything in B, plus:

7. Build a minimal real **Guardian**: provider-health + scheduler heartbeat +
   dead-letter awareness, and a working `PAUSED` path that actually halts
   high-risk tasks when the system is degraded. This is the design's headline
   differentiator and is currently nearly absent.

### Suggested ordering inside any chosen option

The bug fix (A.1), the liveness consolidation (A.2), and the Policy gate (A.3) are
the highest-leverage, lowest-cost items and should lead. Durability (B.6) and
Guardian (C.7) are larger and can follow.

---

## 8. References

- Anthropic — Building Effective Agents:
  <https://www.anthropic.com/research/building-effective-agents>
- Anthropic — How we built our multi-agent research system:
  <https://www.anthropic.com/engineering/multi-agent-research-system>
- O'Reilly — Designing Effective Multi-Agent Architectures:
  <https://www.oreilly.com/radar/designing-effective-multi-agent-architectures/>
- Strata — Human-in-the-Loop: A 2026 Guide to AI Oversight:
  <https://www.strata.io/blog/agentic-identity/practicing-the-human-in-the-loop/>
- Galileo — How to Build Human-in-the-Loop Oversight for AI Agents:
  <https://galileo.ai/blog/human-in-the-loop-agent-oversight>
- Permit.io — Human-in-the-Loop for AI Agents:
  <https://www.permit.io/blog/human-in-the-loop-for-ai-agents-best-practices-frameworks-use-cases-and-demo>

---

## 9. Files referenced in this evaluation

Backend:

- `backend/app/core/scheduler.py` — in-process loop (durability gap)
- `backend/app/services/liveness.py` — deterministic liveness engine
- `backend/app/services/status_detection.py` — ADK+MCP liveness engine + bug
- `backend/app/services/escalation_agent.py` — human escalation / confirmation
- `backend/app/services/email_agent.py` — legacy email delivery (Executor)
- `backend/app/api/unlock.py` — dual-agent unlock verification (maker-checker)
- `backend/app/services/reminder_agent.py` — L2/L3/L4 reminders
- `backend/app/services/budget_agent.py` — partial Guardian (cost only)
- `backend/app/services/agent_proposals.py` — human-reviewed setup writes
- `backend/app/services/audit.py` — audit-first logging + redaction
- `backend/app/services/agent_memory.py` — vector memory + fallback
- `backend/app/services/actors.py` — actor/identity permission model
- `backend/app/models/stillhere.py` — data model (no `legacy_task` / risk fields)
- `backend/app/main.py` — activity-tracking middleware ("Agent 5")

Design:

- `Documents/AGENT_DESIGN.md` — intended architecture
- `Documents/ADMIN_PAGE_HANDOFF.md` — prior handoff context
