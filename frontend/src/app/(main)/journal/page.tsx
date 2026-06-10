"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, Phone, Plus, Trash2, X } from "lucide-react";
import { AppButton, AppCard, AppFab, AppHeader, AppScreen } from "@/components/AppUI";
import {
  deleteJournalEntry,
  fetchJournalEntries,
  fetchRecentCheckIns,
  stillHereErrorMessage,
  type CheckInMood,
  type CheckInRecord,
  type JournalEntryListItem,
} from "@/lib/stillhere-data";
import { useSharedStillHereData } from "@/components/StillHereDataContext";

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

type LeaveCallForm = { contactId: string; message: string; when: string };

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
  const [showLeaveCall, setShowLeaveCall] = useState(false);
  const [leaveCallForm, setLeaveCallForm] = useState<LeaveCallForm>({ contactId: "", message: "", when: "Immediate after verification" });
  const [leaveCallSaved, setLeaveCallSaved] = useState(false);
  const { addRoutine, data } = useSharedStillHereData();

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

      {/* Quick action: leave a call for someone */}
      <div className="app-section-stack px-4 py-2">
        <AppCard interactive>
          <button
            aria-expanded={showLeaveCall}
            className="flex w-full items-center gap-3 text-left"
            onClick={() => { setLeaveCallSaved(false); setShowLeaveCall(true); }}
            type="button"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-100 text-purple-600">
              <Phone aria-hidden="true" size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[var(--ink)]">Leave a call for someone</p>
              <p className="text-xs text-[var(--muted)]">After you&apos;re gone, StillHere will call them for you</p>
            </div>
            <Plus aria-hidden="true" className="shrink-0 text-purple-300" size={18} />
          </button>
        </AppCard>
      </div>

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

      {/* Leave a call modal */}
      {showLeaveCall ? (
        <div className="app-modal-overlay" role="presentation">
          <div aria-modal="true" className="app-confirm-dialog max-h-[86dvh] overflow-y-auto" role="dialog" aria-labelledby="leave-call-title">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 id="leave-call-title" className="text-xl font-bold text-[var(--ink)]">
                Leave a call for someone
              </h2>
              <button aria-label="Close" className="rounded-full p-2 text-gray-400 hover:bg-gray-100" onClick={() => setShowLeaveCall(false)} type="button">
                <X size={20} />
              </button>
            </div>

            {leaveCallSaved ? (
              <div className="py-4 text-center">
                <div className="mb-3 flex justify-center">
                  <CheckCircle2 aria-hidden="true" className="text-emerald-500" size={40} strokeWidth={1.8} />
                </div>
                <p className="font-bold text-[var(--ink)]">Saved!</p>
                <p className="mt-1 text-sm text-[var(--muted)]">StillHere will make this call when the time comes.</p>
                <AppButton className="mt-5 w-full" onClick={() => setShowLeaveCall(false)}>Done</AppButton>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-[var(--muted)]">
                  Choose who should receive a voice call from StillHere after you&apos;re gone, and write what you&apos;d like to say.
                </p>

                <div>
                  <label className="block text-sm font-semibold text-[var(--ink)]" htmlFor="leave-call-contact">
                    Who to call
                  </label>
                  <div className="relative mt-2">
                    <select
                      className="w-full appearance-none rounded-2xl border border-[var(--app-line)] bg-white py-3 pl-4 pr-10 text-sm text-[var(--ink)] transition focus:border-purple-300 focus:outline-none focus:ring-[var(--focus-ring)] focus:shadow-[var(--focus-ring)]"
                      id="leave-call-contact"
                      value={leaveCallForm.contactId}
                      onChange={(e) => setLeaveCallForm((f) => ({ ...f, contactId: e.target.value }))}
                    >
                      <option value="">— select a contact —</option>
                      {data.contacts.map((c) => (
                        <option key={c.id} value={c.id}>{c.name || "Unnamed"}{c.relationship ? ` (${c.relationship})` : ""}</option>
                      ))}
                    </select>
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" size={16} />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[var(--ink)]" htmlFor="leave-call-when">
                    When to deliver
                  </label>
                  <div className="relative mt-2">
                    <select
                      className="w-full appearance-none rounded-2xl border border-[var(--app-line)] bg-white py-3 pl-4 pr-10 text-sm text-[var(--ink)] transition focus:border-purple-300 focus:outline-none focus:ring-[var(--focus-ring)] focus:shadow-[var(--focus-ring)]"
                      id="leave-call-when"
                      value={leaveCallForm.when}
                      onChange={(e) => setLeaveCallForm((f) => ({ ...f, when: e.target.value }))}
                    >
                      <option value="Immediate after verification">Right away</option>
                      <option value="1 day after verification">1 day after</option>
                      <option value="7 days after verification">1 week after</option>
                      <option value="30 days after verification">1 month after</option>
                    </select>
                    <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" size={16} />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[var(--ink)]" htmlFor="leave-call-message">
                    What to say
                  </label>
                  <textarea
                    className="mt-2 min-h-[100px] w-full resize-none rounded-2xl border border-[var(--app-line)] bg-white px-4 py-3 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] transition focus:border-purple-300 focus:outline-none focus:ring-[var(--focus-ring)] focus:shadow-[var(--focus-ring)]"
                    id="leave-call-message"
                    placeholder="Write your message here…"
                    value={leaveCallForm.message}
                    onChange={(e) => setLeaveCallForm((f) => ({ ...f, message: e.target.value }))}
                  />
                </div>

                <AppButton
                  className="w-full"
                  disabled={!leaveCallForm.contactId || !leaveCallForm.message.trim()}
                  onClick={() => {
                    const contact = data.contacts.find((c) => c.id === leaveCallForm.contactId);
                    addRoutine({
                      title: `Call ${contact?.name || "someone"} after I'm gone`,
                      recipient: contact?.name || "",
                      recipientContactId: leaveCallForm.contactId,
                      frequency: "One-time",
                      dateRule: leaveCallForm.when,
                      channel: "Voice Call",
                      actionMessage: leaveCallForm.message,
                      useVoiceClone: false,
                      status: "Draft",
                    });
                    setLeaveCallForm({ contactId: "", message: "", when: "Immediate after verification" });
                    setLeaveCallSaved(true);
                  }}
                >
                  Save this call
                </AppButton>
              </div>
            )}
          </div>
        </div>
      ) : null}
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
