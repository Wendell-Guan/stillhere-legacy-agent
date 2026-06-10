"use client";

import {
  Bell,
  Clock3,
  CreditCard,
  Globe,
  Mic,
  ShieldCheck,
} from "lucide-react";
import {
  ActionRow,
  AppCard,
  AppHeader,
  AppScreen,
  IconBadge,
} from "@/components/AppUI";
import { useSharedStillHereData } from "@/components/StillHereDataContext";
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

export default function PreferencesPage() {
  const { data, lastSyncError, syncStatus, updateSettings } =
    useSharedStillHereData();
  const settings = data.settings;

  const updateLanguage = (language: ProfileSettings["language"]) =>
    updateSettings({ language });

  return (
    <AppScreen aria-label="Preferences">
      <AppHeader backHref="/profile" title="Preferences" variant="detail" />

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
            <ToggleButton
              checked={settings.dailyReminderEnabled}
              label="Daily reminders enabled"
              onChange={(dailyReminderEnabled) =>
                updateSettings({ dailyReminderEnabled })
              }
            />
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
                ? "Preferences saved"
                : syncStatus === "loading"
                  ? "Loading preferences..."
                  : "Local-only mode"}
          </p>
          {lastSyncError ? (
            <p className="mt-2 text-xs font-semibold leading-5 text-amber-700">
              {lastSyncError}
            </p>
          ) : null}
        </AppCard>
      </div>
    </AppScreen>
  );
}
