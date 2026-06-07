"use client";

import Link from "next/link";
import { Leaf, Plus } from "lucide-react";
import { AppFab, AppHeader, AppScreen } from "@/components/AppUI";

export default function JournalPage() {
  return (
    <AppScreen aria-label="Journal entries">
      <AppHeader
        icon={Leaf}
        iconLabel="Journal themes"
        subtitle="A gentle record of your days"
        title="Journal"
      />

      <div className="journal-list">
        <section className="journal-card journal-theme-lavender">
          <div className="journal-card-copy">
            <p className="journal-date">No journal entries yet</p>
            <p className="journal-excerpt">
              Record a note when you are ready. Nothing is sent to AI or saved
              as a legacy instruction until you review it.
            </p>
          </div>
          <Link
            aria-label="New journal entry"
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--accent)] px-4 text-sm font-bold text-white"
            href="/journal/new"
          >
            New journal entry
          </Link>
        </section>
      </div>

      <AppFab href="/journal/new" icon={Plus} label="Create journal entry" />
    </AppScreen>
  );
}
