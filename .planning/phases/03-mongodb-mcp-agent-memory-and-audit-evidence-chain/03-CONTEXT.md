# Phase 03: MongoDB MCP Agent Memory and Audit Evidence Chain - Context

**Gathered:** 2026-06-07T17:55:04-04:00
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 03 delivers a reviewer-visible and developer-runnable MongoDB MCP integration path for StillHere's agent memory and proposal workflow. The phase should prove that an onboarding or journal transcript fixture can drive redacted agent memory, pending setup proposals, Vector Search retrieval, simple owner review semantics, backend validation, formal setup writes, and audit state evidence.

This phase is not an end-user MCP workflow. Elderly owners should never need to understand or operate MCP, MongoDB, or backend review steps. The owner-facing product concept is simple confirmation cards: confirm, modify, or ignore StillHere suggestions. MCP is agent-facing, developer-facing, and reviewer-facing evidence.

This phase is also not the full voice, delivery, encryption, or production AI safety phase. It should preserve the safety boundary that raw secrets and private payloads do not enter memory/vector/proposal records.

</domain>

<decisions>
## Implementation Decisions

### MongoDB MCP Integration Direction

- **D-01:** Use an A+B+C combination: `memory_chunks` plus Vector Search, `agent_proposals` for pending suggestions, and an MCP reviewer/developer runbook. Audit logs are supporting evidence only, not the main MCP integration.
- **D-02:** The core demo input is an onboarding or journal transcript fixture. It should resemble a StillHere user describing legacy setup needs in natural language.
- **D-03:** Do not persist the raw transcript long-term. The fixture may live in repo demo materials, but MongoDB should persist only redacted outputs.
- **D-04:** The demo should be deeper than backend-only writes. MCP should participate in generating or writing the redacted memory/proposal evidence path, while backend APIs remain responsible for final validation and formal setup writes.

### Agent Memory And Proposal Model

- **D-05:** `memory_chunks` store both redacted semantic summaries and structured metadata. They must not store raw transcript text, passphrases, passwords, concrete secrets, or sensitive private payloads.
- **D-06:** `agent_proposals` cover assets, contacts, and routines. Wishes/messages are deferred because message bodies are more likely to contain private content.
- **D-07:** One transcript can generate multiple long-term `memory_chunks` and multiple pending `agent_proposals`. They are related but not one-to-one.
- **D-08:** Vector Search should demonstrate two capabilities: retrieve related `memory_chunks` to assist future suggestions, and retrieve similar `agent_proposals` to avoid duplicate suggestions or warn that an item may already be organized.
- **D-09:** Audit/history records should not be vectorized. Audit is for state traceability, not semantic memory.

### Owner Review And Backend Gate

- **D-10:** Elderly owners review suggestions through simple confirmation cards with confirm, modify, and ignore actions. MCP is not exposed as a user workflow.
- **D-11:** The modify flow should allow editing key proposal fields and then confirming. The backend validates and writes the modified payload to the formal setup collection.
- **D-12:** Formal setup writes must go through backend validation. Phase 03 validation must at minimum enforce `userId` ownership and schema correctness.
- **D-13:** Full sensitive-content detection is not required in the final write endpoint for Phase 03. The primary sensitive-content boundary is the MCP/redaction generation layer plus test fixtures.
- **D-14:** Tests must prove redacted outputs do not contain the raw transcript, passphrase-like values, password-like values, or secret fields.
- **D-15:** Similar proposal and existing setup detection should warn about likely duplicates, but should not auto-merge. The owner can still confirm an overwrite/update or create a new record.

### Scoping, Visibility, And Audit Evidence

- **D-16:** All MCP-generated and backend-generated evidence records should include `userId`, `source`, and `visibility`.
- **D-17:** `userId` enforces owner isolation; `source` distinguishes transcript fixture, MCP agent, backend validation, and reviewer demo steps; `visibility` distinguishes `owner_only`, `reviewer_demo`, and `system_internal`.
- **D-18:** Audit records should capture state transitions and safety results only: proposal created, shown to user, confirmed/modified/ignored, backend validation passed/failed, and setup written.
- **D-19:** Audit records must not store raw transcript text, secrets, passphrases, passwords, or private legacy payloads.

### Demo Evidence Shape

- **D-20:** Phase 03 should deliver a runbook, seed fixture, API/test output, and MongoDB query examples.
- **D-21:** The runbook should be readable by both developers and hackathon reviewers. Commands should be runnable, and the narrative should make the MongoDB MCP, Vector Search, memory, proposal, and backend validation workflow legible.
- **D-22:** Test coverage should focus on the end-to-end backend workflow, redaction assertions, and Vector Search fallback or skip behavior.
- **D-23:** MCP/MongoDB evidence should live in a top-level `demos/mongodb-mcp/` area for fixtures, scripts, runbook, and query examples.
- **D-24:** Do not add a Phase 03 frontend demo page. The planned owner experience is simple confirmation cards, but UI implementation belongs in a later UI-oriented phase unless needed by a future plan.

### the agent's Discretion

- Planners may choose exact field names and endpoint names if they preserve the boundaries above.
- Planners may choose whether the MCP demo is a script, command sequence, or documented MCP client flow, as long as it is runnable and reviewer-legible.
- Planners may choose a Vector Search fallback strategy for local environments without Atlas Vector Search, but the runbook must explicitly explain whether the Vector Search step ran, was skipped, or used a fallback.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Planning And Requirements

