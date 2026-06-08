# Phase 03 Plan 03: User Setup Required

**Generated:** 2026-06-07
**Phase:** 03-mongodb-mcp-agent-memory-and-audit-evidence-chain
**Status:** Incomplete

Complete these items for real Atlas Vector Search and MongoDB MCP reviewer evidence. Local deterministic tests and dry-run scripts pass without these values.

## Environment Variables

| Status | Variable | Source | Add to |
|--------|----------|--------|--------|
| [ ] | `MONGODB_URI` | MongoDB Atlas connection string scoped to the StillHere demo database | `.env` or Cloud Run secret binding |
| [ ] | `MONGODB_DB` | MongoDB database name, default `stillhere` | `.env` or Cloud Run env |
| [ ] | `GEMINI_API_KEY` | Google AI Studio or Google Cloud project credentials | `.env` or Secret Manager |
| [ ] | `STILLHERE_VECTOR_SEARCH_INDEX` | MongoDB Atlas Vector Search index name, default `stillhere_memory_vector_v1` | `.env` or Cloud Run env |

## Dashboard Configuration

- [ ] **Create least-privilege MongoDB Atlas demo credentials**
  - Location: MongoDB Atlas project access manager
  - Details: Credentials should inspect or seed `memory_chunks`, `agent_proposals`, and `audit_logs` evidence. They should not be the normal path for formal setup writes to `contacts`, `assets`, or `routines`.

- [ ] **Create Atlas Vector Search index**
  - Location: MongoDB Atlas search indexes
  - Collection: `memory_chunks`
  - Index name: `stillhere_memory_vector_v1` unless overridden by `STILLHERE_VECTOR_SEARCH_INDEX`
  - Notes: Include owner-scoped filter fields such as `userId` where supported.

- [ ] **Configure MongoDB MCP Server for reviewer evidence**
  - Location: Local MCP client or reviewer environment
  - Details: Use least-privilege demo credentials. Treat MCP logs, exports, screenshots, and query output as sensitive local artifacts.

## Local Development

- Use deterministic fallback when Atlas Vector Search or Gemini credentials are absent.
- Run the scripts from `backend/` so imports resolve against the FastAPI app package.
- Do not commit `.env`, connection strings, provider keys, or MCP exports.

## Verification

After completing setup:

```powershell
cd backend
python ..\demos\mongodb-mcp\scripts\seed_mcp_evidence.py --format text --user-id owner_demo --apply
python ..\demos\mongodb-mcp\scripts\query_evidence.py --format text --user-id owner_demo
python -m pytest tests/test_agent_memory_vector.py
```

Expected results:

- Seed output writes redacted `memory_chunks` and pending `agent_proposals`.
- Query output shows collection counts for `owner_demo`.
- Vector retrieval reports `ran` when Atlas Vector Search is configured, or explicit `fallback`/`skipped` when it is not.

---

**Once all items complete:** Mark status as "Complete" at top of file.
