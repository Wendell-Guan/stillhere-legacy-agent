"use client";

import { useState } from "react";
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
  const { data, lastSyncError, saveNow, syncStatus, updateSettings } =
    useStillHereData();
  const [draftOverride, setDraftOverride] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const draft = draftOverride ?? data.settings.secretPassphrase;
  const hasUnsavedChanges = draft !== data.settings.secretPassphrase;

  const updatePhrase = async () => {
    setSaveMessage(null);
    updateSettings({ secretPassphrase: draft });
    const saved = await saveNow();
    if (saved) {
      setSaveMessage("Unlock phrase update sent.");
    }
  };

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
            onChange={(event) => {
              setDraftOverride(event.target.value);
              setSaveMessage(null);
            }}
            type="text"
            value={draft}
          />
          <p className="mt-3 text-xs leading-5 text-[#6f6880]">
            Typing here does not save the phrase. Use the update action after
            reviewing the exact wording.
          </p>
        </AppCard>

        <AppButton
          className="w-full"
          disabled={syncStatus === "saving" || !hasUnsavedChanges}
          onClick={() => void updatePhrase()}
        >
          {syncStatus === "saving" ? "Saving..." : "Update phrase"}
        </AppButton>

        <AppCard className="bg-[#fbf8fc]">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
            Phrase status
          </p>
          <p className="mt-1 text-sm font-semibold text-[var(--ink)]">
            {syncStatus === "saving"
                ? "Saving phrase..."
                : hasUnsavedChanges
                  ? "Unsaved draft"
                  : lastSyncError
                    ? "Save failed"
                    : saveMessage ?? "Phrase matches saved snapshot"}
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
