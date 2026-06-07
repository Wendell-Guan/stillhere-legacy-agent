import Link from "next/link";
import { ArrowRight, LockKeyhole, ShieldCheck } from "lucide-react";
import {
  dashboardStats,
  getMissingSetupTasks,
  getSetupCompletion,
  livenessSummary,
  productDisclaimer,
  setupTasks,
} from "@/lib/stillhere-demo-data";

const statusStyles = {
  complete: "border-emerald-200 bg-emerald-50 text-emerald-700",
  missing: "border-red-200 bg-red-50 text-red-700",
  partial: "border-amber-200 bg-amber-50 text-amber-700",
};

export default function DashboardPage() {
  const completion = getSetupCompletion();
  const missingTasks = getMissingSetupTasks();
  const LivenessIcon = livenessSummary.Icon;

  return (
    <section
      aria-label="StillHere dashboard"
      className="relative flex-1 overflow-x-hidden px-6 pb-24 pt-10"
    >
      <header className="mb-7">
        <p className="text-sm font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
          Dashboard
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight text-[var(--ink)]">
          Setup readiness
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          Finish the pieces StillHere needs before any future verification or delivery flow can be trusted.
        </p>
      </header>

      <section className="rounded-2xl border border-[var(--border-soft)] bg-white/90 p-5 shadow-[var(--shadow-soft)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--muted)]">Owner setup</p>
            <p className="mt-1 font-serif text-5xl font-semibold text-[var(--ink)]">
              {completion}%
            </p>
          </div>
          <div className="rounded-full bg-purple-50 p-3 text-[var(--accent)]">
            <ShieldCheck aria-hidden="true" size={28} />
          </div>
        </div>
        <div className="mt-5 h-3 rounded-full bg-[#efe6f4]">
          <div
            aria-label={`${completion}% setup complete`}
            className="h-3 rounded-full bg-[var(--accent)]"
            style={{ width: `${completion}%` }}
          />
        </div>
        <p className="mt-4 text-sm leading-6 text-[var(--muted)]">
          {productDisclaimer}
        </p>
      </section>

      <section className="mt-5 grid grid-cols-1 gap-3">
        {dashboardStats.map(({ label, value, Icon }) => (
          <div
            className="flex items-center justify-between rounded-2xl border border-[var(--border-soft)] bg-white/80 px-4 py-3"
            key={label}
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f3edf7] text-[var(--accent)]">
                <Icon aria-hidden="true" size={20} />
              </span>
              <span className="text-sm font-semibold text-[var(--muted)]">{label}</span>
            </div>
            <span className="text-sm font-bold text-[var(--ink)]">{value}</span>
          </div>
        ))}
      </section>

      <section className="mt-7">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[var(--ink)]">
              Missing setup tasks
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {missingTasks.length} items need attention before the agent is ready.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {setupTasks.map(({ id, label, description, status, href, Icon }) => (
            <Link
              className="group flex items-start gap-3 rounded-2xl border border-[var(--border-soft)] bg-white/88 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              href={href}
              key={id}
            >
              <span className="mt-1 flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[#f8f2fb] text-[var(--accent)]">
                <Icon aria-hidden="true" size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--ink)]">{label}</span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-bold capitalize ${statusStyles[status]}`}
                  >
                    {status}
                  </span>
                </span>
                <span className="mt-1 block text-sm leading-5 text-[var(--muted)]">
                  {description}
                </span>
              </span>
              <ArrowRight
                aria-hidden="true"
                className="mt-2 flex-none text-[var(--muted)] transition group-hover:translate-x-0.5"
                size={18}
              />
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-7 rounded-2xl border border-[#d8ead6] bg-[#f4fbf2] p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-emerald-700">
            <LivenessIcon aria-hidden="true" size={21} />
          </span>
          <div>
            <h2 className="font-semibold text-[var(--ink)]">Check-in health is {livenessSummary.label}</h2>
            <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
              Last check-in: {livenessSummary.lastCheckIn}. Next expected check-in:{" "}
              {livenessSummary.nextCheckIn}.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-5 flex items-start gap-3 rounded-2xl border border-[#eadbb8] bg-[#fff8e8] p-4">
        <LockKeyhole aria-hidden="true" className="mt-1 text-amber-700" size={20} />
        <p className="text-sm leading-6 text-[#6d5520]">
          Delivery simulation is locked. Phase 1 only shows safe UI states; later backend phases enforce identity,
          encryption, escalation, and audit gates.
        </p>
      </section>
    </section>
  );
}
