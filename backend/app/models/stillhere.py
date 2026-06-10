from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


ContactRole = Literal["family_member", "emergency_contact", "legacy_recipient", "death_verifier"]
AssetType = Literal["Real Estate", "Bank Account", "Crypto Wallet", "Vehicle", "Other"]
SensitivityLevel = Literal["Low", "Medium", "High"]
AssetStatus = Literal["Draft", "Needs review", "Verified", "Secured"]
BillCycle = Literal["Monthly", "Annual", "One-time", "Unknown"]
BillStatus = Literal["Active", "Review later", "Cancel after release"]
WishChannel = Literal["Voice call", "Text message", "Email", "WhatsApp"]
WishFrequency = Literal["One-time", "Annual", "Monthly"]
RoutineFrequency = Literal["One-time", "Annual", "Monthly"]
RoutineChannel = Literal["Voice Call", "WhatsApp", "SMS", "Email"]
RoutineStatus = Literal["Active", "Paused", "Draft"]
PersonaMode = Literal["first", "third"]
Language = Literal["English (US)", "中文", "Español"]
QuotaStatus = Literal["Active", "Needs setup", "Paused"]
Mood = Literal["calm", "hopeful", "tired", "grateful"]
LivenessStateValue = Literal[
    "ACTIVE",
    "CHECKIN_MISSED",
    "AT_RISK",
    "UNRESPONSIVE",
    "VERIFYING",
    "CONFIRMED_UNAVAILABLE",
    "LEGACY_EXECUTION_READY",
    "EXECUTING",
    "ESCALATED",
    "PAUSED",
    "ARCHIVED",
]
LivenessRiskLevel = Literal["none", "low", "medium", "high"]
EvidenceSource = Literal[
    "demo_fixture",
    "voice_journal",
    "onboarding_transcript",
    "mcp_seed",
    "agent_review",
]
EvidenceVisibility = Literal["owner_private", "reviewer_demo", "system_internal"]
MemoryKind = Literal["asset_context", "contact_context", "routine_context", "owner_preference"]
ProposalType = Literal["asset", "contact", "routine"]
ProposalStatus = Literal[
    "pending",
    "shown",
    "confirmed",
    "edit_confirmed",
    "ignored",
    "validation_failed",
]
ProposalReviewAction = Literal["confirm", "edit_confirm", "ignore"]
ProposalResolution = Literal["new", "match", "ambiguous"]
JournalDecisionAction = Literal["add", "update", "ignore"]
JournalEntryStatus = Literal["processing", "review_ready", "saved", "archived", "deleted", "failed"]
JournalAnnotationType = Literal["asset", "contact", "routine", "hashtag", "entity"]
JournalAnnotationStatus = Literal[
    "pending_review",
    "confirmed",
    "edit_confirmed",
    "ignored",
    "linked",
]
VoiceArtifactPurpose = Literal["voice_clone_candidate"]


class APIModel(BaseModel):
    model_config = ConfigDict(extra="ignore")


class Contact(APIModel):
    id: str
    name: str = ""
    relationship: str = ""
    note: str = ""
    phone: str = ""
    email: str = ""
    whatsapp: str = ""
    roles: list[ContactRole] = Field(default_factory=lambda: ["family_member"])
    verified: bool = False


class Asset(APIModel):
    id: str
    type: AssetType = "Other"
    title: str = ""
    address: str = ""
    documentsLocation: str = ""
    notes: str = ""
    accessDetails: str = ""
    beneficiaryContactId: str = ""
    sensitivityLevel: SensitivityLevel = "Medium"
    status: AssetStatus = "Draft"


class BillSubscription(APIModel):
    id: str
    serviceName: str = ""
    category: str = ""
    billingCycle: BillCycle = "Unknown"
    amount: str = ""
    accountEmail: str = ""
    cancelInstructions: str = ""
    notes: str = ""
    status: BillStatus = "Review later"


