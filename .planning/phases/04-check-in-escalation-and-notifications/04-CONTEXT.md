# Phase 4: Check-In, Escalation, and Notifications - Context

**Gathered:** 2026-06-06T20:50:55.9012395-04:00
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 4 delivers the owner liveness loop: explicit check-ins, dashboard liveness health, escalation state progression, scheduled escalation checks, real FCM/email notification attempts, emergency-contact verification, and safe demo/test simulation controls. It must prove the path from missed check-in through verification prerequisites without releasing private legacy payloads. Recipient unlock, scoped payload preview, phone-call delivery, and actual delivery simulation belong to Phase 5.

</domain>

<decisions>
## Implementation Decisions

### Check-In Payload and Cadence
- **D-01:** A liveness reset happens only when an authenticated owner explicitly presses `Save check-in`. Journal completion, app opens, dashboard activity, or profile edits do not reset liveness.
- **D-02:** Each check-in record should store at least timestamp, owner ID, source, mood, optional short note, timezone, and a corresponding audit event.
- **D-03:** Next expected check-in is calculated from a user-configured daily check-in window and timezone, not a fixed 24-hour interval.
- **D-04:** After saving a check-in, the UI should auto-route to `/journal`, matching the current reference flow.

### Escalation State Rules
- **D-05:** Use an explicit escalation state machine with named states and validated transitions: `healthy -> missed -> strong_reminder -> contact_pending -> contact_verified -> delivery_ready`.
- **D-06:** `delivery_ready` means verification prerequisites are satisfied for later delivery work. It must not automatically release private data or trigger Phase 5 recipient delivery.
- **D-07:** An authenticated owner check-in always wins. If the owner completes an explicit check-in during escalation, cancel the active escalation, write a false-alarm/audit event, and return to `healthy`.
- **D-08:** At least one configured and identity-verified emergency contact confirmation is sufficient to move forward in Phase 4. Do not require two contacts or an admin review gate for v1.
- **D-09:** Provide a full state jumper for demo/testing, but gate it to demo/dev/test actors, record audit events for every jump, and never release private payloads through it.

### Notification and Retry Behavior
- **D-10:** Phase 4 sends FCM/email for real. Phone is not a real outbound channel in this phase; record provider-neutral phone attempts only as simulated evidence.
- **D-11:** Owner strong reminders should use an escalating multi-channel pattern across the real Phase 4 channels: start with push/email and escalate if there is no response. Phone remains recorded/simulated.
- **D-12:** Create a full notification attempt ledger, not only audit events. Store actor/user/contact, channel, purpose, provider, provider message ID, status, error, attempt number, deterministic dedupe key, and timestamps.
- **D-13:** Scheduled escalation jobs must be retry-safe using both current-state checks and deterministic dedupe keys. Re-running a Cloud Scheduler/Cloud Run Job must not duplicate reminders, duplicate attempts, or repeat state transitions.

### Emergency-Contact Verification and Simulation
- **D-14:** The verification page asks the emergency contact to confirm identity/relationship, choose a status, and submit notes. Valid status choices are: user safe, unable to confirm, and needs escalation.
- **D-15:** Contact responses use a three-branch strategy:
  - `user safe` returns the escalation to `healthy` or marks owner follow-up, depending on backend policy details.
  - `unable to confirm` keeps the escalation in `contact_pending` and allows retry or other contacts.
  - `needs escalation` moves to `contact_verified`.
- **D-16:** Verification links use short-lived signed tokens. Opening the link still requires contact identity/relationship confirmation. Tokens should be single-use or expire after submission.
- **D-17:** Put arbitrary demo/test state-jump controls on a hidden dev route, such as `/dev/escalation-sim`, not inside normal product settings. The dashboard may show read-only liveness, escalation state, notification attempts, and verification evidence.

### Agent Discretion
- Planners may choose exact endpoint names, MongoDB collection names, and validation structure as long as the decisions above hold.
- Database unique indexes may support idempotency, but they should not replace application-level state checks and deterministic dedupe keys.
- UI wording can be refined for tone, but must preserve the safety boundary: `delivery_ready` is not delivery and private payloads remain locked.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planning and Requirements
- `.planning/ROADMAP.md` - Phase 4 goal, success criteria, requirements, and planned plan split.
- `.planning/REQUIREMENTS.md` - Requirements mapped to Phase 4: `CHECK-01`, `CHECK-02`, `ESC-01`, `ESC-02`, `ESC-03`, `ESC-04`, `NOTF-01`, `NOTF-02`, `NOTF-04`, and `OPS-02`.
- `.planning/PROJECT.md` - Project core value, active requirements, constraints, and key decisions.
- `.planning/STATE.md` - Current project execution state and accumulated context.

