"use client";

import { useEffect, useState } from "react";

const STORAGE_KEY = "stillhere.editable-demo.v1";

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

export function contactLabel(contact?: Contact) {
  if (!contact) {
    return "Unassigned";
  }

  return contact.relationship
    ? `${contact.name} (${contact.relationship})`
    : contact.name;
}

export function useStillHereData() {
  const [data, setData] = useState<StillHereData>(() => {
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
  });

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  const commitData = (
    updater: StillHereData | ((current: StillHereData) => StillHereData),
  ) => {
    setData((current) => {
      const next = typeof updater === "function" ? updater(current) : updater;

      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      }

      return next;
    });
  };

  return {
    data,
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
