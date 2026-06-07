# MongoDB MCP Evidence Demo

This demo proves the Phase 03 reviewer/developer path: a safe fixture transcript becomes redacted `memory_chunks` and pending `agent_proposals` that can be inspected through MongoDB MCP-compatible collections.

MCP is not exposed to elderly owners. Owners should only see simple suggestion cards in the product later; MCP is a developer and reviewer evidence tool for inspecting database state, queries, indexes, and audit behavior.

## What This First Slice Shows

- A non-sensitive fixture can produce owner-scoped memory evidence.
- The same fixture can produce pending setup proposals for assets, contacts, and routines.
- Raw transcript text is not persisted.
- Formal setup records are not written in this first slice.
- Vector Search is reported as `not_configured` until the later Phase 03 plan adds retrieval support.

## Local Commands

From the repository root:

```powershell
cd backend
python ..\demos\mongodb-mcp\scripts\seed_mcp_evidence.py --format text --user-id owner_demo
```

Expected dry-run output includes:

```text
mode: dry-run
userId: owner_demo
memory_chunks: planned=3
agent_proposals: planned=3
vector_search: not_configured
```

To write evidence to MongoDB, configure `MONGODB_URI` and `MONGODB_DB`, then add `--apply`:

```powershell
cd backend
python ..\demos\mongodb-mcp\scripts\seed_mcp_evidence.py --format json --user-id owner_demo --apply
```

## Fixture

`fixtures/transcript_house_birthday.json` uses placeholders:

- `sibling`
- `child`
- `house documents`

It avoids real addresses, account numbers, passwords, passphrases, private message bodies, and exact document locations.

## MCP Reviewer Role

MongoDB MCP can help a reviewer inspect the collections after seeding:

- `memory_chunks` should contain redacted summaries and metadata.
- `agent_proposals` should contain pending review drafts.
- `contacts`, `assets`, and `routines` should not be written by this first slice.

MCP credentials should be least-privilege demo credentials. Do not export MCP logs or query output that includes real owner data, connection strings, or secrets.

## Owner Review Model

Elderly owners should see simple cards, not MongoDB MCP. A future UI card can ask the owner to confirm / modify / ignore each suggestion:

- `confirm` accepts the proposal as-is and lets the backend validate before writing formal setup.
- `modify` edits key fields, then submits an `edit_confirm` action for backend validation and setup write.
- `ignore` dismisses the suggestion and never writes formal setup.

This backend slice implements the confirm / modify / ignore semantics for those cards. Duplicate detection returns warnings, but it does not auto-merge or overwrite an existing setup item without owner confirmation.

## Phase 03 Decision Mapping

- D-01/D-04: The seed path creates MongoDB-visible evidence beyond the readiness report.
- D-02/D-03: The fixture is non-sensitive and raw transcript text is not persisted.
- D-05/D-06/D-07: One fixture creates memory and proposals for asset, contact, and routine setup.
- D-10/D-16/D-17: Evidence is owner-scoped with `userId`, `source`, and `visibility`; owners do not use MCP.
- D-20/D-21/D-23: This directory contains the runbook, fixture, and seed script for reviewer evidence.
