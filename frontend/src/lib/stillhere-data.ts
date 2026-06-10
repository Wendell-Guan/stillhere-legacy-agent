"use client";

import { useEffect, useRef, useState } from "react";

const LOCAL_STORAGE_FALLBACK_KEY = "stillhere.local.blank.v1";
const OWNER_STORAGE_PREFIX = "stillhere.owner";
const FIREBASE_UID_SESSION_KEY = "firebase_uid";
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000"
).replace(/\/$/, "");
const SNAPSHOT_SYNC_DELAY_MS = 650;

let snapshotSaveTimer: ReturnType<typeof setTimeout> | null = null;

export type CheckInMood = "calm" | "hopeful" | "tired" | "grateful";

export type StillHereSyncStatus =
  | "loading"
  | "saving"
  | "synced"
  | "local-only";

export type ContactRole =
  | "family_member"
  | "emergency_contact"
  | "legacy_recipient"
  | "death_verifier";

export type DeliveryMethod = "phone" | "email";
export type ExecutorRole = "executor" | "lawyer" | "";

export type Contact = {
  id: string;
  name: string;
  relationship: string;
  note: string;
  phone: string;
  email: string;
  whatsapp: string;
  roles: ContactRole[];
  deliveryMethods?: DeliveryMethod[];
  executorRole?: ExecutorRole;
  verified: boolean;
};

export type Asset = {
  id: string;
  type: "Real Estate" | "Bank Account" | "Crypto Wallet" | "Vehicle" | "Other";
  title: string;
  address: string;
  documentsLocation: string;
  notes: string;
  accessDetails: string;
  beneficiaryContactId: string;
  sensitivityLevel: "Low" | "Medium" | "High";
  status: "Draft" | "Needs review" | "Verified" | "Secured";
};

export type BillSubscription = {
  id: string;
  serviceName: string;
  category: string;
  billingCycle: "Monthly" | "Annual" | "One-time" | "Unknown";
  amount: string;
  accountEmail: string;
  cancelInstructions: string;
  notes: string;
  status: "Active" | "Review later" | "Cancel after release";
};

export type DigitalAccount = {
  id: string;
  serviceName: string;
  accountEmail: string;
  username: string;
  loginUrl: string;
  recoveryInstructions: string;
  sensitivityLevel: "Low" | "Medium" | "High";
};

export type PersonalWish = {
  id: string;
  title: string;
  recipientContactId: string;
  message: string;
  channel: "Voice call" | "Text message" | "Email" | "WhatsApp";
  frequency: "One-time" | "Annual" | "Monthly";
};

export type Routine = {
  id: string;
  title: string;
  recipient: string;
  recipientContactId: string;
  frequency: "One-time" | "Annual" | "Monthly";
  dateRule: string;
  channel: "Voice Call" | "WhatsApp" | "SMS" | "Email";
  actionMessage: string;
  useVoiceClone: boolean;
  voiceNoteDataUrl?: string;
  status: "Active" | "Paused" | "Draft";
};

export type ProfileSettings = {
  agentPersonaMode: "first" | "third";
  language: "English (US)" | "中文" | "Español";
  dailyReminderEnabled: boolean;
  checkInFrequencyDays: number;
  emergencyVerifyAfterDays: number;
  secretPassphrase: string;
  billingApiQuotaStatus: "Active" | "Needs setup" | "Paused";
  voiceCloneConsent: boolean;
  ownerPhone: string;
};

export type StillHereData = {
  contacts: Contact[];
  assets: Asset[];
  bills: BillSubscription[];
  digitalAccounts: DigitalAccount[];
  wishes: PersonalWish[];
  routines: Routine[];
  settings: ProfileSettings;
};

export type CheckInRecord = {
  id: string;
  mood: CheckInMood;
  note: string;
  checkedInAt: string;
};

export type ReadinessMissingItem = {
  code: string;
  label: string;
  severity: "low" | "medium" | "high";
};

export type ReadinessReport = {
  userId: string;
  completionScore: number;
  missingItems: ReadinessMissingItem[];
  risks: string[];
  nextActions: string[];
  generatedAt: string;
};

