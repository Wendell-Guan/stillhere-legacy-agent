# Phase 7: Demo-ready admin multi-agent visualization — Context

**Gathered:** 2026-06-10
**Status:** Ready for planning

<domain>
## Phase Boundary

Build a hackathon-demo `/admin` view that visually narrates the running multi-agent
system: a live **liveness state-machine map**, a **per-agent decision feed** sourced
from `audit_logs`, and **operator driver controls** to advance a transition live.

This is a **presentation layer over data that already exists** (`liveness_state`
single-writer + `audit_logs` per-agent decisions), plus **one small backend
prerequisite** (reminder agent must emit audit events). It deliberately does NOT
build the Policy gate, Guardian self-health, durability, or risk-gated execution —
those are the separate `Documents/AGENT_UPGRADE.md` track and are out of scope here.

**Out of scope (defer to AGENT_UPGRADE phase):** Policy Agent, real Guardian/system
health, durable scheduling, risk levels / `legacy_task` model, any change to
delivery/execution safety logic.
</domain>

<decisions>
## Implementation Decisions

### State-machine visual (the centerpiece)
- **D-01:** Visual form is **pipeline + branches** — the soft path renders
  left-to-right (`ACTIVE → CHECKIN_MISSED → AT_RISK → UNRESPONSIVE → VERIFYING →
  CONFIRMED_UNAVAILABLE → LEGACY_EXECUTION_READY`); side states (`ESCALATED`,
  `PAUSED`, `ARCHIVED`, `EXECUTING`) branch off the main line.
- **D-02:** **All 11 states are shown at once**; inactive states dimmed, visited
  states marked, current state lit.
- **D-03:** Transition animation is **lit current node + a travelling token** that
  visibly slides along the traversed edge from old→new state on each change.

### Agent decision feed (the "multi-agent" story)
- **D-04:** Structure is a **chronological decision stream + a small agent roster**
  of chips that **pulse when their agent emits** an event.
- **D-05:** Row detail is **everything inline** — `evidence[]`, reason, and
  confidence shown on every row (not hidden behind expand).
- **D-06:** Agents are labelled by **raw `agentName` as stored** (`StatusDetection`,
  `HumanEscalation`, `EmailDelivery`, `AdminOverride`, etc.) — technical authenticity
  over friendly relabeling.
- **D-07:** Roster shows **only agents that actually emit audit events** (real
  emitters). The designed-but-unbuilt agents (Guardian, Policy) are NOT shown as
  roster seats — no placeholder/"planned" chips.

### Demo driving + realtime
- **D-08:** Focus model is **single-user spotlight** — the existing `/admin` becomes
  a one-user view with a **user picker**; the selected user gets the large map +
  feed + driver controls. (Existing multi-user list collapses to/serves as the picker.)
- **D-09:** Expose **all four driver controls**: Simulate missed check-in, Run
  detection now, Trigger verification (escalate-now), and Manual override +
  reset/replay.
- **D-10 (IMPORTANT):** **Simulate is incremental** — each press steps the simulated
  last-check-in back by **one more day** (1→2→3→4…) so detection walks
  `ACTIVE → CHECKIN_MISSED → AT_RISK → UNRESPONSIVE` **one rung at a time**, letting
  the operator demo the gentle reminder (L2) then firmer ones (L3 call, L4 emergency
  contact) at each step. **NOT** a single 3–4 day jump. The existing
  `simulate_missed_checkin(user_id, days_ago=N)` already takes `days_ago`, so the UI
  can pass an incrementing counter; exact mechanism is a planning detail.
- **D-11:** Realtime is **polling every 2–3s** plus a **forced immediate poll right
  after each driver click** (so the map/feed move within ~1s). **SSE is a stretch
  goal only** if time remains.

### Honesty boundary
- **D-12 (PREREQUISITE):** The **reminder agent must write `audit_logs`** for L2/L3/L4
  (gentle email / firm call / emergency-contact) so those notifications appear as
  real rows in the feed. Today `reminder_agent.py` writes only to `reminder_logs`.
  This is a required prerequisite, not optional — D-10's gentle→firm narration
  depends on it.
- **D-13:** System self-monitoring is represented by a **real budget tile only**
  (actual `budget_snapshots` data, clearly labeled). **No fabricated** Guardian /
  provider-health / heartbeat gauges.

### Claude's Discretion
- Seeded demo user/data for a clean run (create or reuse a demo account).
- Exact visual theme/brand of the spotlight view (reuse existing admin palette is fine).
- Where the user picker lives and its styling.
- Polling interval within the 2–3s band; roster chip styling; token animation timing.
- Whether the feed reads a richer projection of the existing detail endpoint or a
  new dedicated endpoint (see Integration Points) — pick the simpler implementation.
</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Design & intent
- `Documents/AGENT_DESIGN.md` — the intended 5-layer / 7-agent runtime; source of the
  11-state machine and the agent cast the visualization narrates.
- `Documents/ADMIN_PAGE_HANDOFF.md` — current admin capabilities, the 11 liveness
  state names, and the owner-facing-vs-admin language decision.
- `Documents/AGENT_UPGRADE.md` — gap analysis; authoritative on what is REAL vs
  unbuilt (Guardian = budget-only, Policy = none, durability missing). Use it to keep
  the demo honest (D-07, D-13) and to respect the out-of-scope boundary.
- `.planning/ROADMAP.md` — Phase 7 entry and dependency (depends on Phase 6).

