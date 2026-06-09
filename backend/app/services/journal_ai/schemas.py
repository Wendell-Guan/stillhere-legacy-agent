from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.stillhere import Asset, Contact, JournalAnnotationType, Routine


class StrictAiModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class JournalAiParagraph(StrictAiModel):
    id: str = Field(min_length=1)
    text: str = Field(min_length=1)


class JournalAiSpan(StrictAiModel):
    paragraphId: str = Field(min_length=1)
    start: int = Field(ge=0)
    end: int = Field(ge=0)
    quote: str = Field(min_length=1)


class JournalAiAnnotationDraft(StrictAiModel):
    id: str = Field(min_length=1)
    type: JournalAnnotationType
    label: str = Field(min_length=1)
    range: JournalAiSpan
    confidence: float = Field(default=0.8, ge=0, le=1)
    proposalTempId: str | None = None


class JournalAiRoutineProposalDraft(StrictAiModel):
    title: str = Field(min_length=1)
    recipient: str = Field(min_length=1)
    recipientContactId: str = ""
    frequency: Literal["One-time", "Annual", "Monthly"]
    dateRule: str = Field(min_length=1)
    channel: Literal["Voice Call", "WhatsApp", "SMS", "Email"]
    actionMessage: str = ""
    useVoiceClone: bool = False
    status: Literal["Draft", "Active", "Paused"] = "Draft"


class JournalAiSetupProposalDraft(StrictAiModel):
    tempId: str = Field(min_length=1)
    kind: Literal["asset", "contact", "routine"]
    title: str = Field(min_length=1)
    annotationId: str = Field(min_length=1)
    confidence: float = Field(default=0.8, ge=0, le=1)
    resolution: Literal["new", "match", "ambiguous"] = "new"
    matchedRecordId: str | None = None
    candidateIds: list[str] = Field(default_factory=list)
    asset: Asset | None = None
    contact: Contact | None = None
    routine: JournalAiRoutineProposalDraft | None = None

    @model_validator(mode="after")
    def exactly_one_matching_payload(self) -> "JournalAiSetupProposalDraft":
        payloads = {
            "asset": self.asset,
            "contact": self.contact,
            "routine": self.routine,
        }
        if payloads[self.kind] is None:
            raise ValueError(f"{self.kind} proposal requires matching payload")
        if sum(value is not None for value in payloads.values()) != 1:
            raise ValueError("proposal must include exactly one typed payload")
        return self


class JournalProcessingResult(StrictAiModel):
    title: str = "Journal entry"
    paragraphs: list[JournalAiParagraph] = Field(min_length=1)
    annotations: list[JournalAiAnnotationDraft] = Field(default_factory=list)
    proposalDrafts: list[JournalAiSetupProposalDraft] = Field(default_factory=list)
    uncertaintyFlags: list[str] = Field(default_factory=list)
