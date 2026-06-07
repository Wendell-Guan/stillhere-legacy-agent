"use client";

import {
  AlertTriangle,
  BookOpen,
  Clock3,
  HeartPulse,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  Settings,
  ShieldAlert,
} from "lucide-react";
import type { User as FirebaseUser } from "firebase/auth";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ActionRow,
  AppButton,
  AppCard,
  AppHeader,
  AppScreen,
  IconBadge,
} from "@/components/AppUI";
import { useAuth } from "@/components/AuthContext";
import { productDisclaimer } from "@/lib/stillhere-demo-data";
import type {
  AuditLogRecord,
  LivenessState,
  StillHereData,
} from "@/lib/stillhere-data";
import {
  contactLabel,
  fetchLivenessState,
  fetchRecentAuditLogs,
  runLivenessCheck,
  simulateMissedCheckIn,
  useStillHereData,
} from "@/lib/stillhere-data";

function getAccountName(user: FirebaseUser | null) {
  if (user?.displayName?.trim()) {
    return user.displayName;
  }

  if (user?.email) {
    return user.email.split("@")[0];
  }

  return "StillHere owner";
}

function getAccountEmail(user: FirebaseUser | null) {
  return user?.email ?? "Demo account";
}

function getAccountInitial(user: FirebaseUser | null) {
  const source = getAccountName(user) || getAccountEmail(user);
  return source.trim().charAt(0).toUpperCase() || "S";
}

function getProviderLabel(user: FirebaseUser | null) {
  const providerId = user?.providerData?.[0]?.providerId;

  if (!providerId) {
    return "Demo mode";
  }

  if (providerId === "google.com") {
    return "Google";
  }

  if (providerId === "password") {
    return "Email";
  }

  return providerId.replace(".com", "");
}

