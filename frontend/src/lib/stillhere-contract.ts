import type {
  Asset,
  BillSubscription,
  Contact,
  DigitalAccount,
  PersonalWish,
  ProfileSettings,
  Routine,
  StillHereData,
} from "./stillhere-data";

export const STILLHERE_SNAPSHOT_FIELDS = [
  "contacts",
  "assets",
  "bills",
  "digitalAccounts",
  "wishes",
  "routines",
  "settings",
] as const satisfies readonly (keyof StillHereData)[];

export const CONTACT_FIELDS = [
  "id",
  "name",
  "relationship",
  "note",
  "phone",
  "email",
  "whatsapp",
  "roles",
  "verified",
] as const satisfies readonly (keyof Contact)[];

export const ASSET_FIELDS = [
  "id",
  "type",
  "title",
  "address",
  "documentsLocation",
  "notes",
  "accessDetails",
  "beneficiaryContactId",
  "sensitivityLevel",
  "status",
] as const satisfies readonly (keyof Asset)[];

export const BILL_SUBSCRIPTION_FIELDS = [
  "id",
  "serviceName",
  "category",
  "billingCycle",
  "amount",
  "accountEmail",
  "cancelInstructions",
  "notes",
  "status",
] as const satisfies readonly (keyof BillSubscription)[];

export const DIGITAL_ACCOUNT_FIELDS = [
  "id",
  "serviceName",
  "accountEmail",
  "username",
  "loginUrl",
  "recoveryInstructions",
  "sensitivityLevel",
] as const satisfies readonly (keyof DigitalAccount)[];

export const PERSONAL_WISH_FIELDS = [
  "id",
  "title",
  "recipientContactId",
  "message",
  "channel",
  "frequency",
] as const satisfies readonly (keyof PersonalWish)[];

export const ROUTINE_FIELDS = [
  "id",
  "title",
  "recipient",
  "recipientContactId",
  "frequency",
  "dateRule",
  "channel",
  "actionMessage",
  "useVoiceClone",
  "voiceNoteDataUrl",
  "status",
] as const satisfies readonly (keyof Routine)[];

export const PROFILE_SETTINGS_FIELDS = [
  "agentPersonaMode",
  "language",
  "dailyReminderEnabled",
  "checkInFrequencyDays",
  "emergencyVerifyAfterDays",
  "secretPassphrase",
  "billingApiQuotaStatus",
  "voiceCloneConsent",
  "ownerPhone",
] as const satisfies readonly (keyof ProfileSettings)[];

export const SNAPSHOT_FIELD_CONTRACT = {
  StillHereSnapshot: STILLHERE_SNAPSHOT_FIELDS,
  Contact: CONTACT_FIELDS,
  Asset: ASSET_FIELDS,
  BillSubscription: BILL_SUBSCRIPTION_FIELDS,
  DigitalAccount: DIGITAL_ACCOUNT_FIELDS,
  PersonalWish: PERSONAL_WISH_FIELDS,
  Routine: ROUTINE_FIELDS,
  ProfileSettings: PROFILE_SETTINGS_FIELDS,
} as const;

export const CONTACT_ROLES = [
  "family_member",
  "emergency_contact",
  "legacy_recipient",
  "death_verifier",
] as const;

export const DELIVERY_METHODS = ["phone", "email"] as const;
export const EXECUTOR_ROLES = ["", "executor", "lawyer"] as const;

export const ASSET_TYPES = [
  "Real Estate",
  "Bank Account",
  "Crypto Wallet",
  "Vehicle",
  "Other",
] as const;

export const ASSET_UI_TYPES = [
  "Real Estate",
  "Bank Account",
  "Vehicle",
  "Other",
] as const;

export const SENSITIVITY_LEVELS = ["Low", "Medium", "High"] as const;
export const ASSET_STATUSES = [
  "Draft",
  "Needs review",
  "Verified",
  "Secured",
] as const;
export const BILLING_CYCLES = [
  "Monthly",
  "Annual",
  "One-time",
  "Unknown",
] as const;
export const BILL_STATUSES = [
  "Active",
  "Review later",
  "Cancel after release",
] as const;
export const WISH_CHANNELS = [
  "Voice call",
  "Text message",
  "Email",
  "WhatsApp",
] as const;
export const WISH_FREQUENCIES = ["One-time", "Annual", "Monthly"] as const;
export const ROUTINE_FREQUENCIES = ["One-time", "Annual", "Monthly"] as const;
export const ROUTINE_CHANNELS = [
  "Voice Call",
  "WhatsApp",
  "SMS",
  "Email",
] as const;
export const ROUTINE_STATUSES = ["Active", "Paused", "Draft"] as const;
export const PERSONA_MODES = ["first", "third"] as const;
export const LANGUAGES = ["English (US)", "中文", "Español"] as const;
export const QUOTA_STATUSES = ["Active", "Needs setup", "Paused"] as const;
export const MISSING_ITEM_SEVERITIES = ["low", "medium", "high"] as const;
export const CHECK_IN_MOODS = ["calm", "hopeful", "tired", "grateful"] as const;

