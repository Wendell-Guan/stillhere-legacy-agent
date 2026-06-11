# Phase 7: Demo-ready admin multi-agent visualization - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-06-10
**Phase:** 7-demo-ready-admin-multi-agent-visualization-realtime-liveness
**Areas discussed:** State-machine visual, Agent feed framing, Demo driving + realtime, Honesty boundary

---

## State-machine visual

| Option | Description | Selected |
|--------|-------------|----------|
| Pipeline + branches | Soft path left-to-right, side states branched off | ✓ |
| Full transition graph | All 11 nodes + every edge | |
| Horizontal stepper | Numbered progress bar of main path | |

| Option | Description | Selected |
|--------|-------------|----------|
| Lit node + edge pulse | Active node glows, traversed edge pulses | |
| Lit node + travelling token | A dot slides old→new along the edge | ✓ |
| Lit node only | Static highlight, no motion | |

| Option | Description | Selected |
|--------|-------------|----------|
| All 11, dim inactive | Whole map visible; dim/visited/lit | ✓ |
| Progressive reveal | Show visited + next only | |

**User's choice:** Pipeline + branches; travelling-token animation; all 11 states shown (dim inactive).
**Notes:** Centerpiece of the demo; full system visible at a glance with an explicit motion cue on transition.

---

## Agent feed framing

| Option | Description | Selected |
|--------|-------------|----------|
| Stream + agent roster | Chronological stream + chips that pulse per agent | ✓ |
| Single stream only | Just the feed | |
| Per-agent lanes | Column/row per agent | |

| Option | Description | Selected |
|--------|-------------|----------|
| Expandable rows | Compact row, evidence behind expand | |
| Everything inline | Evidence/reason/confidence on every row | ✓ |
| Minimal | Agent + summary only | |

| Option | Description | Selected |
|--------|-------------|----------|
| Friendly + color/icon | Mapped display names + icons | |
| Raw agentName | Names exactly as stored | ✓ |

**User's choice:** Stream + agent roster; everything inline; raw agentName.
**Notes:** Strong lean toward technical authenticity over polish.

---

## Demo driving + realtime

| Option | Description | Selected |
|--------|-------------|----------|
| Single-user spotlight | One-user view with picker; large map + feed | ✓ |
| Augment existing list | Map/feed inline in expanded rows | |
| Both: /admin + /admin/demo | Separate dedicated demo route | |

| Option (drivers, multi-select) | Selected |
|--------|----------|
| Simulate missed check-in | ✓ |
| Run detection now | ✓ |
| Trigger verification (escalate-now) | ✓ |
| Override + Reset/replay | ✓ |

| Option | Description | Selected |
|--------|-------------|----------|
| Polling 2-3s | setInterval + force-poll after clicks | |
| Polling now, SSE if time | Ship polling, SSE as stretch | ✓ |
| SSE stream | Server push | |

**User's choice:** Single-user spotlight; all four drivers; polling now / SSE stretch.
**Notes:** First asked for deeper explanation of the three focus models (previews were too terse); chose single-user spotlight after explanation. **Key added requirement:** simulate must be **incremental — one day per press** (1→2→3→4…) rather than a 3–4 day jump, so the gradual escalation through gentle (L2) and firm (L3/L4) notifications can be demoed step by step.

---

## Honesty boundary

| Option | Description | Selected |
|--------|-------------|----------|
| Full 7-cast, label unbuilt | Show all design agents; mark Guardian/Policy "planned" | |
| Only real emitters | Roster = agents that actually write audit events | ✓ |

| Option | Description | Selected |
|--------|-------------|----------|
| Real budget tile only | Actual budget_snapshots, labeled | ✓ |
| Omit entirely | No health panel | |
| Guardian placeholder 'roadmap' | Marked not-live panel | |

| Option | Description | Selected |
|--------|-------------|----------|
| Add audit writes to reminders | Reminder agent emits audit_logs | ✓ |
| Merge reminder_logs into feed | Feed reads both collections | |
| State transitions only | No reminder rows | |

**User's choice:** Only real emitters; real budget tile only; add audit writes to reminders.
**Notes:** User explicitly flagged it as "weird" that the reminder agent doesn't write to audit logs and asked to **address that as a prerequisite** so reminders become real emitters and appear in the feed. Reinforces the only-real-emitters / no-fakery stance.

## Gemini's Discretion

- Seeded demo user/data; visual theme/brand of the spotlight; picker placement and styling.
- Polling interval within 2–3s; roster chip styling; token animation timing.
- Feed read path: widen existing detail projection vs new dedicated agent-feed endpoint (pick simpler).

## Deferred Ideas

- SSE push for the feed (in-scope stretch; deferred polish if not reached).
- Full 7-agent roster with "planned" placeholders (rejected for honesty; revisit when those agents exist).
- Real Guardian / Policy / durability / risk-gated execution — separate AGENT_UPGRADE.md track.
- Owner-facing gentle state labels — separate product decision.
