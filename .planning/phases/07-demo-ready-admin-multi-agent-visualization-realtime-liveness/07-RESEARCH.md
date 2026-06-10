# Phase 7: Demo-ready Admin Multi-Agent Visualization — Research

**Researched:** 2026-06-10
**Domain:** React/Next.js admin UI extension + FastAPI backend endpoint additions + MongoDB `audit_logs` read path + CSS animation
**Confidence:** HIGH — all findings from direct codebase inspection of the actual files

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Visual form is pipeline + branches — soft path left-to-right (`ACTIVE → CHECKIN_MISSED → AT_RISK → UNRESPONSIVE → VERIFYING → CONFIRMED_UNAVAILABLE → LEGACY_EXECUTION_READY`); side states (`ESCALATED`, `PAUSED`, `ARCHIVED`, `EXECUTING`) branch off the main line.
- **D-02:** All 11 states are shown at once; inactive states dimmed, visited states marked, current state lit.
- **D-03:** Transition animation is lit current node + a travelling token that visibly slides along the traversed edge from old→new state on each change.
- **D-04:** Structure is a chronological decision stream + a small agent roster of chips that pulse when their agent emits an event.
- **D-05:** Row detail is everything inline — `evidence[]`, reason, and confidence shown on every row (not hidden behind expand).
- **D-06:** Agents labelled by raw `agentName` as stored.
- **D-07:** Roster shows only agents that actually emit audit events. No Guardian/Policy placeholder chips.
- **D-08:** Focus model is single-user spotlight — existing `/admin` becomes a one-user view with a user picker.
- **D-09:** Expose all four driver controls: Simulate missed check-in, Run detection now, Trigger verification (escalate-now), and Manual override + reset/replay.
- **D-10 (IMPORTANT):** Simulate is incremental — each press steps by one more day (1→2→3→4…). The existing `simulate_missed_checkin(user_id, days_ago=N)` already takes `days_ago`, so the UI passes an incrementing counter.
- **D-11:** Realtime is polling every 2–3s plus a forced immediate poll right after each driver click. SSE is stretch-only.
- **D-12 (PREREQUISITE):** The reminder agent must write `audit_logs` for L2/L3/L4 before the feed is complete.
- **D-13:** System self-monitoring is a real budget tile only. No fabricated Guardian/provider-health gauges.

### Claude's Discretion

- Seeded demo user/data for a clean run.
- Exact visual theme/brand of the spotlight view (reuse existing admin palette is fine).
- Where the user picker lives and its styling.
- Polling interval within the 2–3s band; roster chip styling; token animation timing.
- Whether the feed reads a richer projection of the existing detail endpoint or a new dedicated endpoint — pick the simpler implementation.

### Deferred Ideas (OUT OF SCOPE)

- SSE push for the feed (stretch only; D-11).
- Full 7-agent roster with "planned" placeholders for Guardian/Policy.
- Real Guardian / Policy / durability / risk-gated execution — the separate `AGENT_UPGRADE.md` track.
- Owner-facing gentle state labels.
</user_constraints>

---

## Summary

Phase 7 is a pure presentation layer. The backend infrastructure — `liveness_state` as single-writer collection, `audit_logs` as multi-agent decision log, and all four driver endpoints — is already in place. The work is:

1. **One backend prerequisite (D-12):** Add `audit_logs` writes to `reminder_agent.py` L2/L3/L4 paths.
2. **One new backend endpoint:** `GET /api/admin/users/{user_id}/agent-feed?since=<iso>` returning rich audit rows including `agentName/evidence/result` plus current `liveness_state` — the simpler choice over widening the existing detail endpoint (see Q1 answer below).
3. **Frontend restructure:** Convert `admin/page.tsx` from its current multi-user expand pattern into a two-panel spotlight view with a user picker sidebar, `StateMachineMap`, `LiveLogFeed`, and `OperatorControls` components.

All colors, state labels, and state values already exist in `admin/page.tsx` as `STATE_COLOR`, `STATE_LABELS`, and `ALL_STATES`. The existing `handleStateChange`, `handleReset`, and `apiRequest` are directly reusable for driver buttons. No new npm packages are required.

**Primary recommendation:** Add the `agent-feed` endpoint (new, ~30 lines of Python), add audit writes to reminder agent (~15 lines), then rebuild the admin page layout using only inline styles consistent with the existing admin page style, absolutely-positioned divs + CSS transitions for the travelling-token animation, and a `useEffect` polling loop.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| State-machine map rendering | Browser / Client | — | Pure CSS/React render of existing `liveness_state` doc |
| Live agent feed data | API / Backend | Database | Polls `audit_logs` collection; backend owns query/projection |
| Reminder audit event writes | API / Backend | — | `reminder_agent.py` is server-side; writes `audit_logs` directly |
| Driver controls (simulate, detect, escalate, override) | Browser / Client (invokes) + API / Backend (executes) | — | UI sends POST; existing admin.py endpoints do the work |
| Polling loop | Browser / Client | — | `useEffect` + `setInterval` in the spotlight component |
| Token travel animation | Browser / Client | — | CSS `transition` on absolutely-positioned `div` |
| User picker | Browser / Client | API / Backend (list) | Reads existing `GET /api/admin/users` for the picker list |
| Budget tile (D-13) | Browser / Client + API | Database | Read existing `budget_snapshots` collection via new or extended endpoint |

---

## Standard Stack

### Core (no new packages needed)

