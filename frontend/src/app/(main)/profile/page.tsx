"use client";

import {
  AlertTriangle,
  BookOpen,
  ChevronRight,
  Clock3,
  HeartPulse,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  Settings,
  ShieldAlert,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { User as FirebaseUser } from "firebase/auth";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/AuthContext";
import { livenessSummary, productDisclaimer } from "@/lib/stillhere-demo-data";
import type { StillHereData } from "@/lib/stillhere-data";
import { contactLabel, useStillHereData } from "@/lib/stillhere-data";

type IconTone = "accent" | "danger" | "success" | "warning" | "neutral";

type ProfileIconProps = {
  icon: LucideIcon;
  tone?: IconTone;
};

type ProfileActionLinkProps = {
  description: string;
  href: string;
  icon: LucideIcon;
  title: string;
  tone?: IconTone;
};

const cardClass =
  "rounded-2xl border border-[var(--border-soft)] bg-white/90 p-5 shadow-sm";
const interactiveCardClass = `${cardClass} transition hover:-translate-y-0.5 hover:shadow-md`;

const iconToneClass: Record<IconTone, string> = {
  accent: "bg-purple-50 text-[var(--accent)]",
  danger: "bg-red-50 text-red-600",
  neutral: "bg-gray-50 text-[var(--muted)]",
  success: "bg-emerald-50 text-emerald-700",
  warning: "bg-amber-50 text-amber-700",
};

function ProfileIcon({ icon: Icon, tone = "accent" }: ProfileIconProps) {
  return (
    <span
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${iconToneClass[tone]}`}
    >
      <Icon aria-hidden="true" size={20} strokeWidth={2.2} />
    </span>
  );
}

function ProfileActionLink({
  description,
  href,
  icon,
  title,
  tone = "accent",
}: ProfileActionLinkProps) {
  return (
    <Link
      className={`${interactiveCardClass} flex items-center justify-between gap-4`}
      href={href}
    >
      <span className="flex min-w-0 items-center gap-4">
        <ProfileIcon icon={icon} tone={tone} />
        <span className="min-w-0">
          <span className="block font-bold leading-5 text-[var(--ink)]">
            {title}
          </span>
          <span className="mt-1 block text-sm leading-5 text-[var(--muted)]">
            {description}
          </span>
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="shrink-0 text-[var(--muted)]"
        size={20}
      />
    </Link>
  );
}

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

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const { data } = useStillHereData();
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const accountName = getAccountName(user);
  const accountEmail = getAccountEmail(user);
  const accountInitial = getAccountInitial(user);
  const providerLabel = getProviderLabel(user);
  const readiness = getPlanReadiness(data);
  const emergencyContact = data.contacts.find((contact) =>
    contact.roles.includes("emergency_contact"),
  );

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
    <section
      aria-label="StillHere account and safety"
      className="relative flex-1 overflow-x-hidden px-6 pb-24 pt-10"
    >
      <header className="mb-5">
        <h1 className="font-serif text-3xl font-semibold leading-tight text-[var(--ink)]">
          Profile
        </h1>
      </header>

      <section
        aria-label="Account identity"
        className={`${cardClass} mb-5 overflow-hidden`}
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
      </section>

      <section className="space-y-4">
        <Link
          className={`${interactiveCardClass} block`}
          href="/profile/plan"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <ProfileIcon icon={BookOpen} />
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-[var(--ink)]">
                  My Legacy Plan
                </h2>
                <p className="mt-1 text-sm leading-5 text-[var(--muted)]">
                  Contacts, property, documents, routines, and wishes.
                </p>
              </div>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="mt-1 shrink-0 text-[var(--muted)]"
              size={20}
            />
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

        <div className={cardClass}>
          <div className="flex items-start gap-4">
            <ProfileIcon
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
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div className={cardClass}>
            <div className="flex items-start gap-4">
              <ProfileIcon icon={HeartPulse} tone="success" />
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-[var(--ink)]">
                  Check-in health is {livenessSummary.label}
                </h2>
                <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                  Last check-in: {livenessSummary.lastCheckIn}. Next expected:{" "}
                  {livenessSummary.nextCheckIn}.
                </p>
              </div>
            </div>
          </div>

          <div className={cardClass}>
            <div className="flex items-start gap-4">
              <ProfileIcon icon={LockKeyhole} tone="neutral" />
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
          </div>
        </div>

        <div className={cardClass}>
          <div className="flex items-start gap-4">
            <ProfileIcon icon={Clock3} tone="warning" />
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
        </div>

        <ProfileActionLink
          description="Set a phrase for future scoped unlock flows"
          href="/profile/secret"
          icon={KeyRound}
          title="Recipient unlock phrase"
        />

        <ProfileActionLink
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
        <button
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 transition hover:bg-red-100"
          onClick={() => setShowSignOutConfirm(true)}
          type="button"
        >
          <LogOut aria-hidden="true" size={17} strokeWidth={2.4} />
          Sign out
        </button>
      </section>

      {showSignOutConfirm ? (
        <div
          aria-labelledby="signout-title"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/28 px-5 pb-6 backdrop-blur-sm"
          role="dialog"
        >
          <div className="w-full max-w-[390px] rounded-2xl border border-red-100 bg-white p-5 shadow-[0_22px_60px_rgba(80,40,40,0.22)]">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                <AlertTriangle aria-hidden="true" size={21} strokeWidth={2.4} />
              </span>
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
              <button
                className="rounded-xl border border-[var(--border-soft)] bg-white px-4 py-3 text-sm font-bold text-[var(--muted)]"
                disabled={isSigningOut}
                onClick={() => setShowSignOutConfirm(false)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-60"
                disabled={isSigningOut}
                onClick={() => void confirmSignOut()}
                type="button"
              >
                {isSigningOut ? "Signing out..." : "Sign out"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
