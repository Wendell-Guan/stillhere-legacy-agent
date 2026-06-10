from __future__ import annotations

from collections.abc import AsyncIterator
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi import HTTPException, status
from pydantic import ValidationError

from app.core.config import get_settings
from app.core.database import get_database
from app.models.stillhere import (
    AgentProposalRecord,
    Asset,
    Contact,
    EvidenceSource,
    EvidenceVisibility,
    ProposalPayload,
    ProposalReviewRequest,
    ProposalReviewResponse,
    ProposalStatus,
    ProposalType,
    Routine,
    TranscriptExtraction,
)
from app.services.actors import ActorContext
from app.services.audit import record_audit_event


ACTIONABLE_PROPOSAL_STATUSES = {"pending", "validation_failed"}
SAFE_VALIDATION_REASON = "Proposal payload failed backend validation."


async def persist_agent_proposals(
    user_id: str,
    extraction: TranscriptExtraction | list[AgentProposalDraft],
    source: EvidenceSource = "demo_fixture",
    visibility: EvidenceVisibility = "owner_private",
    source_record_id: str | None = None,
    source_annotation_ids: list[str | None] | None = None,
) -> list[AgentProposalRecord]:
    db = get_database()
    settings = get_settings()
    now = datetime.now(timezone.utc)
    records: list[AgentProposalRecord] = []

    drafts = extraction.proposals if isinstance(extraction, TranscriptExtraction) else extraction
    source_annotation_ids = source_annotation_ids or []

    for index, draft in enumerate(drafts):
        source_annotation_id = source_annotation_ids[index] if index < len(source_annotation_ids) else None
        record = AgentProposalRecord(
            id=f"proposal_{uuid4().hex}",
            userId=user_id,
            source=source,
            visibility=visibility,
            proposalType=draft.proposalType,
            title=draft.title,
            reviewPayload=draft.reviewPayload,
            confidence=draft.confidence,
            resolution=draft.resolution,
            matchedRecordId=draft.matchedRecordId,
            candidateIds=list(draft.candidateIds),
            similarityHints=list(draft.similarityHints),
            redactionNotes=list(draft.redactionNotes),
            status="pending",
            redactionPolicyVersion=settings.stillhere_redaction_policy_version,
            createdAt=now,
            updatedAt=now,
            sourceRecordId=source_record_id,
            sourceAnnotationId=source_annotation_id,
        )
        # Store native datetimes (BSON dates), not ISO strings. mode="json" would
        # persist createdAt/updatedAt as "...Z" strings, which read back tz-aware and
        # mix badly with naive BSON-date rows in sorts/queries (see journal_store).
        await db["agent_proposals"].insert_one(record.model_dump())
        records.append(record)

    return records


async def list_pending_proposals(user_id: str) -> list[AgentProposalRecord]:
    db = get_database()
    cursor = db["agent_proposals"].find(
        {"userId": user_id, "status": {"$in": list(ACTIONABLE_PROPOSAL_STATUSES)}}
    )
    return [
        AgentProposalRecord.model_validate(document)
        async for document in _aiter(cursor)
    ]


