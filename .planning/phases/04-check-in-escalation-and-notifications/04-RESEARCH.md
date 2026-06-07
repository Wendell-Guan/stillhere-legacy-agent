# Phase 4: Check-In, Escalation, and Notifications - Research

**Date:** 2026-06-06T20:50:55-04:00
**Status:** Ready for planning

## Research Scope

Phase 4 must turn the existing demo check-in and liveness UI into a backend-backed liveness loop:

- explicit owner check-ins
- dashboard liveness health and next expected check-in
- escalation state transitions through emergency-contact verification
- real FCM/email attempts with provider response/status/error records
- scheduled checks via Cloud Scheduler plus Cloud Run Job or authenticated endpoint
- retry-safe idempotency for transitions and notification attempts
- hidden dev/test simulation route for arbitrary state jumps

Recipient unlock, private payload preview, real phone calls, voice delivery, and actual delivery simulation remain Phase 5 scope.

## Key Findings

### 1. Repository State and Dependencies

- There is no `backend/` directory in the current workspace, so Phase 4 planning must assume Phase 2 creates the FastAPI service, auth verification, MongoDB data access, audit model, and deployment skeleton.
- Phase 4 depends on Phase 3 setup records for emergency contacts, disconnection thresholds, and sensitive legacy setup. Plans should reference those contracts rather than inventing unrelated setup models.
- `frontend/src/app/(main)/home/page.tsx` currently has unresolved merge conflict markers in the worktree. Plan artifacts should not attempt to resolve this conflict, but execution must resolve or work around it before editing that page.
- Existing frontend reference points are useful:
  - `frontend/src/app/(main)/home/page.tsx` for mood check-in and current `/journal` redirect behavior.
  - `frontend/src/app/(main)/dashboard/page.tsx` for liveness health and locked-delivery copy.
  - `frontend/src/lib/stillhere-demo-data.ts` for placeholder liveness, verification, and dashboard data that should become API-backed state.
  - `frontend/tests/e2e/app-shell.spec.ts` for current route smoke patterns and safety-copy expectations.

### 2. State Machine Approach

Use a backend-owned explicit state machine with these states from `04-CONTEXT.md`:

`healthy -> missed -> strong_reminder -> contact_pending -> contact_verified -> delivery_ready`

Recommended backend shape:

- `check_ins`: one document per explicit owner check-in.
- `liveness_profiles` or owner setup extension: owner timezone, daily window, strong-reminder threshold, contact-verification threshold.
- `escalation_states`: current state per owner, including `state`, `last_check_in_at`, `next_expected_at`, `state_entered_at`, `version`, `updated_at`, and `delivery_locked=true`.
- `audit_events`: append-only events for check-ins, state transitions, false alarms, simulation jumps, verification submissions, and notification attempts.
- `notification_attempts`: full attempt ledger with deterministic `dedupe_key`.
- `verification_tokens`: short-lived, single-use emergency-contact verification links. Store token hash, not raw token.
- `verification_responses`: contact identity/relationship confirmation, chosen status, notes, token metadata, and resulting state transition.

Recommended transition control:

- Implement transitions in a service module, not directly inside route handlers.
- Validate `from_state`, `to_state`, actor type, and reason for every transition.
- Use MongoDB single-document atomic updates with an expected current state/version filter for the current-state document.
- Write audit events for all transitions, including demo/dev/test state jumps.
- Treat `delivery_ready` as a state boundary only. It must not release private payloads or trigger Phase 5 delivery behavior.

### 3. Scheduled Job and Idempotency

Cloud Scheduler retries failed jobs when it does not receive an acknowledgement from the target, using configured retry/backoff settings. Cloud Run Jobs also support task retries and job retry/checkpoint patterns. That means Phase 4 scheduled checks must assume they can run more than once for the same time window.

Recommended Phase 4 idempotency design:

- Every scheduled sweep computes a deterministic processing window, for example `window_start` and `window_end` in UTC.
- Every notification attempt uses a deterministic `dedupe_key`, for example:
  - `owner:{owner_id}:state:{state}:channel:{channel}:purpose:{purpose}:window:{window_start_iso}`
  - `contact:{contact_id}:owner:{owner_id}:purpose:verification_request:window:{window_start_iso}`
