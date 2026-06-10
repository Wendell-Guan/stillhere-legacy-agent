"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AppButton, AppFab, AppHeader, AppScreen } from "@/components/AppUI";
import {
  deleteJournalEntry,
  fetchJournalEntries,
  fetchRecentCheckIns,
  stillHereErrorMessage,
  type CheckInMood,
  type CheckInRecord,
  type JournalEntryListItem,
} from "@/lib/stillhere-data";

const MOOD_DOT: Record<CheckInMood, string> = {
  calm: "#a68bf7",
  hopeful: "#e75896",
  tired: "#ef9e20",
  grateful: "#6aa139",
};

function CheckInStreak({ records }: { records: CheckInRecord[] }) {
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const key = d.toISOString().slice(0, 10);
    const match = records.find((r) => r.checkedInAt.slice(0, 10) === key);
    return { day: d.getDate(), key, mood: match?.mood ?? null };
  });

  return (
    <div className="checkin-streak">
      {days.map(({ day, key, mood }) => (
        <div className="checkin-streak-slot" key={key}>
          <span className="checkin-streak-day">{day}</span>
          <span
            className="checkin-streak-dot"
            style={mood ? { background: MOOD_DOT[mood], opacity: 1 } : undefined}
            title={mood ?? "no check-in"}
          />
        </div>
      ))}
    </div>
  );
}

type JournalListCache = {
  checkIns: CheckInRecord[];
  entries: JournalEntryListItem[];
  ownerKey: string;
};

let journalListCache: JournalListCache | null = null;

function journalOwnerKey() {
  if (typeof window === "undefined") {
    return "server";
  }

  return window.sessionStorage.getItem("firebase_uid") ?? "local";
}

function readJournalListCache() {
  const ownerKey = journalOwnerKey();
  return journalListCache?.ownerKey === ownerKey ? journalListCache : null;
}

export default function JournalPage() {
  const [entries, setEntries] = useState<JournalEntryListItem[]>(
    () => readJournalListCache()?.entries ?? [],
  );
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>(
    () => readJournalListCache()?.checkIns ?? [],
  );
  const [loading, setLoading] = useState(() => !readJournalListCache());
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<JournalEntryListItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadEntries() {
      try {
        const [journalRes, checkInRes] = await Promise.all([
          fetchJournalEntries(),
          fetchRecentCheckIns(14),
        ]);
        const nextCache = {
          checkIns: checkInRes.records,
          entries: journalRes.entries,
          ownerKey: journalOwnerKey(),
        };
        journalListCache = nextCache;

        if (!cancelled) {
          setEntries(nextCache.entries);
          setCheckIns(nextCache.checkIns);
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          if (readJournalListCache()) {
            setError(null);
          } else {
            setError(stillHereErrorMessage(loadError));
          }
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
        action={
          <button aria-label="StillHere" className="app-header-action" type="button">
            <Image alt="StillHere" height={28} src="/assets/stillhere-logo-ai.png" width={28} />
          </button>
        }
        subtitle="A gentle record of your days"
        title="Journal"
      />

      <CheckInStreak records={checkIns} />

      <div className="journal-list">
        {loading ? (
          <div className="journal-empty-state">
            <div className="journal-empty-icon">
              <Image alt="" aria-hidden="true" height={36} src="/assets/stillhere-logo-ai.png" width={36} />
            </div>
            <p className="journal-empty-body">Loading your journal…</p>
          </div>
        ) : error ? (
          <div className="journal-error-state">
            <p className="journal-error-label">Journal unavailable</p>
            <p className="journal-error-message">{error}</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="journal-empty-state">
            <div className="journal-empty-icon">
              <Image alt="" aria-hidden="true" height={36} src="/assets/stillhere-logo-ai.png" width={36} />
            </div>
            <h2 className="journal-empty-title">Your journal begins here</h2>
            <p className="journal-empty-body">
              Speak freely. Nothing is saved as a legacy instruction until you
              review and approve it.
            </p>
            <div aria-label="Journal ideas" className="journal-empty-hints">
              <span>Leave a message for someone</span>
              <span>Note where paperwork lives</span>
              <span>Record a bill or account</span>
              <span>Say what someone should know</span>
            </div>
            <Link
              aria-label="New journal entry"
              className="journal-empty-action"
              href="/journal/new"
            >
              <Plus aria-hidden="true" size={18} />
              Start your first entry
            </Link>
          </div>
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