export type LivenessStateValue =
  | "ACTIVE"
  | "CHECKIN_MISSED"
  | "AT_RISK"
  | "UNRESPONSIVE"
  | "VERIFYING"
  | "CONFIRMED_UNAVAILABLE"
  | "LEGACY_EXECUTION_READY"
  | "EXECUTING"
  | "ESCALATED"
  | "ARCHIVED"
  | "PAUSED";

export type LivenessRiskLevel = "none" | "low" | "medium" | "high";

export type LivenessState = {
  userId: string;
  state: LivenessStateValue;
  riskLevel: LivenessRiskLevel;
  lastCheckInAt: string | null;
  checkInFrequencyDays: number;
  missedWindows: number;
  nextExpectedCheckInAt: string | null;
  recommendedNextAction: string;
  evidence: string[];
  lastEvaluatedAt: string;
  updatedAt: string;
};

export type LivenessCheckResponse = {
  userId: string;
  previousState: LivenessStateValue;
  currentState: LivenessState;
  auditId: string;
};

export type AuditLogRecord = {
  id: string;
  userId: string;
  agentName: string;
  eventType: string;
  summary: string;
  evidence: string[];
  result: Record<string, unknown>;
  createdAt: string;
};

type SnapshotSaveResponse = {
  ok: boolean;
  userId: string;
  counts: Record<string, number>;
  snapshot: StillHereData;
};

type ApiRequestOptions = RequestInit & {
  authToken?: string;
};

const BACKEND_AUTH_DETAILS = new Set([
  "Missing bearer token",
  "Firebase authentication is not configured",
  "Invalid credentials",
]);

export const BACKEND_AUTH_SESSION_MESSAGE =
  "Sign in with Google again to refresh your backend session.";

class StillHereApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly detail: string,
  ) {
    super(message);
    this.name = "StillHereApiError";
  }
}

export type AccountDataResetResponse = {
  ok: boolean;
  userId: string;
  counts: Record<string, number>;
};

export type JournalEntryStatus =
  | "processing"
  | "review_ready"
  | "saved"
  | "archived"
  | "deleted"
  | "failed";

export type JournalAnnotationType =
  | "asset"
  | "contact"
  | "routine"
  | "hashtag"
  | "entity";

export type JournalAnnotationStatus =
  | "pending_review"
  | "confirmed"
  | "edit_confirmed"
  | "ignored"
  | "linked";

export type JournalTextRange = {
  paragraphId: string;
  start: number;
  end: number;
};

export type JournalAnnotation = {
  id: string;
  type: JournalAnnotationType;
  label: string;
  range: JournalTextRange;
  status: JournalAnnotationStatus;
  proposalId?: string | null;
  setupRecordId?: string | null;
  targetRoute?: string | null;
};

export type JournalParagraph = {
  id: string;
  text: string;
};

export type JournalSourceMetadata = {
  inputType: "voice";
  sttProvider: string;
  sttModel: string;
  processingModel: string;
  promptVersion: string;
  redactionPolicyVersion: string;
  rawTranscriptStored: false;
  audioArtifactId?: string | null;
};

export type JournalEntry = {
  id: string;
  status: JournalEntryStatus;
  title: string;
  paragraphs: JournalParagraph[];
  annotations: JournalAnnotation[];
  source?: JournalSourceMetadata | null;
  proposalIds: string[];
  failureCode?: string | null;
  createdAt: string;
  updatedAt: string;
  savedAt?: string | null;
};

export type JournalEntryListItem = {
  id: string;
  status: JournalEntryStatus;
  title: string;
  excerpt: string;
  annotationCount: number;
  proposalCount: number;
  createdAt: string;
  updatedAt: string;
  savedAt?: string | null;
};

export type JournalEntryListResponse = {
  userId: string;
  entries: JournalEntryListItem[];
};

export type JournalProcessResponse = {
  ok: boolean;
  userId: string;
  entry: JournalEntry;
  proposals: AgentProposal[];
};

export type JournalDecision = {
  proposalId: string;
  action: "add" | "update" | "ignore";
  editedPayload?: AgentProposal["reviewPayload"] | null;
  targetRecordId?: string | null;
};

export type JournalSaveRequest = {
  decisions?: JournalDecision[];
  retainAudioForVoiceCloneCandidate?: boolean;
  voiceCloneConsentVersion?: string | null;
};

