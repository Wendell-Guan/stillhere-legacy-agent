"use client";

import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  FileText,
  Flower2,
  Folder,
  Image as ImageIcon,
  Mic,
  Sparkles,
} from "lucide-react";

export default function OnboardingLegacyPage() {
  const router = useRouter();

  return (
    <main className="legacy-page">
      <section className="legacy-phone" aria-label="StillHere legacy collection">
        <header className="live-topbar">
          <button
            aria-label="Back"
            className="live-back"
            onClick={() => router.push("/onboarding/review")}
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

        <div className="legacy-scroll">
        <div className="legacy-thread">
          <div className="live-row agent">
            <div className="live-avatar" aria-hidden="true">
              <Flower2 size={30} strokeWidth={1.8} />
            </div>
            <div className="live-bubble agent">
              <p>Thank you. I&rsquo;ll keep those people and stories organized.</p>
              <span className="live-time">10:46 AM</span>
            </div>
          </div>

          <div className="live-row agent">
            <div className="live-avatar" aria-hidden="true">
              <Flower2 size={30} strokeWidth={1.8} />
            </div>
            <div className="live-bubble agent">
              <p>
                Now let&rsquo;s make sure I remember the important things your
                family may need one day. We can go one by one, and you can skip
                anything.
              </p>
              <span className="live-time">10:46 AM</span>
            </div>
          </div>

          <div className="live-row user">
            <div className="live-bubble user">
              <p>
                There&rsquo;s a blue folder in my bedroom drawer, my house papers,
                and some family photos.
              </p>
              <span className="live-time">10:47 AM</span>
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
              <Folder size={17} strokeWidth={2} />
              Blue folder
            </span>
            <span className="live-chip">
              <FileText size={17} strokeWidth={2} />
              House papers
            </span>
            <span className="live-chip">
              <ImageIcon size={17} strokeWidth={2} />
              Family photos
            </span>
          </div>
        </div>

        <hr className="live-divider" />

        <div className="legacy-listening">
          <div className="live-wave" aria-hidden="true">
            {Array.from({ length: 9 }).map((_, index) => (
              <span key={index} style={{ animationDelay: `${index * 0.09}s` }} />
            ))}
          </div>
          <div className="legacy-listen-text">
            <span className="legacy-listen-title">I&rsquo;m listening&hellip;</span>
            <p className="legacy-transcript">
              <span className="live-status-dot" aria-hidden="true" />
              The blue folder has my{" "}
              <span className="live-transcript-strong">insurance papers</span>{" "}
              too&hellip;
            </p>
            <button
              className="legacy-pause"
              onClick={() => router.push("/onboarding/property")}
              type="button"
            >
              <Mic size={18} strokeWidth={2} />
              Pause to send
            </button>
          </div>
        </div>

        <div className="legacy-thread legacy-thread-tail">
          <div className="live-row agent">
            <div className="live-bubble agent">
              <p>
                Would you like to tell me about another important thing, or should
                we start with the blue folder?
              </p>
              <span className="live-time">10:48 AM</span>
            </div>
          </div>
        </div>
        </div>
      </section>
    </main>
  );
}
