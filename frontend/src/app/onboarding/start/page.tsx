"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Mic, Phone } from "lucide-react";
import { StillHereLogo } from "@/components/StillHereLogo";
import { clearOnboardingLiveState, useStillHereData } from "@/lib/stillhere-data";

export default function OnboardingStartPage() {
  const router = useRouter();
  const { data, updateSettings } = useStillHereData();
  const [ownerPhone, setOwnerPhone] = useState(
    () => data.settings.ownerPhone ?? "",
  );
  const phoneTouched = useRef(false);

  useEffect(() => {
    if (!phoneTouched.current) {
      setOwnerPhone(data.settings.ownerPhone ?? "");
    }
  }, [data.settings.ownerPhone]);

  const savePhoneAndGo = (href: string) => {
    updateSettings({ ownerPhone: ownerPhone.trim() });
    router.push(href);
  };

  const startLiveConversation = () => {
    // Begin a fresh thread, discarding any resumable conversation.
    clearOnboardingLiveState();
    savePhoneAndGo("/onboarding/live");
  };

  return (
    <main className="intake-page">
      <section className="intake-phone" aria-label="Choose how to begin">
        <div className="intake-florals" aria-hidden="true" />

        <div className="intake-content">
          <StillHereLogo className="intake-logo" priority />

          <div className="intake-heading">
            <h1>How should StillHere reach you?</h1>
            <p>
              We use this number for missed check-in reminders before any
              trusted-contact verification begins.
            </p>
          </div>

          <label className="intake-owner-contact" htmlFor="owner-phone-start">
            <span className="intake-owner-icon" aria-hidden="true">
              <Phone size={18} strokeWidth={2.2} />
            </span>
            <span className="intake-owner-copy">
              <span>Your phone number</span>
              <input
                autoComplete="tel"
                id="owner-phone-start"
                inputMode="tel"
                onChange={(event) => {
                  phoneTouched.current = true;
                  setOwnerPhone(event.target.value);
                }}
                placeholder="+1 (555) 000-0000"
                type="tel"
                value={ownerPhone}
              />
            </span>
          </label>

          <div className="intake-options" role="group" aria-label="Intake method">
            <button
              className="intake-card photo"
              onClick={() => savePhoneAndGo("/onboarding/scan-id")}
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
            onClick={() => savePhoneAndGo("/home")}
            type="button"
          >
            Skip for now →
          </button>
        </div>
      </section>
    </main>
  );
}
