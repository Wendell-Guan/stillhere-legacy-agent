"use client";

import { KeyRound } from "lucide-react";
import {
  AppButton,
  AppCard,
  AppHeader,
  AppScreen,
  IconBadge,
} from "@/components/AppUI";
import { useStillHereData } from "@/lib/stillhere-data";

export default function SecretPage() {
  const { data, updateSettings } = useStillHereData();

  return (
    <AppScreen aria-label="Recipient unlock phrase">
      <AppHeader backHref="/profile" title="Unlock phrase" variant="detail" />

      <div className="app-section-stack">
        <AppCard>
          <div className="flex flex-col items-center text-center">
            <IconBadge className="h-16 w-16" icon={KeyRound} />
            <h2 className="mt-5 font-serif text-2xl font-bold leading-tight text-[var(--ink)]">
              Recipient unlock phrase
            </h2>
            <p className="mt-3 max-w-[290px] text-sm leading-6 text-[#6f6880]">
              Set a phrase for future scoped recipient unlock flows. This demo
              does not reveal sensitive legacy data.
            </p>
          </div>
        </AppCard>

        <AppCard>
          <label className="block text-sm font-bold text-[var(--ink)]">
            Secret passphrase
          </label>
          <input
            className="mt-2 min-h-12 w-full rounded-xl border border-[var(--app-line)] bg-[#f8f5fb] px-4 font-mono text-sm text-[var(--ink)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[rgba(135,81,181,0.18)]"
            onChange={(event) =>
              updateSettings({ secretPassphrase: event.target.value })
            }
            type="text"
            value={data.settings.secretPassphrase}
          />
        </AppCard>

        <AppButton className="w-full">Update phrase</AppButton>
      </div>
    </AppScreen>
  );
}
