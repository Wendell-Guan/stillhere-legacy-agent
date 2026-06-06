"use client";

import Link from "next/link";

export default function OnboardingSuccessPage() {
  return (
    <main className="login-page">
      <section className="login-artboard flex flex-col items-center justify-center relative p-8">
        <div className="paper-wash" aria-hidden="true" />

        <div className="z-10 w-full max-w-[420px] flex flex-col gap-12 text-center mt-[-10vh]">
          <div className="space-y-4">
            <h1 className="brand-title !static !transform-none !text-[42px] leading-tight">Got it!</h1>
            <p className="text-[var(--muted)] text-[22px] font-medium leading-relaxed">
              I&apos;ve safely stored what you shared. You can set up your legacy details now, or just start exploring.
            </p>
          </div>

          <div className="flex flex-col gap-4 mt-8">
            <Link href="/profile" className="google-button !bg-gradient-to-b !from-[#a68bf7] !to-[#7d61ec] !text-white !border-none !shadow-xl hover:!translate-y-[-2px]">
              <span>Setup Legacy</span>
            </Link>
            
            <Link href="/home" className="email-button !mt-0">
              <span>Just exploring</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
