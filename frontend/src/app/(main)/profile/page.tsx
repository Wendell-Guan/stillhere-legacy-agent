"use client";

import {
  Activity,
  AlertTriangle,
  BookOpen,
  Clock3,
  HeartPulse,
  KeyRound,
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
import { ReadinessPanel } from "@/components/ReadinessPanel";
import type {
  AuditLogRecord,
  CheckInMood,
  CheckInRecord,
  LivenessState,
} from "@/lib/stillhere-data";
import {
  contactLabel,
  fetchLivenessState,
  fetchRecentAuditLogs,
  fetchRecentCheckIns,
  runLivenessCheck,
  simulateMissedCheckIn,
} from "@/lib/stillhere-data";
import { useSharedStillHereData } from "@/components/StillHereDataContext";
import { useBackendReadiness } from "@/lib/stillhere-readiness";
import { connectAndSyncGoogle } from "@/lib/google-connect";
import type { ActivitySummary } from "@/lib/activity";
import { fetchActivitySummary } from "@/lib/activity";

const MOOD_DOT: Record<CheckInMood, string> = {
  calm: "#a68bf7",
  hopeful: "#e75896",
  tired: "#ef9e20",
  grateful: "#6aa139",
};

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
  return user?.email ?? "Local preview";
}

function getAccountInitial(user: FirebaseUser | null) {
  const source = getAccountName(user) || getAccountEmail(user);
  return source.trim().charAt(0).toUpperCase() || "S";
}

