import {
  ArrowLeft,
  BarChart3,
  Brain,
  DatabaseZap,
  Mic,
  PenLine,
  ReceiptText,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";

type UsageBreakdown = {
  id: string;
  label: string;
  detail: string;
  tokens: string;
  percent: string;
  Icon: LucideIcon;
};

type UsageEvent = {
  id: string;
  label: string;
  time: string;
  model: string;
  prompt: string;
  response: string;
  thinking: string;
  total: string;
};

const usageBreakdown: UsageBreakdown[] = [
  {
    id: "journal",
    label: "Journal intent parsing",
    detail: "Rewrite, asset tags, and social-routine extraction",
    tokens: "74K",
    percent: "41%",
    Icon: PenLine,
  },
  {
    id: "voice",
    label: "Onboarding voice agent",
    detail: "Live conversation transcripts and persona setup",
    tokens: "51K",
    percent: "28%",
    Icon: Mic,
  },
  {
    id: "routines",
    label: "Routine confirmation",
    detail: "Schedule, recipient, and delivery draft generation",
    tokens: "32K",
    percent: "18%",
    Icon: Brain,
  },
  {
    id: "context",
    label: "Memory retrieval",
    detail: "Encrypted context summaries and cached model input",
    tokens: "27K",
    percent: "15%",
    Icon: DatabaseZap,
  },
];

const usageEvents: UsageEvent[] = [
  {
    id: "evt-journal",
    label: "Journal intent routing",
    time: "Today, 8:36 PM",
    model: "gemini-2.5-flash",
    prompt: "12,420",
    response: "1,840",
    thinking: "620",
    total: "14,860",
  },
  {
    id: "evt-voice",
    label: "Onboarding voice summary",
    time: "Yesterday, 7:12 PM",
    model: "gemini-2.5-flash",
    prompt: "9,180",
    response: "2,104",
    thinking: "480",
    total: "11,764",
  },
  {
    id: "evt-routine",
    label: "Birthday routine draft",
    time: "Jun 3, 2026",
    model: "gemini-2.5-flash-lite",
    prompt: "4,760",
    response: "930",
    thinking: "0",
    total: "5,690",
  },
];

export default function UsagePage() {
  return (
    <section aria-label="LLM API token usage" className="relative flex-1 overflow-x-hidden px-6 pb-24 pt-8">
      <header className="mb-7 flex items-center justify-between">
        <Link
          aria-label="Back to settings"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/70 text-[var(--ink)] transition hover:bg-white"
          href="/profile/settings"
        >
          <ArrowLeft aria-hidden="true" size={20} />
        </Link>
        <span className="font-serif text-xl font-bold text-[var(--ink)]">API usage</span>
        <div aria-hidden="true" className="w-10" />
      </header>

      <section className="rounded-2xl border border-[var(--border-soft)] bg-white/90 p-5 shadow-[var(--shadow-soft)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-[var(--muted)]">
              <ReceiptText aria-hidden="true" className="text-[var(--accent)]" size={18} />
              Month to date
            </p>
            <h1 className="mt-2 font-serif text-5xl font-semibold leading-none text-[var(--ink)]">
              182K
            </h1>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
              total LLM tokens, $0.42 estimated spend
            </p>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            Healthy
          </span>
        </div>

        <div className="mt-5 h-3 overflow-hidden rounded-full bg-[#efe6f4]">
          <div
            aria-label="36 percent of monthly token budget used"
            className="h-full rounded-full bg-[var(--accent)]"
            style={{ width: "36%" }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#f8f2fb] px-4 py-3">
            <p className="text-xs font-semibold text-[var(--muted)]">Monthly budget</p>
            <p className="mt-1 text-lg font-bold text-[var(--ink)]">500K tokens</p>
          </div>
          <div className="rounded-xl bg-[#f8f2fb] px-4 py-3">
            <p className="text-xs font-semibold text-[var(--muted)]">Remaining</p>
            <p className="mt-1 text-lg font-bold text-[var(--ink)]">318K tokens</p>
          </div>
        </div>
      </section>

      <section className="mt-7">
        <div className="mb-3 flex items-center gap-2">
          <BarChart3 aria-hidden="true" className="text-[var(--accent)]" size={20} />
          <h2 className="font-serif text-2xl font-semibold text-[var(--ink)]">Breakdown</h2>
        </div>

        <div className="space-y-3">
          {usageBreakdown.map(({ id, label, detail, tokens, percent, Icon }) => (
            <div className="rounded-2xl border border-[var(--border-soft)] bg-white/88 p-4 shadow-sm" key={id}>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[#f8f2fb] text-[var(--accent)]">
                  <Icon aria-hidden="true" size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-[var(--ink)]">{label}</h3>
                      <p className="mt-1 text-sm leading-5 text-[var(--muted)]">{detail}</p>
                    </div>
                    <span className="text-sm font-bold text-[var(--ink)]">{tokens}</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#efe6f4]">
                    <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: percent }} />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-7">
        <div className="mb-3 flex items-center gap-2">
          <Wallet aria-hidden="true" className="text-[var(--accent)]" size={20} />
          <h2 className="font-serif text-2xl font-semibold text-[var(--ink)]">Recent AI calls</h2>
        </div>

        <div className="space-y-3">
          {usageEvents.map(({ id, label, time, model, prompt, response, thinking, total }) => (
            <div className="rounded-2xl border border-[var(--border-soft)] bg-white/88 p-4 shadow-sm" key={id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[var(--ink)]">{label}</h3>
                  <p className="mt-1 text-xs font-semibold text-[var(--muted)]">{time}, {model}</p>
                </div>
                <span className="rounded-full bg-[#f8f2fb] px-2.5 py-1 text-xs font-bold text-[var(--accent)]">
                  {total}
                </span>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl bg-[#fffaf4] p-3">
                  <dt className="font-semibold text-[var(--muted)]">Prompt</dt>
                  <dd className="mt-1 font-bold text-[var(--ink)]">{prompt}</dd>
                </div>
                <div className="rounded-xl bg-[#fffaf4] p-3">
                  <dt className="font-semibold text-[var(--muted)]">Response</dt>
                  <dd className="mt-1 font-bold text-[var(--ink)]">{response}</dd>
                </div>
                <div className="rounded-xl bg-[#fffaf4] p-3">
                  <dt className="font-semibold text-[var(--muted)]">Thinking</dt>
                  <dd className="mt-1 font-bold text-[var(--ink)]">{thinking}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-6 rounded-2xl border border-[#eadbb8] bg-[#fff8e8] p-4 text-sm leading-6 text-[#6d5520]">
        Demo counts mirror provider usage metadata after completed model calls. Prompt-size estimates can differ from
        final billing usage.
      </p>
    </section>
  );
}
