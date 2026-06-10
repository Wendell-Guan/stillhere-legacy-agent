// Shared contracts for admin spotlight — single source of truth
// for page.tsx, StateMachineMap, LiveLogFeed, OperatorControls

// ── Liveness domain ──────────────────────────────────────────

export type LivenessState =
  | "ACTIVE" | "CHECKIN_MISSED" | "AT_RISK" | "UNRESPONSIVE" | "VERIFYING"
  | "CONFIRMED_UNAVAILABLE" | "LEGACY_EXECUTION_READY" | "EXECUTING"
  | "ESCALATED" | "PAUSED" | "ARCHIVED";

export const ALL_STATES: LivenessState[] = [
  "ACTIVE","CHECKIN_MISSED","AT_RISK","UNRESPONSIVE","VERIFYING",
  "CONFIRMED_UNAVAILABLE","LEGACY_EXECUTION_READY","EXECUTING","ESCALATED","PAUSED","ARCHIVED",
];

export const STATE_LABELS: Record<LivenessState, string> = {
  ACTIVE: "User is active and checking in",
  CHECKIN_MISSED: "Missed a scheduled check-in",
  AT_RISK: "Multiple missed check-ins — gentle reminder sent",
  UNRESPONSIVE: "Long-term no response — trusted contacts alerted",
  VERIFYING: "Awaiting confirmation from contacts / executor / human review",
  CONFIRMED_UNAVAILABLE: "Confirmed unreachable (missing / seriously ill / deceased)",
  LEGACY_EXECUTION_READY: "Conditions met for legacy task execution",
  EXECUTING: "Executing pre-authorized legacy tasks",
  ESCALATED: "System uncertain — escalated to human review",
  PAUSED: "Risk too high — execution paused",
  ARCHIVED: "All tasks complete — account archived",
};

export const STATE_COLOR: Record<LivenessState, string> = {
  ACTIVE: "#6aa139", CHECKIN_MISSED: "#ef9e20", AT_RISK: "#e07a1a",
  UNRESPONSIVE: "#d94f4f", VERIFYING: "#a68bf7", CONFIRMED_UNAVAILABLE: "#7b2d2d",
  LEGACY_EXECUTION_READY: "#2d7bbf", EXECUTING: "#1a5fa8",
  ESCALATED: "#b54e9e", PAUSED: "#8a8a8a", ARCHIVED: "#4a4a4a",
};

export const MOOD_COLOR: Record<string, string> = {
  calm: "#a68bf7", hopeful: "#e75896", tired: "#ef9e20", grateful: "#6aa139",
};

// ── State-machine layout ─────────────────────────────────────

/** D-01 main pipeline (soft path left-to-right) */
export const MAIN_PIPELINE: LivenessState[] = [
  "ACTIVE","CHECKIN_MISSED","AT_RISK","UNRESPONSIVE","VERIFYING",
  "CONFIRMED_UNAVAILABLE","LEGACY_EXECUTION_READY",
];

/** D-01 branch / side states */
export const BRANCH_STATES: LivenessState[] = [
  "ESCALATED","PAUSED","EXECUTING","ARCHIVED",
];

// ── Agent roster (D-07 — real emitters only, no Guardian/Policy) ──

export const AGENT_NAMES: readonly string[] = [
  "StatusDetection",
  "HumanEscalation",
  "EmailDelivery",
  "AdminOverride",
  "LivenessAgent",
  "ReminderAgent",
] as const;

// ── Admin domain types (existing) ────────────────────────────

export type AdminUserRow = {
  userId: string; email: string; displayName: string;
  livenessState: LivenessState; lastCheckInAt: string | null;
  checkInCount: number; createdAt: string | null;
};

export type AdminUserDetail = AdminUserRow & {
  contactCount: number; assetCount: number; billCount: number;
  digitalAccountCount: number; wishCount: number; routineCount: number;
  journalCount: number;
  recentCheckIns: { id: string; mood: string; note: string; checkedInAt: string }[];
  recentAuditLogs: { eventType: string; summary: string; createdAt: string }[];
  profileSettings: Record<string, unknown>;
  googleSignals: { source: string; label: string; summary: string; syncedAt: string }[];
};

export type AdminStats = {
  totalUsers: number; totalCheckIns: number;
  totalJournalEntries: number; totalAuditLogs: number;
};

// ── Agent feed types (D-11) ──────────────────────────────────

export type AgentFeedRow = {
  id: string;
  agentName: string;
  eventType: string;
  summary: string;
  evidence: string[];
  result: Record<string, unknown>;
  createdAt: string;
};

export type AgentFeedResponse = {
  userId: string;
  livenessState: LivenessState;
  recentFeed: AgentFeedRow[];
};

// ── Component prop interfaces (downstream plans bind to these) ─

export interface StateMachineMapProps {
  livenessState: LivenessState;
  visitedStates: Set<string>;
}

export interface LiveLogFeedProps {
  feed: AgentFeedRow[];
  rosterLastSeen: Record<string, string>;
}

export interface OperatorControlsProps {
  userId: string;
  livenessState: LivenessState;
  simulateDaysAgo: number;
  budgetUserId: string;
  onAfterDriver: () => void;
  bumpSimulate: () => void;
  resetSimulate: () => void;
}
