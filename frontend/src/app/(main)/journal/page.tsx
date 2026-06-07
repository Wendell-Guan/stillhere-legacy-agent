"use client";

import Link from "next/link";
import { ChevronRight, Leaf, Plus } from "lucide-react";
import { AppFab, AppHeader, AppScreen } from "@/components/AppUI";

const journalEntries = [
  {
    date: "June 5, 2026",
    excerpt: "The morning felt quiet and kind.",
    theme: "journal-theme-lavender",
  },
  {
    date: "June 3, 2026",
    excerpt: "I thought of Emma today.",
    theme: "journal-theme-rose",
  },
  {
    date: "May 28, 2026",
    excerpt: "The sunlight in the kitchen brought me peace.",
    theme: "journal-theme-sun",
  },
  {
    date: "May 24, 2026",
    excerpt: "A slow evening is sometimes all I need.",
    theme: "journal-theme-lavender",
  },
];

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
        {journalEntries.map((entry) => (
          <Link
            aria-label={`Open journal entry from ${entry.date}`}
            className={`journal-card ${entry.theme}`}
            href="/journal/new"
            key={entry.date}
          >
            <div className="journal-card-row">
              <div className="journal-card-copy">
                <p className="journal-date">{entry.date}</p>
                <p className="journal-excerpt">{entry.excerpt}</p>
              </div>
              <ChevronRight
                aria-hidden="true"
                className="journal-card-icon"
                size={24}
                strokeWidth={1.8}
              />
            </div>
          </Link>
        ))}
      </div>

      <AppFab href="/journal/new" icon={Plus} label="Create journal entry" />
    </AppScreen>
  );
}