### Product Flow and UI Direction
- `Documents/USER_FLOW.md` - Daily check-in flow, check-in-to-journal transition, emergency-contact escalation, and execution-stage concepts.
- `Documents/SITE_MAP.md` - Intended routes for `/home`, `/dashboard`, `/profile/emergency`, `/verify-death`, and `/legacy-portal`.
- `Documents/UI_SPEC.md` - Calm/safety visual language, mobile-first app layout, bottom navigation, and check-in interaction expectations.
- `README.md` - Existing API direction including planned `/api/check-in`, `/api/status`, and `/api/trigger/simulate`.

### Existing Frontend Reference
- `frontend/src/app/(main)/home/page.tsx` - Current check-in UI, mood choices, `Save check-in` behavior, and auto-route to `/journal`.
- `frontend/src/app/(main)/dashboard/page.tsx` - Current setup readiness, liveness health card, and locked delivery simulation copy.
- `frontend/src/app/(main)/profile/page.tsx` - Emergency-contact placeholder and threshold copy.
- `frontend/src/app/(main)/profile/settings/page.tsx` - Daily reminders setting placeholder.
- `frontend/src/app/(main)/layout.tsx` - Main app frame and bottom navigation pattern.
- `frontend/src/lib/stillhere-demo-data.ts` - Demo liveness, setup, verification, recipient preview, and shared type placeholders to replace or wire to backend state.
- `frontend/tests/e2e/app-shell.spec.ts` - Current Playwright smoke coverage for navigation and dashboard readiness.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `frontend/src/app/(main)/home/page.tsx`: Reuse the mood radio group, `Save check-in` entry point, loading state, and current `/journal` redirect as the Phase 4 check-in UX foundation.
- `frontend/src/app/(main)/dashboard/page.tsx`: Replace `livenessSummary` demo data with API-backed liveness/escalation state and read-only evidence.
- `frontend/src/app/(main)/profile/page.tsx`: The emergency-contact and threshold sections are the natural connection point for configured contacts and check-in windows, but not for dev simulation controls.
- `frontend/src/lib/stillhere-demo-data.ts`: Contains useful placeholder shapes for liveness, verification steps, dashboard stats, and recipient preview. Treat as reference data, not product state.

### Established Patterns
- The frontend uses Next.js App Router, React client components where interaction is needed, Tailwind CSS v4 variables, lucide-react icons, a mobile-first app frame, and bottom navigation.
- Current state is mostly local/demo. Phase 4 should replace check-in, liveness, escalation, verification, and notification evidence with backend-backed state.
- Sensitive release copy already says delivery remains locked; continue that safety pattern around all escalation and simulation UI.

### Integration Points
- Planned backend endpoints from `README.md` include `/api/check-in`, `/api/status`, and `/api/trigger/simulate`; planners can rename or expand these if API design stays coherent.
- Phase 4 will depend on Phase 2 auth/backend/data foundations and Phase 3 setup records for emergency contacts, thresholds, and encrypted setup state.
- Scheduled escalation should run through Cloud Scheduler plus Cloud Run Job or authenticated scheduled endpoint per project constraints.

</code_context>

<specifics>
## Specific Ideas

- `delivery_ready` was explicitly clarified during discussion: it means the prerequisites for a later delivery flow are satisfied, not that StillHere releases private information.
- Put the full demo/test state jumper on a hidden dev route such as `/dev/escalation-sim`.
- Normal dashboard UI may show read-only liveness/escalation evidence, notification attempts, and verification evidence.
- Use Chinese for user-facing follow-up discussion when speaking with the project owner; artifacts may remain in English to match existing planning documents.

</specifics>

<deferred>
## Deferred Ideas

- Real phone-provider calls and voice delivery remain Phase 5 scope.
- Recipient unlock, scoped private payload previews, and delivery simulation remain Phase 5 scope.
- Two-contact confirmation and admin/manual review gates are not selected for v1 Phase 4, but may be reconsidered later if the product needs stronger real-world verification.

</deferred>

---

*Phase: 4-Check-In, Escalation, and Notifications*
*Context gathered: 2026-06-06T20:50:55.9012395-04:00*
