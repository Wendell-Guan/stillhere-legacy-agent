"use client";

import { useState } from "react";
import { AlertTriangle, Bell, CreditCard, Globe, Trash2 } from "lucide-react";
import {
  ActionRow,
  AppButton,
  AppCard,
  AppHeader,
  AppScreen,
  IconBadge,
} from "@/components/AppUI";
import { clearOnboarded, useAuth } from "@/components/AuthContext";
import {
  clearCurrentOwnerLocalData,
  resetCurrentOwnerAccountData,
} from "@/lib/stillhere-data";

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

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
      if (user?.uid) {
        clearOnboarded(user.uid);
      }
      clearCurrentOwnerLocalData(user?.uid);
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
    <AppScreen aria-label="Settings">
      <AppHeader backHref="/profile" title="Settings" variant="detail" />

      <div className="app-section-stack">
        <AppCard>
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <IconBadge icon={Globe} tone="neutral" />
              <div className="min-w-0">
                <h2 className="text-[15px] font-extrabold leading-5 text-[var(--ink)]">
                  Language
                </h2>
                <p className="mt-1 text-[13.5px] leading-5 text-[#6f6880]">
                  MVP interface language
                </p>
              </div>
            </div>
            <select
              aria-label="Language"
              className="min-h-11 rounded-xl border border-[var(--app-line)] bg-[#f8f5fb] px-3 text-sm font-bold text-[var(--ink)] outline-none"
              defaultValue="English (US)"
            >
              <option>English (US)</option>
            </select>
          </div>
        </AppCard>

        <AppCard>
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <IconBadge icon={Bell} />
              <div className="min-w-0">
                <h2 className="text-[15px] font-extrabold leading-5 text-[var(--ink)]">
                  Daily reminders
                </h2>
                <p className="mt-1 text-[13.5px] leading-5 text-[#6f6880]">
                  Push notifications for check-ins
                </p>
              </div>
            </div>
            <button
              aria-label="Daily reminders enabled"
              aria-pressed="true"
              className="relative h-8 w-14 shrink-0 rounded-full bg-[var(--accent)] shadow-inner"
              type="button"
            >
              <span className="absolute right-1 top-1 h-6 w-6 rounded-full bg-white shadow" />
            </button>
          </div>
        </AppCard>

        <ActionRow
          description="LLM token tracking and budget"
          href="/profile/settings/usage"
          icon={CreditCard}
          meta={
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
              36% used
            </span>
          }
          title="Billing & API quota"
          tone="neutral"
        />

        <AppCard className="border-red-100 bg-red-50/75">
          <div className="flex items-start gap-4">
            <IconBadge icon={Trash2} tone="danger" />
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-extrabold leading-5 text-[var(--ink)]">
                Reset account data
              </h2>
              <p className="mt-1 text-[13.5px] leading-5 text-[#6f6880]">
                Delete this StillHere setup and start over with this Google sign-in.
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
                  This deletes your StillHere setup, check-ins, local onboarding state,
                  and saved draft data. Your Google account is not deleted.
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