class DigitalAccount(APIModel):
    id: str
    serviceName: str = ""
    accountEmail: str = ""
    username: str = ""
    loginUrl: str = ""
    recoveryInstructions: str = ""
    sensitivityLevel: SensitivityLevel = "Medium"


class PersonalWish(APIModel):
    id: str
    title: str = ""
    recipientContactId: str = ""
    message: str = ""
    channel: WishChannel = "Text message"
    frequency: WishFrequency = "One-time"


class Routine(APIModel):
    id: str
    title: str = ""
    recipient: str = ""
    recipientContactId: str = ""
    frequency: RoutineFrequency = "One-time"
    dateRule: str = "Immediate after verification"
    channel: RoutineChannel = "Voice Call"
    actionMessage: str = ""
    useVoiceClone: bool = False
    # Owner's own recorded voice message (base64 data URL); played to the
    # recipient instead of TTS when present.
    voiceNoteDataUrl: str = ""
    status: RoutineStatus = "Draft"


class PersonalIdentity(APIModel):
    legalFullName: str = ""
    dateOfBirth: str = ""
    homeAddress: str = ""
    idNumber: str = ""
    idType: str = "driver_license"
    occupation: str = ""
    bloodType: str = ""
    allergies: str = ""
    primaryDoctorName: str = ""
    primaryDoctorPhone: str = ""
    insuranceProvider: str = ""
    insurancePolicyNumber: str = ""
    willLocation: str = ""
    lawyerName: str = ""
    lawyerPhone: str = ""
    funeralPreferences: str = ""


class UnlockSession(APIModel):
    sessionId: str
    userId: str
    contactId: str
    contactName: str
    callerSelfReported: str = ""
    agentAVerdict: Literal["pending", "pass", "fail"] = "pending"
    agentAConfidence: float = 0.0
    agentBVerdict: Literal["pending", "pass", "fail"] = "pending"
    agentBFlags: list[str] = Field(default_factory=list)
    unlockedWishIds: list[str] = Field(default_factory=list)
    status: Literal["pending", "in_progress", "unlocked", "denied"] = "pending"
    attempts: int = 0
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updatedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ProfileSettings(APIModel):
    agentPersonaMode: PersonaMode = "first"
    language: Language = "English (US)"
    dailyReminderEnabled: bool = True
    checkInFrequencyDays: int = 1
    emergencyVerifyAfterDays: int = 7
    secretPassphrase: str = ""
    billingApiQuotaStatus: QuotaStatus = "Active"
    voiceCloneConsent: bool = False
    ownerPhone: str = ""   # user's own phone for L3 reminder call

    @field_validator("language", mode="before")
    @classmethod
    def normalize_legacy_language(cls, value: object) -> object:
        return "\u4e2d\u6587" if value == "Chinese" else value


class StillHereSnapshot(APIModel):
    contacts: list[Contact] = Field(default_factory=list)
    assets: list[Asset] = Field(default_factory=list)
    bills: list[BillSubscription] = Field(default_factory=list)
    digitalAccounts: list[DigitalAccount] = Field(default_factory=list)
    wishes: list[PersonalWish] = Field(default_factory=list)
    routines: list[Routine] = Field(default_factory=list)
    settings: ProfileSettings = Field(default_factory=ProfileSettings)


class SnapshotSaveResponse(APIModel):
    ok: bool
    userId: str
    counts: dict[str, int]
    snapshot: StillHereSnapshot


class AccountDataResetResponse(APIModel):
    ok: bool
    userId: str
    counts: dict[str, int]


class CheckInCreate(APIModel):
    mood: Mood
    note: str = ""
    checkedInAt: datetime | None = None


class RecentCheckInsResponse(APIModel):
    userId: str
    records: list["CheckInRecord"] = Field(default_factory=list)


class CheckInRecord(APIModel):
    id: str
    mood: Mood
    note: str = ""
    checkedInAt: datetime


