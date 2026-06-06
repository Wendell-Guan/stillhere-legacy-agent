"use client";

import Link from "next/link";
import { Mic } from "lucide-react";

export default function OnboardingLivePage() {
  return (
    <main className="login-page">
      <section className="login-artboard flex flex-col items-center justify-center relative p-8">
        <div className="paper-wash" aria-hidden="true" />

        <div className="z-10 w-full max-w-[420px] flex flex-col gap-12 text-center mt-[-10vh]">
          <div className="space-y-4">
            <h1 className="brand-title !static !transform-none !text-[48px]">I&apos;m listening...</h1>
            <p className="text-[var(--muted)] text-xl font-medium">
              Take your time. Just speak naturally, I&apos;ll organize it for you.
            </p>
          </div>

          <div className="flex justify-center items-center h-48">
             {/* Simulating dynamic waveform/listening UI */}
             <div className="w-32 h-32 rounded-full bg-[var(--purple)] opacity-20 animate-pulse absolute" />
             <div className="w-24 h-24 rounded-full bg-[var(--purple)] opacity-40 animate-pulse absolute" style={{ animationDelay: '150ms' }} />
             <Mic className="text-[var(--purple)] relative z-10 w-12 h-12" />
          </div>

          <div className="space-y-6">
            <Link href="/onboarding/success" className="google-button !bg-[var(--purple)] !text-white !border-none !shadow-lg">
              <span>Finish talking</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
