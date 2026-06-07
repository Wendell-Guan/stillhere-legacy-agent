import Link from "next/link";
import { ChevronRight, Leaf, Plus } from "lucide-react";

const journalEntries = [
  {
    date: "June 5, 2026",
    excerpt: "The morning felt quiet and kind.",
    theme:
      "border-[#ead9ff] bg-[linear-gradient(135deg,#fff9ee_0%,#fbf7ef_42%,#efd8ff_100%)] text-[#6b4c92]",
  },
  {
    date: "June 3, 2026",
    excerpt: "I thought of Emma today.",
    theme:
      "border-[#f3d1d9] bg-[linear-gradient(135deg,#fff9f4_0%,#fae2e8_50%,#f5cfd8_100%)] text-[#8a4f66]",
  },
  {
    date: "May 28, 2026",
    excerpt: "The sunlight in the kitchen brought me peace.",
    theme:
      "border-[#f2dfa7] bg-[linear-gradient(135deg,#fff8dc_0%,#fff4bf_48%,#fff9e6_100%)] text-[#9a7932]",
  },
  {
    date: "May 24, 2026",
    excerpt: "A slow evening is sometimes all I need.",
    theme:
      "border-[#ead9ff] bg-[linear-gradient(135deg,#fff7fb_0%,#f3d9ff_52%,#fbf3ff_100%)] text-[#7155a4]",
  },
];

export default function JournalPage() {
  return (
    <section
      aria-label="Journal entries"
      className="relative flex w-full flex-1 flex-col overflow-x-hidden bg-[linear-gradient(180deg,#fffaff_0%,#fff8f0_46%,#fbf2e7_100%)] px-6 pb-32 pt-10"
    >
      <header className="mb-8 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-[3rem] font-medium leading-none tracking-normal text-[var(--ink)]">
            Journal
          </h1>
          <p className="mt-4 text-[1.1rem] font-medium leading-snug text-[#6f6874]">
            A gentle record of your days
          </p>
        </div>
        <div
          aria-hidden="true"
          className="mt-1 flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#eadbff] text-[#7f62b4] shadow-[0_14px_30px_rgba(119,86,156,0.16)]"
        >
          <Leaf size={26} strokeWidth={1.7} />
        </div>
      </header>

      <div className="space-y-4">
        {journalEntries.map((entry) => (
          <Link
            aria-label={`Open journal entry from ${entry.date}`}
            className={`group relative block min-h-[118px] overflow-hidden rounded-[22px] border p-5 shadow-[0_14px_30px_rgba(79,67,121,0.09)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_36px_rgba(79,67,121,0.13)] ${entry.theme}`}
            href="/journal/new"
            key={entry.date}
          >
            <div className="pointer-events-none absolute -right-6 -top-8 h-32 w-32 rounded-full bg-white/38 blur-2xl" />
            <div className="pointer-events-none absolute bottom-4 right-14 h-20 w-20 rounded-full bg-white/26 blur-xl" />
            <div className="relative flex min-h-[76px] items-center justify-between gap-4">
              <div className="min-w-0 max-w-[255px]">
                <p className="font-serif text-[1.125rem] leading-tight tracking-normal">
                  {entry.date}
                </p>
                <p className="mt-5 font-serif text-[1.45rem] leading-[1.18] tracking-normal text-[var(--ink)]">
                  {entry.excerpt}
                </p>
              </div>
              <ChevronRight
                aria-hidden="true"
                className="shrink-0 text-[#6f6874] transition group-hover:translate-x-1"
                size={28}
                strokeWidth={1.8}
              />
            </div>
          </Link>
        ))}
      </div>

      <div className="pointer-events-none fixed bottom-[calc(82px+env(safe-area-inset-bottom)+18px)] left-1/2 z-40 flex w-[min(100%,430px)] -translate-x-1/2 justify-end px-7">
        <Link
          aria-label="Create journal entry"
          className="pointer-events-auto flex h-[58px] w-[58px] items-center justify-center rounded-full border-[4px] border-white bg-[linear-gradient(180deg,#b981ff,#8e5cf0)] text-white shadow-[0_14px_34px_rgba(123,91,224,0.36)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(123,91,224,0.44)]"
          href="/journal/new"
        >
          <Plus size={30} strokeWidth={2.4} />
        </Link>
      </div>
    </section>
  );
}
