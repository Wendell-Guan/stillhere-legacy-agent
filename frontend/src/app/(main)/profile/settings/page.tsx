"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Bell,
  Clock3,
  CreditCard,
  Globe,
  Mic,
  Phone,
  ShieldCheck,
  Trash2,
} from "lucide-react";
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
  useStillHereData,
} from "@/lib/stillhere-data";
import type { ProfileSettings } from "@/lib/stillhere-data";
import {
  CHECK_IN_FREQUENCY_DAY_PRESETS,
  EMERGENCY_VERIFY_DAY_PRESETS,
  LANGUAGES,
} from "@/lib/stillhere-contract";

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function ToggleButton({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      aria-label={label}
      aria-pressed={checked}
      className={cx(
        "relative h-8 w-14 shrink-0 rounded-full shadow-inner transition",
        checked ? "bg-[var(--accent)]" : "bg-[#d8d1df]",
      )}
      onClick={() => onChange(!checked)}
      type="button"
    >
      <span
        className={cx(
          "absolute top-1 h-6 w-6 rounded-full bg-white shadow transition",
          checked ? "right-1" : "left-1",
        )}
      />
    </button>
  );
}

function PresetButtons<T extends number>({
  current,
  label,
  onChange,
  options,
  suffix,
}: {
  current: T | number;
  label: string;
  onChange: (value: T) => void;
  options: readonly T[];
  suffix: string;
}) {
  return (
    <div aria-label={label} className="grid grid-cols-3 gap-2" role="group">
      {options.map((option) => {
        const selected = current === option;
        const unit = option === 1 ? suffix : `${suffix}s`;

        return (
          <button
            aria-pressed={selected}
            className={cx(
              "min-h-10 rounded-xl border px-3 text-sm font-extrabold transition",
              selected
                ? "border-[var(--accent)] bg-[#f2e9f8] text-[var(--accent)]"
                : "border-[var(--app-line)] bg-white text-[var(--ink)]",
            )}
            key={option}
            onClick={() => onChange(option)}
            type="button"
          >
            {option} {unit}
          </button>
        );
      })}
    </div>
  );
}

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { data, lastSyncError, syncStatus, updateSettings } = useStillHereData();
  const settings = data.settings;
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const updateLanguage = (language: ProfileSettings["language"]) =>
    updateSettings({ language });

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
              onChange={(event) =>
                updateLanguage(event.target.value as ProfileSettings["language"])
              }
              value={settings.language}
            >
              {LANGUAGES.map((language) => (
                <option key={language}>{language}</option>
              ))}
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
              aria-pressed={settings.dailyReminderEnabled}
              className={cx(
                "relative h-8 w-14 shrink-0 rounded-full shadow-inner transition",
                settings.dailyReminderEnabled
                  ? "bg-[var(--accent)]"
                  : "bg-[#d8d1df]",
              )}
              onClick={() =>
                updateSettings({
                  dailyReminderEnabled: !settings.dailyReminderEnabled,
                })
              }
              type="button"
            >
              <span
                className={cx(
                  "absolute top-1 h-6 w-6 rounded-full bg-white shadow transition",
                  settings.dailyReminderEnabled ? "right-1" : "left-1",
                )}
              />
            </button>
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
                StillHere will call you here if you miss check-ins (L3 reminder).
              </p>
              <input
                autoComplete="tel"
                className="mt-3 w-full rounded-xl border border-[var(--app-line)] bg-white px-3 py-2 text-[15px] text-[var(--ink)] placeholder:text-[#bbb] focus:outline-none focus:ring-2 focus:ring-purple-200"
                id="owner-phone-input"
                inputMode="tel"
                placeholder="+1 (555) 000-0000"
                type="tel"
                value={settings.ownerPhone ?? ""}
                onChange={(e) => updateSettings({ ownerPhone: e.target.value })}
              />
            </div>
          </div>
        </AppCard>

        <AppCard>
          <div className="flex items-start gap-4">
            <IconBadge icon={Clock3} tone="warning" />
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-extrabold leading-5 text-[var(--ink)]">
                Check-in frequency
              </h2>
              <p className="mt-1 text-[13.5px] leading-5 text-[#6f6880]">
                How often StillHere expects an owner check-in.
              </p>
              <div className="mt-3">
                <PresetButtons
                  current={settings.checkInFrequencyDays}
                  label="Check-in frequency"
                  onChange={(checkInFrequencyDays) =>
                    updateSettings({ checkInFrequencyDays })
                  }
                  options={CHECK_IN_FREQUENCY_DAY_PRESETS}
                  suffix="day"
                />
              </div>
            </div>
          </div>
        </AppCard>

        <AppCard>
          <div className="flex items-start gap-4">
            <IconBadge icon={ShieldCheck} tone="danger" />
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-extrabold leading-5 text-[var(--ink)]">
                Emergency verification threshold
              </h2>
              <p className="mt-1 text-[13.5px] leading-5 text-[#6f6880]">
                When missed check-ins can move into trusted-contact verification.
              </p>
              <div className="mt-3">
                <PresetButtons
                  current={settings.emergencyVerifyAfterDays}
                  label="Emergency verification threshold"
                  onChange={(emergencyVerifyAfterDays) =>
                    updateSettings({ emergencyVerifyAfterDays })
                  }
                  options={EMERGENCY_VERIFY_DAY_PRESETS}
                  suffix="day"
                />
              </div>
            </div>
          </div>
        </AppCard>

        <AppCard>
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <IconBadge icon={Mic} tone="neutral" />
              <div className="min-w-0">
                <h2 className="text-[15px] font-extrabold leading-5 text-[var(--ink)]">
                  Voice clone consent
                </h2>
                <p className="mt-1 text-[13.5px] leading-5 text-[#6f6880]">
                  Allow future voice-clone routines only after explicit consent.
                </p>
              </div>
            </div>
            <ToggleButton
              checked={settings.voiceCloneConsent}
              label="Voice clone consent"
              onChange={(voiceCloneConsent) =>
                updateSettings({ voiceCloneConsent })
              }
            />
          </div>
        </AppCard>

        <ActionRow
          description="LLM token tracking and budget"
          href="/profile/settings/usage"
          icon={CreditCard}
          meta={
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
              {settings.billingApiQuotaStatus}
            </span>
          }
          title="Billing & API quota"
          tone="neutral"
        />

        <AppCard className="bg-[#fbf8fc]">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
            Snapshot sync
          </p>
          <p className="mt-1 text-sm font-semibold text-[var(--ink)]">
            {syncStatus === "saving"
              ? "Saving changes..."
              : syncStatus === "synced"
                ? "Settings saved"
                : syncStatus === "loading"
                  ? "Loading settings..."
                  : "Local-only mode"}
          </p>
          {lastSyncError ? (
            <p className="mt-2 text-xs font-semibold leading-5 text-amber-700">
              {lastSyncError}
            </p>
          ) : null}
        </AppCard>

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