| Library | Verified version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React 19 / Next.js 16 | [ASSUMED] project stack | Component rendering, hooks | Existing stack |
| TypeScript 5.x | [ASSUMED] project stack | Type safety | Existing stack |
| Inline styles / CSS transitions | built-in | Animation + layout | Consistent with existing admin page style |
| `apiRequest` from `stillhere-data.ts` | existing | All fetch calls | Already used throughout admin page |
| FastAPI 0.136.x | [ASSUMED] project stack | New backend endpoint | Existing stack |
| PyMongo Async | [ASSUMED] project stack | `audit_logs` query | Existing stack |
| Pydantic v2 | [ASSUMED] project stack | Response models | Existing stack |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Inline styles + CSS transitions | SVG with `<path>`/`<animate>` | SVG is pixel-precise but complex to position 11 nodes responsively; absolutely-positioned divs with CSS transitions are simpler and consistent with the existing admin page |
| Custom polling loop | `react-query` / `swr` | Would add a new package. Polling loop is ~10 lines and fully controllable |
| Wider detail endpoint | New agent-feed endpoint | See Q1 answer: adding a new focused endpoint is cleaner and avoids breaking the existing `AdminUserDetail` contract |

**No new npm or pip packages are needed for this phase.** [VERIFIED: direct codebase inspection]

---

## Package Legitimacy Audit

No new external packages are introduced by this phase. All UI and backend work builds on the existing project stack.

