"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  FileText,
  KeyRound,
  LockKeyhole,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  productDisclaimer,
  recipientPreview,
} from "@/lib/stillhere-demo-data";

const previewIcons = [MessageSquareText, FileText, Sparkles];

const lockedRows = [
  "No passwords, seed phrases, or private payloads are displayed in Phase 1.",
  "A real release would require identity verification and backend audit gates.",
  "Recipients only see context scoped to their verified role.",
];

export default function LegacyPortalPage() {
  const [isUnlocked, setIsUnlocked] = useState(false);

  const handleUnlock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsUnlocked(true);
  };

  return (
    <main className="min-h-screen bg-[#f6f8f7] px-5 py-6 text-[var(--ink)]">
      <section
        aria-label="Legacy recipient portal"
        className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-5xl flex-col"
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
            Recipient portal
          </span>
        </header>

        <div className="mt-10 grid flex-1 gap-7 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <section>
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#e8f4ed] text-[#2f7b4f]">
              <KeyRound aria-hidden="true" size={34} />
            </div>
            <p className="text-sm font-bold uppercase tracking-[0.08em] text-[#36724c]">
              Scoped unlock
            </p>
            <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight">
              Legacy portal preview
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-[var(--muted)]">
              This route demonstrates how a verified recipient might unlock scoped context.
              The preview is benign demo data only and cannot disclose sensitive instructions.
            </p>

            <section className="mt-7 rounded-2xl border border-[#c8dfd0] bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-3">
                <LockKeyhole aria-hidden="true" className="text-[#36724c]" size={24} />
                <h2 className="text-lg font-bold">Unlock simulation</h2>
              </div>
              {isUnlocked ? (
                <div
                  aria-live="polite"
                  className="rounded-2xl border border-[#c8dfd0] bg-[#f0f8f2] p-4"
                >
                  <CheckCircle2 aria-hidden="true" className="text-[#36724c]" size={28} />
                  <h3 className="mt-3 font-bold">Scoped preview unlocked</h3>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                    Demo state only: this confirms the UI path, not identity, authorization,
                    or release eligibility.
                  </p>
                  <button
                    className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl border border-[#c8dfd0] bg-white px-4 text-sm font-bold text-[#36724c] transition hover:border-[#86a98e] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                    onClick={() => setIsUnlocked(false)}
                    type="button"
                  >
                    Lock preview again
                  </button>
                </div>
              ) : (
                <form className="space-y-4" onSubmit={handleUnlock}>
                  <label className="block">
                    <span className="text-sm font-bold">Recipient unlock phrase</span>
                    <input
                      className="mt-2 w-full rounded-xl border border-[#d7dfd6] bg-[#fbfcfa] px-4 py-3 font-mono text-sm outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
                      defaultValue="demo phrase only"
                      type="text"
                    />
                  </label>
                  <label className="flex items-start gap-3 rounded-xl border border-[#d7dfd6] bg-[#fbfcfa] p-4 text-sm leading-6">
                    <input
                      className="mt-1 h-4 w-4 rounded border-[#9eb79d] text-[var(--accent)] focus:ring-[var(--accent)]"
                      required
                      type="checkbox"
                    />
                    <span>
                      I understand this preview is simulated and does not include private
                      owner secrets, legal documents, or account credentials.
                    </span>
                  </label>
                  <button
                    className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--ink)] px-5 text-sm font-bold text-white transition hover:bg-black focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2"
                    type="submit"
                  >
                    <Eye aria-hidden="true" size={18} />
                    Unlock scoped demo preview
                  </button>
                </form>
              )}
            </section>

            <section className="mt-5 rounded-2xl border border-[#e8d7a6] bg-[#fff8e8] p-4">
              <h2 className="font-bold text-[#6d5520]">What remains protected</h2>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#6d5520]">
                {lockedRows.map((row) => (
                  <li className="flex gap-2" key={row}>
                    <LockKeyhole aria-hidden="true" className="mt-1 flex-none" size={16} />
                    <span>{row}</span>
                  </li>
                ))}
              </ul>
            </section>
          </section>

          <section className="rounded-2xl border border-[#d7dfd6] bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-start gap-3">
              <ShieldCheck aria-hidden="true" className="mt-0.5 text-[#36724c]" size={26} />
              <div>
                <h2 className="text-xl font-bold">Scoped recipient preview</h2>
                <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                  Preview cards appear only after the simulated unlock action.
                </p>
              </div>
            </div>

            {isUnlocked ? (
              <div className="grid gap-4 md:grid-cols-2">
                {recipientPreview.map((item, index) => {
                  const PreviewIcon = previewIcons[index % previewIcons.length];

                  return (
                    <article
                      className="rounded-2xl border border-[#d7dfd6] bg-[#fbfcfa] p-4"
                      key={item.id}
                    >
                      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#e8f4ed] text-[#36724c]">
                        <PreviewIcon aria-hidden="true" size={22} />
                      </div>
                      <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#36724c]">
                        {item.label}
                      </p>
                      <h3 className="mt-2 font-serif text-xl font-semibold">
                        For {item.recipient}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                        {item.description}
                      </p>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#c8dfd0] bg-[#fbfcfa] p-6 text-center">
                <LockKeyhole
                  aria-hidden="true"
                  className="mx-auto text-[#36724c]"
                  size={34}
                />
                <h3 className="mt-4 font-bold">Preview locked</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                  Use the simulated unlock form to reveal benign recipient cards.
                  Nothing private is exposed before or after this action.
                </p>
              </div>
            )}
          </section>
        </div>

        <p className="mt-7 rounded-2xl border border-[#d8dde5] bg-white p-4 text-sm leading-6 text-[var(--muted)]">
          {productDisclaimer} StillHere cannot guarantee zero leakage for networked secrets;
          real releases must remain encrypted, verified, scoped, and auditable.
        </p>
      </section>
    </main>
  );
}