export type JournalSaveResponse = {
  ok: boolean;
  userId: string;
  entry: JournalEntry;
  warnings?: string[];
};

export type JournalDeleteResponse = {
  ok: boolean;
  userId: string;
  journalEntryId: string;
  deleted: boolean;
};

export type JournalCancelResponse = {
  ok: boolean;
  userId: string;
  journalEntryId: string;
  status: JournalEntryStatus;
};

export type AgentProposal = {
  id: string;
  userId: string;
  source: "demo_fixture" | "voice_journal" | "onboarding_transcript" | "mcp_seed" | "agent_review";
  visibility: "owner_private" | "reviewer_demo" | "system_internal";
  proposalType: "asset" | "contact" | "routine";
  title: string;
  reviewPayload: {
    asset?: Asset | null;
    contact?: Contact | null;
    routine?: Routine | null;
  };
  confidence: number;
  resolution?: "new" | "match" | "ambiguous";
  matchedRecordId?: string | null;
  candidateIds?: string[];
  status: "pending" | "shown" | "confirmed" | "edit_confirmed" | "ignored" | "validation_failed";
  sourceRecordId?: string | null;
  sourceAnnotationId?: string | null;
  validationReason?: string | null;
};

export type ProposalReviewRequest = {
  action: "confirm" | "edit_confirm" | "ignore";
  editedPayload?: AgentProposal["reviewPayload"] | null;
};

export type ProposalReviewResponse = {
  ok: boolean;
  userId: string;
  proposalId: string;
  status: AgentProposal["status"];
  warnings: string[];
  setupCollection?: string | null;
  setupRecordId?: string | null;
  proposal?: AgentProposal | null;
};

export function createId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createBlankProfileSettings(): ProfileSettings {
  return {
    agentPersonaMode: "first",
    language: "English (US)",
    dailyReminderEnabled: true,
    checkInFrequencyDays: 1,
    emergencyVerifyAfterDays: 7,
    secretPassphrase: "",
    billingApiQuotaStatus: "Active",
    voiceCloneConsent: false,
    ownerPhone: "",
  };
}

export function createBlankStillHereData(): StillHereData {
  return {
    contacts: [],
    assets: [],
    bills: [],
    digitalAccounts: [],
    wishes: [],
    routines: [],
    settings: createBlankProfileSettings(),
  };
}

function mergeData(raw: unknown): StillHereData {
  const candidate = raw as Partial<StillHereData>;
  const blank = createBlankStillHereData();

  return {
    contacts: Array.isArray(candidate.contacts) ? candidate.contacts : blank.contacts,
    assets: Array.isArray(candidate.assets) ? candidate.assets : blank.assets,
    bills: Array.isArray(candidate.bills) ? candidate.bills : blank.bills,
    digitalAccounts: Array.isArray(candidate.digitalAccounts)
      ? candidate.digitalAccounts
      : blank.digitalAccounts,
    wishes: Array.isArray(candidate.wishes) ? candidate.wishes : blank.wishes,
    routines: Array.isArray(candidate.routines) ? candidate.routines : blank.routines,
    settings: {
      ...blank.settings,
      ...(candidate.settings ?? {}),
      ...((candidate.settings as { language?: string })?.language === "Chinese"
        ? { language: "\u4e2d\u6587" as const }
        : {}),
    },
  };
}

export function isBackendAuthSessionError(error: unknown) {
  return (
    error instanceof StillHereApiError &&
    error.status === 401 &&
    BACKEND_AUTH_DETAILS.has(error.detail)
  );
}

export function stillHereErrorMessage(error: unknown) {
  if (isBackendAuthSessionError(error)) {
    return BACKEND_AUTH_SESSION_MESSAGE;
  }

  return error instanceof Error ? error.message : "Backend is unavailable";
}

