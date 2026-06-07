"use client";

import { Bell, CreditCard, Globe } from "lucide-react";
import {
  ActionRow,
  AppCard,
  AppHeader,
  AppScreen,
  IconBadge,
} from "@/components/AppUI";

export default function SettingsPage() {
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
      </div>
    </AppScreen>
  );
}