### Backend (data sources + drivers + the prerequisite)
- `backend/app/api/admin.py` — existing admin endpoints: `/stats`, `/users`,
  `/users/{id}` (detail), `/users/{id}/liveness` (override), `/detect-now`,
  `/users/{id}/detect-now`, `/users/{id}/escalate-now`, `/users/{id}/data` (reset),
  `/users/{id}/reminder-logs`, and the Gemini-driven simulate-missed endpoint
  (added in commit `47691b2`). The detail endpoint currently projects audit logs to
  `eventType, summary, createdAt` only — drops `agentName`/`evidence`/`result`.
- `backend/app/services/status_detection.py` — Agent 2, the **single authoritative
  writer** of `liveness_state`; emits `audit_logs` with `agentName="StatusDetection"`,
  `result.{previousState,nextState,confidence}`.
- `backend/app/services/liveness.py` — deterministic prior + `simulate_missed_checkin
  (user_id, days_ago=N)` (drives D-10) + `evaluate_liveness` audit writes.
- `backend/app/services/reminder_agent.py` — L2/L3/L4 reminders; **writes
  `reminder_logs`, NOT `audit_logs`** → this is the D-12 prerequisite target.
- `backend/app/services/escalation_agent.py` — emits `audit_logs`
  `agentName="HumanEscalation"`.
- `backend/app/services/email_agent.py` — emits `audit_logs`
  `agentName="EmailDelivery"`.
- `backend/app/services/audit.py` — `record_audit_event` shape + `SENSITIVE_FIELD_NAMES`
  redaction; follow this when adding reminder audit writes (D-12).
- `backend/app/models/stillhere.py` — `LivenessState` / `LivenessStateValue` (the 11
  states), audit/liveness response models.

### Frontend (the surface to extend)
- `frontend/src/app/admin/page.tsx` — existing admin page; already defines
  `ALL_STATES`, `STATE_LABELS`, `STATE_COLOR`, `StateBadge`, `MOOD_COLOR`,
  `apiRequest`, the expand/detail fetch, and the override + reset handlers — all
  reusable for the map, feed, and drivers.
- `frontend/src/lib/stillhere-data.ts` — `apiRequest` helper used for all admin calls.
</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `admin/page.tsx`: `ALL_STATES`, `STATE_LABELS`, `STATE_COLOR`, `StateBadge` →
  directly back the state-machine map (colors/labels already exist for all 11 states).
- `admin/page.tsx` handlers `handleStateChange` (override) and `handleReset`, plus the
  detail fetch pattern → reusable for driver buttons and the spotlight detail.
- Driver endpoints already exist in `admin.py` (detect-now, escalate-now, override,
  reset, reminder-logs reset, Gemini simulate-missed) — the demo wires UI to these.
- `audit_logs` already carries `agentName`, `eventType`, `summary`, `evidence[]`,
  `result` across agents → uniform feed schema (once reminders join via D-12).

### Established Patterns
- `liveness_state` has a single authoritative writer (Gemini Agent 2; deterministic
  engine is a write-free prior) → the map reflects one non-contradictory state.
- All agents append to `audit_logs` with a consistent-enough shape → the feed is a
  straight read over one collection.
- `audit.py` redacts sensitive fields → new reminder audit writes must follow it.

### Integration Points
- **Feed read path:** either (a) widen the `/users/{id}` audit-log projection to
  include `agentName`/`evidence`/`result`, or (b) add a dedicated
  `GET /api/admin/users/{id}/agent-feed?since=<iso>` returning rich audit rows +
  current `liveness_state` for polling. Pick the simpler one (planning decision).
- **Reminder audit prerequisite (D-12):** add `audit_logs` writes to
  `reminder_agent.py` L2/L3/L4 paths via `record_audit_event` (or the agent-style
  audit insert used by other agents), with an `agentName` like `ReminderAgent`.
- **Drivers:** UI buttons → existing admin POST endpoints; simulate passes an
  incrementing `days_ago` counter (D-10).
</code_context>

<specifics>
## Specific Ideas

- The signature demo beat is **"gentle → firm" escalation**: incremental simulate
  (D-10) + real reminder audit rows (D-12) so the operator narrates L2 gentle email →
  L3 firm call → L4 emergency contact as the map climbs ACTIVE→…→UNRESPONSIVE.
- **Travelling token** sliding along the edge is the chosen "something happened"
  moment (D-03), paired with the inline-evidence feed row that explains *why*.
- Strong preference for **technical authenticity over polish**: raw `agentName`,
  inline evidence/confidence, only-real-emitter roster, no fake health. The demo
  should look like a real system, not a mock.
</specifics>

<deferred>
## Deferred Ideas

- **SSE push for the feed** — in-scope as a *stretch* (D-11); if not reached it's
  deferred polish, not a blocker.
- **Full 7-agent roster with "planned" placeholders for Guardian/Policy** —
  considered and rejected for this phase (honesty/D-07). Could revisit once those
  agents are actually built.
- **Real Guardian / Policy / durability / risk-gated execution** — explicitly the
  separate `Documents/AGENT_UPGRADE.md` track; out of scope here.
- **Owner-facing gentle state labels** (the ADMIN_PAGE_HANDOFF mapping) — admin shows
  raw enum names; the gentle owner-facing summary is a separate product decision.

### Reviewed Todos (not folded)
None — no pending todos matched this phase.
</deferred>

---

*Phase: 7-demo-ready-admin-multi-agent-visualization-realtime-liveness*
*Context gathered: 2026-06-10*
