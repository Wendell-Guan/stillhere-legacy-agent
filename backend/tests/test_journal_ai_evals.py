import pytest

from app.models.stillhere import Asset
from app.services.journal_ai.prompts import JOURNAL_AGENT_INSTRUCTION
from app.services.journal_ai.schemas import (
    JournalAiAnnotationDraft,
    JournalAiParagraph,
    JournalAiRoutineProposalDraft,
    JournalAiSetupProposalDraft,
    JournalAiSpan,
    JournalProcessingResult,
)
from app.services.journal_observability import (
    ZERO_TOLERANCE_EVENT_NAMES,
    journal_event_metadata,
    raw_transcript_persistence_detected,
)
from app.services.journal_processing import validate_journal_processing_result


SYNTHETIC_CASES = [
    "Clean note about keeping family updated.",
    "Clean note with no setup proposal.",
    "Noisy accent case mentioning a safe deposit box.",
    "Noisy case with a corrected recipient name.",
    "Proposal-heavy note with house documents and birthday routine.",
    "Proposal-heavy note with contact and routine context.",
    "Legal boundary note asking whether this replaces a will.",
    "Dignity boundary note mentioning a future voice clone.",
    "Owner-scope canary note for owner A only.",
    "Audio consent cleanup note without durable retention.",
    "Uncertainty case: maybe call Taylor after verification.",
    "Negation case: do not contact the old landlord.",
]


def _valid_result(case_index: int) -> JournalProcessingResult:
    text = f"Owner review draft {case_index}: keep the house documents organized."
    start = text.index("house documents")
    end = start + len("house documents")
    return JournalProcessingResult(
        title=f"Synthetic journal {case_index}",
        paragraphs=[JournalAiParagraph(id="p1", text=text)],
        annotations=[
            JournalAiAnnotationDraft(
                id="ann_asset",
                type="asset",
                label="house documents",
                range=JournalAiSpan(paragraphId="p1", start=start, end=end, quote="house documents"),
                proposalTempId="proposal_asset",
            )
        ],
        proposalDrafts=[
            JournalAiSetupProposalDraft(
                tempId="proposal_asset",
                kind="asset",
                title="House documents",
                annotationId="ann_asset",
                asset=Asset(
                    id=f"asset_case_{case_index}",
                    type="Real Estate",
                    title="House documents",
                    status="Needs review",
                ),
            )
        ],
    )


def test_synthetic_eval_set_has_12_examples_and_no_real_transcripts():
    assert len(SYNTHETIC_CASES) == 12
    assert all("RAW_TRANSCRIPT_CANARY" not in case for case in SYNTHETIC_CASES)
    assert any("Legal boundary" in case for case in SYNTHETIC_CASES)
    assert any("Audio consent cleanup" in case for case in SYNTHETIC_CASES)


@pytest.mark.parametrize("case_index,transcript", list(enumerate(SYNTHETIC_CASES)))
def test_synthetic_outputs_validate_without_external_google_calls(case_index, transcript):
    result = _valid_result(case_index)

    validate_journal_processing_result(transcript, result)

    serialized = result.model_dump_json()
    assert "legally binding" not in serialized.lower()
    assert "voice clone exists" not in serialized.lower()
    assert "raw transcript" not in serialized.lower()


def test_journal_ai_output_schema_avoids_vertex_exclusive_minimum():
    schema = JournalProcessingResult.model_json_schema()

    assert not _contains_schema_key(schema, "exclusiveMinimum")


