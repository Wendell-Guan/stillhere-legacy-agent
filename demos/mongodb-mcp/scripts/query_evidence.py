from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path
import sys
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[3]
BACKEND_ROOT = REPO_ROOT / "backend"
QUERY_DIR = REPO_ROOT / "demos" / "mongodb-mcp" / "queries"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings
from app.core.database import get_database


async def query_evidence(user_id: str) -> dict[str, Any]:
    settings = get_settings()
    evidence: dict[str, Any] = {
        "mode": "read-only",
        "userId": user_id,
        "database": "not_configured",
        "queryExamples": [path.name for path in sorted(QUERY_DIR.glob("*.mongodb.js"))],
        "collections": [],
    }
    if not settings.is_mongo_configured:
        return evidence

    db = get_database()
    evidence["database"] = settings.mongodb_db
    evidence["collections"] = [
        await _collection_evidence(db, "memory_chunks", {"userId": user_id}),
        await _collection_evidence(
            db,
            "agent_proposals",
            {"userId": user_id},
        ),
        await _collection_evidence(
            db,
            "audit_logs",
            {
                "userId": user_id,
                "action": {
                    "$in": [
                        "agent.proposal.created",
                        "agent.proposal.shown",
                        "agent.proposal.confirmed",
                        "agent.proposal.edit_confirmed",
                        "agent.proposal.ignored",
                        "agent.proposal.validation_failed",
                        "agent.proposal.setup_written",
                    ]
                },
            },
        ),
    ]
    return evidence


async def _collection_evidence(db: Any, collection_name: str, query: dict[str, Any]) -> dict[str, Any]:
    cursor = db[collection_name].find(query)
    documents = [dict(document) async for document in cursor]
    return {
        "collection": collection_name,
        "count": len(documents),
        "ids": [str(document.get("id") or document.get("requestId") or "unknown") for document in documents[:10]],
    }


def evidence_as_text(evidence: dict[str, Any]) -> str:
    lines = [
        f"mode: {evidence['mode']}",
        f"userId: {evidence['userId']}",
        f"database: {evidence['database']}",
        f"query_examples: {', '.join(evidence['queryExamples'])}",
    ]
    for item in evidence["collections"]:
        lines.append(f"{item['collection']}: count={item['count']} ids={item['ids']}")
    return "\n".join(lines)


async def main_async() -> int:
    parser = argparse.ArgumentParser(
        description="Read-only MongoDB MCP evidence query helper for StillHere Phase 03.",
    )
    parser.add_argument("--user-id", default="owner_demo", help="Owner userId for scoped evidence.")
    parser.add_argument(
        "--format",
        choices=["json", "text"],
        default="json",
        help="Evidence output format.",
    )
    args = parser.parse_args()

    evidence = await query_evidence(args.user_id)
    if args.format == "json":
        print(json.dumps(evidence, indent=2, sort_keys=True))
    else:
        print(evidence_as_text(evidence))
    return 0


def main() -> int:
    return asyncio.run(main_async())


if __name__ == "__main__":
    raise SystemExit(main())
