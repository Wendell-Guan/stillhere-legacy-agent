"use client";

import {
  BookOpen,
  ChevronRight,
  KeyRound,
  Mail,
  Phone,
  Settings,
} from "lucide-react";
import type { User as FirebaseUser } from "firebase/auth";
import Link from "next/link";
import {
  ActionRow,
  AppHeader,
  AppScreen,
  IconBadge,
} from "@/components/AppUI";
import { useAuth } from "@/components/AuthContext";
import { ReadinessPanel } from "@/components/ReadinessPanel";
import { useSharedStillHereData } from "@/components/StillHereDataContext";
import { useBackendReadiness } from "@/lib/stillhere-readiness";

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

export default function ProfilePage() {
  const { user } = useAuth();
  const { data, syncStatus } = useSharedStillHereData();
  const readiness = useBackendReadiness({ syncStatus });
  const accountName = getAccountName(user);
  const accountEmail = getAccountEmail(user);
  const accountInitial = getAccountInitial(user);
  const providerLabel = getProviderLabel(user);
  const ownerPhone = data.settings.ownerPhone.trim();

  return (
    <AppScreen aria-label="StillHere profile">
      <AppHeader
        subtitle="Account, legacy plan, and preferences"
        title="Profile"
      />

      <Link
        aria-label="Manage account"
        className="app-card app-card-interactive mb-4 block"
        href="/profile/account"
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
            <p className="mt-1 flex min-w-0 items-center gap-2 text-sm text-[var(--muted)]">
              <Phone aria-hidden="true" className="shrink-0" size={15} />
              <span className="truncate">
                {ownerPhone || "Phone not set"}
              </span>
            </p>
          </div>
          <ChevronRight
            aria-hidden="true"
            className="shrink-0 text-[var(--muted)]"
            size={20}
            strokeWidth={2.3}
          />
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
      </Link>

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
                  People, documents, wishes, and future actions.
                </p>
              </div>
            </div>
          </div>

          <ReadinessPanel
            className="mt-4"
            showRefresh={false}
            state={readiness}
            surface="bare"
            title="Plan readiness"
            variant="compact"
          />
        </Link>

        <ActionRow
          description="Set a phrase for future scoped unlock flows"
          href="/profile/secret"
          icon={KeyRound}
          title="Recipient unlock phrase"
        />

        <ActionRow
          description="Language, reminders, thresholds, and consent"
          href="/profile/settings"
          icon={Settings}
          title="Preferences"
          tone="neutral"
        />
      </section>
    </AppScreen>
  );
}
