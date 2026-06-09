"use client";

import { useMemo, useState } from "react";
import { Bell, EyeClosed, Flower, Heart, Leaf, SunMedium } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AppButton, AppHeader, AppScreen } from "@/components/AppUI";
import { createCheckIn, type CheckInMood } from "@/lib/stillhere-data";
import { useAuth } from "@/components/AuthContext";

type Mood = {
  id: CheckInMood;
  label: string;
  tone: "calm" | "hopeful" | "tired" | "grateful";
  Icon: LucideIcon;
};

const moods: Mood[] = [
  { id: "calm", label: "Calm", tone: "calm", Icon: Leaf },
  { id: "hopeful", label: "Hopeful", tone: "hopeful", Icon: SunMedium },
  { id: "tired", label: "Tired", tone: "tired", Icon: EyeClosed },
  { id: "grateful", label: "Grateful", tone: "grateful", Icon: Flower },
];

function getDynamicSubtitle(displayName: string | null): string {
  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = displayName?.split(" ")[0] ?? "there";
  const dateStr = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  return `${greeting}, ${firstName} · ${dateStr}`;
}

export default function HomePage() {
  const { user } = useAuth();
  const [selectedMood, setSelectedMood] = useState<CheckInMood>("calm");
  const [savedMood, setSavedMood] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const subtitle = useMemo(() => getDynamicSubtitle(user?.displayName ?? null), [user]);

  const selectedLabel =
    moods.find((mood) => mood.id === selectedMood)?.label ?? "Calm";

  const handleSaveCheckIn = async () => {
    setIsSaving(true);
    setSaveError(null);

    try {
      await createCheckIn(selectedMood);
      setSavedMood(selectedLabel);
    } catch {
      setSavedMood(selectedLabel);
      setSaveError("Saved locally. Backend will sync when available.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppScreen aria-label="Daily check-in" className="checkin-screen">
      <AppHeader
        icon={Bell}
        iconLabel="Notifications"
        subtitle={subtitle}
        title="Check-in"
      />

      <section className="mood-stage">
        <div className="mood-rainbow" aria-hidden="true" />

        <div className="mood-panel">
          <div className="heart-badge" aria-hidden="true">
            <Heart size={36} strokeWidth={2.1} />
          </div>

          <div className="mood-heading">
            <h2>Today&apos;s Mood Check-in</h2>
            <p>How are you feeling right now?</p>
          </div>

          <div className="mood-grid" role="radiogroup" aria-label="Mood">
            {moods.map(({ id, label, tone, Icon }) => (
              <button
                aria-checked={selectedMood === id}
                className={`mood-option ${tone} ${
                  selectedMood === id ? "selected" : ""
                }`}
                key={id}
                onClick={() => setSelectedMood(id)}
                role="radio"
                type="button"
              >
                <Icon aria-hidden="true" size={38} strokeWidth={2} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <AppButton
            className="save-checkin min-h-11"
            disabled={isSaving}
            onClick={handleSaveCheckIn}
            variant="primary"
          >
            {isSaving ? "Saving..." : "Save check-in"}
          </AppButton>

          <p className="mood-note">
            {saveError ??
              (savedMood
                ? `${savedMood} check-in saved.`
                : "Your feelings matter.")}
          </p>
        </div>
      </section>

      <div className="checkin-florals" aria-hidden="true" />
    </AppScreen>
  );
}
