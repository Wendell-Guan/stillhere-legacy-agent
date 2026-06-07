# Phase 03: MongoDB MCP Agent Memory and Audit Evidence Chain - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md. This log preserves the alternatives considered.

**Date:** 2026-06-07T17:55:04-04:00
**Phase:** 03-mongodb-mcp-agent-memory-and-audit-evidence-chain
**Areas discussed:** MCP / Agent Builder evidence path, Memory and audit data boundary, AI suggestion review gate, Demo evidence shape

---

## MCP / Agent Builder Evidence Path

| Option | Description | Selected |
|--------|-------------|----------|
| A+B+C combination | Use `memory_chunks` plus Vector Search, `agent_proposals`, and an MCP reviewer/developer runbook. | Yes |
| Memory-first | Focus mainly on redacted memory and Vector Search. | |
| Proposal-first | Focus mainly on MCP-generated pending setup suggestions. | |
| Reviewer console | Focus mainly on read-only reviewer evidence through MCP queries. | |
| Full runtime MCP agent | Let the runtime agent broadly read/write MongoDB through MCP. | |

**User's choice:** A+B+C combination.
**Notes:** The user corrected the initial audit-heavy framing. Audit log is only an example and supporting evidence. The deeper integration should show MongoDB MCP helping with agent memory, Vector Search, and proposal workflow.

| Decision Question | Selected Direction |
|-------------------|--------------------|
| Core demo input | Onboarding or journal transcript fixture. |
| Memory contents | Redacted semantic summary plus structured metadata. |
| Proposal types | Assets, contacts, and routines. |
| Owner-facing review | Simple confirmation cards with confirm, modify, and ignore. |
| Raw transcript handling | Do not persist raw transcript long-term; persist only redacted outputs. |

---

## Memory And Audit Data Boundary

| Option | Description | Selected |
|--------|-------------|----------|
| One transcript creates multiple memory records plus multiple proposals | Memory and proposals are related but not one-to-one. | Yes |
| Every proposal has a corresponding memory record | Strict source chain, less flexible. | |
| Memory and proposals are fully independent | Flexible but weaker evidence chain. | |

**User's choice:** One transcript can generate multiple long-term memory records and multiple pending proposals.
**Notes:** Memory is long-term non-sensitive context. Proposals are concrete reviewable actions.

| Decision Question | Selected Direction |
|-------------------|--------------------|
| Audit granularity | State transitions and safety results only. |
| Vector Search use | Retrieve related memory and similar proposals; do not vectorize audit/history. |
| Scoping fields | Every evidence record uses `userId`, `source`, and `visibility`. |

---

## AI Suggestion Review Gate

| Option | Description | Selected |
|--------|-------------|----------|
| Edit fields then confirm | Owner can modify proposal fields in the card and then confirm. | Yes |
| Edit returns proposal to pending | More rigorous but more steps. | |
| Only confirm or ignore | Simpler but weaker AI-05 evidence. | |

**User's choice:** Edit fields then confirm.
**Notes:** The user clarified that elderly owners should not operate backend or MCP. Backend validation is automatic. The user-facing experience should be simple and gentle.

| Decision Question | Selected Direction |
|-------------------|--------------------|
| Backend final write gate | Validate `userId` ownership and schema correctness. |
| Sensitive-content boundary | MCP/redaction generation layer plus test fixtures. |
| Duplicate handling | Warn about possible duplicates, but let the user decide; do not auto-merge. |

---

## Demo Evidence Shape

| Option | Description | Selected |
|--------|-------------|----------|
| Runbook plus seed fixture plus API/test output plus MongoDB query examples | Runnable and reviewer-legible evidence package. | Yes |
| Only automated tests and README | Simpler, but weaker hackathon evidence. | |
| Add a frontend demo page | More visible, but outside Phase 03 `UI hint: no`. | |

**User's choice:** Runbook plus seed fixture plus API/test output plus MongoDB query examples.
**Notes:** The runbook should be for both developers and hackathon reviewers. Evidence should live in a top-level `demos/mongodb-mcp/` directory.

| Decision Question | Selected Direction |
|-------------------|--------------------|
| Runbook audience | Developers plus hackathon reviewers. |
| Test focus | End-to-end backend workflow, redaction assertions, and Vector Search fallback or skip behavior. |
| Repo location | Top-level `demos/mongodb-mcp/`. |

---

## the agent's Discretion

- Exact field names and endpoint names may be chosen during planning if they preserve the locked boundaries.
- The MCP demo may be implemented as a script, command sequence, or documented MCP client flow if it is runnable and reviewer-legible.
- The Vector Search fallback strategy may be selected during planning, but the runbook must report whether Vector Search ran, was skipped, or used a fallback.

## Deferred Ideas

- Full runtime MCP agent with broader database permissions belongs after Phase 03 once auth, encryption, redaction, and user confirmation boundaries are stable.
- Voice-first proposal confirmation can be designed later; Phase 03 uses simple confirmation cards.
- Frontend confirmation-card implementation is deferred unless later planning explicitly scopes it.
- Wishes/messages proposals are deferred because free-form message bodies are likely to carry private content.