class LivenessState(APIModel):
    userId: str
    state: LivenessStateValue = "ACTIVE"
    riskLevel: LivenessRiskLevel = "none"
    lastCheckInAt: datetime | None = None
    checkInFrequencyDays: int = 1
    missedWindows: int = 0
    nextExpectedCheckInAt: datetime | None = None
    recommendedNextAction: str = "none"
    evidence: list[str] = Field(default_factory=list)
    lastEvaluatedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updatedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class LivenessCheckResponse(APIModel):
    userId: str
    previousState: LivenessStateValue
    currentState: LivenessState
    auditId: str


class AuditLogRecord(APIModel):
    id: str
    userId: str
    agentName: str
    eventType: str
    summary: str
    evidence: list[str] = Field(default_factory=list)
    result: dict[str, object] = Field(default_factory=dict)
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class MissingItem(APIModel):
    code: str
    label: str
    severity: Literal["low", "medium", "high"] = "medium"


class ReadinessReport(APIModel):
    userId: str
    completionScore: int
    missingItems: list[MissingItem]
    risks: list[str]
    nextActions: list[str]
    generatedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class MemoryDraft(APIModel):
    summary: str
    kind: MemoryKind
    metadata: dict[str, str] = Field(default_factory=dict)


class MemoryChunk(MemoryDraft):
    id: str
    userId: str
    source: EvidenceSource
    visibility: EvidenceVisibility = "owner_private"
    embedding: list[float] = Field(default_factory=list)
    embeddingModel: str = ""
    schemaVersion: str = "memory_chunk.v1"
    redactionPolicyVersion: str = "redaction.v1"
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ProposalPayload(APIModel):
    contact: Contact | None = None
    asset: Asset | None = None
    routine: Routine | None = None


class AgentProposalDraft(APIModel):
    proposalType: ProposalType
    title: str
    reviewPayload: ProposalPayload
    confidence: float = Field(default=0.8, ge=0, le=1)
    resolution: ProposalResolution = "new"
    matchedRecordId: str | None = None
    candidateIds: list[str] = Field(default_factory=list)
    similarityHints: list[str] = Field(default_factory=list)
    redactionNotes: list[str] = Field(default_factory=list)


class AgentProposalRecord(AgentProposalDraft):
    id: str
    userId: str
    source: EvidenceSource
    visibility: EvidenceVisibility = "owner_private"
    status: ProposalStatus = "pending"
    schemaVersion: str = "agent_proposal.v1"
    redactionPolicyVersion: str = "redaction.v1"
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updatedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    sourceRecordId: str | None = None
    sourceAnnotationId: str | None = None
    sourceExcerpt: str | None = None
    validationReason: str | None = None


class JournalParagraph(APIModel):
    id: str
    text: str


class JournalTextRange(APIModel):
    paragraphId: str
    start: int = Field(ge=0)
    end: int = Field(ge=0)


class JournalAnnotation(APIModel):
    id: str
    type: JournalAnnotationType
    label: str
    range: JournalTextRange
    status: JournalAnnotationStatus = "pending_review"
    proposalId: str | None = None
    setupRecordId: str | None = None
    targetRoute: str | None = None


class JournalSourceMetadata(APIModel):
    inputType: Literal["voice"] = "voice"
    sttProvider: str
    sttModel: str
    processingModel: str
    promptVersion: str
    redactionPolicyVersion: str
    rawTranscriptStored: bool = False
    audioArtifactId: str | None = None


class JournalPendingAudio(APIModel):
    tempArtifactId: str
    objectPath: str
    generation: str | None = None
    mimeType: str
    durationMs: int
    sizeBytes: int
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    expiresAt: datetime


class JournalEntryRecord(APIModel):
    id: str
    userId: str
    status: JournalEntryStatus = "processing"
    title: str = ""
    paragraphs: list[JournalParagraph] = Field(default_factory=list)
    annotations: list[JournalAnnotation] = Field(default_factory=list)
    source: JournalSourceMetadata | None = None
    proposalIds: list[str] = Field(default_factory=list)
    pendingAudio: JournalPendingAudio | None = None
    failureCode: str | None = None
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updatedAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    savedAt: datetime | None = None