export async function apiRequest<T>(path: string, init?: ApiRequestOptions): Promise<T> {
  const { authToken, ...requestInit } = init ?? {};
  const headers = new Headers(requestInit.headers);

  const isFormData =
    typeof FormData !== "undefined" && requestInit.body instanceof FormData;

  if (requestInit.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (authToken) {
    headers.set("Authorization", `Bearer ${authToken}`);
  }

  if (typeof window !== "undefined") {
    const token = sessionStorage.getItem("firebase_id_token");
    if (!authToken && token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  let response = await fetch(`${API_BASE_URL}${path}`, {
    ...requestInit,
    headers,
  });

  // If 401, try to force-refresh the Firebase token once and retry
  if (response.status === 401 && typeof window !== "undefined" && !authToken) {
    try {
      const { auth } = await import("@/lib/firebase");
      const freshToken = await auth?.currentUser?.getIdToken(true);
      if (freshToken) {
        sessionStorage.setItem("firebase_id_token", freshToken);
        headers.set("Authorization", `Bearer ${freshToken}`);
        response = await fetch(`${API_BASE_URL}${path}`, {
          ...requestInit,
          headers,
        });
      }
    } catch {
      // refresh failed — fall through to error handling below
    }
  }

  if (!response.ok) {
    let detail = "";

    try {
      const payload = (await response.json()) as { detail?: unknown };
      if (typeof payload.detail === "string") {
        detail = payload.detail;
      }
    } catch {
      detail = "";
    }

    const message =
      detail
        ? `${response.status} ${detail}`
        : `${response.status} ${response.statusText}`;

    throw new StillHereApiError(message, response.status, detail);
  }

  return (await response.json()) as T;
}

function scopedStorageKey() {
  if (typeof window === "undefined") {
    return LOCAL_STORAGE_FALLBACK_KEY;
  }

  const uid = window.sessionStorage.getItem(FIREBASE_UID_SESSION_KEY);
  if (uid) {
    return `${OWNER_STORAGE_PREFIX}.${uid}.snapshot.v1`;
  }

  return LOCAL_STORAGE_FALLBACK_KEY;
}

function ownerStorageKey(uid: string) {
  return `${OWNER_STORAGE_PREFIX}.${uid}.snapshot.v1`;
}

export function clearCurrentOwnerLocalData(uid?: string) {
  if (typeof window === "undefined") {
    return;
  }

  if (snapshotSaveTimer) {
    clearTimeout(snapshotSaveTimer);
    snapshotSaveTimer = null;
  }

  const ownerUid = uid ?? window.sessionStorage.getItem(FIREBASE_UID_SESSION_KEY);
  if (ownerUid) {
    window.localStorage.removeItem(ownerStorageKey(ownerUid));
  }

  window.localStorage.removeItem(LOCAL_STORAGE_FALLBACK_KEY);
}

function persistLocalSnapshot(snapshot: StillHereData) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(scopedStorageKey(), JSON.stringify(snapshot));
}

function readLocalSnapshot() {
  if (typeof window === "undefined") {
    return createBlankStillHereData();
  }

  try {
    const raw = window.localStorage.getItem(scopedStorageKey());
    if (raw) {
      return mergeData(JSON.parse(raw));
    }
  } catch {
    return createBlankStillHereData();
  }

  return createBlankStillHereData();
}

function queueSnapshotSave(
  snapshot: StillHereData,
  callbacks: {
    onSuccess?: () => void;
    onError?: (message: string) => void;
  } = {},
) {
  if (snapshotSaveTimer) {
    clearTimeout(snapshotSaveTimer);
  }

  snapshotSaveTimer = setTimeout(() => {
    snapshotSaveTimer = null;
    void saveStillHereSnapshot(snapshot)
      .then(() => callbacks.onSuccess?.())
      .catch((error: unknown) => callbacks.onError?.(stillHereErrorMessage(error)));
  }, SNAPSHOT_SYNC_DELAY_MS);
}

export async function fetchStillHereSnapshot() {
  const snapshot = await apiRequest<StillHereData>("/api/me/bootstrap");
  return mergeData(snapshot);
}

export async function resetCurrentOwnerAccountData(authToken?: string) {
  return apiRequest<AccountDataResetResponse>("/api/me/account-data", {
    authToken,
    method: "DELETE",
  });
}

export async function fetchJournalEntries() {
  return apiRequest<JournalEntryListResponse>("/api/journal/entries");
}

export async function processJournalRecording(formData: FormData) {
  return apiRequest<JournalProcessResponse>("/api/journal/entries/process", {
    method: "POST",
    body: formData,
  });
}

export async function saveJournalEntry(
  entryId: string,
  payload: JournalSaveRequest,
) {
  return apiRequest<JournalSaveResponse>(`/api/journal/entries/${entryId}/save`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteJournalEntry(entryId: string) {
  return apiRequest<JournalDeleteResponse>(`/api/journal/entries/${entryId}`, {
    method: "DELETE",
  });
}

export async function cancelJournalEntry(entryId: string) {
  return apiRequest<JournalCancelResponse>(
    `/api/journal/entries/${entryId}/cancel`,
    {
      method: "POST",
    },
  );
}

export async function fetchAgentProposals() {
  return apiRequest<{ userId: string; proposals: AgentProposal[] }>(
    "/api/agent/proposals",
  );
}

export async function reviewAgentProposal(
  proposalId: string,
  payload: ProposalReviewRequest,
) {
  return apiRequest<ProposalReviewResponse>(
    `/api/agent/proposals/${proposalId}/review`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export async function saveStillHereSnapshot(snapshot: StillHereData) {
  const response = await apiRequest<SnapshotSaveResponse>(
    "/api/onboarding/snapshot",
    {
      method: "PUT",
      body: JSON.stringify(snapshot),
    },
  );

  return mergeData(response.snapshot);
}

export async function createCheckIn(
  mood: CheckInMood,
  note = "",
): Promise<CheckInRecord> {
  return apiRequest<CheckInRecord>("/api/check-ins", {
    method: "POST",
    body: JSON.stringify({
      mood,
      note,
      checkedInAt: new Date().toISOString(),
    }),
  });
}

export type RecentCheckInsResponse = {
  userId: string;
  records: CheckInRecord[];
};

export async function fetchRecentCheckIns(limit = 14): Promise<RecentCheckInsResponse> {
  return apiRequest<RecentCheckInsResponse>(`/api/check-ins/recent?limit=${limit}`);
}

export async function fetchReadinessReport() {
  return apiRequest<ReadinessReport>("/api/agent/readiness-report", {
    method: "POST",
  });
}

export async function fetchLivenessState() {
  return apiRequest<LivenessState>("/api/liveness/state");
}

export async function runLivenessCheck() {
  return apiRequest<LivenessCheckResponse>("/api/agent/liveness-check", {
    method: "POST",
  });
}

export async function simulateMissedCheckIn(daysAgo = 4) {
  return apiRequest<LivenessCheckResponse>(
    "/api/agent/simulate-missed-checkin",
    {
      method: "POST",
      body: JSON.stringify({ daysAgo }),
    },
  );
}

export async function fetchRecentAuditLogs() {
  return apiRequest<AuditLogRecord[]>("/api/audit/recent");
}

export type AgentTurnMessage = { role: "user" | "agent"; text: string };

// The live onboarding conversation thread is persisted here (sessionStorage) so
// navigating to the review/summary page and back resumes the QA in place. It is
// cleared when a fresh conversation begins (start page) or onboarding completes
// (success page). The captured data itself lives on the backend, not here.
export const ONBOARDING_LIVE_STATE_KEY = "stillhere.onboarding.live.v1";

export function clearOnboardingLiveState() {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.removeItem(ONBOARDING_LIVE_STATE_KEY);
  } catch {
    // Ignore storage access errors (private mode, quota, etc.).
  }
}

export type AgentTurnResponse = {
  reply: string;
  added: Record<string, number>;
  snapshot: StillHereData;
  readyToReview: boolean;
};

export async function agentOnboardingTurn(
  messages: AgentTurnMessage[],
): Promise<AgentTurnResponse> {
  const response = await apiRequest<AgentTurnResponse>(
    "/api/agent/onboarding-turn",
    {
      method: "POST",
      body: JSON.stringify({ messages }),
    },
  );
  return { ...response, snapshot: mergeData(response.snapshot) };
}

export function contactLabel(contact?: Contact) {
  if (!contact) {
    return "Unassigned";
  }

  return contact.relationship
    ? `${contact.name} (${contact.relationship})`
    : contact.name;
}

export function useStillHereData() {
  const [data, setDataState] = useState<StillHereData>(readLocalSnapshot);
  const [syncStatus, setSyncStatus] =
    useState<StillHereSyncStatus>("loading");
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const activeRef = useRef(true);
  const dataRef = useRef(data);

  useEffect(() => {
    return () => {
      activeRef.current = false;
    };
  }, []);

  useEffect(() => {
    dataRef.current = data;
    persistLocalSnapshot(data);
  }, [data]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrapBackend() {
      if (typeof window === "undefined") {
        return;
      }

      try {
        const remoteSnapshot = await fetchStillHereSnapshot();
        if (cancelled) {
          return;
        }

        dataRef.current = remoteSnapshot;
        persistLocalSnapshot(remoteSnapshot);
        setDataState(remoteSnapshot);

        if (!cancelled) {
          setSyncStatus("synced");
          setLastSyncError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setSyncStatus("local-only");
          setLastSyncError(stillHereErrorMessage(error));
        }
      }
    }

    void bootstrapBackend();

    return () => {
      cancelled = true;
    };
  }, []);

  const commitData = (
    updater: StillHereData | ((current: StillHereData) => StillHereData),
  ) => {
    const current = dataRef.current;
    const next = typeof updater === "function" ? updater(current) : updater;

    dataRef.current = next;
    persistLocalSnapshot(next);
    setDataState(next);
    setSyncStatus("saving");
    setLastSyncError(null);

    queueSnapshotSave(next, {
      onSuccess: () => {
        if (!activeRef.current) {
          return;
        }

        setSyncStatus("synced");
        setLastSyncError(null);
      },
      onError: (message) => {
        if (!activeRef.current) {
          return;
        }

        setSyncStatus("local-only");
        setLastSyncError(message);
      },
    });
  };

  const refreshFromBackend = async () => {
    setSyncStatus("loading");
    setLastSyncError(null);

    try {
      const snapshot = await fetchStillHereSnapshot();
      dataRef.current = snapshot;
      persistLocalSnapshot(snapshot);
      setDataState(snapshot);
      setSyncStatus("synced");
    } catch (error) {
      setSyncStatus("local-only");
      setLastSyncError(stillHereErrorMessage(error));
    }
  };

  const saveNow = async () => {
    setSyncStatus("saving");
    setLastSyncError(null);

    try {
      const snapshot = await saveStillHereSnapshot(dataRef.current);
      dataRef.current = snapshot;
      persistLocalSnapshot(snapshot);
      setDataState(snapshot);
      setSyncStatus("synced");
      return true;
    } catch (error) {
      setSyncStatus("local-only");
      setLastSyncError(stillHereErrorMessage(error));
      return false;
    }
  };

  return {
    data,
    syncStatus,
    lastSyncError,
    refreshFromBackend,
    saveNow,
    setData: commitData,
    updateSettings: (patch: Partial<ProfileSettings>) =>
      commitData((current) => ({
        ...current,
        settings: { ...current.settings, ...patch },
      })),
    addContact: () => {
      const id = createId("contact");
      commitData((current) => ({
        ...current,
        contacts: [
          ...current.contacts,
          {
            id,
            name: "",
            relationship: "",
            note: "",
            phone: "",
            email: "",
            whatsapp: "",
            roles: ["family_member"],
            deliveryMethods: ["phone"],
            executorRole: "",
            verified: false,
          },
        ],
      }));
      return id;
    },
    updateContact: (id: string, patch: Partial<Contact>) =>
      commitData((current) => ({
        ...current,
        contacts: current.contacts.map((contact) =>
          contact.id === id ? { ...contact, ...patch } : contact,
        ),
      })),
    removeContact: (id: string) =>
      commitData((current) => ({
        ...current,
        contacts: current.contacts.filter((contact) => contact.id !== id),
        assets: current.assets.map((asset) =>
          asset.beneficiaryContactId === id
            ? { ...asset, beneficiaryContactId: "" }
            : asset,
        ),
        wishes: current.wishes.map((wish) =>
          wish.recipientContactId === id
            ? { ...wish, recipientContactId: "" }
            : wish,
        ),
        routines: current.routines.map((routine) =>
          routine.recipientContactId === id
            ? { ...routine, recipientContactId: "" }
            : routine,
        ),
      })),
    addAsset: (patch?: Partial<Asset>) => {
      const id = createId("asset");
      commitData((current) => ({
        ...current,
        assets: [
          ...current.assets,
          {
            type: "Other",
            title: "",
            address: "",
            documentsLocation: "",
            notes: "",
            accessDetails: "",
            beneficiaryContactId: "",
            sensitivityLevel: "Medium",
            status: "Draft",
            ...patch,
            id,
          },
        ],
      }));
      return id;
    },
    updateAsset: (id: string, patch: Partial<Asset>) =>
      commitData((current) => ({
        ...current,
        assets: current.assets.map((asset) =>
          asset.id === id ? { ...asset, ...patch } : asset,
        ),
      })),
    removeAsset: (id: string) =>
      commitData((current) => ({
        ...current,
        assets: current.assets.filter((asset) => asset.id !== id),
      })),
    addBill: () => {
      const id = createId("bill");
      commitData((current) => ({
        ...current,
        bills: [
          ...current.bills,
          {
            id,
            serviceName: "",
            category: "",
            billingCycle: "Unknown",
            amount: "",
            accountEmail: "",
            cancelInstructions: "",
            notes: "",
            status: "Review later",
          },
        ],
      }));
      return id;
    },
    updateBill: (id: string, patch: Partial<BillSubscription>) =>
      commitData((current) => ({
        ...current,
        bills: current.bills.map((bill) =>
          bill.id === id ? { ...bill, ...patch } : bill,
        ),
      })),
    removeBill: (id: string) =>
      commitData((current) => ({
        ...current,
        bills: current.bills.filter((bill) => bill.id !== id),
      })),
    addDigitalAccount: () => {
      const id = createId("digital");
      commitData((current) => ({
        ...current,
        digitalAccounts: [
          ...current.digitalAccounts,
          {
            id,
            serviceName: "",
            accountEmail: "",
            username: "",
            loginUrl: "",
            recoveryInstructions: "",
            sensitivityLevel: "Medium",
          },
        ],
      }));
      return id;
    },
    updateDigitalAccount: (id: string, patch: Partial<DigitalAccount>) =>
      commitData((current) => ({
        ...current,
        digitalAccounts: current.digitalAccounts.map((account) =>
          account.id === id ? { ...account, ...patch } : account,
        ),
      })),
    removeDigitalAccount: (id: string) =>
      commitData((current) => ({
        ...current,
        digitalAccounts: current.digitalAccounts.filter(
          (account) => account.id !== id,
        ),
      })),
    addWish: () => {
      const id = createId("wish");
      commitData((current) => ({
        ...current,
        wishes: [
          ...current.wishes,
          {
            id,
            title: "",
            recipientContactId: "",
            message: "",
            channel: "Text message",
            frequency: "One-time",
          },
        ],
      }));
      return id;
    },
    updateWish: (id: string, patch: Partial<PersonalWish>) =>
      commitData((current) => ({
        ...current,
        wishes: current.wishes.map((wish) =>
          wish.id === id ? { ...wish, ...patch } : wish,
        ),
      })),
    removeWish: (id: string) =>
      commitData((current) => ({
        ...current,
        wishes: current.wishes.filter((wish) => wish.id !== id),
      })),
    addRoutine: (patch?: Partial<Routine>) => {
      const id = createId("routine");
      commitData((current) => ({
        ...current,
        routines: [
          ...current.routines,
          {
            title: "",
            recipient: "",
            recipientContactId: "",
            frequency: "One-time",
            dateRule: "Immediate after verification",
            channel: "Voice Call",
            actionMessage: "",
            useVoiceClone: false,
            status: "Draft",
            ...patch,
            id,
          },
        ],
      }));
      return id;
    },
    updateRoutine: (id: string, patch: Partial<Routine>) =>
      commitData((current) => ({
        ...current,
        routines: current.routines.map((routine) =>
          routine.id === id ? { ...routine, ...patch } : routine,
        ),
      })),
    removeRoutine: (id: string) =>
      commitData((current) => ({
        ...current,
        routines: current.routines.filter((routine) => routine.id !== id),
      })),
    resetDemoData: () => commitData(createBlankStillHereData()),
  };
}