function getProviderLabel(user: FirebaseUser | null) {
  const providerId = user?.providerData?.[0]?.providerId;

  if (!providerId) {
    return "Local preview";
  }

  if (providerId === "google.com") {
    return "Google";
  }

  if (providerId === "password") {
    return "Email";
  }

  return providerId.replace(".com", "");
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
  const { data, syncStatus } = useSharedStillHereData();
  const readiness = useBackendReadiness({ syncStatus });
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [liveness, setLiveness] = useState<LivenessState | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [googleSyncing, setGoogleSyncing] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [isCheckingLiveness, setIsCheckingLiveness] = useState(false);
  const [livenessError, setLivenessError] = useState<string | null>(null);
  const [activity, setActivity] = useState<ActivitySummary | null>(null);
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>([]);
  const accountName = getAccountName(user);
  const accountEmail = getAccountEmail(user);
  const accountInitial = getAccountInitial(user);
  const providerLabel = getProviderLabel(user);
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

  // Fetch activity summary
  useEffect(() => {
    let cancelled = false;
    fetchActivitySummary().then((summary) => {
      if (!cancelled) setActivity(summary);
    }).catch(() => {
      // swallow errors silently
    });
    return () => { cancelled = true; };
  }, []);

  // Fetch recent check-ins for timeline
  useEffect(() => {
    let cancelled = false;
    fetchRecentCheckIns(7).then((res) => {
      if (!cancelled) setCheckIns(res.records);
    }).catch(() => {
      // swallow errors silently
    });
    return () => { cancelled = true; };
  }, []);

  const livenessHeadingState =
    liveness?.state.replaceAll("_", " ") ?? (livenessError ? "unavailable" : "loading");

  const handleConnectGoogle = async () => {
    setGoogleSyncing(true);
    setGoogleError(null);
    try {
      await connectAndSyncGoogle();
    } catch (e: unknown) {
      setGoogleError(e instanceof Error ? e.message : "Google connection failed.");
    } finally {
      setGoogleSyncing(false);
    }
  };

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

      {/* 1. Account identity card */}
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
              {user?.emailVerified ? "Verified" : user ? "Signed in" : "Local"}
            </span>
          </span>
        </div>
      </AppCard>

      <section className="app-section-stack">
        {/* 2. Activity panel (D-06 revised) */}
        <div className={activity === null ? "min-h-[140px]" : undefined}>
          <AppCard>
            <div className="flex items-start gap-4">
              <IconBadge icon={Activity} tone="neutral" />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-[var(--ink)]">Activity</h2>
                {activity ? (
                  <>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <span className="rounded-xl bg-[#f8f2fb] px-2 py-2">
                        <span className="block font-serif text-xl font-semibold text-[var(--ink)]">
                          {activity.checkinCount30d}
                        </span>
                        <span className="block text-[10px] font-bold text-[var(--muted)]">
                          check-ins (30d)
                        </span>
                      </span>
                      <span className="rounded-xl bg-[#f8f2fb] px-2 py-2">
                        <span className="block font-serif text-xl font-semibold text-[var(--ink)]">
                          {activity.loginsLast7Days}
                        </span>
                        <span className="block text-[10px] font-bold text-[var(--muted)]">
                          logins (7d)
                        </span>
                      </span>
                      <span className="rounded-xl bg-[#f8f2fb] px-2 py-2">
                        <span className="block font-serif text-xl font-semibold text-[var(--ink)]">
                          {activity.appEventsLast7Days}
                        </span>
                        <span className="block text-[10px] font-bold text-[var(--muted)]">
                          app events (7d)
                        </span>
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[var(--muted)]">
                      Last activity:{" "}
                      {activity.daysSinceLastActivity === 0
                        ? "today"
                        : `${activity.daysSinceLastActivity}d ago`}
                    </p>
                  </>
                ) : null}
                {/* Folded-in Connect Google Activity button */}
                <div className="mt-3 border-t border-[#efe6f4] pt-3">
                  <button
                    className="flex w-full items-center justify-between rounded-xl bg-[#f8f2fb] px-3 py-2 text-left disabled:opacity-50"
                    disabled={googleSyncing}
                    onClick={() => void handleConnectGoogle()}
                    type="button"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[var(--ink)]">Connect Google Activity</p>
                      <p className="text-xs text-[var(--muted)]">Calendar · Fit · Gmail · Drive · Photos</p>
                    </div>
                    <span className="text-xs font-bold text-[var(--accent)]">
                      {googleSyncing ? "Syncing…" : "Connect →"}
                    </span>
                  </button>
                  {googleError && (
                    <p className="mt-1 text-xs font-semibold text-red-600">
                      {googleError}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </AppCard>
        </div>

        {/* 3. My Legacy Plan */}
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

          <ReadinessPanel
            className="mt-4"
            showRefresh={false}
            state={readiness}
            surface="bare"
            title="Backend readiness"
            variant="compact"
          />
        </Link>

        {/* 4. Emergency contact */}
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

        {/* 5. Check-in health card */}
        <AppCard>
          <div className="flex items-start gap-4">
            <IconBadge icon={HeartPulse} tone={livenessTone(liveness?.state)} />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-[var(--ink)]">
                Check-in health is {livenessHeadingState}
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

        {/* 6. Recent check-ins timeline (D-06b) */}
        <div className={checkIns.length === 0 ? "min-h-[96px]" : undefined}>
          <AppCard>
            <div className="flex items-start gap-4">
              <IconBadge icon={HeartPulse} tone="neutral" />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-[var(--ink)]">Recent check-ins</h2>
                {checkIns.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {checkIns.map((record) => (
                      <li key={record.id} className="flex items-start gap-2 text-sm">
                        <span
                          aria-hidden="true"
                          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: MOOD_DOT[record.mood] }}
                        />
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--ink)] capitalize">
                            {record.mood}
                          </span>
                          <span className="mx-1 text-[var(--muted)]">&middot;</span>
                          <span className="text-[var(--muted)]">
                            {formatDateTime(record.checkedInAt)}
                          </span>
                          {record.note ? (
                            <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
                              {record.note}
                            </p>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-[var(--muted)]">No recent check-ins yet</p>
                )}
              </div>
            </div>
          </AppCard>
        </div>

        {/* 7. Disconnection thresholds */}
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

        {/* 8. Recipient unlock phrase */}
        <ActionRow
          description="Set a phrase for future scoped unlock flows"
          href="/profile/secret"
          icon={KeyRound}
          title="Recipient unlock phrase"
        />

        {/* 9. Account settings */}
        <ActionRow
          description="Language and reminder preferences"
          href="/profile/settings"
          icon={Settings}
          title="Account settings"
          tone="neutral"
        />
      </section>

      {/* 10. Sign-out button */}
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

      {/* 11. Sign-out confirm dialog */}
      {showSignOutConfirm ? (
        <div
          aria-labelledby="signout-title"
          aria-modal="true"
          className="app-modal-overlay"
          role="dialog"
        >
          <div className="app-confirm-dialog">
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
            <div className="app-confirm-actions">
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
