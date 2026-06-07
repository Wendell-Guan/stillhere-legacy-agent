"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  LockKeyhole,
  Send,
  ShieldAlert,
} from "lucide-react";
import {
  productDisclaimer,
  verificationSteps,
} from "@/lib/stillhere-demo-data";

const statusStyles = {
  ready: "border-[#c8dfd0] bg-[#f0f8f2] text-[#36724c]",
  pending: "border-[#e8d7a6] bg-[#fff8e8] text-[#755c1e]",
  locked: "border-[#d8dde5] bg-[#f6f7f9] text-[#4b5563]",
};

export default function VerifyDeathPage() {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <main className="min-h-screen bg-[#f8f7f2] px-5 py-6 text-[var(--ink)]">
      <section
        aria-label="Emergency contact verification"
        className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-5xl flex-col"
      >
        <header className="flex items-center justify-between gap-4">
          <Link
            aria-label="Back to sign in"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[#dfd9c9] bg-white text-[var(--ink)] shadow-sm transition hover:border-[#bfb293] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            href="/login"
          >
            <ArrowLeft aria-hidden="true" size={20} />
          </Link>
          <span className="rounded-full border border-[#e8d7a6] bg-white px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-[#755c1e]">
            Emergency contact
          </span>
        </header>

        <div className="mt-10 grid flex-1 gap-7 lg:grid-cols-[0.95fr_1.05fr] lg:items-start">
          <section>
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#fff0d5] text-[#9a6b16]">
              <ShieldAlert aria-hidden="true" size={34} />
            </div>
            <p className="text-sm font-bold uppercase tracking-[0.08em] text-[#755c1e]">
              Verification request
            </p>
            <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight">
              Help verify an owner&apos;s status
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-[var(--muted)]">
              This Phase 1 route shows how an emergency contact might report concern.
              No delivery happens from a missed check-in alone, and this simulated form
              cannot release private content.
            </p>

            <section className="mt-7 rounded-2xl border border-[#e8d7a6] bg-[#fff8e8] p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle
                  aria-hidden="true"
                  className="mt-1 flex-none text-[#9a6b16]"
                  size={22}
                />
                <div>
                  <h2 className="font-bold">Release remains locked</h2>
                  <p className="mt-1 text-sm leading-6 text-[#6d5520]">
                    StillHere would require identity checks, policy review, audit logs,
                    and backend-controlled release gates before any recipient sees scoped content.
                  </p>
                </div>
              </div>
            </section>

            <section className="mt-5 space-y-3">
              {verificationSteps.map((step) => (
                <article
                  className="rounded-2xl border border-[#dfd9c9] bg-white p-4 shadow-sm"
                  key={step.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-bold">{step.label}</h2>
                      <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                        {step.description}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-1 text-xs font-bold capitalize ${statusStyles[step.status]}`}
                    >
                      {step.status}
                    </span>
                  </div>
                </article>
              ))}
            </section>
          </section>

          <section className="rounded-2xl border border-[#dfd9c9] bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <ClipboardCheck aria-hidden="true" className="text-[#755c1e]" size={26} />
              <div>
                <h2 className="text-xl font-bold">Simulated contact report</h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Captures no real data and sends no notification in Phase 1.
                  Real identity/contact verification is future backend work.
                </p>
              </div>
            </div>

            {submitted ? (
              <div
                aria-live="polite"
                className="rounded-2xl border border-[#c8dfd0] bg-[#f0f8f2] p-5"
              >
                <CheckCircle2 aria-hidden="true" className="text-[#36724c]" size={30} />
                <h3 className="mt-4 text-lg font-bold">Verification report received</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                  Demo state only: the next real product step would be backend identity
                  verification and escalation review. Private delivery is still locked.
                </p>
                <button
                  className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl border border-[#c8dfd0] bg-white px-4 text-sm font-bold text-[#36724c] transition hover:border-[#86a98e] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  onClick={() => setSubmitted(false)}
                  type="button"
                >
                  Reset demo form
                </button>
              </div>
            ) : (
              <form className="space-y-4" onSubmit={handleSubmit}>
                <label className="block">
                  <span className="text-sm font-bold">Contact code</span>
                  <input
                    className="mt-2 w-full rounded-xl border border-[#dfd9c9] bg-[#fbfaf6] px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                    defaultValue="DEMO-CONTACT-042"
                    type="text"
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-bold">Relationship to owner</span>
                  <select
                    className="mt-2 w-full rounded-xl border border-[#dfd9c9] bg-[#fbfaf6] px-4 py-3 text-sm outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                    defaultValue="sibling"
                  >
                    <option value="sibling">Sibling</option>
                    <option value="spouse">Spouse or partner</option>
                    <option value="friend">Trusted friend</option>
                    <option value="other">Other trusted contact</option>
                  </select>
                </label>
                <label className="flex items-start gap-3 rounded-xl border border-[#dfd9c9] bg-[#fbfaf6] p-4 text-sm leading-6">
                  <input
                    className="mt-1 h-4 w-4 rounded border-[#bfb293] text-[var(--accent)] focus:ring-[var(--accent)]"
                    required
                    type="checkbox"
                  />
                  <span>
                    I understand this is a simulated verification report and does not
                    authorize delivery of private legacy content.
                  </span>
                </label>
                <button
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--ink)] px-5 text-sm font-bold text-white transition hover:bg-black focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2"
                  type="submit"
                >
                  <Send aria-hidden="true" size={18} />
                  Submit simulated verification
                </button>
              </form>
            )}
          </section>
        </div>

        <section className="mt-7 flex items-start gap-3 rounded-2xl border border-[#d8dde5] bg-white p-4">
          <LockKeyhole aria-hidden="true" className="mt-1 flex-none text-[#4b5563]" size={20} />
          <p className="text-sm leading-6 text-[var(--muted)]">
            {productDisclaimer} This page is for emergency-contact verification simulation only.
          </p>
        </section>
      </section>
    </main>
  );
}