- `notification_attempts.dedupe_key` should have a unique index.
- Application logic should still check current escalation state before attempting a transition or notification; database uniqueness is a backstop, not the primary policy.
- Scheduled job should write `duplicate_suppressed` or similar audit evidence when it intentionally skips an already-attempted send.
- Retried jobs should be safe after partial completion: if email was sent but the process crashed before the final response, the next run must not send a duplicate for the same purpose/window.

### 4. Notification Channels

Phase 4 should implement real FCM/email send paths and phone simulation records only.

FCM:

- Use Firebase Admin SDK from the FastAPI backend service side.
- Store Firebase/Firebase Admin initialization behind provider configuration loaded from Secret Manager once Phase 2/3 provider config exists.
- Store the provider message ID returned by FCM in `notification_attempts.provider_message_id`.
- Store target information by stable recipient/contact identifier; do not log raw sensitive payloads.

Email:

- Keep a provider-neutral email adapter interface in Phase 4 if the final provider is not selected.
- The adapter should return a normalized provider response ID, status, error code/message, and raw provider metadata only if safe to store.
- Email verification outreach should include a short-lived signed verification link and no private legacy payload data.

Phone:

- Record phone attempts as `channel=phone`, `status=simulated` or `skipped_phase_4`, with provider fields nullable.
- Real phone provider calls remain Phase 5.

### 5. Emergency-Contact Verification

Verification link design:

- Generate a high-entropy token and store only a hash, owner ID, contact ID, purpose, issued_at, expires_at, consumed_at, and status.
- Token should be single-use or expire after submission.
- Opening the link does not release private data.
- Submission must require contact identity/relationship confirmation plus status:
  - `user_safe`
  - `unable_to_confirm`
  - `needs_escalation`

State behavior:

- `user_safe`: return to `healthy` or mark owner follow-up per backend policy; always audit the contact response.
- `unable_to_confirm`: stay in `contact_pending`; allow retry or another contact.
- `needs_escalation`: move to `contact_verified`; later policy can progress to `delivery_ready` when prerequisites are satisfied.

### 6. API and UI Integration

Likely backend endpoint groups:

- `POST /api/check-ins`: create explicit owner check-in; reset liveness; return liveness summary.
- `GET /api/liveness`: return current liveness health, last check-in, next expected check-in, current escalation state, and delivery locked flag.
- `GET /api/escalation/status`: return current state and evidence for dashboard/read-only UI.
- `POST /api/escalation/simulate`: dev/demo/test actor only; arbitrary state jump; audit every transition.
- `POST /api/jobs/escalation-sweep`: authenticated scheduled endpoint if using service endpoint rather than Cloud Run Job command.
- `GET /api/verification/{token}`: validate token and return contact/owner context safe for display.
- `POST /api/verification/{token}`: submit contact identity/status/notes and apply state transition.
- `GET /api/notification-attempts`: owner/dev-readable attempt evidence for dashboard/dev route.

Likely frontend routes/surfaces:

- `/home`: call check-in API from `Save check-in`, keep auto-route to `/journal`, and show loading/error states.
- `/dashboard`: replace demo `livenessSummary` with API-backed liveness and read-only escalation evidence.
- `/verify-death` or a more neutral route such as `/verify-status`: implement token-backed emergency-contact verification.
- `/dev/escalation-sim`: hidden route for full state jumper and attempt/verification evidence, gated by backend actor policy.

### 7. Security and Privacy Constraints

- Do not include private legacy payloads in notification bodies, verification links, logs, audit events, or provider metadata.
- `delivery_ready` must remain delivery-locked in Phase 4.
- Demo/dev/test state jumps must require a privileged actor type and must be visibly non-production behavior.
- Verification tokens should be hashed at rest and omitted from logs.
- Notification attempt records should store status and provider IDs, but not full provider payloads if those payloads could contain private user data.

### 8. Plan Shape Recommendation

Keep the roadmap's three-plan structure:

