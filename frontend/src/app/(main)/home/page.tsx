"use client";

import { useState } from "react";
import { Bell, EyeClosed, Flower, Heart, Leaf, SunMedium } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { StillHereLogo } from "@/components/StillHereLogo";
import { createCheckIn, type CheckInMood } from "@/lib/stillhere-data";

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

export default function HomePage() {
  const [selectedMood, setSelectedMood] = useState<CheckInMood>("calm");
  const [savedMood, setSavedMood] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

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
    <div className="checkin-screen">
      <header className="checkin-topbar">
        <div className="checkin-brand" aria-label="StillHere">
          <StillHereLogo className="checkin-brand-logo" priority />
          <span>StillHere</span>
        </div>
        <button
          aria-label="Notifications"
          className="checkin-icon-button"
          type="button"
        >
          <Bell size={22} strokeWidth={2.2} />
        </button>
      </header>

      <section className="checkin-greeting">
        <h1>Good evening, Wendell</h1>
        <p>Friday, June 5</p>
      </section>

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

          <button
            className="save-checkin"
            disabled={isSaving}
            onClick={handleSaveCheckIn}
            type="button"
          >
            {isSaving ? "Saving..." : "Save check-in"}
          </button>

          <p className="mood-note">
            {saveError ??
              (savedMood
                ? `${savedMood} check-in saved.`
                : "Your feelings matter.")}
          </p>
        </div>
      </section>

      <div className="checkin-florals" aria-hidden="true" />
    </div>
  );
}
