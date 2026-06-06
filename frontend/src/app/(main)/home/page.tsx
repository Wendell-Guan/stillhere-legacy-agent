"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  EyeClosed,
  Flower,
  Heart,
  Leaf,
  SunMedium,
  Loader2,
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

export default function HomePage() {
  const router = useRouter();
  const [selectedMood, setSelectedMood] = useState("calm");
  const [savedMood, setSavedMood] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [currentDate] = useState(() => {
    const date = new Date();
    const options: Intl.DateTimeFormatOptions = {
      day: "numeric",
      month: "long",
      weekday: "long",
    };

    return date.toLocaleDateString("en-US", options);
  });

  const selectedLabel =
    moods.find((mood) => mood.id === selectedMood)?.label ?? "Calm";

  const handleSaveCheckin = async () => {
    setIsLoading(true);
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 800));
    setSavedMood(selectedLabel);
    setIsLoading(false);
    // Navigate to journal directly after save
    router.push('/journal');
  };

  return (
    <section className="w-full flex-1 pt-12 px-7 relative overflow-x-hidden" aria-label="StillHere mood check-in">
      <header className="flex items-center justify-center min-h-[42px] relative">
        <div className="flex items-center gap-2 text-[var(--ink)] font-serif text-3xl font-bold" aria-label="StillHere">
          <StillHereLogo className="block drop-shadow-sm h-8 w-8 object-contain" priority />
          <span>StillHere</span>
        </div>
        <button
          aria-label="Notifications"
          className="absolute right-[-11px] top-[-1px] flex items-center justify-center w-[42px] h-[42px] rounded-full bg-white/80 border border-purple-200/50 shadow-md text-purple-600 focus:outline-none focus:ring-2 focus:ring-purple-400"
          type="button"
        >
          <Bell size={22} strokeWidth={2.2} />
        </button>
      </header>

      <section className="mt-8">
        <h1 className="text-[var(--ink)] font-serif text-3xl font-bold leading-tight m-0">
          Good evening
        </h1>
        <p className="text-[var(--muted)] text-lg font-medium leading-snug mt-2">
          {currentDate || "Loading..."}
        </p>
      </section>

      <section className="mood-stage mt-24 relative">
        <div className="mood-rainbow" aria-hidden="true" />

        <div className="mood-panel backdrop-blur-md bg-white/90 border border-purple-100/50 rounded-2xl shadow-xl min-h-[550px] pt-14 pb-9 px-9 relative z-10 w-[calc(100%+20px)] -ml-[10px]">
          <div className="heart-badge absolute top-[-39px] left-1/2 -translate-x-1/2 w-[76px] h-[76px] flex items-center justify-center bg-white/95 rounded-full shadow-lg text-purple-500" aria-hidden="true">
            <Heart size={36} strokeWidth={2.1} />
          </div>

          <div className="text-center">
            <h2 className="text-[var(--ink)] font-serif text-2xl font-bold leading-tight m-0 whitespace-nowrap">
              Today&apos;s Mood Check-in
            </h2>
            <p className="text-[var(--muted)] text-base font-medium mt-3">
              Confirm you are here, then add any context you want StillHere to organize.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-6" role="radiogroup" aria-label="Mood">
            {moods.map(({ id, label, tone, Icon }) => (
              <button
                aria-checked={selectedMood === id}
                className={`mood-option ${tone} flex flex-col items-center justify-center gap-2 h-28 p-3 rounded-2xl border-2 cursor-pointer shadow-inner focus:outline-none focus:ring-2 focus:ring-purple-400 ${
                  selectedMood === id ? "border-purple-200/50" : "border-transparent"
                }`}
                key={id}
                onClick={() => setSelectedMood(id)}
                role="radio"
                type="button"
              >
                <Icon aria-hidden="true" size={38} strokeWidth={2} />
                <span className="text-[var(--ink)] font-serif text-lg font-bold leading-none">{label}</span>
              </button>
            ))}
          </div>

          <button
            className="mt-7 mx-auto w-full max-w-[300px] h-16 block rounded-full bg-gradient-to-b from-purple-400 to-purple-600 text-white font-semibold text-lg shadow-lg hover:shadow-xl transition-shadow disabled:opacity-70 disabled:cursor-not-await focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 flex items-center justify-center"
            onClick={handleSaveCheckin}
            disabled={isLoading}
            type="button"
          >
            {isLoading ? <Loader2 className="animate-spin" size={24} /> : "Save check-in"}
          </button>

          <p className="text-[var(--muted)] text-sm font-semibold leading-relaxed mt-5 min-h-[22px] text-center">
            {savedMood
              ? `${savedMood} check-in saved. Journal suggestions stay review-only in this demo.`
              : "Your check-in keeps legacy delivery safely paused."}
          </p>
        </div>
      </section>

      <div className="checkin-florals" aria-hidden="true" />
    </section>
  );
}