async def review_agent_proposal(
    *,
    actor: ActorContext,
    proposal_id: str,
    request: ProposalReviewRequest,
    request_id: str | None = None,
) -> ProposalReviewResponse:
    user_id = actor.owner_user_id
    db = get_database()
    proposal_doc = await db["agent_proposals"].find_one({"userId": user_id, "id": proposal_id})
    if proposal_doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Proposal not found")

    proposal = AgentProposalRecord.model_validate(proposal_doc)
    if request.action == "ignore":
        updated = await _set_proposal_status(proposal, "ignored")
        await _sync_journal_annotation_from_review(
            user_id=user_id,
            proposal=updated,
            setup_record_id=None,
            target_route=None,
        )
        await _record_review_audit(
            actor=actor,
            action="agent.proposal.ignored",
            request_id=request_id,
            proposal=updated,
            result="success",
        )
        return ProposalReviewResponse(
            ok=True,
            userId=user_id,
            proposalId=proposal_id,
            status="ignored",
            proposal=updated,
        )

    review_payload = proposal.reviewPayload if request.action == "confirm" else request.editedPayload
    if review_payload is None:
        return await _validation_failed_response(
            actor=actor,
            proposal=proposal,
            request_id=request_id,
            reason="edited payload is required",
        )

    try:
        collection_name, setup_item = _validated_setup_item(proposal.proposalType, review_payload)
    except (ValueError, ValidationError) as exc:
        return await _validation_failed_response(
            actor=actor,
            proposal=proposal,
            request_id=request_id,
            reason=str(exc),
        )

    warnings = await _duplicate_warnings(
        user_id=user_id,
        proposal_id=proposal_id,
        proposal_type=proposal.proposalType,
        setup_item=setup_item,
    )
    now = datetime.now(timezone.utc)
    document = setup_item.model_dump()
    document["userId"] = user_id
    document["updatedAt"] = now
    await db[collection_name].update_one(
        {"userId": user_id, "id": setup_item.id},
        {
            "$set": document,
            "$setOnInsert": {"createdAt": now},
        },
        upsert=True,
    )

    new_status: ProposalStatus = "confirmed" if request.action == "confirm" else "edit_confirmed"
    updated = await _set_proposal_status(
        proposal,
        new_status,
        {
            "setupCollection": collection_name,
            "setupRecordId": setup_item.id,
            "warnings": warnings,
        },
    )
    await _sync_journal_annotation_from_review(
        user_id=user_id,
        proposal=updated,
        setup_record_id=setup_item.id,
        target_route=_target_route_for_type(proposal.proposalType),
    )
    await _record_review_audit(
        actor=actor,
        action=f"agent.proposal.{new_status}",
        request_id=request_id,
        proposal=updated,
        result="success",
        setup_collection=collection_name,
        setup_record_id=setup_item.id,
        warning_count=len(warnings),
    )
    await _record_review_audit(
        actor=actor,
        action="agent.proposal.setup_written",
        request_id=request_id,
        proposal=updated,
        result="success",
        setup_collection=collection_name,
        setup_record_id=setup_item.id,
        warning_count=len(warnings),
    )
    return ProposalReviewResponse(
        ok=True,
        userId=user_id,
        proposalId=proposal_id,
        status=new_status,
        warnings=warnings,
        setupCollection=collection_name,
        setupRecordId=setup_item.id,
        proposal=updated,
    )


async def _validation_failed_response(
    *,
    actor: ActorContext,
    proposal: AgentProposalRecord,
    request_id: str | None,
    reason: str,
) -> ProposalReviewResponse:
    _ = reason
    updated = await _set_proposal_status(
        proposal,
        "validation_failed",
        {"validationReason": SAFE_VALIDATION_REASON},
    )
    await _sync_journal_annotation_from_review(
        user_id=actor.owner_user_id,
        proposal=updated,
        setup_record_id=None,
        target_route=None,
    )
    await _record_review_audit(
        actor=actor,
        action="agent.proposal.validation_failed",
        request_id=request_id,
        proposal=updated,
        result="validation_failed",
        reason=SAFE_VALIDATION_REASON,
    )
    return ProposalReviewResponse(
        ok=False,
        userId=actor.owner_user_id,
        proposalId=proposal.id,
        status="validation_failed",
        warnings=[SAFE_VALIDATION_REASON],
        proposal=updated,
    )


async def _set_proposal_status(
    proposal: AgentProposalRecord,
    new_status: ProposalStatus,
    extra_fields: dict[str, Any] | None = None,
) -> AgentProposalRecord:
    db = get_database()
    now = datetime.now(timezone.utc)
    update_doc: dict[str, Any] = {"status": new_status, "updatedAt": now}
    if extra_fields:
        update_doc.update(extra_fields)
    update_operation: dict[str, Any] = {"$set": update_doc}
    if new_status != "validation_failed":
        update_operation["$unset"] = {"validationReason": ""}
    await db["agent_proposals"].update_one(
        {"userId": proposal.userId, "id": proposal.id},
        update_operation,
    )
    payload = proposal.model_dump(mode="json")
    payload.update(update_doc)
    if new_status != "validation_failed":
        payload.pop("validationReason", None)
    return AgentProposalRecord.model_validate(payload)


