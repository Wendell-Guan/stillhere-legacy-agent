"use client";

import { useEffect, useRef, useState } from "react";

const STORAGE_KEY = "stillhere.editable-demo.v1";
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
  | "legacy_recipient";

export type Contact = {
  id: string;
  name: string;
  relationship: string;
  note: string;
  phone: string;
  email: string;
  whatsapp: string;
  roles: ContactRole[];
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
  | "LEGACY_MODE_READY"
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

export function createId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export const defaultStillHereData: StillHereData = {
  contacts: [
    {
      id: "contact_lily",
      name: "Lily Chen",
      relationship: "Daughter",
      note: "Lives nearby",
      phone: "",
      email: "",
      whatsapp: "",
      roles: ["family_member", "legacy_recipient"],
      verified: false,
    },
    {
      id: "contact_daniel",
      name: "Daniel Chen",
      relationship: "Son",
      note: "Seattle",
      phone: "",
      email: "",
      whatsapp: "",
      roles: ["family_member", "legacy_recipient"],
      verified: false,
    },
    {
      id: "contact_emma",
      name: "Emma Chen",
      relationship: "Sister",
      note: "Helps with appointments",
      phone: "+1 (206) 555-0189",
      email: "",
      whatsapp: "",
      roles: ["family_member", "emergency_contact"],
      verified: true,
    },
  ],
  assets: [
    {
      id: "asset_seattle_home",
      type: "Real Estate",
      title: "Seattle home",
      address: "",
      documentsLocation: "Blue folder in bedroom drawer",
      notes: "Family home",
      accessDetails: "",
      beneficiaryContactId: "contact_lily",
      sensitivityLevel: "Medium",
      status: "Needs review",
    },
    {
      id: "asset_chase_savings",
      type: "Bank Account",
      title: "Chase Savings",
      address: "",
      documentsLocation: "",
      notes: "Ending in 4092",
      accessDetails: "See physical safe for detailed access instructions.",
      beneficiaryContactId: "",
      sensitivityLevel: "High",
      status: "Draft",
    },
    {
      id: "asset_ledger",
      type: "Crypto Wallet",
      title: "Ledger Nano X",
      address: "",
      documentsLocation: "Safe deposit box",
      notes: "Seed phrase should be encrypted before production storage.",
      accessDetails: "",
      beneficiaryContactId: "",
      sensitivityLevel: "High",
      status: "Secured",
    },
  ],
  bills: [
    {
      id: "bill_phone",
      serviceName: "Phone bill",
      category: "Utilities",
      billingCycle: "Monthly",
      amount: "",
      accountEmail: "",
      cancelInstructions: "",
      notes: "Keep active until emergency contacts are reached.",
      status: "Review later",
    },
    {
      id: "bill_storage",
      serviceName: "Storage unit",
      category: "Storage",
      billingCycle: "Monthly",
      amount: "",
      accountEmail: "",
      cancelInstructions: "",
      notes: "Family photos may be inside.",
      status: "Review later",
    },
  ],
  digitalAccounts: [
    {
      id: "digital_google",
      serviceName: "Google account",
      accountEmail: "",
      username: "",
      loginUrl: "https://accounts.google.com",
      recoveryInstructions: "",
      sensitivityLevel: "High",
    },
    {
      id: "digital_coinbase",
      serviceName: "Coinbase",
      accountEmail: "",
      username: "",
      loginUrl: "https://www.coinbase.com",
      recoveryInstructions: "",
      sensitivityLevel: "High",
    },
    {
      id: "digital_metamask",
      serviceName: "MetaMask",
      accountEmail: "",
      username: "",
      loginUrl: "",
      recoveryInstructions: "Do not store seed phrase in plaintext.",
      sensitivityLevel: "High",
    },
  ],
  wishes: [
    {
      id: "wish_photo_albums",
      title: "Photo albums for daughter",
      recipientContactId: "contact_lily",
      message: "Give the family photo albums to Lily.",
      channel: "Text message",
      frequency: "One-time",
    },
    {
      id: "wish_family_stories",
      title: "Family stories for Leo",
      recipientContactId: "",
      message: "Share family stories with Leo.",
      channel: "Email",
      frequency: "One-time",
    },
  ],
  routines: [
    {
      id: "routine_david_birthday",
      title: "David's Birthday Wish",
      recipient: "David (Son)",
      recipientContactId: "",
      frequency: "Annual",
      dateRule: "Aug 13",
      channel: "Voice Call",
      actionMessage: "Tell him I'm proud of him.",
      useVoiceClone: true,
      status: "Active",
    },
    {
      id: "routine_final_goodbye",
      title: "Final Goodbye",
      recipient: "Sarah (Sister)",
      recipientContactId: "",
      frequency: "One-time",
      dateRule: "Immediate after verification",
      channel: "WhatsApp",
      actionMessage: "Send a final goodbye voice note.",
      useVoiceClone: false,
      status: "Draft",
    },
  ],
  settings: {
    agentPersonaMode: "first",
    language: "English (US)",
    dailyReminderEnabled: true,
    checkInFrequencyDays: 1,
    emergencyVerifyAfterDays: 7,
    secretPassphrase: "The red fox jumps at midnight",
    billingApiQuotaStatus: "Active",
    voiceCloneConsent: false,
  },
};

function mergeData(raw: unknown): StillHereData {
  const candidate = raw as Partial<StillHereData>;

  return {
    contacts: candidate.contacts ?? defaultStillHereData.contacts,
    assets: candidate.assets ?? defaultStillHereData.assets,
    bills: candidate.bills ?? defaultStillHereData.bills,
    digitalAccounts:
      candidate.digitalAccounts ?? defaultStillHereData.digitalAccounts,
    wishes: candidate.wishes ?? defaultStillHereData.wishes,
    routines: candidate.routines ?? defaultStillHereData.routines,
    settings: {
      ...defaultStillHereData.settings,
      ...(candidate.settings ?? {}),
    },
  };
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Backend is unavailable";
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);

  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  // Inject Firebase ID Token if authenticated
  if (typeof window !== "undefined") {
    const token = sessionStorage.getItem("firebase_id_token");
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  return (await response.json()) as T;
}

function persistLocalSnapshot(snapshot: StillHereData) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}

