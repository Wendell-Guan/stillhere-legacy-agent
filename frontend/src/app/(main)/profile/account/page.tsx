"use client";

import {
  Activity,
  AlertTriangle,
  LogOut,
  Mail,
  Phone,
  Trash2,
} from "lucide-react";
import type { User as FirebaseUser } from "firebase/auth";
import { useState } from "react";
import {
  AppButton,
  AppCard,
  AppHeader,
  AppScreen,
  IconBadge,
} from "@/components/AppUI";
import { clearOnboarded, useAuth } from "@/components/AuthContext";
import { useSharedStillHereData } from "@/components/StillHereDataContext";
import { connectAndSyncGoogle } from "@/lib/google-connect";
import {
  clearCurrentOwnerLocalData,
  resetCurrentOwnerAccountData,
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
  return user?.email ?? "Local preview";
}

function getAccountInitial(user: FirebaseUser | null) {
  const source = getAccountName(user) || getAccountEmail(user);
  return source.trim().charAt(0).toUpperCase() || "S";
}

function getProviderId(user: FirebaseUser | null) {
  return user?.providerData?.[0]?.providerId ?? "";
}

function getProviderLabel(user: FirebaseUser | null) {
  const providerId = getProviderId(user);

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

export default function AccountPage() {
  const { user, logout } = useAuth();
  const { data, updateSettings } = useSharedStillHereData();
  const [googleSyncing, setGoogleSyncing] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const accountName = getAccountName(user);
  const accountEmail = getAccountEmail(user);
  const accountInitial = getAccountInitial(user);
  const providerLabel = getProviderLabel(user);
  const isGoogleAccount = getProviderId(user) === "google.com";

  const handleConnectGoogle = async () => {
    setGoogleSyncing(true);
    setGoogleError(null);
    try {
      await connectAndSyncGoogle();
    } catch (error: unknown) {
      setGoogleError(
        error instanceof Error ? error.message : "Google connection failed.",
      );
    } finally {
      setGoogleSyncing(false);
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

  const confirmResetAccount = async () => {
    setIsResetting(true);
    setResetError(null);

    try {
      if (!user) {
        throw new Error("You are signed out. Please sign in again.");
      }

      const idToken = await user.getIdToken(true);
      sessionStorage.setItem("firebase_id_token", idToken);
      sessionStorage.setItem("firebase_uid", user.uid);

      await resetCurrentOwnerAccountData(idToken);
      clearOnboarded(user.uid);
      clearCurrentOwnerLocalData(user.uid);
      await logout();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Account reset failed. Please try again.";
      setResetError(`Account reset failed: ${message}`);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <AppScreen aria-label="Account">
      <AppHeader
        backHref="/profile"
        subtitle="Identity, phone, and account actions"
        title="Account"
        variant="detail"
      />

      <div className="app-section-stack">
        <AppCard>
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

          <div className="mt-4 rounded-2xl border border-[var(--app-line)] bg-white/70 p-3">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
              <Mail aria-hidden="true" size={14} />
              Email
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-[var(--ink)]">
              {accountEmail}
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
              {isGoogleAccount
                ? "Managed by Google for this sign-in."
                : "Email editing is not available in this MVP."}
            </p>
          </div>
        </AppCard>

        <AppCard>
          <div className="flex items-start gap-4">
            <IconBadge icon={Phone} tone="warning" />
            <div className="min-w-0 flex-1">
              <label
                className="text-[15px] font-extrabold leading-5 text-[var(--ink)]"
                htmlFor="owner-phone-input"
              >
                Your phone number
              </label>
              <p className="mt-1 text-[13.5px] leading-5 text-[#6f6880]">
                StillHere uses this for missed check-in reminders before
                trusted-contact verification begins.
              </p>
              <input
                autoComplete="tel"
                className="mt-3 w-full rounded-xl border border-[var(--app-line)] bg-white px-3 py-2 text-[15px] text-[var(--ink)] placeholder:text-[#bbb] focus:outline-none focus:ring-2 focus:ring-purple-200"
                id="owner-phone-input"
                inputMode="tel"
                onChange={(event) =>
                  updateSettings({ ownerPhone: event.target.value })
                }
                placeholder="+1 (555) 000-0000"
                type="tel"
                value={data.settings.ownerPhone ?? ""}
              />
            </div>
          </div>
        </AppCard>

        <AppCard>
          <div className="flex items-start gap-4">
            <IconBadge icon={Activity} tone="neutral" />
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-extrabold leading-5 text-[var(--ink)]">
                Google Activity
              </h2>
              <p className="mt-1 text-[13.5px] leading-5 text-[#6f6880]">
                Connect optional Google signals for future liveness checks.
              </p>
              <AppButton
                className="mt-4 w-full"
                disabled={googleSyncing}
                onClick={() => void handleConnectGoogle()}
                variant="secondary"
              >
                {googleSyncing ? "Syncing..." : "Connect Google Activity"}
              </AppButton>
              {googleError ? (
                <p className="mt-2 text-xs font-semibold leading-5 text-red-600">
                  {googleError}
                </p>
              ) : null}
            </div>
          </div>
        </AppCard>

        <AppCard>
          <div className="flex items-start gap-4">
            <IconBadge icon={LogOut} tone="neutral" />
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-extrabold leading-5 text-[var(--ink)]">
                Sign out
              </h2>
              <p className="mt-1 text-[13.5px] leading-5 text-[#6f6880]">
                Leave this device. You can sign in again before editing your
                account or legacy plan.
              </p>
              <AppButton
                className="mt-4 w-full"
                onClick={() => setShowSignOutConfirm(true)}
                variant="secondary"
              >
                <LogOut aria-hidden="true" size={17} strokeWidth={2.4} />
                Sign out
              </AppButton>
            </div>
          </div>
        </AppCard>

        <AppCard className="border-red-100 bg-red-50/75">
          <div className="flex items-start gap-4">
            <IconBadge icon={Trash2} tone="danger" />
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-extrabold leading-5 text-[var(--ink)]">
                Reset account data
              </h2>
              <p className="mt-1 text-[13.5px] leading-5 text-[#6f6880]">
                Delete this StillHere setup and start over with this sign-in.
              </p>
              {resetError ? (
                <p className="mt-3 text-[13.5px] font-semibold leading-5 text-red-700" role="alert">
                  {resetError}
                </p>
              ) : null}
              <AppButton
                className="mt-4 w-full"
                disabled={isResetting}
                onClick={() => setShowResetConfirm(true)}
                variant="danger"
              >
                <Trash2 aria-hidden="true" size={17} strokeWidth={2.4} />
                Reset account data
              </AppButton>
            </div>
          </div>
        </AppCard>
      </div>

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

      {showResetConfirm ? (
        <div
          aria-labelledby="reset-account-title"
          aria-modal="true"
          className="app-modal-overlay"
          role="dialog"
        >
          <div className="app-confirm-dialog">
            <div className="flex items-start gap-3">
              <IconBadge icon={AlertTriangle} tone="danger" />
              <div className="min-w-0">
                <h2 id="reset-account-title" className="text-lg font-bold text-[var(--ink)]">
                  Reset account data?
                </h2>
                <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                  This deletes your StillHere setup, check-ins, local onboarding
                  state, and saved draft data. Your sign-in account is not
                  deleted.
                </p>
                {resetError ? (
                  <p className="mt-3 text-sm font-semibold leading-5 text-red-700" role="alert">
                    {resetError}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="app-confirm-actions">
              <AppButton
                className="w-full"
                disabled={isResetting}
                onClick={() => setShowResetConfirm(false)}
                variant="secondary"
              >
                Cancel
              </AppButton>
              <AppButton
                className="w-full"
                disabled={isResetting}
                onClick={() => void confirmResetAccount()}
                variant="danger"
              >
                {isResetting ? "Resetting..." : "Reset data"}
              </AppButton>
            </div>
          </div>
        </div>
      ) : null}
    </AppScreen>
  );
}
