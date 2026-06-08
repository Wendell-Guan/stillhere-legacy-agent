"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Leaf, Plus, Trash2 } from "lucide-react";
import { AppButton, AppFab, AppHeader, AppScreen } from "@/components/AppUI";
import {
  deleteJournalEntry,
  fetchJournalEntries,
  stillHereErrorMessage,
  type JournalEntryListItem,
} from "@/lib/stillhere-data";

export default function JournalPage() {
  const [entries, setEntries] = useState<JournalEntryListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JournalEntryListItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadEntries() {
      try {
        const response = await fetchJournalEntries();
        if (!cancelled) {
          setEntries(response.entries);
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(stillHereErrorMessage(loadError));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void loadEntries();
    return () => {
      cancelled = true;
    };
  }, []);

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    setDeleteError(null);
    try {
      await deleteJournalEntry(deleteTarget.id);
      setEntries((current) =>
        current.filter((entry) => entry.id !== deleteTarget.id),
      );
      setDeleteTarget(null);
    } catch (deleteFailure) {
      setDeleteError(stillHereErrorMessage(deleteFailure));
    }
  };

  return (
    <AppScreen aria-label="Journal entries">
      <AppHeader
        icon={Leaf}
        iconLabel="Journal themes"
        subtitle="A gentle record of your days"
        title="Journal"
      />

      <div className="journal-list">
        {loading ? (
          <section className="journal-card journal-theme-lavender">
            <p className="journal-date">Loading journal entries</p>
          </section>
        ) : error ? (
          <section className="journal-card journal-theme-lavender">
            <p className="journal-date">Journal unavailable</p>
            <p className="journal-excerpt">{error}</p>
          </section>
        ) : entries.length === 0 ? (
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
        ) : (
          entries.map((entry) => (
            <article className="journal-card journal-theme-lavender" key={entry.id}>
              <div className="journal-card-copy">
                <p className="journal-date">
                  {formatEntryDate(entry.savedAt ?? entry.createdAt)}
                </p>
                <h2 className="text-lg font-bold text-[var(--ink)]">
                  {entry.title || "Journal entry"}
                </h2>
                <p className="journal-excerpt">{entry.excerpt}</p>
                <p className="mt-3 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
                  {entry.status.replace("_", " ")} · {entry.annotationCount} annotations
                </p>
              </div>
              <button
                aria-label={`Delete ${entry.title || "journal entry"}`}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-red-100 bg-white px-4 text-sm font-bold text-red-600"
                onClick={() => setDeleteTarget(entry)}
                type="button"
              >
                <Trash2 size={16} />
                Delete
              </button>
            </article>
          ))
        )}
      </div>

      {deleteTarget ? (
        <div className="app-modal-overlay" role="presentation">
          <div
            aria-labelledby="delete-entry-title"
            aria-modal="true"
            className="app-confirm-dialog"
            role="dialog"
          >
            <h2 id="delete-entry-title" className="mb-3 text-xl font-bold text-[var(--ink)]">
              Delete entry
            </h2>
            <p className="mb-6 text-sm leading-relaxed text-[var(--muted)]">
              This will permanently delete this journal entry and its associated
              audio.
            </p>
            {deleteError ? (
              <p className="mb-4 text-sm font-semibold text-red-600">
                {deleteError}
              </p>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <AppButton onClick={() => setDeleteTarget(null)} variant="ghost">
                Cancel
              </AppButton>
              <AppButton onClick={confirmDelete} variant="danger">
                Delete
              </AppButton>
            </div>
          </div>
        </div>
      ) : null}

      <AppFab href="/journal/new" icon={Plus} label="Create journal entry" />
    </AppScreen>
  );
}

function formatEntryDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Saved journal entry";
  }
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