1. `04-01`: Check-in API/UI, liveness health, and dashboard state integration.
2. `04-02`: Escalation state machine, simulation controls, and emergency-contact verification flow.
3. `04-03`: Cloud Scheduler/Run Job integration, FCM/email reminders, attempt records, and retry safety.

Because this phase is marked MVP, each plan should still be a vertical slice where possible:

- API contract and domain service
- MongoDB models/indexes
- UI surface
- tests proving the user-facing behavior and safety boundary

## Validation Architecture

### Automated Coverage Needed

- Backend unit tests:
  - check-in creates record and resets liveness only for explicit authenticated owner action
  - next expected check-in derives from configured daily window and timezone
  - state machine rejects invalid transitions
  - owner check-in cancels active escalation and writes false-alarm audit event
  - one verified contact can move to `contact_verified`
  - `delivery_ready` never releases private payloads
  - deterministic dedupe key suppresses duplicate notification attempts
  - verification tokens expire and are single-use

- Backend API tests:
  - `POST /api/check-ins`
  - `GET /api/liveness`
  - `POST /api/escalation/simulate`
  - `GET/POST /api/verification/{token}`
  - scheduled sweep endpoint or job command

- Frontend/Playwright tests:
  - `/home` `Save check-in` shows loading, calls backend, and routes to `/journal`
  - `/dashboard` shows API-backed liveness and locked delivery copy
  - emergency-contact verification route displays safe status options and never private payloads
  - `/dev/escalation-sim` is not reachable as a normal owner and is available only under demo/dev/test actor conditions

- Retry/idempotency tests:
  - run the same scheduled sweep twice and assert one transition/attempt
  - simulate provider timeout/crash after attempt creation and assert no duplicate send on retry
  - duplicate `dedupe_key` insert raises or is normalized into duplicate-suppressed behavior

### Manual Verification Needed

- Verify Cloud Scheduler can authenticate to the scheduled target with OIDC if an HTTP target is used.
- Verify Cloud Run Job or scheduled service logs do not include raw verification tokens or private payloads.
- Verify FCM/email provider credentials are loaded from Secret Manager once provider config exists.

## Planning Risks

- Phase 4 is being planned before Phase 2 and Phase 3 are executed. Plans must be explicit about dependency contracts and should not assume concrete backend file paths already exist unless prior phases create them.
- The current worktree has an unresolved merge conflict in `frontend/src/app/(main)/home/page.tsx`. Execution should resolve the conflict before modifying the check-in page.
- UI work is in scope (`UI hint: yes`), but `04-UI-SPEC.md` does not exist yet. Plan-phase should stop at the UI design contract gate unless the user runs `$gsd-ui-phase 4` or explicitly uses `--skip-ui`.
- FCM/email should be real in Phase 4, but provider-neutral email abstraction may be necessary if the exact email vendor is not selected.

## Official Sources Consulted

- Google Cloud Scheduler retry jobs: https://docs.cloud.google.com/scheduler/docs/configuring/retry-jobs
- Google Cloud Run jobs retries and checkpoints: https://docs.cloud.google.com/run/docs/jobs-retries
- Google Cloud Scheduler authenticated HTTP targets: https://docs.cloud.google.com/scheduler/docs/http-target-auth
- Firebase Admin SDK FCM send messages: https://firebase.google.com/docs/cloud-messaging/send/admin-sdk
- MongoDB unique indexes: https://www.mongodb.com/docs/manual/core/index-unique/
- MongoDB write atomicity and transactions: https://www.mongodb.com/docs/manual/core/write-operations-atomicity/
- PyMongo `AsyncMongoClient`: https://www.mongodb.com/docs/languages/python/pymongo-driver/current/connect/
- FastAPI bigger applications and `APIRouter`: https://fastapi.tiangolo.com/tutorial/bigger-applications/
- FastAPI testing: https://fastapi.tiangolo.com/tutorial/testing/
- FastAPI background tasks caveat: https://fastapi.tiangolo.com/tutorial/background-tasks/

## RESEARCH COMPLETE

Phase 4 can be planned with the current decisions. The planner should enforce explicit state transitions, deterministic notification dedupe keys, single-use verification tokens, and a strict separation between `delivery_ready` and actual delivery.