class JournalEntryResponse(APIModel):
    id: str
    status: JournalEntryStatus
    title: str = ""
    paragraphs: list[JournalParagraph] = Field(default_factory=list)
    annotations: list[JournalAnnotation] = Field(default_factory=list)
    source: JournalSourceMetadata | None = None
    proposalIds: list[str] = Field(default_factory=list)
    failureCode: str | None = None
    createdAt: datetime
    updatedAt: datetime
    savedAt: datetime | None = None


class JournalEntryListItem(APIModel):
    id: str
    status: JournalEntryStatus
    title: str = ""
    excerpt: str = ""
    annotationCount: int = 0
    proposalCount: int = 0
    createdAt: datetime
    updatedAt: datetime
    savedAt: datetime | None = None


class JournalEntryListResponse(APIModel):
    userId: str
    entries: list[JournalEntryListItem] = Field(default_factory=list)


class JournalProcessResponse(APIModel):
    ok: bool
    userId: str
    entry: JournalEntryResponse
    proposals: list[AgentProposalRecord] = Field(default_factory=list)


class JournalDecision(APIModel):
    proposalId: str
    action: JournalDecisionAction
    editedPayload: ProposalPayload | None = None
    targetRecordId: str | None = None

    @model_validator(mode="after")
    def target_required_for_update(self) -> "JournalDecision":
        if self.action == "update" and not self.targetRecordId:
            raise ValueError("targetRecordId is required when action is update")
        return self


class JournalSaveRequest(APIModel):
    decisions: list[JournalDecision] = Field(default_factory=list)
    retainAudioForVoiceCloneCandidate: bool = False
    voiceCloneConsentVersion: str | None = None


class JournalSaveResponse(APIModel):
    ok: bool
    userId: str
    entry: JournalEntryResponse
    warnings: list[str] = Field(default_factory=list)


class JournalCancelResponse(APIModel):
    ok: bool
    userId: str
    journalEntryId: str
    status: JournalEntryStatus


class JournalDeleteResponse(APIModel):
    ok: bool
    userId: str
    journalEntryId: str
    deleted: bool


class VoiceArtifactRecord(APIModel):
    id: str
    userId: str
    journalEntryId: str
    purpose: VoiceArtifactPurpose = "voice_clone_candidate"
    objectPath: str
    generation: str | None = None
    mimeType: str
    durationMs: int
    sizeBytes: int
    consentVersion: str
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    deletedAt: datetime | None = None


class TranscriptExtraction(APIModel):
    memories: list[MemoryDraft] = Field(default_factory=list)
    proposals: list[AgentProposalDraft] = Field(default_factory=list)
    rejectedSensitiveFragments: list[str] = Field(default_factory=list)
    model: str = "deterministic-fixture"
    promptVersion: str = "phase03.v1"
    schemaVersion: str = "transcript_extraction.v1"
    redactionPolicyVersion: str = "redaction.v1"
    metadata: dict[str, Any] = Field(default_factory=dict)


class ExtractionRunResult(APIModel):
    id: str
    userId: str
    source: EvidenceSource
    visibility: EvidenceVisibility = "owner_private"
    status: Literal["succeeded", "failed"]
    extraction: TranscriptExtraction | None = None
    memoryCount: int = 0
    proposalCount: int = 0
    model: str = "deterministic-fixture"
    promptVersion: str = "phase03.v1"
    schemaVersion: str = "extraction_run.v1"
    redactionPolicyVersion: str = "redaction.v1"
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ProposalReviewRequest(APIModel):
    action: ProposalReviewAction
    editedPayload: ProposalPayload | None = None


class ProposalReviewResponse(APIModel):
    ok: bool
    userId: str
    proposalId: str
    status: ProposalStatus
    warnings: list[str] = Field(default_factory=list)
    setupCollection: str | None = None
    setupRecordId: str | None = None
    proposal: AgentProposalRecord | None = None


class PendingProposalListResponse(APIModel):
    userId: str
    proposals: list[AgentProposalRecord] = Field(default_factory=list)
