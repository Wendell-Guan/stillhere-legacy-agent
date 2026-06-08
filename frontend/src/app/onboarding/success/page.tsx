"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Check, Leaf } from "lucide-react";
import {
  DEMO_AUTH_USER_ID,
  isDemoAuthMode,
  markOnboarded,
  useAuth,
} from "@/components/AuthContext";

export default function OnboardingSuccessPage() {
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      markOnboarded(user.uid);
    } else if (isDemoAuthMode) {
      markOnboarded(DEMO_AUTH_USER_ID);
    }
  }, [user]);

  return (
    <main className="allset-page">
      <section className="allset-phone" aria-label={"You're all set"}>
        <div className="allset-content">
          <div className="allset-orb" aria-hidden="true">
            <span className="allset-orb-glow" />
            <span className="allset-orb-circle">
              <Check size={56} strokeWidth={3} />
            </span>
          </div>

          <h1 className="allset-title">You&apos;re all set</h1>
          <p className="allset-subtitle">
            You can add more details anytime.
            <br />
            For now, just remember to check in every day.
          </p>

          <div className="allset-note">
            <span className="allset-note-icon" aria-hidden="true">
              <Leaf size={22} strokeWidth={2} />
            </span>
            <span>Daily check-ins help keep everything up to date.</span>
          </div>

          <Link className="allset-cta" href="/home">
            <span>Go to Daily Check-in</span>
            <ArrowRight size={24} strokeWidth={2.4} />
          </Link>

          <Link className="allset-later" href="/home">
            I&apos;ll add more later
          </Link>
        </div>
      </section>
    </main>
  );
}
