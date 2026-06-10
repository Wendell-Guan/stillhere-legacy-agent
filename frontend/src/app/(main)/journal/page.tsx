"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Flower2, Mic, Pause, Phone, Play, Plus, Square, Trash2, X } from "lucide-react";
import { AppButton, AppFab, AppHeader, AppScreen } from "@/components/AppUI";
import {
  deleteJournalEntry,
  fetchJournalEntries,
  fetchRecentCheckIns,
  stillHereErrorMessage,
  useStillHereData,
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

type LeaveCallForm = { contactId: string; message: string; when: string };
type VoiceNoteState = "idle" | "recording" | "ready";

const MAX_VOICE_NOTE_SECONDS = 90;

function voiceNoteMimeType() {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return candidates.find((candidate) => MediaRecorder.isTypeSupported(candidate)) ?? "";
}

function formatVoiceSeconds(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

// Vapi's firstMessage only accepts containerized audio (wav/mp3), so the
// recording is re-encoded to 16 kHz mono PCM WAV before storing. Phone audio
// is 8 kHz anyway — nothing audible is lost.
async function blobToWavDataUrl(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const ctx = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(arrayBuffer);
  } finally {
    void ctx.close();
  }

  const targetRate = 16000;
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * targetRate), targetRate);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();
  const samples = rendered.getChannelData(0);

  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1, offset += 2) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }

  const wavBlob = new Blob([buffer], { type: "audio/wav" });
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("WAV encode failed"));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(wavBlob);
  });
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
  const { addRoutine, data } = useStillHereData();

  // Voice note recording for the leave-a-call modal
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<BlobPart[]>([]);
  const voiceTimerRef = useRef<number | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceNoteState>("idle");
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [voiceDataUrl, setVoiceDataUrl] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voicePlaying, setVoicePlaying] = useState(false);

  const stopVoiceStream = () => {
    voiceStreamRef.current?.getTracks().forEach((track) => track.stop());
    voiceStreamRef.current = null;
    if (voiceTimerRef.current !== null) {
      window.clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
  };

  const resetVoiceNote = () => {
    if (voiceRecorderRef.current?.state === "recording") {
      voiceRecorderRef.current.onstop = null;
      voiceRecorderRef.current.stop();
    }
    stopVoiceStream();
    voiceAudioRef.current?.pause();
    setVoiceState("idle");
    setVoiceSeconds(0);
    setVoiceDataUrl(null);
    setVoiceError(null);
    setVoicePlaying(false);
  };

  useEffect(() => {
    return () => {
      stopVoiceStream();
    };
  }, []);

  const startVoiceRecording = async () => {
    setVoiceError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceError("Voice recording is not available in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = voiceNoteMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      voiceChunksRef.current = [];
      voiceStreamRef.current = stream;
      voiceRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          voiceChunksRef.current.push(event.data);
        }
      };
      recorder.onstop = () => {
        stopVoiceStream();
        const blob = new Blob(voiceChunksRef.current, {
          type: recorder.mimeType || mimeType || "audio/webm",
        });
        // Re-encode to WAV so Vapi can play it over the phone. Fall back to
        // the raw recording if decoding fails — playback in-app still works.
        void blobToWavDataUrl(blob)
          .catch(
            () =>
              new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () =>
                  typeof reader.result === "string"
                    ? resolve(reader.result)
                    : reject(new Error("encode failed"));
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(blob);
              }),
          )
          .then((dataUrl) => {
            setVoiceDataUrl(dataUrl);
            setVoiceState("ready");
          })
          .catch(() => {
            setVoiceError("Couldn't process the recording. Please try again.");
            setVoiceState("idle");
          });
      };
      recorder.start(1000);
      setVoiceSeconds(0);
      setVoiceState("recording");
      voiceTimerRef.current = window.setInterval(() => {
        setVoiceSeconds((current) => {
          const next = current + 1;
          if (next >= MAX_VOICE_NOTE_SECONDS) {
            stopVoiceRecording();
          }
          return next;
        });
      }, 1000);
    } catch {
      setVoiceError("StillHere couldn't access your microphone. Please check permissions.");
    }
  };

  const stopVoiceRecording = () => {
    if (voiceRecorderRef.current?.state === "recording") {
      voiceRecorderRef.current.requestData();
      voiceRecorderRef.current.stop();
    }
    if (voiceTimerRef.current !== null) {
      window.clearInterval(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
  };

  const toggleVoicePlayback = () => {
    const audio = voiceAudioRef.current;
    if (!audio) return;
    if (voicePlaying) {
      audio.pause();
      setVoicePlaying(false);
    } else {
      void audio.play();
      setVoicePlaying(true);
    }
  };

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
      <div className="px-4 pt-2 pb-4">
        <button
          className="flex w-full items-center gap-3 rounded-2xl border border-purple-100 bg-white px-4 py-3 text-left shadow-sm transition hover:border-purple-200 hover:bg-purple-50/40"
          onClick={() => { setLeaveCallSaved(false); resetVoiceNote(); setShowLeaveCall(true); }}
          type="button"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-100 text-purple-600">
            <Phone size={16} />
          </span>
          <div>
            <p className="text-sm font-semibold text-[var(--ink)]">Leave a call for someone</p>
            <p className="text-xs text-[var(--muted)]">After you're gone, StillHere will call them for you</p>
          </div>
          <Plus className="ml-auto shrink-0 text-purple-300" size={18} />
        </button>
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

      {/* Leave a call modal */}
      {showLeaveCall ? (
        <div className="app-modal-overlay" role="presentation">
          <div aria-modal="true" className="app-confirm-dialog max-h-[86dvh] overflow-y-auto" role="dialog" aria-labelledby="leave-call-title">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 id="leave-call-title" className="text-xl font-bold text-[var(--ink)]">
                Leave a call for someone
              </h2>
              <button aria-label="Close" className="rounded-full p-2 text-gray-400 hover:bg-gray-100" onClick={() => { resetVoiceNote(); setShowLeaveCall(false); }} type="button">
                <X size={20} />
              </button>
            </div>

            {leaveCallSaved ? (
              <div className="py-4 text-center">
                <div className="mb-3 text-4xl">✅</div>
                <p className="font-bold text-[var(--ink)]">Saved!</p>
                <p className="mt-1 text-sm text-[var(--muted)]">StillHere will make this call when the time comes.</p>
                <AppButton className="mt-5 w-full" onClick={() => setShowLeaveCall(false)}>Done</AppButton>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-[var(--muted)]">
                  Choose who should receive a voice call from StillHere after you're gone, then write — or record — what you'd like to say.
                </p>

                <label className="block text-sm font-semibold text-[var(--ink)]">
                  Who to call
                  <div className="relative mt-2">
                    <select
                      className="w-full appearance-none rounded-2xl border border-[var(--app-line)] bg-white py-3 pl-4 pr-10 text-sm text-[var(--ink)] transition focus:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-200"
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
                </label>

                <label className="block text-sm font-semibold text-[var(--ink)]">
                  When to deliver
                  <div className="relative mt-2">
                    <select
                      className="w-full appearance-none rounded-2xl border border-[var(--app-line)] bg-white py-3 pl-4 pr-10 text-sm text-[var(--ink)] transition focus:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-200"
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
                </label>

                <label className="block text-sm font-semibold text-[var(--ink)]">
                  What to say
                  <textarea
                    className="mt-2 min-h-[100px] w-full resize-none rounded-2xl border border-[var(--app-line)] bg-white px-4 py-3 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] transition focus:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-200"
                    placeholder="Write your message here…"
                    value={leaveCallForm.message}
                    onChange={(e) => setLeaveCallForm((f) => ({ ...f, message: e.target.value }))}
                  />
                </label>

                {/* Voice note: record the message in the owner's own voice */}
                <div className="rounded-2xl border border-purple-100 bg-gradient-to-br from-purple-50/70 via-white to-pink-50/50 p-4">
                  <div className="flex items-center gap-2">
                    <Flower2 aria-hidden="true" className="shrink-0 text-purple-400" size={16} />
                    <p className="text-sm font-semibold text-[var(--ink)]">Or leave it in your own voice</p>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                    Hearing your real voice will mean more than any words on a screen.
                  </p>

                  {voiceState === "idle" ? (
                    <button
                      className="mt-3 inline-flex items-center gap-2 rounded-full border border-purple-200 bg-white px-4 py-2 text-sm font-semibold text-purple-700 shadow-sm transition hover:border-purple-300 hover:bg-purple-50/60"
                      onClick={startVoiceRecording}
                      type="button"
                    >
                      <Mic size={15} />
                      Record a voice message
                    </button>
                  ) : voiceState === "recording" ? (
                    <div className="mt-3 flex items-center gap-3">
                      <button
                        aria-label="Stop recording"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-500 text-white shadow-md transition hover:bg-purple-600"
                        onClick={stopVoiceRecording}
                        type="button"
                      >
                        <Square fill="currentColor" size={13} />
                      </button>
                      <span aria-hidden="true" className="flex items-end gap-[3px]">
                        {[14, 22, 11, 19, 13, 23, 15].map((height, index) => (
                          <span
                            className="w-[3px] animate-pulse rounded-full bg-purple-400"
                            key={index}
                            style={{ height, animationDelay: `${index * 0.13}s` }}
                          />
                        ))}
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-purple-700">
                        {formatVoiceSeconds(voiceSeconds)}
                      </span>
                      <span className="ml-auto text-xs text-[var(--muted)]">Listening…</span>
                    </div>
                  ) : (
                    <div className="mt-3 flex items-center gap-3">
                      <button
                        aria-label={voicePlaying ? "Pause voice message" : "Play voice message"}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-100 text-purple-700 transition hover:bg-purple-200"
                        onClick={toggleVoicePlayback}
                        type="button"
                      >
                        {voicePlaying ? <Pause size={16} /> : <Play className="ml-0.5" size={16} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--ink)]">Voice message saved</p>
                        <p className="text-xs text-[var(--muted)]">{formatVoiceSeconds(voiceSeconds)} · in your own voice</p>
                      </div>
                      <button
                        className="shrink-0 text-xs font-semibold text-[var(--muted)] underline decoration-purple-200 underline-offset-2 transition hover:text-purple-600"
                        onClick={resetVoiceNote}
                        type="button"
                      >
                        Re-record
                      </button>
                      {voiceDataUrl ? (
                        <audio
                          onEnded={() => setVoicePlaying(false)}
                          ref={voiceAudioRef}
                          src={voiceDataUrl}
                        />
                      ) : null}
                    </div>
                  )}

                  {voiceError ? (
                    <p className="mt-2 text-xs font-semibold text-red-600">{voiceError}</p>
                  ) : null}
                </div>

                <AppButton
                  className="w-full"
                  disabled={
                    !leaveCallForm.contactId ||
                    (!leaveCallForm.message.trim() && !voiceDataUrl)
                  }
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
                      voiceNoteDataUrl: voiceDataUrl ?? "",
                      status: "Draft",
                    });
                    setLeaveCallForm({ contactId: "", message: "", when: "Immediate after verification" });
                    resetVoiceNote();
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
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
