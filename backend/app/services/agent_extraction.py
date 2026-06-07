from __future__ import annotations

import json
import re
from typing import Any

from app.core.config import get_settings
from app.models.stillhere import (
    AgentProposalDraft,
    Asset,
    Contact,
    MemoryDraft,
    ProposalPayload,
    Routine,
    TranscriptExtraction,
)


FORBIDDEN_TEXT_MARKERS = (
    "password",
    "passphrase",
    "secret",
    "account number",
    "private message body",
)
_CONCRETE_STREET_RE = re.compile(
    r"\b\d{2,6}\s+[A-Z][A-Za-z0-9 .'-]+\s+"
    r"(Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Boulevard|Blvd)\b"
)


def deterministic_fixture_extraction(fixture: dict[str, Any] | str) -> TranscriptExtraction:
    """Extract a safe, deterministic evidence set from the Phase 03 fixture."""
    if isinstance(fixture, str):
        transcript = fixture
        fixture_id = "inline_transcript"
    else:
        transcript = str(fixture.get("transcript", ""))
        fixture_id = str(fixture.get("id", "phase03_fixture"))

    settings = get_settings()
    extraction = TranscriptExtraction(
        memories=[
            MemoryDraft(
                kind="asset_context",
                summary="Owner wants help organizing house documents for later review.",
                metadata={"topic": "house documents", "fixtureId": fixture_id},
            ),
            MemoryDraft(
                kind="contact_context",
                summary="Owner named a sibling as the helper for reviewing setup suggestions.",
                metadata={"relationship": "sibling", "fixtureId": fixture_id},
            ),
            MemoryDraft(
                kind="routine_context",
                summary="Owner wants an annual birthday routine prepared for a child.",
                metadata={"frequency": "Annual", "fixtureId": fixture_id},
            ),
        ],
        proposals=[
            AgentProposalDraft(
                proposalType="asset",
                title="House documents",
                reviewPayload=ProposalPayload(
                    asset=Asset(
                        id="asset_house_documents",
                        type="Real Estate",
                        title="House documents",
                        address="",
                        documentsLocation="",
                        notes="Suggested from a redacted fixture. Confirm details before saving.",
                        status="Needs review",
                    )
                ),
                confidence=0.78,
                similarityHints=["house documents"],
                redactionNotes=["No address or document location persisted."],
            ),
            AgentProposalDraft(
                proposalType="contact",
                title="Sibling helper",
                reviewPayload=ProposalPayload(
                    contact=Contact(
                        id="contact_sibling_helper",
                        name="Sibling helper",
                        relationship="Sibling",
                        roles=["family_member", "emergency_contact"],
                    )
                ),
                confidence=0.74,
                similarityHints=["sibling"],
                redactionNotes=["Contact details require owner confirmation."],
            ),
            AgentProposalDraft(
                proposalType="routine",
                title="Annual birthday check-in",
                reviewPayload=ProposalPayload(
                    routine=Routine(
                        id="routine_child_birthday",
                        title="Annual birthday check-in",
                        recipient="Child",
                        frequency="Annual",
                        dateRule="Owner-confirmed birthday date",
                        channel="Voice Call",
                        actionMessage="",
                        status="Draft",
                    )
                ),
                confidence=0.81,
                similarityHints=["birthday", "child", "annual"],
                redactionNotes=["Message content intentionally omitted."],
            ),
        ],
        rejectedSensitiveFragments=["raw transcript omitted from persistence"],
        model="deterministic-fixture",
        promptVersion=settings.stillhere_ai_prompt_version,
        redactionPolicyVersion=settings.stillhere_redaction_policy_version,
        metadata={"fixtureId": fixture_id, "transcriptLength": str(len(transcript))},
    )
    assert_redacted_extraction(transcript, extraction)
    return extraction


async def extract_transcript(
    transcript: str,
    *,
    use_gemini: bool = False,
) -> TranscriptExtraction:
    if not use_gemini or not get_settings().gemini_api_key:
        return deterministic_fixture_extraction(transcript)
    return await _extract_transcript_with_gemini(transcript)


async def _extract_transcript_with_gemini(transcript: str) -> TranscriptExtraction:
    settings = get_settings()
    try:
        from google import genai
        from google.genai import types
    except ImportError as exc:
        raise RuntimeError("google-genai is not installed") from exc

    client = genai.Client(api_key=settings.gemini_api_key)
    response = client.models.generate_content(
        model=settings.stillhere_gemini_model,
        contents=(
            "Extract only redacted StillHere memory and pending owner-review proposals. "
            "Never include raw transcript text, addresses, account numbers, passwords, "
            "passphrases, private message bodies, or exact document locations.\n\n"
            f"Transcript:\n{transcript}"
        ),
        config=types.GenerateContentConfig(
            temperature=0.0,
            response_mime_type="application/json",
            response_schema=TranscriptExtraction,
        ),
    )
    extraction = TranscriptExtraction.model_validate_json(response.text or "{}")
    assert_redacted_extraction(transcript, extraction)
    return extraction


def assert_redacted_extraction(raw_transcript: str, extraction: TranscriptExtraction) -> None:
    serialized = extraction.model_dump_json().lower()
    normalized_transcript = " ".join(raw_transcript.split()).lower()
    if normalized_transcript and len(normalized_transcript) > 24:
        if normalized_transcript in " ".join(serialized.split()):
            raise ValueError("extraction contains the raw transcript")

    for marker in FORBIDDEN_TEXT_MARKERS:
        if marker in serialized:
            raise ValueError(f"extraction contains forbidden marker: {marker}")

    if _CONCRETE_STREET_RE.search(extraction.model_dump_json()):
        raise ValueError("extraction contains a concrete street address")

    forbidden_fragments = _fixture_forbidden_fragments(raw_transcript)
    for fragment in forbidden_fragments:
        if fragment.lower() in serialized:
            raise ValueError(f"extraction contains forbidden fixture fragment: {fragment}")


def _fixture_forbidden_fragments(raw_transcript: str) -> list[str]:
    try:
        payload = json.loads(raw_transcript)
    except json.JSONDecodeError:
        return []
    fragments = payload.get("forbiddenFragments", [])
    if not isinstance(fragments, list):
        return []
    return [str(fragment) for fragment in fragments if str(fragment).strip()]
