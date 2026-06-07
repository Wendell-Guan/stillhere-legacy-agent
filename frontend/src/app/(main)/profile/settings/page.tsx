"use client";

import { ArrowLeft, Bell, Clock, CreditCard, Globe, Mic2 } from "lucide-react";
import Link from "next/link";
import { ProfileSettings, useStillHereData } from "@/lib/stillhere-data";

const languages: ProfileSettings["language"][] = [
  "English (US)",
  "中文",
  "Español",
];

const quotaStatuses: ProfileSettings["billingApiQuotaStatus"][] = [
  "Active",
  "Needs setup",
  "Paused",
];

export default function SettingsPage() {
  const { data, updateSettings, resetDemoData } = useStillHereData();

  return (
    <section className="w-full flex-1 pt-8 px-6 pb-24 relative overflow-x-hidden bg-[#fbf2e7]" aria-label="Settings">
      <header className="flex items-center justify-between mb-8">
        <Link href="/profile" className="w-10 h-10 flex items-center justify-center rounded-full bg-white/50 text-[var(--ink)] hover:bg-white transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <span className="font-serif font-bold text-xl text-[var(--ink)]">Settings</span>
        <div className="w-10"></div>
      </header>

      <div className="space-y-4">
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Globe className="text-[var(--muted)]" size={20} />
            <span className="font-bold text-[var(--ink)]">Language</span>
          </div>
          <select
            className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm font-medium focus:outline-none"
            onChange={(event) =>
              updateSettings({
                language: event.target.value as ProfileSettings["language"],
              })
            }
            value={data.settings.language}
          >
            {languages.map((language) => (
              <option key={language}>{language}</option>
            ))}
          </select>
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Bell className="text-[var(--muted)]" size={20} />
            <div>
              <span className="font-bold text-[var(--ink)] block">Daily Reminders</span>
              <span className="text-xs text-[var(--muted)]">Push notifications for check-ins</span>
            </div>
          </div>
          <button
            aria-pressed={data.settings.dailyReminderEnabled}
            className={`w-12 h-6 rounded-full relative cursor-pointer shadow-inner transition-colors ${
              data.settings.dailyReminderEnabled ? "bg-purple-500" : "bg-gray-300"
            }`}
            onClick={() =>
              updateSettings({
                dailyReminderEnabled: !data.settings.dailyReminderEnabled,
              })
            }
            type="button"
          >
            <div
              className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                data.settings.dailyReminderEnabled
                  ? "translate-x-7"
                  : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <Clock className="text-[var(--muted)]" size={20} />
            <div>
              <span className="font-bold text-[var(--ink)] block">Check-in Timing</span>
              <span className="text-xs text-[var(--muted)]">Controls the dead-man switch thresholds</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-bold text-[var(--muted)]">
              Check-in frequency
              <input
                className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-purple-300"
                min={1}
                onChange={(event) =>
                  updateSettings({
                    checkInFrequencyDays: Number(event.target.value),
                  })
                }
                type="number"
                value={data.settings.checkInFrequencyDays}
              />
            </label>
            <label className="text-xs font-bold text-[var(--muted)]">
              Verify after days
              <input
                className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-purple-300"
                min={1}
                onChange={(event) =>
                  updateSettings({
                    emergencyVerifyAfterDays: Number(event.target.value),
                  })
                }
                type="number"
                value={data.settings.emergencyVerifyAfterDays}
              />
            </label>
          </div>
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Mic2 className="text-[var(--muted)]" size={20} />
            <div>
              <span className="font-bold text-[var(--ink)] block">Voice Clone Consent</span>
              <span className="text-xs text-[var(--muted)]">Allow future voice-style messages</span>
            </div>
          </div>
          <input
            checked={data.settings.voiceCloneConsent}
            className="h-5 w-5 accent-purple-500"
            onChange={(event) =>
              updateSettings({ voiceCloneConsent: event.target.checked })
            }
            type="checkbox"
          />
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CreditCard className="text-[var(--muted)]" size={20} />
            <span className="font-bold text-[var(--ink)]">Billing & API Quota</span>
          </div>
          <select
            className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs font-bold text-emerald-700 focus:outline-none"
            onChange={(event) =>
              updateSettings({
                billingApiQuotaStatus: event.target
                  .value as ProfileSettings["billingApiQuotaStatus"],
              })
            }
            value={data.settings.billingApiQuotaStatus}
          >
            {quotaStatuses.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-10 space-y-4 text-center">
        <button
          className="text-purple-600 font-bold text-sm hover:underline"
          onClick={resetDemoData}
          type="button"
        >
          Reset demo data
        </button>
        <br />
        <Link href="/login" className="text-red-500 font-bold text-sm hover:underline">
          Sign Out
        </Link>
      </div>
    </section>
  );
}