**Packages removed due to slopcheck [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

---

## Architecture Patterns

### System Architecture Diagram

```
Browser /admin
  │
  ├─ UserPicker ──── GET /api/admin/users  ────────────────────────────────┐
  │                                                                         │
  ├─ Spotlight View (selected userId)                                       │
  │    │                                                                    │
  │    ├─ StateMachineMap ── polling → GET /api/admin/users/{id}/agent-feed │
  │    │    └─ TravellingToken (CSS transition, triggers on state change)   │
  │    │                                                                    │
  │    ├─ LiveLogFeed ─────── same poll response (recentFeed[])             │
  │    │    └─ AgentRosterChips (pulse on new event for that agentName)     │
  │    │                                                                    │
  │    └─ OperatorControls                                                  │
  │         ├─ POST /api/admin/users/{id}/simulate-missed {daysAgo: N++}    │
  │         ├─ POST /api/admin/users/{id}/detect-now                        │
  │         ├─ POST /api/admin/users/{id}/escalate-now                      │
  │         ├─ POST /api/admin/users/{id}/liveness  (override)              │
  │         ├─ DELETE /api/admin/users/{id}/data    (reset)                 │
  │         └─ DELETE /api/admin/users/{id}/reminder-logs (reset cooldown)  │
  │              └─ each button click → force-polls agent-feed immediately  │
  │                                                                         │
  └─────────────────────────────────────────────────────────────────────────┘
                              MongoDB
                          ┌──────────────┐
                          │ liveness_state│  ← StatusDetection sole writer
                          │ audit_logs   │  ← all agents + AdminOverride
                          │ reminder_logs│  ← reminder_agent cooldown
                          │ budget_snapshots│ ← GuardianAgent / BudgetAgent
                          └──────────────┘
```

### Recommended Project Structure

```
frontend/src/app/admin/
├── page.tsx              ← restructure: two-panel layout with user picker
└── components/           ← new folder
    ├── StateMachineMap.tsx
    ├── LiveLogFeed.tsx
    └── OperatorControls.tsx

backend/app/api/
└── admin.py              ← add GET /users/{user_id}/agent-feed endpoint

backend/app/services/
└── reminder_agent.py     ← add audit_logs writes to L2/L3/L4 paths
```

### Pattern 1: Agent-Feed Endpoint

**What:** `GET /api/admin/users/{user_id}/agent-feed?since=<iso>` — returns the last N rich audit rows (including `agentName`, `evidence`, `result`) plus the user's current `liveness_state`.

**Why simpler than widening the detail endpoint:** The existing `AdminUserDetail` model is a large multi-field Pydantic model consumed by the existing expand UI. Adding `agentName/evidence/result` to `recentAuditLogs` there would break the `recentAuditLogs: list[dict]` contract (currently projects only `eventType/summary/createdAt`). A dedicated feed endpoint is ~30 lines, has its own focused contract, and the frontend polls it independently without re-fetching all of `AdminUserDetail`.

**Endpoint contract:**
```python
# Source: [VERIFIED: codebase inspection of admin.py + AuditLogRecord in models/stillhere.py]

class AgentFeedRow(APIModel):
    id: str
    agentName: str
    eventType: str
    summary: str
    evidence: list[str]
    result: dict          # contains previousState, nextState, confidence where set
    createdAt: datetime

class AgentFeedResponse(APIModel):
    userId: str
    livenessState: str    # current state from liveness_state collection
    recentFeed: list[AgentFeedRow]   # sorted desc, limit=50

@router.get("/users/{user_id}/agent-feed")
async def get_agent_feed(
    user_id: str,
    since: str | None = None,    # ISO datetime query param for incremental poll
    _: ActorContext = Depends(_require_admin),
) -> AgentFeedResponse:
    ...
```

**Query pattern (mirrors existing admin.py audit log query):**
```python
# Source: [VERIFIED: codebase inspection admin.py lines 208-210]
query = {"userId": user_id}
if since:
    query["createdAt"] = {"$gt": datetime.fromisoformat(since)}
cursor = db["audit_logs"].find(
    query,
    {"_id": 0, "id": 1, "agentName": 1, "eventType": 1,
     "summary": 1, "evidence": 1, "result": 1, "createdAt": 1}
).sort("createdAt", -1).limit(50)
```

### Pattern 2: Reminder Agent Audit Writes (D-12 prerequisite)

**What:** `reminder_agent.py` currently writes ONLY to `reminder_logs`. The feed story breaks without real reminder rows in `audit_logs`. L2/L3/L4 each need one `audit_logs` insert after a successful send.

**The issue with using `record_audit_event`:** That function (`audit.py`) builds a generic "actor-based" audit event with `actorType/actorIdHash/action/route/result` shape (not `agentName/eventType/evidence[]`). The feed expects the agent-style shape: `agentName`, `eventType`, `summary`, `evidence[]`, `result.{previousState,nextState,confidence}`. These are direct `insert_one` calls matching what `status_detection.py` and `escalation_agent.py` do.

**Recommended pattern — direct insert matching other agents:**
```python
# Source: [VERIFIED: codebase inspection status_detection.py lines 199-209, admin.py lines 121-130]
# Use this pattern in reminder_agent.py after a successful send:

from app.core.database import get_database
from datetime import datetime, timezone

async def _log_audit_reminder(
    user_id: str,
    level: str,       # "L2", "L3", "L4"
    event_type: str,  # "reminder_l2_sent", "reminder_l3_sent", "reminder_l4_sent"
    summary: str,
    method: str,      # "email" or "call"
    target_redacted: str,  # redacted or masked target (not raw email/phone)
):
    db = get_database()
    now = datetime.now(timezone.utc)
    await db["audit_logs"].insert_one({
        "id": f"audit_reminder_{user_id}_{int(now.timestamp())}",
        "userId": user_id,
        "agentName": "ReminderAgent",
        "eventType": event_type,
        "summary": summary,
        "evidence": [f"method={method}", f"level={level}"],
        "result": {"level": level, "method": method, "target": target_redacted},
        "createdAt": now,
    })
```

**Double-logging risk:** `reminder_logs` records are used only for cooldown suppression (`_already_sent`). The new `audit_logs` write is in addition to, not instead of, `_log_reminder`. No double-logging — they serve different purposes.

**agentName to use:** `"ReminderAgent"` (consistent with `LIVENESS_AGENT_NAME = "LivenessAgent"` convention in `liveness.py` line 17; plain PascalCase string, no "Agent 2" numbering). [VERIFIED: codebase inspection]

**Target redaction:** Do NOT log the raw email address or phone number in `audit_logs`. Log a masked form (e.g., `"target": "email:***@***.com"` or `"target": "call:+1***"`) consistent with `SENSITIVE_FIELD_NAMES` intent in `audit.py`. [VERIFIED: codebase inspection audit.py]

### Pattern 3: StateMachineMap — Absolutely-Positioned Divs with CSS Transitions

**Why not SVG:** The existing admin page uses 100% inline styles with no Tailwind utility class usage in the admin file itself. SVG path animation requires calculating `pathLength` and `stroke-dashoffset` or SMIL `<animate>` — overkill for a hackathon. Absolutely-positioned divs with a small container are far more maintainable.

**Layout for the 11-state pipeline + branches (D-01):**

```
Main pipeline row:
ACTIVE → CHECKIN_MISSED → AT_RISK → UNRESPONSIVE → VERIFYING → CONFIRMED_UNAVAILABLE → LEGACY_EXECUTION_READY

Branch-off nodes (positioned above or below the main pipeline):
ESCALATED    (branches off UNRESPONSIVE or VERIFYING)
PAUSED       (branches off any mid-state — shown below)
EXECUTING    (branches off LEGACY_EXECUTION_READY)
ARCHIVED     (terminal — after EXECUTING or LEGACY_EXECUTION_READY)
```

**Travelling token implementation:**
```tsx
// Source: [ASSUMED — standard CSS transition pattern; no existing animation in codebase]
// Each node has a pre-computed x,y center. A single div "token" is absolutely
// positioned at the currentNodeCenter and transitions to the nextNodeCenter:
const TOKEN_SIZE = 12;
const [tokenPos, setTokenPos] = useState({ x: nodePositions[currentState].x, y: nodePositions[currentState].y });

// On state change:
useEffect(() => {
  setTokenPos(nodePositions[newState]);
  // The div has `transition: all 0.6s ease-in-out` applied
}, [newState]);

// Render:
<div style={{
  position: "absolute",
  left: tokenPos.x - TOKEN_SIZE/2,
  top:  tokenPos.y - TOKEN_SIZE/2,
  width: TOKEN_SIZE, height: TOKEN_SIZE,
  borderRadius: "50%",
  background: "#8751b5",     // --accent per UI-SPEC §4
  transition: "all 0.6s ease-in-out",
  boxShadow: "0 0 8px #8751b5",
  zIndex: 10,
}} />
```

**Connector lines between nodes:** Absolutely-positioned `div` elements with `height: 2px` and width = distance between node centers, rotated with `transform: rotate(angle)`. For the horizontal main pipeline this is zero rotation. For branch lines, compute angle from the two node centers.

**Dimmed / lit state per D-02:** `opacity: 0.25` for states never visited, `opacity: 1` for current + visited. Track `visitedStates: Set<LivenessState>` in component state, updated when the feed shows a transition for this user.

### Pattern 4: Polling Loop

**Implementation:**
```tsx
// Source: [ASSUMED — standard React polling pattern; no existing polling in admin page]
const POLL_INTERVAL_MS = 2500;

useEffect(() => {
  let timer: ReturnType<typeof setInterval>;
  const poll = async () => {
    const data = await apiRequest<AgentFeedResponse>(
      `/api/admin/users/${selectedUserId}/agent-feed?since=${lastSeenAt}`
    );
    // update state machine position, feed rows, roster pulses
    setLastSeenAt(data.recentFeed[0]?.createdAt ?? lastSeenAt);
  };
  timer = setInterval(poll, POLL_INTERVAL_MS);
  return () => clearInterval(timer);
}, [selectedUserId, lastSeenAt]);
```

**Force-poll after driver click:** After each driver POST resolves, call the poll function immediately (not just wait for the interval). This gives ~1s visual feedback as required by D-11.

**`since` parameter:** Use `createdAt` of the most recently seen row as the cursor. On initial load, omit `since` to get the full seed set.

### Pattern 5: D-10 Incremental Simulate

**The existing endpoint:**
```python
# Source: [VERIFIED: codebase inspection admin.py lines 284-306]
# POST /api/admin/users/{user_id}/simulate-missed
# Body: { "daysAgo": int }
# Calls insert_backdated_checkin(user_id, days_ago=N) then evaluate_user(user_id)
```

**UI counter pattern:**
```tsx
// Source: [ASSUMED — standard React state counter]
const [simulateDaysAgo, setSimulateDaysAgo] = useState(1);

const handleSimulate = async () => {
  await apiRequest(`/api/admin/users/${userId}/simulate-missed`, {
    method: "POST",
    body: JSON.stringify({ daysAgo: simulateDaysAgo }),
  });
  setSimulateDaysAgo(n => n + 1);  // next press goes one day further
  await forcePoll();
};
```

The counter should reset to 1 when the user switches the selected user or when the user resets data.

### Pattern 6: Single-User Spotlight Layout

**Restructuring `page.tsx` without breaking current functionality:**

The current page is a flat `users.map(u => <UserRow>)`. The new structure is:

- Keep the global stats row at the top (reuse `StatCard`).
- Add a horizontal user-picker bar (chips or a `<select>`) rendering from the existing `GET /api/admin/users` response.
- Below that: a two-column desktop layout. Left ~55%: `StateMachineMap`. Right ~45%: tab or stacked `OperatorControls` + `LiveLogFeed`.
- The old `UserRow` expand UI can be retired or kept as a legacy "raw detail" panel behind a toggle if needed.

The admin page currently uses `maxWidth: 860`. This needs to widen to `maxWidth: 1200` or `100%` with padding for the two-column layout (UI-SPEC §2 says `max-w-7xl` or full viewport).

### Pattern 7: Agent Roster Chips (D-04)

**Real emitter names** (verified from direct codebase inspection):

| agentName | Source file | Emits on |
|-----------|-------------|---------|
| `StatusDetection` | `status_detection.py:202` | Every liveness auto-transition |
| `HumanEscalation` | `escalation_agent.py:367` | Escalation/verification calls |
| `EmailDelivery` | `email_agent.py:292` | Legacy email sends |
| `AdminOverride` | `admin.py:124` | Manual state overrides |
| `LivenessAgent` | `liveness.py:307` (LIVENESS_AGENT_NAME) | Deterministic de-escalate fallback |
| `ReminderAgent` | NEW — added by D-12 | L2/L3/L4 reminder sends |

**Not shown in roster** (D-07): Guardian, Policy, budget agent (writes no `agentName` pattern matching the agent-style shape). [VERIFIED: codebase grep — no Guardian/Policy `agentName` in any `audit_logs` insert]

**Generic `record_audit_event` writes** (from `routes.py`) use `actorType` not `agentName`. The `liveness.py` `_public_audit_record` normalizer maps `actorType` → `agentName` for the owner-facing feed. In the admin feed endpoint, the planner must decide whether to include these generic audit rows or filter to agent-style rows only (those with an explicit `agentName` field). Recommendation: include all, but the roster chips only represent the 6 known `agentName` values above — generic actor rows appear in the feed but do not light any roster chip.

**Pulse animation:**
```tsx
// Source: [ASSUMED — CSS keyframes, no existing pulse in admin page]
// Each chip holds a `lastSeen: string | null` timestamp.
// When a new feed row arrives for that agentName, update lastSeen → triggers CSS class for 1.5s.
const isPulsing = lastSeen && (Date.now() - new Date(lastSeen).getTime()) < 1500;
// style: `animation: pulse 0.6s ease-out` on the chip border/background
```

### Anti-Patterns to Avoid

- **Re-using `AppScreen`/`.app-frame`:** UI-SPEC §6 explicitly says do not wrap admin in `AppScreen`'s mobile-constrained `.app-frame`. Use `AppButton`, `AppCard`, `IconBadge` standalone. [VERIFIED: AppUI.tsx — `AppScreen` adds `app-screen` class, `AppCard` adds `app-card`, `AppButton` adds `app-button` — the card/button classes do NOT depend on the frame wrapper]
- **Widening `AdminUserDetail`:** Changing the existing `recentAuditLogs` projection in `GET /api/admin/users/{user_id}` would change the response shape for the existing admin expand UI. Use the new dedicated endpoint instead.
- **Fabricating Guardian/health data (D-13):** No fake `providerHealth` or `systemStatus` tiles. The budget tile reads real `budget_snapshots` only.
- **Using `record_audit_event` for reminder audit writes:** That function writes a different shape (actor-based, no `agentName`/`evidence[]`). Use direct `db["audit_logs"].insert_one()` with the agent-style shape, exactly as `status_detection.py` does.
- **Auto-incrementing `daysAgo` on the backend:** Keep the counter in frontend state. The backend `simulate-missed` endpoint already accepts `daysAgo` as a body param; the UI owns the counter.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| State colors/labels | Custom color map | `STATE_COLOR`, `STATE_LABELS`, `ALL_STATES` in existing `admin/page.tsx` | Already complete for all 11 states — copy or import |
| Auth for admin endpoints | Custom auth middleware | Existing `_require_admin` dependency in `admin.py` | Already checks `admin_uids` from settings |
| Fetch helper | Custom `fetch` wrapper | `apiRequest` from `stillhere-data.ts` | Already handles auth header injection and JSON parsing |
| Override/reset handlers | New POST wrappers | `handleStateChange`, `handleReset` patterns in `admin/page.tsx` | Direct reuse — same endpoints, same error handling |
| Audit log normalization | Custom normalizer | `_public_audit_record` in `liveness.py` | Already normalizes both agent-style and actor-style audit docs (for the owner-facing endpoint); the admin feed can do simpler direct projection since it has admin privileges |

---

## Specific Question Answers

### Q1: Feed read path — widen existing endpoint vs. new dedicated endpoint?

**Recommendation: new dedicated endpoint `GET /api/admin/users/{user_id}/agent-feed`.**

Reason: The existing `GET /api/admin/users/{user_id}` endpoint returns `AdminUserDetail`, a 17-field Pydantic model. Its `recentAuditLogs` field currently projects to `{"_id": 0, "eventType": 1, "summary": 1, "createdAt": 1}` — exactly three fields. Widening that projection would require changing both the MongoDB query (line 208–210 of `admin.py`) AND the `AdminUserDetail` type AND the `AdminUserDetail.recentAuditLogs` field type, which breaks the TypeScript type on the frontend. The new endpoint is ~30 Python lines, has a clean contract, and the frontend polls it independently without re-fetching the entire detail payload.

**Endpoint contract (final):**

```
GET /api/admin/users/{user_id}/agent-feed?since=<iso_datetime>

Response 200:
{
  "userId": "...",
  "livenessState": "AT_RISK",          // current state
  "recentFeed": [
    {
      "id": "audit_agent2_...",
      "agentName": "StatusDetection",
      "eventType": "liveness_auto_transition",
      "summary": "MCP+ADK auto: CHECKIN_MISSED → AT_RISK. ...",
      "evidence": ["confidence=0.82", "source=mongodb_mcp"],
      "result": {"previousState": "CHECKIN_MISSED", "nextState": "AT_RISK",
                 "reason": "...", "confidence": 0.82},
      "createdAt": "2026-06-10T..."
    },
    ...
  ]
}
```

If `since` is provided, only rows with `createdAt > since` are returned (incremental poll). If omitted, returns last 50 rows.

### Q2: Realtime approach

**Confirmed: no existing SSE/WebSocket for admin.** [VERIFIED: grep of admin.py — no `EventSourceResponse`, no `StreamingResponse`. The existing SSE in `escalation_agent.py:397` and `unlock.py:361` are for Vapi Custom LLM streaming, completely unrelated.]

**Recommendation: polling every 2500ms with force-poll after driver click.**

```tsx
// Implementation outline:
// 1. setInterval(poll, 2500) in useEffect — cleared on unmount or userId change.
// 2. Each driver button's onClick: await driverPost(); await poll();
// 3. poll() fetches /agent-feed?since=lastSeenAt, merges new rows into feed state.
// 4. On state change detected (livenessState differs from last known),
//    update map position and trigger token travel animation.
```

**SSE stretch option:** FastAPI supports `StreamingResponse(generator, media_type="text/event-stream")`. The existing `escalation_agent.py` and `unlock.py` show the pattern. If time allows, an SSE endpoint would push feed rows in real-time. Browser uses `new EventSource(url)` in a `useEffect`. This is deferred per D-11.

### Q3: StateMachineMap — SVG vs. absolutely-positioned divs

**Recommendation: absolutely-positioned divs with CSS transition for the token.**

The admin page has zero Tailwind usage and zero SVG. All layout is inline styles. SVG is powerful for precise node graphs but adds complexity (coordinate math, responsive scaling, SMIL or `requestAnimationFrame`). Absolutely-positioned divs are consistent with the existing page's style and can use a simple `transition: "left X ms, top X ms"` for the token.

**Concrete layout (approximate pixel positions for a 700px-wide container):**

Main pipeline nodes (horizontal, evenly spaced):
```
ACTIVE(0) → CHECKIN_MISSED(1) → AT_RISK(2) → UNRESPONSIVE(3) →
VERIFYING(4) → CONFIRMED_UNAVAILABLE(5) → LEGACY_EXECUTION_READY(6)
```
Y = 80px (center row). X spacing = ~90px per node at 700px wide.

Branch nodes:
```
ESCALATED    → branches off UNRESPONSIVE, Y = 20px (above)
PAUSED       → branches off AT_RISK or UNRESPONSIVE, Y = 140px (below)
EXECUTING    → branches off LEGACY_EXECUTION_READY, Y = 20px (above) or Y=80 inline right
ARCHIVED     → terminal, right of EXECUTING or LEGACY_EXECUTION_READY, Y = 140px
```

Connector lines: `<div style={{ position:"absolute", height: 2, background: color, transform: "rotate(Xdeg)", transformOrigin: "left center" }}>`

**Node component:**
```tsx
function MapNode({ state, isCurrent, isVisited }: { state: LivenessState; isCurrent: boolean; isVisited: boolean }) {
  const color = STATE_COLOR[state];  // from existing admin/page.tsx
  return (
    <div style={{
      position: "absolute",
      left: NODE_POSITIONS[state].x, top: NODE_POSITIONS[state].y,
      width: 64, height: 32,
      background: isCurrent ? color : isVisited ? color + "44" : "#e0d8f0",
      border: `2px solid ${isCurrent ? color : isVisited ? color + "88" : "#c8c0d8"}`,
      borderRadius: 8,
      opacity: isVisited || isCurrent ? 1 : 0.3,
      fontSize: 9, fontWeight: 700, color: isCurrent ? "#fff" : "#5a5070",
      display: "flex", alignItems: "center", justifyContent: "center",
      transition: "all 0.3s",
      zIndex: 5,
    }}>
      {state.replace("_", "\n")}
    </div>
  );
}
```

### Q4: Single-user spotlight model — page restructure

**Strategy:** Keep `admin/page.tsx` as the entry point. Restructure into three sections:

1. **Top bar:** Global stats (existing `StatCard` row) + user picker.
2. **Left panel (~55% width):** `StateMachineMap` component for the selected user.
3. **Right panel (~45% width):** Stacked `OperatorControls` (top) + `LiveLogFeed` (bottom, fixed height with overflow scroll).

**User picker implementation:**
- Uses the existing `GET /api/admin/users` response (already fetched for `users` state).
- Renders as a horizontal scrollable row of chips OR a `<select>` dropdown.
- On selection change: reset `simulateDaysAgo` counter to 1, clear feed state, start fresh poll.

**Backward compatibility:** The old `UserRow` expand section can be retained as a collapsible "Raw User Data" section below the spotlight, or removed. The key requirement is that the existing `handleStateChange` (override) and `handleReset` behaviors still work — both are preserved as driver buttons in `OperatorControls`.

### Q5: Test patterns to mirror

**Existing test infrastructure:** `backend/tests/conftest.py` provides `FakeDatabase`, `FakeCollection`, `FakeCursor`, `client` (TestClient), `fake_db` (monkeypatched), and `firebase_tokens` fixtures. [VERIFIED: direct inspection]

**Patterns to mirror from `test_liveness_api.py`:**

```python
# Pattern 1: test the new endpoint requires admin auth
def test_agent_feed_requires_admin_auth(client):
    assert client.get("/api/admin/users/test_uid/agent-feed").status_code in (401, 403)

# Pattern 2: test the feed returns agentName/evidence/result fields
def test_agent_feed_returns_rich_audit_rows(client, fake_db, firebase_tokens):
    headers = _admin_auth(firebase_tokens)
    # seed audit_log with agent-style doc
    fake_db["audit_logs"].documents.append({
        "id": "audit_1", "userId": "u1",
        "agentName": "StatusDetection",
        "eventType": "liveness_auto_transition",
        "summary": "ACTIVE → CHECKIN_MISSED",
        "evidence": ["confidence=0.8"],
        "result": {"previousState": "ACTIVE", "nextState": "CHECKIN_MISSED", "confidence": 0.8},
        "createdAt": datetime.now(timezone.utc),
    })
    response = client.get("/api/admin/users/u1/agent-feed", headers=headers)
    assert response.status_code == 200
    body = response.json()
    assert body["recentFeed"][0]["agentName"] == "StatusDetection"
    assert "evidence" in body["recentFeed"][0]
    assert "result" in body["recentFeed"][0]

# Pattern 3: test since= parameter filters old rows
def test_agent_feed_since_param_filters(client, fake_db, firebase_tokens): ...

# Pattern 4: test reminder audit writes appear in the feed
def test_l2_reminder_writes_audit_log(fake_db):
    from app.services.reminder_agent import send_l2_reminder
    # seed user
    fake_db["users"].documents.append({"_id": "u1", "email": "a@b.com", ...})
    asyncio.run(send_l2_reminder("u1"))
    audit_docs = [d for d in fake_db["audit_logs"].documents if d.get("agentName") == "ReminderAgent"]
    assert len(audit_docs) == 1
    assert audit_docs[0]["eventType"] == "reminder_l2_sent"
```

**conftest.py changes needed for new tests:** Add `reminder_agent` to the `monkeypatch.setattr` list in `fake_db` (similar to how `liveness` is patched). The `admin` module also needs to be patched if not already covered.

---

## Common Pitfalls

### Pitfall 1: The detail endpoint audit log projection drops agentName

**What goes wrong:** If the planner chooses to widen the existing `GET /api/admin/users/{user_id}` instead of adding a new endpoint, the audit log projection on line 209 of `admin.py` currently reads `{"_id": 0, "eventType": 1, "summary": 1, "createdAt": 1}`. This silently drops `agentName`, `evidence`, and `result`. The feed will render rows with no agent attribution.

**How to avoid:** Use the new dedicated endpoint (Q1 answer).

**Warning sign:** TypeScript type for `AdminUserDetail.recentAuditLogs` is `{ eventType: string; summary: string; createdAt: string }[]` — no `agentName`. If the planner widens the backend projection without updating this type, TypeScript will not error (extra fields are ignored) but the frontend won't render them.

### Pitfall 2: `record_audit_event` writes wrong shape for the agent feed

**What goes wrong:** `record_audit_event` from `audit.py` writes `actorType/actorIdHash/action/route/result/payloadSummary` (generic actor shape). It does NOT write `agentName/eventType/summary/evidence[]`. If used for the reminder audit writes (D-12), those rows will appear in the feed but the `agentName` roster chip for `ReminderAgent` will never light up (the field is missing).

**How to avoid:** Use direct `db["audit_logs"].insert_one()` with the explicit agent-style shape, as shown in the Pattern 2 code example above.

**Warning sign:** A `ReminderAgent` chip that never pulses during an L2/L3/L4 demo run.

### Pitfall 3: CSS `position: absolute` token needs a `position: relative` parent

**What goes wrong:** If the `StateMachineMap` container div does not have `position: "relative"`, the absolutely-positioned token and node divs will position relative to the nearest positioned ancestor (possibly the viewport), flying off to wrong locations.

**How to avoid:** The container div for the map must have `position: "relative"` and a defined `height` (e.g., `height: 200`).

### Pitfall 4: Simulate counter not resetting causes runaway escalation

**What goes wrong:** If `simulateDaysAgo` is not reset when the user resets data (via the Reset button), subsequent simulate presses start at day 5+ and may jump the state machine multiple rungs, ruining the gentle→firm demo narration (D-10).

**How to avoid:** Reset `simulateDaysAgo` to 1 in the reset handler and when the selected user changes.

### Pitfall 5: Polling after `since=<latest>` returns empty on first press if evaluate_user is async

**What goes wrong:** The simulate endpoint calls `insert_backdated_checkin` then `evaluate_user`. Gemini ADK evaluation is async and can take 2–4 seconds. If the force-poll fires immediately after the POST response (which only confirms the check-in insert, not the state transition), the feed may show empty for one poll cycle.

**How to avoid:** After a driver click, the force-poll should run ~1s after the POST resolves (a short `setTimeout(poll, 1000)` is acceptable for demo UX). Alternatively, use the regular polling interval — at 2500ms it will catch up naturally.

---

## Code Examples

### Existing `apiRequest` helper (reuse for all admin calls)

```typescript
// Source: [VERIFIED: frontend/src/lib/stillhere-data.ts lines 1-10]
// API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000"
// Usage:
const data = await apiRequest<AgentFeedResponse>(`/api/admin/users/${userId}/agent-feed`);
// Note: apiRequest already reads the firebase_uid from sessionStorage and sets Authorization header
```

### Existing `STATE_COLOR` reuse in map nodes (no redefinition needed)

```typescript
// Source: [VERIFIED: frontend/src/app/admin/page.tsx lines 30-35]
const STATE_COLOR: Record<LivenessState, string> = {
  ACTIVE: "#6aa139", CHECKIN_MISSED: "#ef9e20", AT_RISK: "#e07a1a",
  UNRESPONSIVE: "#d94f4f", VERIFYING: "#a68bf7", CONFIRMED_UNAVAILABLE: "#7b2d2d",
  LEGACY_EXECUTION_READY: "#2d7bbf", EXECUTING: "#1a5fa8",
  ESCALATED: "#b54e9e", PAUSED: "#8a8a8a", ARCHIVED: "#4a4a4a",
};
// StateMachineMap imports these directly — no need to redefine.
```

### AppButton usage without AppScreen wrapper

```tsx
// Source: [VERIFIED: frontend/src/components/AppUI.tsx lines 185-196]
// AppButton is a standalone button; it uses only the "app-button" CSS class.
// It does NOT depend on AppScreen/.app-frame.
import { AppButton } from "@/components/AppUI";

<AppButton onClick={handleSimulate} variant="primary">
  Trigger Missed Check-in (Day {simulateDaysAgo})
</AppButton>
<AppButton onClick={handleDetectNow} variant="secondary">
  Run Detection Now
</AppButton>
```

### Reminder L2 audit write (D-12)

```python
# Source: [VERIFIED: pattern from status_detection.py lines 199-209; adapted for reminder_agent.py]
# In send_l2_reminder, after `if sent:`:
async def _log_reminder_audit(user_id: str, level: str, event_type: str, summary: str, method: str, masked_target: str):
    db = get_database()
    now = datetime.now(timezone.utc)
    await db["audit_logs"].insert_one({
        "id": f"audit_reminder_{level}_{user_id}_{int(now.timestamp())}",
        "userId": user_id,
        "agentName": "ReminderAgent",
        "eventType": event_type,        # e.g. "reminder_l2_sent"
        "summary": summary,
        "evidence": [f"method={method}", f"level={level}", f"target={masked_target}"],
        "result": {"level": level, "method": method},
        "createdAt": now,
    })
```

---

## Runtime State Inventory

This is a UI-extension phase with one backend addition. No rename/refactor is involved.

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | `audit_logs` collection — existing rows lack `agentName` for reminder events | No migration needed; new writes add `ReminderAgent` rows going forward |
| Live service config | None | — |
| OS-registered state | None | — |
| Secrets/env vars | None | — |
| Build artifacts | None | — |

**Nothing found in remaining categories** — verified by codebase inspection.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Next.js / React | Frontend | Confirmed (project stack) | 16.2.7 / 19.2.7 | — |
| FastAPI + PyMongo | Backend | Confirmed (project stack) | current | — |
| MongoDB Atlas | `audit_logs` reads | Confirmed (project stack) | — | — |
| No new tools required | — | — | — | — |

No missing dependencies.

---

## Validation Architecture

`workflow.nyquist_validation: true` — section included.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | pytest (existing) |
| Config file | `backend/pytest.ini` or `pyproject.toml` (check existing) |
| Quick run command | `pytest backend/tests/test_liveness_api.py -x` |
| Full suite command | `pytest backend/tests/ -x` |

### Phase Requirements to Test Map

| Req | Behavior | Test Type | Automated Command | File Exists? |
|-----|----------|-----------|-------------------|-------------|
| D-12 | `ReminderAgent` audit rows appear in `audit_logs` after L2/L3/L4 | unit | `pytest backend/tests/test_reminder_audit.py -x` | No — Wave 0 |
| Q1 | `GET /api/admin/users/{id}/agent-feed` returns `agentName/evidence/result` | unit | `pytest backend/tests/test_admin_agent_feed.py -x` | No — Wave 0 |
| Q1 | `since=` param filters old rows | unit | same file | No — Wave 0 |
| D-09 | All driver endpoints return 200 for valid admin user | unit | `pytest backend/tests/test_admin_drivers.py -x` | No — Wave 0 |
| Frontend | `StateMachineMap` renders all 11 states | visual / manual | N/A — manual during demo run | N/A |
| Frontend | Token travels on state change | visual / manual | N/A | N/A |
| Frontend | Polling force-triggers after driver click | manual | N/A | N/A |

### Sampling Rate

- **Per task commit:** `pytest backend/tests/test_reminder_audit.py backend/tests/test_admin_agent_feed.py -x`
- **Per wave merge:** `pytest backend/tests/ -x`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `backend/tests/test_reminder_audit.py` — covers D-12 reminder audit writes
- [ ] `backend/tests/test_admin_agent_feed.py` — covers new agent-feed endpoint
- [ ] Add `reminder_agent` monkeypatch to `conftest.py`'s `fake_db` fixture

---

## Security Domain

`security_enforcement` not explicitly disabled — section included.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | Yes | Existing `_require_admin` dependency — no change needed |
| V3 Session Management | No | Admin page uses existing Firebase token session |
| V4 Access Control | Yes | `_require_admin` checks `admin_uids` — already in place for all new endpoints |
| V5 Input Validation | Yes | `daysAgo: int = 4` clamped via `max(1, min(days_ago, 365))` in `insert_backdated_checkin` — already safe |
| V6 Cryptography | No | No new encryption needed |

### Known Threat Patterns for This Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Accessing another user's audit feed | Spoofing | `_require_admin` + `userId` from path — already handled |
| Log injection via `agentName`/`summary` | Tampering | Bounded string fields; no shell/SQL execution on these values; `_bounded_reason` pattern exists in `audit.py` for string truncation |
| Exposing raw email/phone in audit log | Info Disclosure | Mask `target` field in reminder audit writes (see Pattern 2 above) |
| Triggering `escalate-now` on wrong user | Tampering | `user_id` from path, admin-only route — already guarded |

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `simulate_missed_checkin` was a write + deterministic liveness evaluation | `insert_backdated_checkin` + `evaluate_user` (Gemini sole writer) | Commit 47691b2, 2026-06-10 | Simulate endpoint now drives the actual ADK agent; state changes appear in `audit_logs` as `StatusDetection` rows |
| `reminder_agent.py` writes only `reminder_logs` | Needs to also write `audit_logs` (D-12) | To be added in this phase | Enables the L2/L3/L4 story in the feed |
| `liveness.py` was a competing writer of `liveness_state` | Now a deterministic read-only prior; Gemini is sole writer | Quick task 260610-27d | Map reflects a single non-contradictory state |

**Deprecated/outdated:**
- Owner-scoped `POST /api/agent/liveness-check` and `POST /api/agent/simulate-missed-checkin` routes: removed as of commit 47691b2 (confirmed by `test_owner_liveness_writer_routes_are_removed` in `test_liveness_api.py`). The admin driver buttons must use the admin-namespaced endpoints.

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | No new npm packages needed (all animation via CSS transitions + existing primitives) | Standard Stack | Low — if SVG is required for pixel-perfect layout, `react-spring` or `framer-motion` could be added, but would need slopcheck |
| A2 | `AppButton`, `AppCard`, `IconBadge` CSS classes work standalone without `.app-frame` wrapper | Pattern 3 / Components | Low — verified from AppUI.tsx that these components have no `.app-frame` dependency in their own render; but CSS class definitions in a global stylesheet might have `.app-frame .app-button` scoped rules |
| A3 | `budget_snapshots` collection exists and contains real data for the D-13 budget tile | Architecture diagram | Medium — `AGENT_UPGRADE.md` confirms budget monitoring is the only real Guardian feature; collection name unverified in this session |
| A4 | `simulateDaysAgo` counter correctly narrates ACTIVE→CHECKIN_MISSED→AT_RISK→UNRESPONSIVE given the user's configured `checkInFrequencyDays` | D-10 | Medium — the number of days needed to flip each state depends on `checkInFrequencyDays` (default 1); at 1 day/window: day 1 → CHECKIN_MISSED, day 2 → AT_RISK, day 4+ → UNRESPONSIVE. Demo user should be set to `checkInFrequencyDays: 1` |

---

## Open Questions

1. **Budget tile data source for D-13**
   - What we know: `AGENT_UPGRADE.md` confirms `budget_agent.py` exists and monitors cost.
   - What's unclear: The collection name (`budget_snapshots` — assumed, not verified in this session) and what fields it contains.
   - Recommendation: Inspect `budget_agent.py` during planning to confirm collection name and add a simple `GET /api/admin/budget-snapshot` endpoint (or extend the stats endpoint).

2. **Demo user seed strategy**
   - What we know: CONTEXT.md §Claude's Discretion says "Seeded demo user/data for a clean run."
   - What's unclear: Whether a demo user already exists or a setup script is needed.
   - Recommendation: Plan a Wave 0 task to either identify an existing demo account or add a `POST /api/admin/seed-demo` endpoint that creates a user with checkInFrequencyDays=1 and no existing check-ins.

3. **AppButton/AppCard CSS scope**
   - What we know: AppUI.tsx renders `app-button`, `app-card`, `app-icon-badge` classes standalone.
   - What's unclear: Whether the global CSS for those classes uses `.app-frame .app-button` descendant selectors.
   - Recommendation: Check `frontend/src/app/globals.css` or equivalent during Wave 0 before committing to AppUI component reuse.

---

## Sources

### Primary (HIGH confidence — direct codebase inspection)
- `backend/app/api/admin.py` — all 6 existing admin endpoints, their exact routes, request/response shapes, and audit log projection gap confirmed
- `backend/app/services/status_detection.py` — `agentName: "StatusDetection"` write confirmed; `evaluate_user` is the sole authoritative liveness_state writer
- `backend/app/services/reminder_agent.py` — confirmed writes only `reminder_logs`, NOT `audit_logs`; L2/L3/L4 paths identified
- `backend/app/services/liveness.py` — `insert_backdated_checkin` signature confirmed; `LIVENESS_AGENT_NAME = "LivenessAgent"` confirmed; `_public_audit_record` normalizer confirmed
- `backend/app/services/audit.py` — `SENSITIVE_FIELD_NAMES` set confirmed; `record_audit_event` shape confirmed (NOT agent-style)
- `backend/app/services/email_agent.py` — `agentName: "EmailDelivery"` confirmed
- `backend/app/services/escalation_agent.py` — `agentName: "HumanEscalation"` confirmed; existing SSE pattern in this file (unrelated to admin)
- `backend/app/models/stillhere.py` — `LivenessStateValue` 11 states confirmed; `AuditLogRecord` model shape confirmed
- `frontend/src/app/admin/page.tsx` — `ALL_STATES`, `STATE_COLOR`, `STATE_LABELS`, `StateBadge`, `apiRequest`, handler patterns all confirmed
- `frontend/src/components/AppUI.tsx` — `AppButton`, `AppCard`, `IconBadge` confirmed; `AppScreen` adds `.app-screen` class (not used in admin)
- `backend/tests/conftest.py` — `FakeDatabase`, `FakeCollection`, `client`, `fake_db`, `firebase_tokens` fixtures confirmed
- `backend/tests/test_liveness_api.py` — test pattern for admin-related tests confirmed

### Secondary (MEDIUM confidence)
- `Documents/AGENT_UPGRADE.md` — authoritative on what is REAL vs unbuilt; Guardian=budget-only confirmed
- `Documents/ADMIN_PAGE_HANDOFF.md` — confirmed admin liveness endpoint recommendations align with what was implemented in 47691b2
- `Documents/DEMO_GUIDELINE.md` (Chinese) — hackathon demo strategy: show agent "brain" (feed), show real system side-effects (driver controls), show human-in-the-loop (escalate/override)

### Tertiary (LOW confidence)
- `budget_snapshots` collection name — assumed from context; not verified in this session

---

## Metadata

**Confidence breakdown:**
- Standard Stack: HIGH — all packages are existing project stack, no new dependencies
- Architecture: HIGH — all endpoint contracts derived from direct codebase inspection
- D-12 prerequisite pattern: HIGH — exact insert shape verified from two existing agents
- Pitfalls: HIGH — all pitfalls derived from actual code gaps found in codebase
- D-10 incremental simulate: HIGH — endpoint already exists with `daysAgo` param confirmed

**Research date:** 2026-06-10
**Valid until:** 2026-07-10 (stable codebase; valid until another quick task changes admin.py or reminder_agent.py)
