from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path
import sys
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[3]
BACKEND_ROOT = REPO_ROOT / "backend"
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings
from app.core.database import get_database
from app.services.agent_extraction import deterministic_fixture_extraction
from app.services.agent_memory import persist_memory_chunks
from app.services.agent_proposals import persist_agent_proposals


DEFAULT_FIXTURE = REPO_ROOT / "demos" / "mongodb-mcp" / "fixtures" / "transcript_house_birthday.json"


def load_fixture(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


async def seed_evidence(
    *,
    user_id: str,
    fixture_path: Path,
    apply: bool = False,
) -> dict[str, Any]:
    fixture = load_fixture(fixture_path)
    extraction = deterministic_fixture_extraction(fixture)
    settings = get_settings()
    evidence: dict[str, Any] = {
        "mode": "apply" if apply else "dry-run",
        "applied": apply,
        "userId": user_id,
        "fixtureId": fixture.get("id", fixture_path.stem),
        "redactionPolicyVersion": extraction.redactionPolicyVersion,
        "promptVersion": extraction.promptVersion,
        "schemaVersion": extraction.schemaVersion,
        "vector_search": "not_configured",
        "memory_chunks": {
            "plannedCount": len(extraction.memories),
            "ids": [],
            "kinds": [memory.kind for memory in extraction.memories],
        },
        "agent_proposals": {
            "plannedCount": len(extraction.proposals),
            "ids": [],
            "proposalTypes": [proposal.proposalType for proposal in extraction.proposals],
            "status": "pending",
        },
        "notes": [
            "Dry-run evidence is safe to inspect before --apply.",
            "Raw transcript text is not persisted.",
            "Formal setup records are not written by this script.",
        ],
    }

    if not apply:
        return evidence

    get_database()
    memory_records = await persist_memory_chunks(
        user_id,
        extraction,
        source="mcp_seed",
        visibility="reviewer_demo",
    )
    proposal_records = await persist_agent_proposals(
        user_id,
        extraction,
        source="mcp_seed",
        visibility="reviewer_demo",
    )
    evidence["memory_chunks"]["ids"] = [record.id for record in memory_records]
    evidence["agent_proposals"]["ids"] = [record.id for record in proposal_records]
    evidence["mongodb"] = {
        "database": settings.mongodb_db,
        "collections": ["memory_chunks", "agent_proposals"],
    }
    return evidence


def evidence_as_text(evidence: dict[str, Any]) -> str:
    lines = [
        f"mode: {evidence['mode']}",
        f"userId: {evidence['userId']}",
        f"fixture: {evidence['fixtureId']}",
        f"redaction_policy: {evidence['redactionPolicyVersion']}",
        f"memory_chunks: planned={evidence['memory_chunks']['plannedCount']} ids={evidence['memory_chunks']['ids']}",
        f"agent_proposals: planned={evidence['agent_proposals']['plannedCount']} ids={evidence['agent_proposals']['ids']}",
        f"proposal_status: {evidence['agent_proposals']['status']}",
        f"vector_search: {evidence['vector_search']}",
        "raw transcript is not persisted",
    ]
    if not evidence["applied"]:
        lines.append("review dry-run evidence before using --apply")
    return "\n".join(lines)


async def main_async() -> int:
    parser = argparse.ArgumentParser(
        description="Dry-run-first MongoDB MCP evidence seeding for StillHere Phase 03.",
    )
    parser.add_argument("--user-id", default="owner_demo", help="Owner userId for scoped evidence.")
    parser.add_argument("--apply", action="store_true", help="Write evidence to MongoDB.")
    parser.add_argument(
        "--format",
        choices=["json", "text"],
        default="json",
        help="Evidence output format.",
    )
    parser.add_argument(
        "--fixture",
        type=Path,
        default=DEFAULT_FIXTURE,
        help="Fixture JSON path.",
    )
    args = parser.parse_args()

    evidence = await seed_evidence(
        user_id=args.user_id,
        fixture_path=args.fixture,
        apply=args.apply,
    )
    if args.format == "json":
        print(json.dumps(evidence, indent=2, sort_keys=True))
    else:
        print(evidence_as_text(evidence))
    return 0


def main() -> int:
    return asyncio.run(main_async())


if __name__ == "__main__":
    raise SystemExit(main())