function readLocalSnapshot() {
  if (typeof window === "undefined") {
    return defaultStillHereData;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return mergeData(JSON.parse(raw));
    }
  } catch {
    return defaultStillHereData;
  }

  return defaultStillHereData;
}

function countFilled(values: string[]) {
  return values.filter((value) => value.trim()).length;
}

function snapshotCompleteness(snapshot: StillHereData) {
  return (
    snapshot.contacts.reduce(
      (total, contact) =>
        total +
        countFilled([
          contact.name,
          contact.relationship,
          contact.phone,
          contact.email,
          contact.whatsapp,
        ]) +
        contact.roles.length,
      0,
    ) +
    snapshot.assets.reduce(
      (total, asset) =>
        total +
        countFilled([
          asset.title,
          asset.address,
          asset.documentsLocation,
          asset.notes,
          asset.accessDetails,
          asset.beneficiaryContactId,
        ]),
      0,
    ) +
    snapshot.bills.reduce(
      (total, bill) =>
        total +
        countFilled([
          bill.serviceName,
          bill.category,
          bill.amount,
          bill.accountEmail,
          bill.cancelInstructions,
          bill.notes,
        ]),
      0,
    ) +
    snapshot.digitalAccounts.reduce(
      (total, account) =>
        total +
        countFilled([
          account.serviceName,
          account.accountEmail,
          account.username,
          account.loginUrl,
          account.recoveryInstructions,
        ]),
      0,
    ) +
    snapshot.wishes.reduce(
      (total, wish) =>
        total +
        countFilled([
          wish.title,
          wish.recipientContactId,
          wish.message,
          wish.channel,
        ]),
      0,
    ) +
    snapshot.routines.reduce(
      (total, routine) =>
        total +
        countFilled([
          routine.title,
          routine.recipient,
          routine.recipientContactId,
          routine.dateRule,
          routine.actionMessage,
        ]) +
        (routine.useVoiceClone ? 1 : 0),
      0,
    ) +
    countFilled([
      snapshot.settings.secretPassphrase,
      snapshot.settings.language,
      snapshot.settings.billingApiQuotaStatus,
    ])
  );
}

function chooseInitialSnapshot(local: StillHereData, remote: StillHereData) {
  return snapshotCompleteness(local) >= snapshotCompleteness(remote)
    ? local
    : remote;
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
      .catch((error: unknown) => callbacks.onError?.(errorMessage(error)));
  }, SNAPSHOT_SYNC_DELAY_MS);
}

export async function fetchStillHereSnapshot() {
  const snapshot = await apiRequest<StillHereData>("/api/me/bootstrap");
  return mergeData(snapshot);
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

export type AgentTurnResponse = {
  reply: string;
  added: Record<string, number>;
  snapshot: StillHereData;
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

        const localSnapshot = dataRef.current;
        const nextSnapshot = chooseInitialSnapshot(localSnapshot, remoteSnapshot);
        const shouldPushLocalSnapshot = nextSnapshot === localSnapshot;

        dataRef.current = nextSnapshot;
        persistLocalSnapshot(nextSnapshot);
        setDataState(nextSnapshot);

        if (shouldPushLocalSnapshot) {
          await saveStillHereSnapshot(nextSnapshot);
        }

        if (!cancelled) {
          setSyncStatus("synced");
          setLastSyncError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setSyncStatus("local-only");
          setLastSyncError(errorMessage(error));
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
      setLastSyncError(errorMessage(error));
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
    } catch (error) {
      setSyncStatus("local-only");
      setLastSyncError(errorMessage(error));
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
    resetDemoData: () => commitData(defaultStillHereData),
  };
}