function getPlanReadiness(data: StillHereData) {
  const checks = [
    {
      label: "Verified emergency contact",
      ready: data.contacts.some(
        (contact) =>
          contact.roles.includes("emergency_contact") &&
          contact.verified &&
          Boolean(contact.phone || contact.email || contact.whatsapp),
      ),
    },
    {
      label: "Protected property or assets",
      ready: data.assets.some(
        (asset) =>
          asset.title.trim() &&
          (asset.documentsLocation.trim() ||
            asset.accessDetails.trim() ||
            asset.notes.trim()),
      ),
    },
    {
      label: "Digital account recovery notes",
      ready: data.digitalAccounts.every(
        (account) =>
          !account.serviceName.trim() ||
          account.loginUrl.trim() ||
          account.recoveryInstructions.trim(),
      ),
    },
    {
      label: "Bills and subscriptions",
      ready: data.bills.some(
        (bill) => bill.serviceName.trim() && bill.notes.trim(),
      ),
    },
    {
      label: "Assigned personal wishes",
      ready:
        data.wishes.length > 0 &&
        data.wishes.every(
          (wish) => wish.title.trim() && wish.recipientContactId.trim(),
        ),
    },
    {
      label: "Future routines reviewed",
      ready:
        data.routines.length > 0 &&
        data.routines.every(
          (routine) =>
            routine.title.trim() &&
            (routine.recipientContactId.trim() || routine.recipient.trim()) &&
            routine.actionMessage.trim(),
        ),
    },
    {
      label: "Recipient unlock phrase",
      ready: data.settings.secretPassphrase.trim().length > 0,
    },
  ];

  const readyCount = checks.filter((check) => check.ready).length;

  return {
    completion: Math.round((readyCount / checks.length) * 100),
    missing: checks.filter((check) => !check.ready),
  };
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "Not recorded";
  }

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function livenessTone(state?: LivenessState["state"]) {
  if (state === "ACTIVE") {
    return "success";
  }

  if (state === "CHECKIN_MISSED" || state === "AT_RISK") {
    return "warning";
  }

  if (state === "UNRESPONSIVE") {
    return "danger";
  }

  return "neutral";
}

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const { data } = useStillHereData();
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [liveness, setLiveness] = useState<LivenessState | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [isCheckingLiveness, setIsCheckingLiveness] = useState(false);
  const [livenessError, setLivenessError] = useState<string | null>(null);
  const accountName = getAccountName(user);
  const accountEmail = getAccountEmail(user);
  const accountInitial = getAccountInitial(user);
  const providerLabel = getProviderLabel(user);
  const readiness = getPlanReadiness(data);
  const emergencyContact = data.contacts.find((contact) =>
    contact.roles.includes("emergency_contact"),
  );

  const refreshLiveness = useCallback(async () => {
    setLivenessError(null);
    try {
      const [state, logs] = await Promise.all([
        fetchLivenessState(),
        fetchRecentAuditLogs(),
      ]);
      setLiveness(state);
      setAuditLogs(logs.slice(0, 3));
    } catch {
      setLivenessError("Liveness Agent is waiting for backend access.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshLiveness();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [refreshLiveness]);

  const handleRunLivenessCheck = async () => {
    setIsCheckingLiveness(true);
    setLivenessError(null);
    try {
      const response = await runLivenessCheck();
      setLiveness(response.currentState);
      const logs = await fetchRecentAuditLogs();
      setAuditLogs(logs.slice(0, 3));
    } catch {
      setLivenessError("Could not run the Liveness Agent.");
    } finally {
      setIsCheckingLiveness(false);
    }
  };

  const handleSimulateMissedCheckIn = async () => {
    setIsCheckingLiveness(true);
    setLivenessError(null);
    try {
      const response = await simulateMissedCheckIn(4);
      setLiveness(response.currentState);
      const logs = await fetchRecentAuditLogs();
      setAuditLogs(logs.slice(0, 3));
    } catch {
      setLivenessError("Could not simulate a missed check-in.");
    } finally {
      setIsCheckingLiveness(false);
    }
  };

  const confirmSignOut = async () => {
    setIsSigningOut(true);
    try {
      await logout();
    } finally {
      setIsSigningOut(false);
      setShowSignOutConfirm(false);
    }
  };

  return (
    <AppScreen
      aria-label="StillHere account and safety"
    >
      <AppHeader
        subtitle="Account, safety, and legacy controls"
        title="Profile"
      />

      <AppCard
        aria-label="Account identity"
        className="mb-4 overflow-hidden"
      >
        <div className="flex items-center gap-4">
          <span
            aria-label={`${accountName} avatar`}
            className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eee6ff] bg-cover bg-center font-serif text-2xl font-semibold text-[var(--accent)]"
            style={
              user?.photoURL
                ? { backgroundImage: `url(${user.photoURL})` }
                : undefined
            }
          >
            {user?.photoURL ? null : accountInitial}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-serif text-2xl font-semibold leading-tight text-[var(--ink)]">
              {accountName}
            </h2>
            <p className="mt-1 flex min-w-0 items-center gap-2 text-sm text-[var(--muted)]">
              <Mail aria-hidden="true" className="shrink-0" size={15} />
              <span className="truncate">{accountEmail}</span>
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <span className="rounded-xl bg-[#f8f2fb] px-3 py-2">
            <span className="block text-xs font-semibold text-[var(--muted)]">
              Sign-in
            </span>
            <span className="mt-1 block text-sm font-bold text-[var(--ink)]">
              {providerLabel}
            </span>
          </span>
          <span className="rounded-xl bg-emerald-50 px-3 py-2">
            <span className="block text-xs font-semibold text-emerald-700">
              Account
            </span>
            <span className="mt-1 block text-sm font-bold text-emerald-800">
              {user?.emailVerified ? "Verified" : user ? "Signed in" : "Demo"}
            </span>
          </span>
        </div>
      </AppCard>

      <section className="app-section-stack">
        <Link
          className="app-card app-card-interactive block"
          href="/profile/plan"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <IconBadge icon={BookOpen} />
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-[var(--ink)]">
                  My Legacy Plan
                </h2>
                <p className="mt-1 text-sm leading-5 text-[var(--muted)]">
                  Contacts, property, documents, routines, and wishes.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="font-serif text-4xl font-semibold leading-none text-[var(--ink)]">
                {readiness.completion}%
              </p>
              <p className="mt-1 text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
                plan readiness
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                readiness.missing.length
                  ? "bg-amber-50 text-amber-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {readiness.missing.length
                ? `${readiness.missing.length} need attention`
                : "Ready"}
            </span>
          </div>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#efe6f4]">
            <div
              aria-label={`${readiness.completion}% legacy plan ready`}
              className="h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${readiness.completion}%` }}
            />
          </div>
        </Link>

        <AppCard>
          <div className="flex items-start gap-4">
            <IconBadge
              icon={ShieldAlert}
              tone={emergencyContact ? "success" : "danger"}
            />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[var(--ink)]">
                Emergency contact
              </h2>
              <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                {emergencyContact
                  ? `${contactLabel(emergencyContact)} is listed for future verification.`
                  : "Add a trusted person before any delivery-ready state can be trusted."}
              </p>
            </div>
          </div>
        </AppCard>

        <div className="grid grid-cols-1 gap-4">
          <AppCard>
            <div className="flex items-start gap-4">
              <IconBadge icon={HeartPulse} tone={livenessTone(liveness?.state)} />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-[var(--ink)]">
                  Check-in health is {liveness?.state.replaceAll("_", " ") ?? "loading"}
                </h2>
                <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                  Last check-in: {formatDateTime(liveness?.lastCheckInAt ?? null)}.
                  Next expected:{" "}
                  {formatDateTime(liveness?.nextExpectedCheckInAt ?? null)}.
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <span className="rounded-xl bg-[#f8f2fb] px-2 py-2">
                    <span className="block font-serif text-xl font-semibold text-[var(--ink)]">
                      {liveness?.missedWindows ?? 0}
                    </span>
                    <span className="block text-[10px] font-bold text-[var(--muted)]">
                      missed
                    </span>
                  </span>
                  <span className="rounded-xl bg-[#f8f2fb] px-2 py-2">
                    <span className="block font-serif text-xl font-semibold text-[var(--ink)]">
                      {liveness?.riskLevel ?? "-"}
                    </span>
                    <span className="block text-[10px] font-bold text-[var(--muted)]">
                      risk
                    </span>
                  </span>
                  <span className="rounded-xl bg-[#f8f2fb] px-2 py-2">
                    <span className="block font-serif text-xl font-semibold text-[var(--ink)]">
                      {liveness?.checkInFrequencyDays ?? data.settings.checkInFrequencyDays}
                    </span>
                    <span className="block text-[10px] font-bold text-[var(--muted)]">
                      days
                    </span>
                  </span>
                </div>
                {liveness?.recommendedNextAction ? (
                  <p className="mt-3 rounded-xl bg-[#fff8e8] px-3 py-2 text-xs font-semibold leading-5 text-[#6d5520]">
                    Next action: {liveness.recommendedNextAction.replaceAll("_", " ")}
                  </p>
                ) : null}
                {liveness?.evidence?.length ? (
                  <ul className="mt-3 space-y-1 text-xs leading-5 text-[var(--muted)]">
                    {liveness.evidence.slice(0, 2).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
                {auditLogs.length ? (
                  <div className="mt-3 border-t border-[#efe6f4] pt-3">
                    <p className="text-xs font-bold uppercase text-[var(--muted)]">
                      Latest audit
                    </p>
                    <ul className="mt-2 space-y-1 text-xs leading-5 text-[var(--muted)]">
                      {auditLogs.map((log) => (
                        <li key={log.id}>{log.summary}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {livenessError ? (
                  <p className="mt-3 text-xs font-semibold text-red-500">
                    {livenessError}
                  </p>
                ) : null}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <AppButton
                    className="min-h-11"
                    disabled={isCheckingLiveness}
                    onClick={handleRunLivenessCheck}
                    variant="secondary"
                  >
                    Run check
                  </AppButton>
                  <AppButton
                    className="min-h-11"
                    disabled={isCheckingLiveness}
                    onClick={handleSimulateMissedCheckIn}
                    variant="primary"
                  >
                    Simulate missed
                  </AppButton>
                </div>
              </div>
            </div>
          </AppCard>

          <AppCard>
            <div className="flex items-start gap-4">
              <IconBadge icon={LockKeyhole} tone="neutral" />
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-[var(--ink)]">
                  Delivery remains locked
                </h2>
                <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                  Private legacy content requires future identity, escalation,
                  and audit gates before any release.
                </p>
              </div>
            </div>
          </AppCard>
        </div>

        <AppCard>
          <div className="flex items-start gap-4">
            <IconBadge icon={Clock3} tone="warning" />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[var(--ink)]">
                Disconnection thresholds
              </h2>
              <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                Strong reminder after {data.settings.checkInFrequencyDays + 2}{" "}
                missed days, emergency-contact verification after{" "}
                {data.settings.emergencyVerifyAfterDays}.
              </p>
            </div>
          </div>
        </AppCard>

        <ActionRow
          description="Set a phrase for future scoped unlock flows"
          href="/profile/secret"
          icon={KeyRound}
          title="Recipient unlock phrase"
        />

        <ActionRow
          description="Language and reminder preferences"
          href="/profile/settings"
          icon={Settings}
          title="Account settings"
          tone="neutral"
        />
      </section>

      <p className="mt-6 rounded-2xl border border-[#eadbb8] bg-[#fff8e8] p-4 text-sm leading-6 text-[#6d5520]">
        {productDisclaimer}
      </p>

      <section className="mt-5">
        <AppButton
          className="w-full"
          onClick={() => setShowSignOutConfirm(true)}
          variant="danger"
        >
          <LogOut aria-hidden="true" size={17} strokeWidth={2.4} />
          Sign out
        </AppButton>
      </section>

      {showSignOutConfirm ? (
        <div
          aria-labelledby="signout-title"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/28 px-5 pb-6 backdrop-blur-sm"
          role="dialog"
        >
          <div className="w-full max-w-[390px] rounded-[var(--radius-xl)] border border-red-100 bg-white p-5 shadow-[0_22px_60px_rgba(80,40,40,0.22)]">
            <div className="flex items-start gap-3">
              <IconBadge icon={AlertTriangle} tone="danger" />
              <div className="min-w-0">
                <h2 id="signout-title" className="text-lg font-bold text-[var(--ink)]">
                  Sign out?
                </h2>
                <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                  You will need to sign in again before editing your account or
                  legacy plan.
                </p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <AppButton
                className="w-full"
                disabled={isSigningOut}
                onClick={() => setShowSignOutConfirm(false)}
                variant="secondary"
              >
                Cancel
              </AppButton>
              <AppButton
                className="w-full"
                disabled={isSigningOut}
                onClick={() => void confirmSignOut()}
                variant="danger"
              >
                {isSigningOut ? "Signing out..." : "Sign out"}
              </AppButton>
            </div>
          </div>
        </div>
      ) : null}
    </AppScreen>
  );
}