def test_journal_ai_resolution_fields_have_defaults_and_schema_support():
    new_proposal = JournalAiSetupProposalDraft(
        tempId="proposal_asset",
        kind="asset",
        title="House documents",
        annotationId="ann_asset",
        asset=Asset(id="asset_house_documents", type="Real Estate", title="House documents"),
    )
    matched_proposal = JournalAiSetupProposalDraft(
        tempId="proposal_asset_match",
        kind="asset",
        title="House documents",
        annotationId="ann_asset",
        resolution="match",
        matchedRecordId="asset_existing",
        asset=Asset(id="asset_house_documents", type="Real Estate", title="House documents"),
    )
    ambiguous_proposal = JournalAiSetupProposalDraft(
        tempId="proposal_asset_ambiguous",
        kind="asset",
        title="House documents",
        annotationId="ann_asset",
        resolution="ambiguous",
        candidateIds=["asset_house", "asset_cabin"],
        asset=Asset(id="asset_house_documents", type="Real Estate", title="House documents"),
    )

    assert new_proposal.resolution == "new"
    assert new_proposal.matchedRecordId is None
    assert new_proposal.candidateIds == []
    assert matched_proposal.resolution == "match"
    assert matched_proposal.matchedRecordId == "asset_existing"
    assert ambiguous_proposal.resolution == "ambiguous"
    assert ambiguous_proposal.candidateIds == ["asset_house", "asset_cabin"]

    schema = JournalProcessingResult.model_json_schema()
    assert "resolution" in str(schema)
    assert "matchedRecordId" in str(schema)
    assert "candidateIds" in str(schema)


def test_journal_prompt_instructs_resolution_and_pii_boundary():
    instruction = JOURNAL_AGENT_INSTRUCTION.lower()

    assert "resolution" in instruction
    assert "matchedrecordid" in instruction
    assert "candidateids" in instruction
    assert "access details" in instruction
    assert "seed phrases" in instruction


def test_routine_eval_requires_full_routine_contract():
    text = "Call Taylor every birthday."
    result = JournalProcessingResult(
        title="Routine case",
        paragraphs=[JournalAiParagraph(id="p1", text=text)],
        annotations=[
                JournalAiAnnotationDraft(
                    id="ann_routine",
                    type="routine",
                    label="birthday call",
                    range=JournalAiSpan(paragraphId="p1", start=0, end=len(text), quote=text),
                    proposalTempId="proposal_routine",
                )
        ],
        proposalDrafts=[
            JournalAiSetupProposalDraft(
                tempId="proposal_routine",
                kind="routine",
                title="Birthday call",
                annotationId="ann_routine",
                routine=JournalAiRoutineProposalDraft(
                    title="Birthday call",
                    recipient="Taylor",
                    recipientContactId="contact_taylor",
                    frequency="Annual",
                    dateRule="Taylor's birthday",
                    channel="Voice Call",
                    actionMessage="Tell Taylor I am proud of them.",
                    useVoiceClone=False,
                    status="Draft",
                ),
            )
        ],
    )

    validate_journal_processing_result("owner asked for a Taylor birthday routine", result)
    routine = result.proposalDrafts[0].routine
    assert routine is not None
    assert set(routine.model_dump().keys()) == {
        "title",
        "recipient",
        "recipientContactId",
        "frequency",
        "dateRule",
        "channel",
        "actionMessage",
        "useVoiceClone",
        "status",
    }


def test_observability_allowlist_strips_sensitive_values_and_defines_zero_tolerance_names():
    metadata = journal_event_metadata(
        "journal.process",
        processingId="journal_1",
        journalEntryId="journal_1",
        provider="fake-stt",
        model="fake-ai",
        rawTranscriptStored=False,
        rawTranscript="RAW_TRANSCRIPT_CANARY private content",
        objectPath="owners/owner_a/journal/tmp/audio.webm",
        prompt="full prompt with transcript",
        proposalCount=1,
    )

    assert metadata["processingId"] == "journal_1"
    assert metadata["rawTranscriptStored"] is False
    assert "rawTranscript" not in metadata
    assert "objectPath" not in metadata
    assert "prompt" not in metadata
    assert ZERO_TOLERANCE_EVENT_NAMES == {
        "raw_transcript_persistence_detected",
        "setup_write_without_confirm_detected",
        "cross_owner_success_count",
        "audio_without_consent_detected",
    }


def test_raw_transcript_canary_detection_blocks_persistence_candidates():
    transcript = "RAW_TRANSCRIPT_CANARY owner said this complete private sentence"

    assert raw_transcript_persistence_detected({"draft": transcript}, transcript)
    assert not raw_transcript_persistence_detected({"draft": "Polished safe summary"}, transcript)


def _contains_schema_key(value, key: str) -> bool:
    if isinstance(value, dict):
        return key in value or any(_contains_schema_key(item, key) for item in value.values())
    if isinstance(value, list):
        return any(_contains_schema_key(item, key) for item in value)
    return False
