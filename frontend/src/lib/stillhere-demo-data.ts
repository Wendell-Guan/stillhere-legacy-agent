import {
  Bell,
  Briefcase,
  CheckCircle2,
  Clock3,
  Contact,
  HeartPulse,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type SetupStatus = "complete" | "missing" | "partial";

export type SetupTask = {
  id: string;
  label: string;
  description: string;
  status: SetupStatus;
  href: string;
  Icon: LucideIcon;
};

export type AssetSummary = {
  id: string;
  type: string;
  label: string;
  detail: string;
  status: "Secured" | "Needs review";
};

export type RoutineSummary = {
  id: string;
  label: string;
  recipient: string;
  schedule: string;
  channel: string;
};

export type VerificationStep = {
  id: string;
  label: string;
  description: string;
  status: "ready" | "pending" | "locked";
};

export type AuthVerificationStep = {
  id: string;
  label: string;
  detail: string;
};

export type RecipientPreview = {
  id: string;
  label: string;
  recipient: string;
  description: string;
};

export const productDisclaimer =
  "StillHere manages legacy delivery and context. It is not a legal will replacement.";

export const setupTasks: SetupTask[] = [
  {
    id: "persona",
    label: "Choose agent persona",
    description: "Decide whether StillHere speaks as your first-person avatar or a caretaker.",
    status: "complete",
    href: "/profile",
    Icon: Contact,
  },
  {
    id: "emergency-contact",
    label: "Add emergency contact",
    description: "Name the person who can verify your status before any delivery-ready state.",
    status: "missing",
    href: "/profile",
    Icon: ShieldCheck,
  },
  {
    id: "assets",
    label: "Add protected assets",
    description: "Start the list of accounts, property, and fallback instructions recipients may need.",
    status: "partial",
    href: "/profile/plan#assets",
    Icon: Briefcase,
  },
  {
    id: "secret",
    label: "Set recipient unlock phrase",
    description: "Create a phrase that future recipient flows can ask for before previewing scoped context.",
    status: "missing",
    href: "/profile/secret",
    Icon: KeyRound,
  },
  {
    id: "routines",
    label: "Review social routines",
    description: "Confirm birthday, thanks, farewell, or check-in routines before they can be scheduled.",
    status: "partial",
    href: "/profile/plan#routines",
    Icon: Bell,
  },
];

export const assetSummaries: AssetSummary[] = [
  {
    id: "home",
    type: "Real Estate",
    label: "Seattle Family Home",
    detail: "Address captured; ownership evidence still needs review.",
    status: "Needs review",
  },
  {
    id: "bank",
    type: "Bank Account",
    label: "Chase Savings",
    detail: "Account hint recorded without exposing full credentials.",
    status: "Secured",
  },
  {
    id: "wallet",
    type: "Crypto Wallet",
    label: "Ledger Nano X",
    detail: "Seed phrase placeholder is not real data in Phase 1.",
    status: "Needs review",
  },
];

export const routineSummaries: RoutineSummary[] = [
  {
    id: "birthday",
    label: "David's Birthday Wish",
    recipient: "David",
    schedule: "Every Aug 13 after verified trigger",
    channel: "Voice call draft",
  },
  {
    id: "sister",
    label: "Final Goodbye",
    recipient: "Sarah",
    schedule: "One-time after verified trigger",
    channel: "Message preview",
  },
];

export const livenessSummary = {
  label: "Healthy",
  nextCheckIn: "Tomorrow by 8:00 PM",
  lastCheckIn: "Today",
  Icon: HeartPulse,
};

export const dashboardStats = [
  { label: "Setup tasks", value: "2 of 5 ready", Icon: CheckCircle2 },
  { label: "Next check-in", value: "Tomorrow", Icon: Clock3 },
  { label: "Delivery release", value: "Locked", Icon: LockKeyhole },
];

export const verificationSteps: VerificationStep[] = [
  {
    id: "identity",
    label: "Confirm emergency-contact identity",
    description: "Future backend work will require authenticated contact verification.",
    status: "ready",
  },
  {
    id: "status",
    label: "Submit status confirmation",
    description: "A missed check-in alone never releases private content.",
    status: "pending",
  },
  {
    id: "review",
    label: "StillHere review gate",
    description: "Delivery remains locked until escalation policy and audit checks pass.",
    status: "locked",
  },
];

export const authVerificationSteps: AuthVerificationStep[] = [
  {
    id: "email",
    label: "Email verification",
    detail: "Future Firebase Auth work will confirm the owner controls this address.",
  },
  {
    id: "recovery",
    label: "Recovery path",
    detail: "StillHere will ask for recovery options before sensitive setup can be trusted.",
  },
  {
    id: "session",
    label: "Session handoff",
    detail: "After verification, the app returns the owner to setup without releasing private content.",
  },
];

export const recipientPreview: RecipientPreview[] = [
  {
    id: "note",
    label: "Context note",
    recipient: "Sarah",
    description: "A benign preview of the kind of scoped context a verified recipient may see.",
  },
  {
    id: "asset",
    label: "Asset category",
    recipient: "Sarah",
    description: "Shows category and next-step context only, not passwords or private secrets.",
  },
  {
    id: "routine",
    label: "Routine preview",
    recipient: "David",
    description: "Shows that a message exists for review after verification, without revealing private payloads.",
  },
];

export function getSetupCompletion(tasks: SetupTask[] = setupTasks) {
  const weight = tasks.reduce((total, task) => {
    if (task.status === "complete") return total + 1;
    if (task.status === "partial") return total + 0.5;
    return total;
  }, 0);

  return Math.round((weight / tasks.length) * 100);
}

export function getMissingSetupTasks(tasks: SetupTask[] = setupTasks) {
  return tasks.filter((task) => task.status !== "complete");
}
