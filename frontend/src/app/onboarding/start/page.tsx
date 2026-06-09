"use client";

import { useRouter } from "next/navigation";
import { Camera, Mic } from "lucide-react";
import { StillHereLogo } from "@/components/StillHereLogo";
import { clearOnboardingLiveState } from "@/lib/stillhere-data";

export default function OnboardingStartPage() {
  const router = useRouter();

  const startLiveConversation = () => {
    // Begin a fresh thread, discarding any resumable conversation.
    clearOnboardingLiveState();
    router.push("/onboarding/live");
  };

  return (
    <main className="intake-page">
      <section className="intake-phone" aria-label="Choose how to begin">
        <div className="intake-florals" aria-hidden="true" />

        <div className="intake-content">
          <StillHereLogo className="intake-logo" priority />

          <div className="intake-heading">
            <h1>How would you like to begin?</h1>
            <p>Share at your own pace. You can switch anytime.</p>
          </div>

          <div className="intake-options" role="group" aria-label="Intake method">
            <button
              className="intake-card photo"
              onClick={() => router.push("/onboarding/scan-id")}
              type="button"
            >
              <span className="intake-card-icon" aria-hidden="true">
                <Camera size={30} strokeWidth={1.9} />
              </span>
              <span className="intake-card-title">Take photos</span>
              <span className="intake-card-sub">
                Snap documents, IDs or papers — I&apos;ll read them for you.
              </span>
            </button>

            <button
              className="intake-card voice"
              onClick={startLiveConversation}
              type="button"
            >
              <span className="intake-card-icon" aria-hidden="true">
                <Mic size={30} strokeWidth={1.9} />
              </span>
              <span className="intake-card-title">Talk to me</span>
              <span className="intake-card-sub">
                Just speak naturally — I&apos;ll organize everything for you.
              </span>
            </button>
          </div>

          <button
            className="intake-skip"
            onClick={() => router.push("/home")}
            type="button"
          >
            Skip for now →
          </button>
        </div>
      </section>
    </main>
  );
}
