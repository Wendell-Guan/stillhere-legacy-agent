"use client";

import { useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronLeft,
  Flower2,
  Mic,
  Sparkles,
  User,
} from "lucide-react";

export default function OnboardingLivePage() {
  const router = useRouter();

  return (
    <main className="live-page">
      <section className="live-phone" aria-label="StillHere live conversation">
        <header className="live-topbar">
          <button
            aria-label="Back"
            className="live-back"
            onClick={() => router.push("/login")}
            type="button"
          >
            <ChevronLeft size={24} strokeWidth={2.4} />
          </button>
          <div className="live-title">
            <h1>Live Conversation</h1>
            <p className="live-status">
              <span className="live-status-dot" aria-hidden="true" />
              Agent is speaking
            </p>
          </div>
        </header>

        <div className="live-thread">
          <div className="live-row agent">
            <div className="live-avatar" aria-hidden="true">
              <Flower2 size={30} strokeWidth={1.8} />
            </div>
            <div className="live-bubble agent">
              <p>
                Hi, I&apos;m your Legacy Agent. I&apos;m here to listen and help you
                preserve what matters most.
              </p>
              <span className="live-time">10:42 AM</span>
            </div>
          </div>

          <div className="live-row agent">
            <div className="live-avatar" aria-hidden="true">
              <Flower2 size={30} strokeWidth={1.8} />
            </div>
            <div className="live-bubble agent">
              <p>Tell me a little about the people most important to you.</p>
              <span className="live-time">10:42 AM</span>
            </div>
          </div>

          <div className="live-row user">
            <div className="live-bubble user">
              <p>
                My closest friend means a lot to me. I&apos;d also want my family to
                know the stories behind our photos.
              </p>
              <span className="live-time">10:43 AM</span>
            </div>
          </div>
        </div>

        <div className="live-extract">
          <p className="live-extract-label">
            <Sparkles size={17} strokeWidth={2.2} />
            Extracting key details
          </p>
          <div className="live-chips">
            <span className="live-chip">
              <User size={17} strokeWidth={2} />
              Trusted friend
            </span>
            <span className="live-chip">
              <User size={17} strokeWidth={2} />
              Family
            </span>
            <span className="live-chip">
              <BookOpen size={17} strokeWidth={2} />
              Family stories
            </span>
          </div>
        </div>

        <hr className="live-divider" />

        <div className="live-listening">
          <div className="live-wave" aria-hidden="true">
            {Array.from({ length: 9 }).map((_, index) => (
              <span key={index} style={{ animationDelay: `${index * 0.09}s` }} />
            ))}
          </div>
          <span className="live-listening-text">I&apos;m listening...</span>
        </div>

        <hr className="live-divider" />

        <p className="live-transcript">
          <span className="live-status-dot" aria-hidden="true" />
          <span className="live-transcript-strong">My closest friend...</span>{" "}
          has always been there for me...
        </p>

        <button
          className="live-footer"
          onClick={() => router.push("/onboarding/review")}
          type="button"
        >
          <Mic size={20} strokeWidth={2} />
          Pause to send
        </button>
      </section>
    </main>
  );
}
