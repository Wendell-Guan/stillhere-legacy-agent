from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


ContactRole = Literal["family_member", "emergency_contact", "legacy_recipient"]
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
    "LEGACY_MODE_READY",
    "PAUSED",
]
LivenessRiskLevel = Literal["none", "low", "medium", "high"]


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
    status: RoutineStatus = "Draft"


class ProfileSettings(APIModel):
    agentPersonaMode: PersonaMode = "first"
    language: Language = "English (US)"
    dailyReminderEnabled: bool = True
    checkInFrequencyDays: int = 1
    emergencyVerifyAfterDays: int = 7
    secretPassphrase: str = ""
    billingApiQuotaStatus: QuotaStatus = "Active"
    voiceCloneConsent: bool = False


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


class CheckInCreate(APIModel):
    mood: Mood
    note: str = ""
    checkedInAt: datetime | None = None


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
