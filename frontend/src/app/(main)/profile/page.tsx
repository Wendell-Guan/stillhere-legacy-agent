"use client";

import {
  Activity,
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Contact,
  KeyRound,
  ReceiptText,
  Settings,
  ShieldAlert,
  User,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { productDisclaimer } from "@/lib/stillhere-demo-data";

export default function ProfilePage() {
  const [persona, setPersona] = useState<"first" | "third">("first");
  const [hasEmergencyContact, setHasEmergencyContact] = useState(false);

  return (
    <section aria-label="StillHere legacy setup" className="relative flex-1 overflow-x-hidden px-6 pb-24 pt-10">
      <header className="mb-7">
        <p className="text-sm font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
          Profile
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight text-[var(--ink)]">
          Legacy setup
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          Configure the parts that help trusted people understand your wishes after verification.
        </p>
      </header>

      <Link
        aria-label="View LLM API token usage details"
        className="mb-5 block rounded-2xl border border-[var(--border-soft)] bg-white/90 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
        href="/profile/settings/usage"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ReceiptText aria-hidden="true" className="text-[var(--accent)]" size={21} />
              <h2 className="text-lg font-bold text-[var(--ink)]">LLM API usage</h2>
            </div>
            <p className="mt-3 font-serif text-4xl font-semibold leading-none text-[var(--ink)]">
              182K
            </p>
            <p className="mt-2 text-sm leading-5 text-[var(--muted)]">
              tokens this month, $0.42 estimated
            </p>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            Healthy
          </span>
        </div>

        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#efe6f4]">
          <div
            aria-label="36 percent of monthly token budget used"
            className="h-full rounded-full bg-[var(--accent)]"
            style={{ width: "36%" }}
          />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            ["Journal", "74K"],
            ["Voice", "51K"],
            ["Routines", "32K"],
          ].map(([label, value]) => (
            <span className="rounded-xl bg-[#f8f2fb] px-3 py-2" key={label}>
              <span className="block text-xs font-semibold text-[var(--muted)]">{label}</span>
              <span className="mt-1 block text-sm font-bold text-[var(--ink)]">{value}</span>
            </span>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-[var(--border-soft)] pt-4 text-sm">
          <span className="flex items-center gap-2 font-semibold text-[var(--muted)]">
            <Activity aria-hidden="true" size={17} />
            500K monthly budget
          </span>
          <span className="flex items-center gap-1 font-bold text-[var(--accent)]">
            Details
            <ArrowRight aria-hidden="true" size={16} />
          </span>
        </div>
      </Link>

      <section className="space-y-4">
        <div className="rounded-2xl border border-[var(--border-soft)] bg-white/90 p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-3">
            <User aria-hidden="true" className="text-[var(--accent)]" size={24} />
            <h2 className="text-lg font-bold text-[var(--ink)]">Agent persona</h2>
          </div>
          <p className="mb-5 text-sm leading-6 text-[var(--muted)]">
            Choose the voice StillHere should draft with. You can review copy before later phases persist it.
          </p>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#f1edf4] p-1.5">
            <button
              aria-pressed={persona === "first"}
              className={`rounded-lg px-3 py-3 text-sm font-bold transition ${
                persona === "first" ? "bg-white text-[var(--accent)] shadow-sm" : "text-[var(--muted)]"
              }`}
              onClick={() => setPersona("first")}
              type="button"
            >
              First-person
            </button>
            <button
              aria-pressed={persona === "third"}
              className={`rounded-lg px-3 py-3 text-sm font-bold transition ${
                persona === "third" ? "bg-white text-[var(--accent)] shadow-sm" : "text-[var(--muted)]"
              }`}
              onClick={() => setPersona("third")}
              type="button"
            >
              Caretaker
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-soft)] bg-white/90 p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-3">
            <ShieldAlert
              aria-hidden="true"
              className={hasEmergencyContact ? "text-emerald-600" : "text-red-500"}
              size={24}
            />
            <h2 className="text-lg font-bold text-[var(--ink)]">Emergency contact</h2>
          </div>
          <p className="mb-5 text-sm leading-6 text-[var(--muted)]">
            Verification by a trusted person is required before StillHere can move toward delivery-ready states.
          </p>

          {!hasEmergencyContact ? (
            <button
              className="flex w-full items-center justify-between rounded-xl border border-dashed border-red-200 bg-red-50 px-4 py-3.5 text-left text-sm font-bold text-red-700 transition hover:bg-red-100"
              onClick={() => setHasEmergencyContact(true)}
              type="button"
            >
              <span className="flex items-center gap-2">
                <Contact aria-hidden="true" size={18} />
                Add emergency contact
              </span>
              <ChevronRight aria-hidden="true" size={18} />
            </button>
          ) : (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-bold text-emerald-800">
              <span className="flex items-center gap-3">
                <span className="rounded-full bg-emerald-200 p-1">
                  <Check aria-hidden="true" size={14} />
                </span>
                Sarah (sister) - demo verified
              </span>
              <button className="rounded-lg bg-white px-2 py-1 text-xs" type="button">
                Edit
              </button>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[var(--border-soft)] bg-white/90 p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <Clock3 aria-hidden="true" className="mt-0.5 text-amber-600" size={22} />
            <div>
              <h2 className="text-lg font-bold text-[var(--ink)]">Disconnection thresholds</h2>
              <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                Demo settings: strong reminder after 3 missed days, emergency-contact verification after 7.
              </p>
            </div>
          </div>
        </div>

        <Link
          className="flex items-center justify-between rounded-2xl border border-[var(--border-soft)] bg-white/90 p-5 shadow-sm transition hover:shadow-md"
          href="/onboarding/summary"
        >
          <span className="flex items-center gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-50 text-[var(--accent)]">
              <ReceiptText aria-hidden="true" size={22} />
            </span>
            <span>
              <span className="block font-bold text-[var(--ink)]">Review summary</span>
              <span className="mt-1 block text-sm text-[var(--muted)]">Edit contacts, property, subscriptions, and wishes</span>
            </span>
          </span>
          <ChevronRight aria-hidden="true" className="text-[var(--muted)]" />
        </Link>

        <Link
          className="flex items-center justify-between rounded-2xl border border-[var(--border-soft)] bg-white/90 p-5 shadow-sm transition hover:shadow-md"
          href="/profile/secret"
        >
          <span className="flex items-center gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-50 text-[var(--accent)]">
              <KeyRound aria-hidden="true" size={22} />
            </span>
            <span>
              <span className="block font-bold text-[var(--ink)]">Recipient unlock phrase</span>
              <span className="mt-1 block text-sm text-[var(--muted)]">Set a phrase for future scoped unlock flows</span>
            </span>
          </span>
          <ChevronRight aria-hidden="true" className="text-[var(--muted)]" />
        </Link>

        <Link
          className="flex items-center justify-between rounded-2xl border border-[var(--border-soft)] bg-white/90 p-5 shadow-sm transition hover:shadow-md"
          href="/profile/settings"
        >
          <span className="flex items-center gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-50 text-[var(--muted)]">
              <Settings aria-hidden="true" size={22} />
            </span>
            <span>
              <span className="block font-bold text-[var(--ink)]">Account settings</span>
              <span className="mt-1 block text-sm text-[var(--muted)]">Language and reminder preferences</span>
            </span>
          </span>
          <ChevronRight aria-hidden="true" className="text-[var(--muted)]" />
        </Link>
      </section>

      <p className="mt-6 rounded-2xl border border-[#eadbb8] bg-[#fff8e8] p-4 text-sm leading-6 text-[#6d5520]">
        {productDisclaimer}
      </p>
    </section>
  );
}
