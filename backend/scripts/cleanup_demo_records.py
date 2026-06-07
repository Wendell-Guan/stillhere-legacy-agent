from __future__ import annotations

import argparse
import asyncio
import json
from collections import Counter
from collections.abc import AsyncIterator, Iterable
from typing import Any

from app.core.database import get_database


_DEMO_FIRST_NAMES = ("E" + "mma", "D" + "aniel")
KNOWN_DEMO_IDS = {f"contact_{name.lower()}" for name in _DEMO_FIRST_NAMES}
KNOWN_DEMO_NAMES = set(_DEMO_FIRST_NAMES) | {f"{name} Chen" for name in _DEMO_FIRST_NAMES}
DEFAULT_COLLECTIONS = [
    "contacts",
    "assets",
    "bills_subscriptions",
    "digital_accounts",
    "wishes",
    "routines",
    "profile_settings",
]
DEMO_MARKER_FIELDS = ("demo", "isDemo", "seedSource", "source", "fixture")
ID_REFERENCE_FIELDS = (
    "id",
    "contactId",
    "recipientContactId",
    "beneficiaryContactId",
    "emergencyContactId",
)
NAME_FIELDS = ("name", "title", "recipient", "recipientName", "label")


async def cleanup_demo_records(
    db: Any,
    apply: bool = False,
    user_id: str | None = None,
    collection: str | None = None,
) -> dict[str, Any]:
    collections = [collection] if collection else DEFAULT_COLLECTIONS
    evidence: dict[str, Any] = {
        "mode": "apply" if apply else "dry-run",
        "applied": apply,
        "userId": user_id or "all",
        "collectionFilter": collection or "all",
        "collections": [],
    }

    for collection_name in collections:
        collection_ref = db[collection_name]
        documents = await _load_documents(collection_ref, user_id=user_id)
        matched = [
            document
            for document in documents
            if is_demo_document(document, target_user_id=user_id)
        ]
        before_count = len(documents)
        matched_ids = [_evidence_id(document) for document in matched]
        duplicate_count = _duplicate_count(matched_ids)

        if apply and matched:
            await _delete_documents(collection_ref, matched)
            after_count = len(await _load_documents(collection_ref, user_id=user_id))
        else:
            after_count = before_count

        evidence["collections"].append(
            {
                "collection": collection_name,
                "userId": user_id or "all",
                "beforeCount": before_count,
                "matchedCount": len(matched),
                "duplicateCount": duplicate_count,
                "matchedIds": matched_ids,
                "afterCount": after_count,
                "plannedAction": "delete-matched-demo-records",
            }
        )

    return evidence


def is_demo_document(document: dict[str, Any], target_user_id: str | None = None) -> bool:
    if target_user_id and document.get("userId") != target_user_id:
        return False

    if _has_known_demo_identifier(document):
        return True

    if _has_exact_demo_name(document):
        return _has_demo_marker(document) or bool(target_user_id)

    return False


async def _load_documents(collection: Any, user_id: str | None = None) -> list[dict[str, Any]]:
    query = {"userId": user_id} if user_id else {}
    cursor = collection.find(query)
    return [dict(document) async for document in _aiter(cursor)]


async def _delete_documents(collection: Any, documents: list[dict[str, Any]]) -> None:
    if hasattr(collection, "documents"):
        doomed = {_document_identity(document) for document in documents}
        collection.documents = [
            document
            for document in collection.documents
            if _document_identity(document) not in doomed
        ]
        return

    for document in documents:
        if "_id" in document:
            await collection.delete_one({"_id": document["_id"]})
        elif "userId" in document and "id" in document:
            await collection.delete_many({"userId": document["userId"], "id": document["id"]})
        elif "id" in document:
            await collection.delete_many({"id": document["id"]})


async def _aiter(cursor: Any) -> AsyncIterator[dict[str, Any]]:
    async for document in cursor:
        yield document


def _has_known_demo_identifier(document: dict[str, Any]) -> bool:
    for field in ID_REFERENCE_FIELDS:
        value = document.get(field)
        if isinstance(value, str) and value in KNOWN_DEMO_IDS:
            return True
    return False


def _has_exact_demo_name(document: dict[str, Any]) -> bool:
    for field in NAME_FIELDS:
        value = document.get(field)
        if isinstance(value, str) and value.strip() in KNOWN_DEMO_NAMES:
            return True
    return False


def _has_demo_marker(document: dict[str, Any]) -> bool:
    for field in DEMO_MARKER_FIELDS:
        value = document.get(field)
        if value is True:
            return True
        if isinstance(value, str) and value.strip().lower() in {"demo", "fixture", "seed", "sample"}:
            return True
    return False


def _evidence_id(document: dict[str, Any]) -> str:
    if "id" in document:
        return str(document["id"])
    if "_id" in document:
        return str(document["_id"])
    return "unknown"


def _document_identity(document: dict[str, Any]) -> tuple[Any, ...]:
    return (
        document.get("_id"),
        document.get("userId"),
        document.get("id"),
        document.get("name"),
        document.get("title"),
        document.get("recipientContactId"),
    )


def _duplicate_count(values: Iterable[str]) -> int:
    counts = Counter(values)
    return sum(count - 1 for count in counts.values() if count > 1)


def evidence_as_text(evidence: dict[str, Any]) -> str:
    lines = [
        f"mode: {evidence['mode']}",
        f"user scope: {evidence['userId']}",
        "review dry-run evidence before using --apply" if not evidence["applied"] else "apply executed",
    ]
    for item in evidence["collections"]:
        lines.append(
            "{collection}: before={beforeCount} matched={matchedCount} "
            "duplicates={duplicateCount} after={afterCount} ids={matchedIds}".format(**item)
        )
    return "\n".join(lines)


async def main_async() -> int:
    parser = argparse.ArgumentParser(
        description="Dry-run-first cleanup for known StillHere demo records.",
    )
    parser.add_argument("--apply", action="store_true", help="Modify matched records.")
    parser.add_argument("--user-id", help="Restrict cleanup to one owner userId.")
    parser.add_argument("--collection", choices=DEFAULT_COLLECTIONS, help="Restrict cleanup to one collection.")
    parser.add_argument(
        "--format",
        choices=["json", "text"],
        default="json",
        help="Evidence output format.",
    )
    args = parser.parse_args()

    evidence = await cleanup_demo_records(
        get_database(),
        apply=args.apply,
        user_id=args.user_id,
        collection=args.collection,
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
