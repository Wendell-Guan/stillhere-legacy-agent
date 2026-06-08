from __future__ import annotations

import hashlib
from typing import Any


ZERO_TOLERANCE_EVENT_NAMES = {
    "raw_transcript_persistence_detected",
    "setup_write_without_confirm_detected",
    "cross_owner_success_count",
    "audio_without_consent_detected",
}

ALLOWED_METADATA_FIELDS = {
    "annotationCount",
    "audioDurationMs",
    "cleanupErrorCount",
    "journalEntryId",
    "latencyMs",
    "lifecycleState",
    "model",
    "ownerIdHash",
    "processingId",
    "promptVersion",
    "proposalCount",
    "provider",
    "rawTranscriptStored",
    "retryCount",
    "status",
    "tokenCount",
    "validationCategories",
}

BLOCKED_METADATA_FIELDS = {
    "actionMessage",
    "audioObjectPath",
    "contact",
    "displayLabel",
    "draft",
    "gcsUri",
    "objectPath",
    "paragraphs",
    "pendingAudio",
    "polishedDraft",
    "prompt",
    "rawTranscript",
    "recipient",
    "secret",
    "setupPayload",
    "sourceExcerpt",
    "tempArtifactId",
    "transcript",
}


def owner_hash(owner_id: str) -> str:
    digest = hashlib.sha256(owner_id.encode("utf-8")).hexdigest()
    return f"sha256:{digest[:16]}"


def journal_event_metadata(event_name: str, **fields: Any) -> dict[str, Any]:
    metadata: dict[str, Any] = {"eventName": event_name}
    for key, value in fields.items():
        if key in BLOCKED_METADATA_FIELDS or key not in ALLOWED_METADATA_FIELDS:
            continue
        if _contains_blocked_text(value):
            continue
        metadata[key] = value
    metadata.setdefault("rawTranscriptStored", False)
    return metadata


def raw_transcript_persistence_detected(candidate: Any, transient_transcript: str) -> bool:
    normalized = " ".join(transient_transcript.lower().split())
    if len(normalized) <= 24:
        return False
    serialized = " ".join(str(candidate).lower().split())
    return normalized in serialized


def _contains_blocked_text(value: Any) -> bool:
    serialized = str(value).lower()
    return any(
        marker in serialized
        for marker in (
            "raw_transcript_canary",
            "password",
            "secret phrase",
            "gcs://",
            "owners/",
        )
    )
