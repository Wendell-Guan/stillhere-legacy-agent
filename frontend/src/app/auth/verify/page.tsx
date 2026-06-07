import Link from "next/link";
import { ArrowLeft, CheckCircle2, MailCheck, ShieldCheck } from "lucide-react";
import {
  authVerificationSteps,
  productDisclaimer,
} from "@/lib/stillhere-demo-data";

const statusRows = [
  {
    label: "Account status",
    value: "Verification pending",
  },
  {
    label: "Delivery access",
    value: "Not available from this route",
  },
  {
    label: "Phase 1 behavior",
    value: "Static transition screen",
  },
];

export default function AuthVerifyPage() {
  return (
    <main className="min-h-screen bg-[#f8faf8] px-5 py-6 text-[var(--ink)]">
      <section
        aria-label="Account verification"
        className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-3xl flex-col"
      >
        <header className="flex items-center justify-between gap-4">
          <Link
            aria-label="Back to sign in"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#d7dfd6] bg-white text-[var(--ink)] shadow-sm transition hover:border-[#9eb79d] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            href="/login"
          >
            <ArrowLeft aria-hidden="true" size={20} />
          </Link>
          <span className="rounded-full border border-[#c8dfd0] bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-[#36724c]">
            Owner account
          </span>
        </header>

        <div className="mt-12 grid gap-6 md:grid-cols-[1.05fr_0.95fr] md:items-start">
          <section>
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#e8f4ed] text-[#2f7b4f]">
              <MailCheck aria-hidden="true" size={34} />
            </div>
            <p className="text-sm font-bold uppercase tracking-[0.08em] text-[#36724c]">
              Verification transition
            </p>
            <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight">
              Verify your StillHere account
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-[var(--muted)]">
              This route reserves the future account-verification handoff. It does not unlock
              private legacy content, change delivery state, or replace the owner&apos;s setup review.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[var(--ink)] px-5 text-sm font-bold text-white transition hover:bg-black focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2"
                href="/home"
              >
                Continue to check-in
              </Link>
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#d7dfd6] bg-white px-5 text-sm font-bold text-[var(--ink)] transition hover:border-[#9eb79d] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2"
                href="/profile/plan"
              >
                Review legacy plan
              </Link>
            </div>
          </section>

          <aside className="rounded-2xl border border-[#d7dfd6] bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-3">
              <ShieldCheck aria-hidden="true" className="text-[#36724c]" size={24} />
              <h2 className="text-lg font-bold">Future verification checklist</h2>
            </div>
            <div className="space-y-3">
              {authVerificationSteps.map((step) => (
                <article
                  className="rounded-xl border border-[#e4e9e1] bg-[#fbfcfa] p-4"
                  key={step.id}
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      aria-hidden="true"
                      className="mt-0.5 flex-none text-[#36724c]"
                      size={18}
                    />
                    <div>
                      <h3 className="font-semibold">{step.label}</h3>
                      <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{step.detail}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </aside>
        </div>

        <section className="mt-7 grid gap-3 sm:grid-cols-3">
          {statusRows.map((row) => (
            <div
              className="rounded-2xl border border-[#e3e0d4] bg-[#fffdf6] p-4"
              key={row.label}
            >
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#856522]">
                {row.label}
              </p>
              <p className="mt-2 text-sm font-semibold leading-6">{row.value}</p>
            </div>
          ))}
        </section>

        <p className="mt-auto pt-8 text-sm leading-6 text-[var(--muted)]">
          {productDisclaimer}
        </p>
      </section>
    </main>
  );
}