def _validated_setup_item(
    proposal_type: ProposalType,
    review_payload: ProposalPayload,
) -> tuple[str, Contact | Asset | Routine]:
    if proposal_type == "contact":
        if review_payload.contact is None:
            raise ValueError("contact payload is required")
        return "contacts", Contact.model_validate(review_payload.contact)
    if proposal_type == "asset":
        if review_payload.asset is None:
            raise ValueError("asset payload is required")
        return "assets", Asset.model_validate(review_payload.asset)
    if review_payload.routine is None:
        raise ValueError("routine payload is required")
    return "routines", Routine.model_validate(review_payload.routine)


async def _duplicate_warnings(
    *,
    user_id: str,
    proposal_id: str,
    proposal_type: ProposalType,
    setup_item: Contact | Asset | Routine,
) -> list[str]:
    db = get_database()
    warnings: list[str] = []
    item_key = _duplicate_key(setup_item)
    if not item_key:
        return warnings

    collection_name = _collection_for_type(proposal_type)
    formal_cursor = db[collection_name].find({"userId": user_id})
    for document in [doc async for doc in _aiter(formal_cursor)]:
        candidate = _model_for_type(proposal_type).model_validate(document)
        if document.get("id") != setup_item.id and _duplicate_key(candidate) == item_key:
            warnings.append(f"Similar {proposal_type} setup already exists.")
            break

    proposal_cursor = db["agent_proposals"].find({"userId": user_id, "proposalType": proposal_type})
    for document in [doc async for doc in _aiter(proposal_cursor)]:
        if document.get("id") == proposal_id:
            continue
        try:
            candidate_record = AgentProposalRecord.model_validate(document)
            _, candidate_item = _validated_setup_item(
                candidate_record.proposalType,
                candidate_record.reviewPayload,
            )
        except (ValueError, ValidationError):
            continue
        if _duplicate_key(candidate_item) == item_key:
            warnings.append(f"Similar pending {proposal_type} proposal exists.")
            break

    return warnings


def _collection_for_type(proposal_type: ProposalType) -> str:
    return {"contact": "contacts", "asset": "assets", "routine": "routines"}[proposal_type]


def _target_route_for_type(proposal_type: ProposalType) -> str:
    return {
        "asset": "/profile/plan/assets",
        "contact": "/profile/plan/people",
        "routine": "/profile/plan/routines",
    }[proposal_type]


def _model_for_type(proposal_type: ProposalType) -> type[Contact] | type[Asset] | type[Routine]:
    return {"contact": Contact, "asset": Asset, "routine": Routine}[proposal_type]


def _duplicate_key(item: Contact | Asset | Routine) -> str:
    if isinstance(item, Contact):
        return _normalize_key(item.name)
    if isinstance(item, Asset):
        return _normalize_key(item.title)
    return _normalize_key(f"{item.title}|{item.recipient}|{item.dateRule}")


def _normalize_key(value: str) -> str:
    return " ".join(value.lower().split())


async def _record_review_audit(
    *,
    actor: ActorContext,
    action: str,
    request_id: str | None,
    proposal: AgentProposalRecord,
    result: str,
    setup_collection: str | None = None,
    setup_record_id: str | None = None,
    warning_count: int = 0,
    reason: str | None = None,
) -> None:
    await record_audit_event(
        actor=actor,
        action=action,
        route="/api/agent/proposals/{proposal_id}/review",
        result=result,
        request_id=request_id,
        reason=reason,
        payload={
            "proposalId": proposal.id,
            "proposalType": proposal.proposalType,
            "status": proposal.status,
            "setupCollection": setup_collection,
            "setupRecordId": setup_record_id,
            "warningCount": warning_count,
        },
    )


async def _sync_journal_annotation_from_review(
    *,
    user_id: str,
    proposal: AgentProposalRecord,
    setup_record_id: str | None,
    target_route: str | None,
) -> None:
    if not proposal.sourceRecordId or not proposal.sourceAnnotationId:
        return
    from app.services import journal_store

    await journal_store.update_annotation_from_proposal_review(
        user_id,
        proposal.sourceRecordId,
        proposal.sourceAnnotationId,
        proposal.id,
        proposal.status,
        setup_record_id,
        target_route,
    )


async def _aiter(cursor: Any) -> AsyncIterator[dict[str, Any]]:
    async for document in cursor:
        yield dict(document)