export const EDITABLE_PROFILE_SETTINGS_FIELDS = [
  "language",
  "dailyReminderEnabled",
  "checkInFrequencyDays",
  "emergencyVerifyAfterDays",
  "voiceCloneConsent",
  "secretPassphrase",
  "ownerPhone",
] as const satisfies readonly (keyof ProfileSettings)[];

export const PROFILE_SETTINGS_STATUS_FIELDS = [
  "billingApiQuotaStatus",
] as const satisfies readonly (keyof ProfileSettings)[];

export const CHECK_IN_FREQUENCY_DAY_PRESETS = [1, 3, 7] as const;
export const EMERGENCY_VERIFY_DAY_PRESETS = [3, 7, 14, 30] as const;

export const CRYPTO_DIGITAL_ACCOUNT_COPY =
  "Crypto belongs in Digital Accounts in Phase 03.1; the Assets UI does not create Crypto Wallet assets.";

export type PlanModuleKey =
  | "people"
  | "assets"
  | "digitalAccounts"
  | "bills"
  | "routines"
  | "wishes";

type PlanModuleMeta = {
  key: PlanModuleKey;
  label: string;
  route: string;
  snapshotKey: keyof StillHereData;
  backendEntity: keyof typeof SNAPSHOT_FIELD_CONTRACT;
  fieldContract:
    | typeof CONTACT_FIELDS
    | typeof ASSET_FIELDS
    | typeof BILL_SUBSCRIPTION_FIELDS
    | typeof DIGITAL_ACCOUNT_FIELDS
    | typeof PERSONAL_WISH_FIELDS
    | typeof ROUTINE_FIELDS;
  description: string;
};

export const PLAN_MODULES = [
  {
    key: "people",
    label: "People",
    route: "/profile/plan/people",
    snapshotKey: "contacts",
    backendEntity: "Contact",
    fieldContract: CONTACT_FIELDS,
    description: "Trusted people, emergency contacts, and legacy recipients.",
  },
  {
    key: "assets",
    label: "Assets",
    route: "/profile/plan/assets",
    snapshotKey: "assets",
    backendEntity: "Asset",
    fieldContract: ASSET_FIELDS,
    description:
      "Non-crypto property, accounts, vehicles, documents, notes, and beneficiary links.",
  },
  {
    key: "digitalAccounts",
    label: "Digital Accounts",
    route: "/profile/plan/digital-accounts",
    snapshotKey: "digitalAccounts",
    backendEntity: "DigitalAccount",
    fieldContract: DIGITAL_ACCOUNT_FIELDS,
    description:
      "Online accounts, crypto exchange or wallet access notes, recovery instructions, and sensitivity.",
  },
  {
    key: "bills",
    label: "Bills",
    route: "/profile/plan/bills",
    snapshotKey: "bills",
    backendEntity: "BillSubscription",
    fieldContract: BILL_SUBSCRIPTION_FIELDS,
    description: "Recurring bills, account emails, cancellation instructions, and status.",
  },
  {
    key: "routines",
    label: "Routines",
    route: "/profile/plan/routines",
    snapshotKey: "routines",
    backendEntity: "Routine",
    fieldContract: ROUTINE_FIELDS,
    description: "Future scheduled actions, channels, messages, and voice-clone usage.",
  },
  {
    key: "wishes",
    label: "Wishes",
    route: "/profile/plan/wishes",
    snapshotKey: "wishes",
    backendEntity: "PersonalWish",
    fieldContract: PERSONAL_WISH_FIELDS,
    description: "Recipient-linked personal messages, delivery channels, and frequencies.",
  },
] as const satisfies readonly PlanModuleMeta[];

export function getPlanModule(route: string) {
  return PLAN_MODULES.find((module) => module.route === route);
}