- `.planning/ROADMAP.md` - Phase 03 goal, success criteria, and plan labels for the MongoDB MCP Agent Memory and Audit Evidence Chain.
- `.planning/PROJECT.md` - Product goal, safety posture, Google Cloud-centered architecture, and key project decisions.
- `.planning/REQUIREMENTS.md` - Mapped v1 requirements for MongoDB storage, audit events, AI suggestions, Vector Search memory, and sensitive-payload boundaries.

### Existing Backend Integration Points

- `backend/app/api/routes.py` - Current FastAPI routes, including `/api/agent/readiness-report`, check-in writes, snapshot writes, and owner-scoped dependencies.
- `backend/app/core/database.py` - PyMongo Async client, index creation, and existing indexed collections including `agent_runs`, `audit_logs`, and `memory_chunks`.
- `backend/app/models/stillhere.py` - Current Pydantic models for contacts, assets, routines, settings, check-ins, and readiness reports.
- `backend/app/services/snapshot_store.py` - Current owner-scoped formal setup persistence for contacts, assets, bills, digital accounts, wishes, routines, and settings.
- `backend/app/services/readiness.py` - Existing agent-like readiness report logic and safety-risk text.
- `backend/app/services/current_user.py` - Firebase/user sync and `userId` scoping helper.
- `backend/README.md` - Current backend local setup and endpoint documentation.

### Existing Frontend Integration Points

- `frontend/src/lib/stillhere-data.ts` - Current frontend data contract and API calls for bootstrap, snapshot save, check-ins, and readiness reports.
- `frontend/src/components/LegacySummary.tsx` - Existing owner-facing legacy setup summary patterns that can inform future confirmation-card UI.

### External MCP References

- `https://www.mongodb.com/docs/mcp-server/overview/` - MongoDB MCP Server overview.
- `https://www.mongodb.com/docs/mcp-server/tools/` - MongoDB MCP tool capabilities for database, collection, query, aggregation, index, and Atlas operations.
- `https://www.mongodb.com/docs/mcp-server/security-best-practices/` - MongoDB MCP security guidance, including permission and read-only considerations.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets

- `backend/app/core/database.py`: Already centralizes MongoDB connection management through PyMongo Async and creates owner-scoped indexes for `agent_runs`, `audit_logs`, and `memory_chunks`.
- `backend/app/api/routes.py`: Already has authenticated-owner route patterns and an agent-like readiness report endpoint that writes to `agent_runs`.
- `backend/app/models/stillhere.py`: Provides formal setup schemas for `Contact`, `Asset`, and `Routine`, which should anchor proposal validation and confirmed writes.
- `backend/app/services/snapshot_store.py`: Provides the existing formal setup write pattern for owner-scoped collections.
- `frontend/src/lib/stillhere-data.ts`: Shows current frontend API integration and token injection pattern. Future confirmation-card UI can reuse this API style.

### Established Patterns

- Owner scoping uses `userId` on MongoDB records and authenticated FastAPI dependencies.
- Backend persistence is collection-oriented and uses Pydantic models to validate public API payloads.
- Public documents strip `_id`, `userId`, `createdAt`, and `updatedAt` before returning setup data to the frontend.
- The project already avoids Motor and uses PyMongo Async for new MongoDB work.
- Sensitive content is treated as a product trust boundary. Raw secrets must not be sent to AI, vector indexes, or logs.

### Integration Points

- Add or extend backend models for `memory_chunks`, `agent_proposals`, and audit state events.
- Add backend routes for proposal review actions: show/list pending proposals, confirm, edit-confirm, and ignore.
- Add formal setup write adapters that turn validated proposals into existing `contacts`, `assets`, and `routines` documents.
- Add top-level `demos/mongodb-mcp/` for the fixture, MCP/demo script or command runbook, MongoDB query examples, and reviewer explanation.
- Add tests that verify redacted output, owner scoping, schema validation, proposal state transitions, formal setup writes, duplicate warning behavior, and Vector Search skip/fallback behavior.

</code_context>

<specifics>
## Specific Ideas

- Example fixture shape: an onboarding or journal transcript where the owner says they want a sibling to know about house-related documents and wants a birthday routine for a child. The fixture must avoid real addresses, account numbers, passphrases, passwords, or private message bodies.
- The product experience should be framed as "StillHere helps organize suggestions; the owner only confirms, edits, or ignores."
- The demo narrative should explicitly say MongoDB MCP is not exposed to elderly owners. MCP is how the agent/developer/reviewer interacts with MongoDB-backed memory and proposal evidence.
- Audit logs should be treated as evidence that review and backend validation occurred, not as the main integration.

</specifics>

<deferred>
## Deferred Ideas

- Full runtime MCP agent with broader database permissions belongs after Phase 03, once auth, encryption, redaction, user confirmation, and safety boundaries are stable.
- Voice-first proposal confirmation can be designed later. Phase 03 uses simple confirmation cards as the owner review model.
- Frontend confirmation-card implementation is not required for Phase 03 unless a future plan explicitly scopes it.
- Complete sensitive-content detection and encryption enforcement belong to later security/backend phases. Phase 03 must still prove redacted demo outputs do not contain raw transcript text or secret-like values.
- Wishes/messages proposals are deferred because free-form message bodies are more likely to contain private content.

</deferred>

---

*Phase: 03-mongodb-mcp-agent-memory-and-audit-evidence-chain*
*Context gathered: 2026-06-07T17:55:04-04:00*
