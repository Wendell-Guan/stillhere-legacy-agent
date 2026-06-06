"use client";

import { useState } from "react";
import {
  Bell,
  BookOpen,
  EyeClosed,
  Flower,
  Heart,
  Home as HomeIcon,
  Leaf,
  SunMedium,
  User,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { StillHereLogo } from "@/components/StillHereLogo";

type Mood = {
  id: string;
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

export default function CheckInPage() {
  const [selectedMood, setSelectedMood] = useState("calm");
  const [savedMood, setSavedMood] = useState<string | null>(null);

  const selectedLabel =
    moods.find((mood) => mood.id === selectedMood)?.label ?? "Calm";

  return (
    <main className="checkin-page">
      <section className="checkin-phone" aria-label="StillHere mood check-in">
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
              onClick={() => setSavedMood(selectedLabel)}
              type="button"
            >
              Save check-in
            </button>

            <p className="mood-note">
              {savedMood ? `${savedMood} check-in saved.` : "Your feelings matter."}
            </p>
          </div>
        </section>

        <div className="checkin-florals" aria-hidden="true" />

        <nav className="checkin-nav" aria-label="Primary">
          <a className="checkin-nav-item active" href="/check-in">
            <span className="checkin-nav-icon">
              <HomeIcon size={23} strokeWidth={2.4} />
            </span>
            <span>Check-in</span>
          </a>
          <a className="checkin-nav-item" href="#">
            <span className="checkin-nav-icon">
              <BookOpen size={24} strokeWidth={2.1} />
            </span>
            <span>Journal</span>
          </a>
          <a className="checkin-nav-item" href="#">
            <span className="checkin-nav-icon">
              <User size={24} strokeWidth={2.1} />
            </span>
            <span>Profile</span>
          </a>
        </nav>
      </section>
    </main>
  );
}
