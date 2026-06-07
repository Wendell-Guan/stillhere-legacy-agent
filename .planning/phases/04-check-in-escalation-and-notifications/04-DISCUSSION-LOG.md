# Phase 4: Check-In, Escalation, and Notifications - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md - this log preserves the alternatives considered.

**Date:** 2026-06-06T20:50:55.9012395-04:00
**Phase:** 4-Check-In, Escalation, and Notifications
**Areas discussed:** Check-in payload and cadence, Escalation state rules, Notification and retry behavior, Emergency-contact verification and simulation

---

## Check-in Payload and Cadence

| Question | Option | Description | Selected |
|----------|--------|-------------|----------|
| What counts as a liveness-resetting check-in? | Explicit check-in | Only an authenticated owner pressing Save check-in resets liveness; mood/note are optional and the audit trail stays clear. | yes |
| What counts as a liveness-resetting check-in? | Check-in or journal | Saving a check-in or completing a journal entry resets liveness; fits the current post-check-in journal flow but is less explicit. | |
| What counts as a liveness-resetting check-in? | Any owner activity | Profile edits, dashboard activity, or app opens can reset liveness, but this weakens the meaning of a check-in. | |
| What should the check-in record store? | Minimal check-in record | Timestamp, owner ID, source, mood, optional short note, timezone, and audit event. | yes |
| What should the check-in record store? | Heartbeat only | Timestamp and owner ID only; mood/note stay UI-only or journal-owned. | |
| What should the check-in record store? | Rich daily entry | Check-in stores mood, note, and longer journal-style content; more expressive, but blurs into Phase 5 voice/journal extraction. | |
| How should the next expected check-in be calculated? | User-configured daily window | Each owner has a preferred daily check-in window/timezone; next expected check-in is based on that. | yes |
| How should the next expected check-in be calculated? | Fixed 24-hour interval | Next expected check-in is exactly 24 hours after the last successful check-in. | |
| How should the next expected check-in be calculated? | Demo default first | Use a hardcoded daily default like by 8:00 PM in Phase 4, but shape the model so user configuration can replace it later. | |
| What happens in the UI after a successful check-in? | Stay with optional journal CTA | Save the check-in, update health, then show an optional Add journal entry action. | |
| What happens in the UI after a successful check-in? | Auto-route to journal | Keep the current behavior and send the owner directly to `/journal` after save. | yes |
| What happens in the UI after a successful check-in? | Return to dashboard | Save, then send the owner to liveness/setup health so they see the state reset immediately. | |

**User's choice:** Explicit check-in, minimal record, user-configured daily window, auto-route to journal.
**Notes:** User moved to next area after four questions.

---

## Escalation State Rules

| Question | Option | Description | Selected |
|----------|--------|-------------|----------|
| How strict should the phase-4 escalation model be? | Explicit state machine | Use named states and validated transitions: `healthy -> missed -> strong_reminder -> contact_pending -> contact_verified -> delivery_ready`, with reset/cancel paths. | yes |
| How strict should the phase-4 escalation model be? | Computed status only | Derive status from timestamps and thresholds each time; simpler early, but harder to audit and simulate safely. | |
| How strict should the phase-4 escalation model be? | Hybrid | Store only major irreversible states, compute lighter display states like due soon from timestamps. | |
| How should escalation reset if the user later checks in? | User check-in always wins | Any authenticated owner explicit check-in cancels current escalation, records false alarm/audit event, and returns to healthy. | yes |
| How should escalation reset if the user later checks in? | Only reset before verification | Missed, strong_reminder, and contact_pending can reset; contact_verified or delivery_ready requires manual/backend intervention. | |
| How should escalation reset if the user later checks in? | Require extra identity confirmation | Once emergency contacts are contacted, the owner must complete an additional identity challenge to cancel escalation. | |
| What emergency-contact confirmation is required before delivery_ready? | At least one verified contact confirms | One configured and identity-verified emergency contact can submit status confirmation. | yes |
| What emergency-contact confirmation is required before delivery_ready? | Two contacts confirm | Requires two different emergency contacts, lowering false-positive risk but increasing Phase 4 complexity. | |
| What emergency-contact confirmation is required before delivery_ready? | Contact confirmation plus backend review | Contact confirmation enters contact_verified, and delivery_ready requires an admin/manual review placeholder. | |
| What demo controls should missed-check-in simulation allow? | Restricted simulation controls | Only authenticated owner/dev demo actor can trigger specific simulation actions. | |
| What demo controls should missed-check-in simulation allow? | Full state jumper | Provide arbitrary state jumps for demo and testing. | yes |
| What demo controls should missed-check-in simulation allow? | No UI simulation, API/job only | Frontend offers no simulation controls; backend test endpoint or scheduled job advances state. | |

