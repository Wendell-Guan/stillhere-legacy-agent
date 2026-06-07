"use client";

import type { CSSProperties, KeyboardEvent } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Mic, SquareSquare, X } from "lucide-react";

const waveformHeights = [24, 48, 36, 64, 42, 58, 30, 52, 26];

const entityStyle: CSSProperties = {
  WebkitBoxDecorationBreak: "clone",
  boxDecorationBreak: "clone",
};

const entityClass =
  "journal-entity inline cursor-pointer rounded-[0.35em] px-[0.18em] py-[0.04em] font-semibold transition-colors";

export default function NewJournalEntryPage() {
  const router = useRouter();
  const [isRecording, setIsRecording] = useState(true);
  const [showReview, setShowReview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [showRoutineModal, setShowRoutineModal] = useState(false);

  useEffect(() => {
    if (!isRecording) {
      return;
    }

    const timer = window.setTimeout(() => {
      setIsRecording(false);
      setShowReview(true);
    }, 4000);

    return () => window.clearTimeout(timer);
  }, [isRecording]);

  const handleStopRecording = () => {
    setIsRecording(false);
    setShowReview(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    await new Promise((resolve) => window.setTimeout(resolve, 800));
    setIsSaving(false);
    setIsSaved(true);
    window.setTimeout(() => router.push("/journal"), 450);
  };

  const handleRoutineKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    event.preventDefault();
    setShowRoutineModal(true);
  };

  return (
    <section
      aria-label="New journal entry"
      className="relative flex w-full flex-1 flex-col overflow-x-hidden bg-[linear-gradient(180deg,#fff6fb_0%,#fffaf4_46%,#f9efe3_100%)]"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(185,129,255,0.18),transparent_42%)]" />

      <header className="relative z-10 flex items-center justify-between p-5">
        <button
          className="text-sm font-medium text-[var(--muted)] transition hover:text-[var(--ink)]"
          onClick={() => router.push("/journal")}
          type="button"
        >
          Cancel
        </button>
        <span className="font-serif font-bold text-[var(--ink)]">Journal</span>
        <div className="w-12" />
      </header>

      {!showReview && (
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-8 pb-8">
          <h1 className="mb-4 text-center font-serif text-3xl font-bold text-[var(--ink)]">
            {isRecording ? "Record your entry" : "Processing..."}
          </h1>
          <p className="mb-16 max-w-[270px] text-center leading-relaxed text-[var(--muted)]">
            Speak naturally. StillHere will help turn your voice note into a clear
            journal draft for review.
          </p>

          <div className="mb-20 flex h-16 items-center gap-1">
            {waveformHeights.map((height, index) => (
              <div
                className="w-1.5 animate-pulse rounded-full bg-purple-500"
                key={`${height}-${index}`}
                style={{
                  animationDelay: `${index * 0.1}s`,
                  height: isRecording ? `${height}px` : "4px",
                  transition: "height 0.2s ease",
                }}
              />
            ))}
          </div>

          <button
            aria-label={isRecording ? "Stop recording" : "Start recording"}
            className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-red-500 shadow-xl transition-transform hover:scale-105"
            onClick={handleStopRecording}
            type="button"
          >
            {isRecording ? (
              <SquareSquare fill="currentColor" size={24} />
            ) : (
              <Mic size={28} />
            )}
          </button>
        </div>
      )}

      {showReview && (
        <div className="relative z-10 flex flex-1 flex-col px-5 pb-6">
          <div className="flex flex-1 flex-col rounded-[24px] border border-purple-100/50 bg-white/90 p-6 shadow-[0_20px_42px_rgba(80,68,120,0.14)] backdrop-blur-xl">
            <h1 className="mb-5 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-purple-600">
              <Check size={16} />
              Review your draft
            </h1>

            <div className="flex-1 space-y-5 overflow-y-auto text-lg font-medium leading-relaxed text-[var(--ink)]">
              <p>
                I want this record to explain my wishes clearly and help my family
                understand what matters.
              </p>
              <p>
                Oh, I need to make sure the{" "}
                <a
                  className={`${entityClass} text-blue-600 hover:bg-blue-50`}
                  href="/profile/plan#assets"
                  style={entityStyle}
                >
                  #house-in-seattle
                </a>{" "}
                is properly maintained.
              </p>
              <p>
                And please,{" "}
                <span
                  className={`${entityClass} journal-entity-routine bg-emerald-50/90 text-emerald-700 underline decoration-emerald-300/70 decoration-1 underline-offset-[3px] hover:bg-emerald-100`}
                  onClick={() => setShowRoutineModal(true)}
                  onKeyDown={handleRoutineKeyDown}
                  role="button"
                  style={entityStyle}
                  tabIndex={0}
                >
                  remember to call David on his birthday
                </span>{" "}
                every year and tell him I&apos;m proud of him.
              </p>
            </div>

            <div className="mt-6 flex gap-3 border-t border-gray-100 pt-6">
              <p className="sr-only">
                Journal entries are standalone notes, separate from the daily
                check-in.
              </p>
              <button
                className="flex-1 rounded-xl bg-gray-50 py-4 font-bold text-[var(--muted)] transition-colors hover:bg-gray-100"
                onClick={() => {
                  setIsRecording(true);
                  setShowReview(false);
                  setIsSaved(false);
                }}
                type="button"
              >
                Retake
              </button>
              <button
                className="flex-[2] rounded-xl bg-gradient-to-r from-purple-500 to-purple-600 py-4 font-bold text-white transition-all hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-75"
                disabled={isSaving || isSaved}
                onClick={handleSave}
                type="button"
              >
                {isSaving ? "Saving..." : isSaved ? "Saved" : "Save draft"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showRoutineModal && (
        <div className="absolute inset-0 z-50 flex items-end bg-black/40">
          <div className="w-full rounded-t-3xl bg-white p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-bold text-[var(--ink)]">Confirm Routine</h2>
              <button
                aria-label="Close routine confirmation"
                className="rounded-full p-2 text-gray-400 transition hover:bg-gray-100"
                onClick={() => setShowRoutineModal(false)}
                type="button"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-8 space-y-4">
              <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                  Frequency
                </span>
                <div className="flex items-center justify-between font-medium text-[var(--ink)]">
                  <span>Annually (Birthday)</span>
                  <span className="text-sm font-semibold text-purple-600">Edit</span>
                </div>
              </div>

              <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                  Recipient
                </span>
                <div className="flex items-center justify-between font-medium text-[var(--ink)]">
                  <span>David (Son)</span>
                  <span className="text-sm font-semibold text-purple-600">Edit</span>
                </div>
              </div>

              <div className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-gray-500">
                  Action
                </span>
                <div className="text-sm font-medium text-[var(--ink)]">
                  Voice call: &quot;Tell him I&apos;m proud of him&quot;
                </div>
              </div>
            </div>

            <button
              className="w-full rounded-xl bg-[var(--ink)] py-4 font-bold text-white shadow-md transition-colors hover:bg-black"
              onClick={() => setShowRoutineModal(false)}
              type="button"
            >
              Confirm Delegation
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