**User's choice:** Explicit state machine, owner check-in always wins, one verified contact is enough, full state jumper.
**Notes:** User asked what `delivery_ready` means. Clarified that it means verification prerequisites are satisfied for a later delivery flow and does not release private data. User requested later discussion in Chinese.

---

## Notification and Retry Behavior

| Question | Option | Description | Selected |
|----------|--------|-------------|----------|
| Which channels are real in Phase 4? | FCM/email real, phone simulated | Owner reminders use FCM or email, emergency-contact verification uses email, and phone only records provider-neutral attempts. | yes |
| Which channels are real in Phase 4? | All simulated | Do not send real notifications; only record notification attempts and UI evidence. | |
| Which channels are real in Phase 4? | FCM/email/phone all real | Integrate phone provider in Phase 4. | |
| How should owner strong reminders be scheduled? | Threshold-triggered with cooldown | Send after threshold; do not repeat the same state/channel within cooldown. | |
| How should owner strong reminders be scheduled? | Fixed daily once | Send one reminder per day after missed until check-in or contact verification. | |
| How should owner strong reminders be scheduled? | Escalating multi-channel | Start with push/email, then escalate to stronger channels if no response. | yes |
| What should notification attempt records store? | Full attempt ledger | Actor/user/contact, channel, purpose, provider, provider message ID, status, error, attempt number, dedupe key, timestamps. | yes |
| What should notification attempt records store? | Lightweight send log | Channel, recipient, status, error, timestamp. | |
| What should notification attempt records store? | Audit event only | Record attempts only in audit log without a separate notification_attempts collection. | |
| How should scheduled escalation jobs remain retry-safe? | State check plus deterministic dedupe key | Each job reads current state and recent attempts, then uses deterministic dedupe keys to prevent repeated transitions or duplicate notifications. | yes |
| How should scheduled escalation jobs remain retry-safe? | Database unique constraints first | Use MongoDB unique indexes to block duplicate attempts for the same purpose/window. | |
| How should scheduled escalation jobs remain retry-safe? | Allow duplicates and compensate | Permit repeated attempts, then clean up or mark duplicates afterward. | |

**User's choice:** FCM/email real and phone simulated, escalating multi-channel reminders, full attempt ledger, state check plus deterministic dedupe key.
**Notes:** User asked when retry-safety problems happen. Explained Cloud Scheduler retries, Cloud Run Job restarts, concurrent jobs, and slow provider responses.

---

## Emergency-Contact Verification and Simulation

| Question | Option | Description | Selected |
|----------|--------|-------------|----------|
| What should the verification page require? | Identity confirmation plus status confirmation | Contact confirms identity/relationship, chooses user safe / unable to confirm / needs escalation, and submits notes. | yes |
| What should the verification page require? | Strong death/unreachability confirmation | Page directly asks the contact to confirm death or long-term unreachability. | |
| What should the verification page require? | Demo button only | A simple Submit verification button advances state. | |
| How should contact answers advance state? | Three-branch strategy | User safe returns to healthy or owner follow-up; unable to confirm stays contact_pending; needs escalation enters contact_verified. | yes |
| How should contact answers advance state? | Only escalation changes state | Needs escalation advances state; other answers only write logs. | |
| How should contact answers advance state? | All answers end the flow | Any answer closes contact verification. | |
| How should verification links be handled? | Short-lived signed link plus contact identity check | Link includes a short-lived token; contact still confirms identity/relationship; token is single-use or expires after submit. | yes |
| How should verification links be handled? | Login before verification | Contact must create or log into an account before submitting. | |
| How should verification links be handled? | Pure demo link | Link has no token or identity confirmation. | |
| Where should the full demo state jumper live? | Dashboard simulation panel | A clearly marked dashboard panel shows state jumps, notification attempts, verification evidence, and locked delivery copy. | |
| Where should the full demo state jumper live? | Hidden dev route | Put the full state jumper on an internal route such as `/dev/escalation-sim`, not in normal product UI. | yes |
| Where should the full demo state jumper live? | Profile emergency settings | Put simulation controls near emergency-contact and threshold settings. | |

**User's choice:** Identity/status confirmation, three-branch strategy, short-lived signed token link, hidden dev route.
**Notes:** User asked what "mixing real settings and demo controls" means. Explained that placing jump controls inside profile emergency settings could make users think demo/test actions are real product settings.

---

## Agent Discretion

- Exact backend endpoint names, MongoDB collection names, and route naming are left to planning.
- Exact UI copy is flexible as long as safety boundaries remain explicit.
- Database-level uniqueness may support idempotency but should not replace state checks and deterministic dedupe keys.

## Deferred Ideas

- Real phone-provider calls and voice delivery remain Phase 5 scope.
- Recipient unlock, scoped payload preview, and actual delivery simulation remain Phase 5 scope.
- Two-contact confirmation and admin/manual review gates were considered but not selected for Phase 4.
