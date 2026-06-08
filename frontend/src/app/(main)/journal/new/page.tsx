"use client";

import type { CSSProperties, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Mic, Square, X } from "lucide-react";
import {
  AppButton,
  AppCard,
  AppHeader,
  AppScreen,
} from "@/components/AppUI";
import {
  cancelJournalEntry,
  fetchAgentProposals,
  processJournalRecording,
  reviewAgentProposal,
  saveJournalEntry,
  stillHereErrorMessage,
  type AgentProposal,
  type JournalAnnotation,
  type JournalEntry,
  type JournalParagraph,
  type ProposalReviewRequest,
  type Routine,
} from "@/lib/stillhere-data";
import {
  ROUTINE_CHANNELS,
  ROUTINE_FREQUENCIES,
  ROUTINE_STATUSES,
} from "@/lib/stillhere-contract";

type FlowState =
  | "idle"
  | "recording"
  | "processing"
  | "review_ready"
  | "saving"
  | "saved"
  | "failed";

const waveformHeights = [24, 48, 36, 64, 42, 58, 30, 52, 26];
const entityStyle: CSSProperties = {
  WebkitBoxDecorationBreak: "clone",
  boxDecorationBreak: "clone",
};
const resolvedStatuses = new Set(["confirmed", "edit_confirmed", "ignored"]);

export default function NewJournalEntryPage() {
  const router = useRouter();
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const elapsedRef = useRef(0);
  const recordingNumberRef = useRef(0);
  const chunksRef = useRef<BlobPart[]>([]);
  const [flowState, setFlowState] = useState<FlowState>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [proposals, setProposals] = useState<AgentProposal[]>([]);
  const [activeProposal, setActiveProposal] = useState<AgentProposal | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function stopActiveStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    if (flowState !== "recording") {
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedMs((current) => {
        const next = current + 250;
        elapsedRef.current = next;
        return next;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [flowState]);

  useEffect(() => {
    return () => {
      stopActiveStream();
    };
  }, []);

  const unresolvedCount = useMemo(
    () =>
      proposals.filter((proposal) => !resolvedStatuses.has(proposal.status))
        .length,
    [proposals],
  );
  const canSave = flowState === "review_ready" && unresolvedCount === 0;

  const startRecording = async () => {
    setErrorMessage(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setFlowState("failed");
      setErrorMessage("Audio recording is not available in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = preferredMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      streamRef.current = stream;
      mediaRecorderRef.current = recorder;
      recordingNumberRef.current += 1;
      elapsedRef.current = 0;
      setElapsedMs(0);
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };
      recorder.onstop = () => {
        stopActiveStream();
        void submitRecording(recorder.mimeType || mimeType || "audio/webm");
      };
      recorder.start(1000);
      setFlowState("recording");
    } catch {
      setFlowState("failed");
      setErrorMessage(
        "StillHere could not access your microphone. Please check browser permissions and try again.",
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      setFlowState("processing");
      mediaRecorderRef.current.requestData();
      mediaRecorderRef.current.stop();
    } else {
      stopActiveStream();
    }
  };

  const submitRecording = async (mimeType: string) => {
    try {
      const durationMs = Math.max(elapsedRef.current || elapsedMs, 1000);
      const blob = new Blob(chunksRef.current, { type: mimeType });
      const formData = new FormData();
      formData.append("audio", blob, `journal-${recordingNumberRef.current}.webm`);
      formData.append("durationMs", String(durationMs));
      formData.append("mimeType", mimeType);
      const response = await processJournalRecording(formData);
      setEntry(response.entry);
      const proposalResponse = await fetchAgentProposals();
      setProposals(
        proposalResponse.proposals.filter(
          (proposal) => proposal.sourceRecordId === response.entry.id,
        ),
      );
      setFlowState("review_ready");
    } catch (error) {
      setFlowState("failed");
      setErrorMessage(
        stillHereErrorMessage(error) ||
          "StillHere could not process your audio. Please check your connection and try again.",
      );
    }
  };

  const cleanupAndReset = async () => {
    if (entry) {
      try {
        await cancelJournalEntry(entry.id);
      } catch {
        // The next upload should not be blocked by cleanup retry failures.
      }
    }
    setEntry(null);
    setProposals([]);
    setActiveProposal(null);
    setErrorMessage(null);
    setFlowState("idle");
    setElapsedMs(0);
  };

  const handleReview = async (
    proposal: AgentProposal,
    payload: ProposalReviewRequest,
  ) => {
    const response = await reviewAgentProposal(proposal.id, payload);
    const updatedProposal = response.proposal ?? {
      ...proposal,
      status: response.status,
    };
    setProposals((current) =>
      current.map((item) => (item.id === proposal.id ? updatedProposal : item)),
    );
    if (response.proposal?.sourceAnnotationId) {
      setEntry((current) =>
        current
          ? {
              ...current,
              annotations: current.annotations.map((annotation) =>
                annotation.id === response.proposal?.sourceAnnotationId
                  ? {
                      ...annotation,
                      status: annotationStatusFromProposal(response.status),
                      setupRecordId: response.setupRecordId ?? null,
                    }
                  : annotation,
              ),
            }
          : current,
      );
    }
    setActiveProposal(null);
  };

  const handleSave = async () => {
    if (!entry || !canSave) {
      return;
    }
    setFlowState("saving");
    try {
      const response = await saveJournalEntry(entry.id, {
        retainAudioForVoiceCloneCandidate: false,
      });
      setEntry(response.entry);
      setFlowState("saved");
      router.push("/journal");
    } catch (error) {
      setFlowState("review_ready");
      setErrorMessage(stillHereErrorMessage(error));
    }
  };

  return (
    <AppScreen aria-label="New journal entry" className="flex flex-col">
      <AppHeader
        backLabel="Cancel"
        backVariant="text"
        onBack={() => {
          void cleanupAndReset().then(() => router.push("/journal"));
        }}
        title="Journal"
        variant="detail"
      />

      {flowState === "review_ready" || flowState === "saving" || flowState === "saved" ? (
        <ReviewPanel
          canSave={canSave}
          entry={entry}
          errorMessage={errorMessage}
          flowState={flowState}
          onOpenProposal={(proposalId) => {
            const proposal = proposals.find((item) => item.id === proposalId);
            if (proposal) {
              setActiveProposal(proposal);
            }
          }}
          onRetake={() => {
            void cleanupAndReset();
          }}
          onSave={handleSave}
          unresolvedCount={unresolvedCount}
        />
      ) : (
        <RecordingPanel
          elapsedMs={elapsedMs}
          errorMessage={errorMessage}
          flowState={flowState}
          onStart={startRecording}
          onStop={stopRecording}
        />
      )}

      {activeProposal ? (
        <ProposalDialog
          onClose={() => setActiveProposal(null)}
          onReview={(payload) => {
            void handleReview(activeProposal, payload);
          }}
          proposal={activeProposal}
        />
      ) : null}
    </AppScreen>
  );
}

function RecordingPanel({
  elapsedMs,
  errorMessage,
  flowState,
  onStart,
  onStop,
}: {
  elapsedMs: number;
  errorMessage: string | null;
  flowState: FlowState;
  onStart: () => void;
  onStop: () => void;
}) {
  const isRecording = flowState === "recording";
  const isProcessing = flowState === "processing";

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 pb-8">
      <h1 className="mb-4 text-center font-serif text-3xl font-bold text-[var(--ink)]">
        {isProcessing ? "Processing..." : "Record your entry"}
      </h1>
      <p className="mb-12 max-w-[270px] text-center leading-relaxed text-[var(--muted)]">
        Speak naturally. StillHere will help turn your voice note into a clear
        journal draft for review.
      </p>

      <div className="mb-6 font-semibold tabular-nums text-[var(--ink)]">
        {formatElapsed(elapsedMs)}
      </div>

      <div className="mb-16 flex h-16 items-center gap-1" aria-hidden="true">
        {waveformHeights.map((height, index) => (
          <div
            className="w-1.5 animate-pulse rounded-full bg-purple-500"
            key={`${height}-${index}`}
            style={{
              animationDelay: `${index * 0.1}s`,
              height: isRecording ? `${height}px` : "5px",
              transition: "height 0.2s ease",
            }}
          />
        ))}
      </div>

      {errorMessage ? (
        <p className="mb-5 max-w-[280px] text-center text-sm font-semibold text-red-600">
          {errorMessage}
        </p>
      ) : null}

      <button
        aria-label={isRecording ? "Stop recording" : "Start recording"}
        className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-red-500 shadow-xl transition-transform hover:scale-105 disabled:opacity-60"
        disabled={isProcessing}
        onClick={isRecording ? onStop : onStart}
        type="button"
      >
        {isRecording ? <Square fill="currentColor" size={24} /> : <Mic size={28} />}
      </button>
    </div>
  );
}

function ReviewPanel({
  canSave,
  entry,
  errorMessage,
  flowState,
  onOpenProposal,
  onRetake,
  onSave,
  unresolvedCount,
}: {
  canSave: boolean;
  entry: JournalEntry | null;
  errorMessage: string | null;
  flowState: FlowState;
  onOpenProposal: (proposalId: string) => void;
  onRetake: () => void;
  onSave: () => void;
  unresolvedCount: number;
}) {
  return (
    <div className="flex flex-1 flex-col pb-6">
      <AppCard className="flex flex-1 flex-col rounded-[var(--radius-xl)] p-6">
        <h1 className="mb-5 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-purple-600">
          <Check size={16} />
          Review your draft
        </h1>

        <div className="flex-1 space-y-5 overflow-y-auto text-lg font-medium leading-relaxed text-[var(--ink)]">
          {entry?.paragraphs.map((paragraph) => (
            <p key={paragraph.id}>
              <AnnotatedParagraph
                annotations={entry.annotations}
                onOpenProposal={onOpenProposal}
                paragraph={paragraph}
              />
            </p>
          ))}
        </div>

        {unresolvedCount > 0 ? (
          <p className="mt-4 text-sm font-semibold text-amber-700">
            Resolve {unresolvedCount} generated suggestion
            {unresolvedCount === 1 ? "" : "s"} before saving.
          </p>
        ) : null}
        {errorMessage ? (
          <p className="mt-4 text-sm font-semibold text-red-600">{errorMessage}</p>
        ) : null}

        <div className="mt-6 flex gap-3 border-t border-gray-100 pt-6">
          <AppButton className="flex-1" onClick={onRetake} variant="ghost">
            Retake
          </AppButton>
          <AppButton
            className="flex-[2]"
            disabled={!canSave || flowState === "saving" || flowState === "saved"}
            onClick={onSave}
          >
            {flowState === "saving"
              ? "Saving..."
              : flowState === "saved"
                ? "Saved"
                : "Save journal entry"}
          </AppButton>
        </div>
      </AppCard>
    </div>
  );
}

function AnnotatedParagraph({
  annotations,
  onOpenProposal,
  paragraph,
}: {
  annotations: JournalAnnotation[];
  onOpenProposal: (proposalId: string) => void;
  paragraph: JournalParagraph;
}) {
  const paragraphAnnotations = annotations
    .filter((annotation) => annotation.range.paragraphId === paragraph.id)
    .sort((a, b) => a.range.start - b.range.start);
  const parts: ReactNode[] = [];
  let cursor = 0;

  for (const annotation of paragraphAnnotations) {
    if (annotation.range.start > cursor) {
      parts.push(paragraph.text.slice(cursor, annotation.range.start));
    }
    const text = paragraph.text.slice(annotation.range.start, annotation.range.end);
    parts.push(
      annotation.proposalId ? (
        <button
          className={`journal-entity journal-entity-${annotation.type} inline rounded-[0.35em] bg-emerald-50/90 px-[0.18em] py-[0.04em] font-semibold text-emerald-700 underline decoration-emerald-300/70 decoration-1 underline-offset-[3px] transition-colors hover:bg-emerald-100`}
          key={annotation.id}
          onClick={() => onOpenProposal(annotation.proposalId ?? "")}
          style={entityStyle}
          type="button"
        >
          {text}
        </button>
      ) : (
        <span
          className="journal-entity inline rounded-[0.35em] bg-blue-50 px-[0.18em] py-[0.04em] font-semibold text-blue-600"
          key={annotation.id}
          style={entityStyle}
        >
          {text}
        </span>
      ),
    );
    cursor = annotation.range.end;
  }

  if (cursor < paragraph.text.length) {
    parts.push(paragraph.text.slice(cursor));
  }

  return parts.length ? parts : paragraph.text;
}

function ProposalDialog({
  onClose,
  onReview,
  proposal,
}: {
  onClose: () => void;
  onReview: (payload: ProposalReviewRequest) => void;
  proposal: AgentProposal;
}) {
  const [routine, setRoutine] = useState<Routine>(
    proposal.reviewPayload.routine ?? {
      id: "routine_from_journal",
      title: proposal.title,
      recipient: "",
      recipientContactId: "",
      frequency: "One-time",
      dateRule: "Owner-confirmed date",
      channel: "Voice Call",
      actionMessage: "",
      useVoiceClone: false,
      status: "Draft",
    },
  );
  const [label, setLabel] = useState(proposal.title);

  const editedPayload: AgentProposal["reviewPayload"] =
    proposal.proposalType === "routine"
      ? { routine }
      : proposal.proposalType === "asset"
        ? {
            asset: {
              id: proposal.reviewPayload.asset?.id ?? "asset_from_journal",
              type: proposal.reviewPayload.asset?.type ?? "Other",
              title: label,
              address: proposal.reviewPayload.asset?.address ?? "",
              documentsLocation:
                proposal.reviewPayload.asset?.documentsLocation ?? "",
              notes: proposal.reviewPayload.asset?.notes ?? "",
              accessDetails: proposal.reviewPayload.asset?.accessDetails ?? "",
              beneficiaryContactId:
                proposal.reviewPayload.asset?.beneficiaryContactId ?? "",
              sensitivityLevel:
                proposal.reviewPayload.asset?.sensitivityLevel ?? "Medium",
              status: proposal.reviewPayload.asset?.status ?? "Needs review",
            },
          }
        : {
            contact: {
              id: proposal.reviewPayload.contact?.id ?? "contact_from_journal",
              name: label,
              relationship: proposal.reviewPayload.contact?.relationship ?? "",
              note: proposal.reviewPayload.contact?.note ?? "",
              phone: proposal.reviewPayload.contact?.phone ?? "",
              email: proposal.reviewPayload.contact?.email ?? "",
              whatsapp: proposal.reviewPayload.contact?.whatsapp ?? "",
              roles: proposal.reviewPayload.contact?.roles ?? ["family_member"],
              verified: proposal.reviewPayload.contact?.verified ?? false,
            },
          };

  return (
    <div className="app-modal-overlay" role="presentation">
      <div
        aria-modal="true"
        className="app-confirm-dialog max-h-[86dvh] overflow-y-auto"
        role="dialog"
        aria-labelledby="journal-proposal-title"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="journal-proposal-title" className="text-xl font-bold text-[var(--ink)]">
            Review suggestion
          </h2>
          <button
            aria-label="Close suggestion"
            className="rounded-full p-2 text-gray-400 transition hover:bg-gray-100"
            onClick={onClose}
            type="button"
          >
            <X size={20} />
          </button>
        </div>

        {proposal.proposalType === "routine" ? (
          <RoutineFields routine={routine} setRoutine={setRoutine} />
        ) : (
          <label className="mb-5 block text-sm font-semibold text-[var(--ink)]">
            Label
            <input
              className="mt-2 w-full rounded-xl border border-[var(--app-line)] px-3 py-2"
              onChange={(event) => setLabel(event.target.value)}
              value={label}
            />
          </label>
        )}

        <div className="grid grid-cols-1 gap-3">
          <AppButton onClick={() => onReview({ action: "confirm" })}>
            Confirm
          </AppButton>
          <AppButton
            onClick={() =>
              onReview({ action: "edit_confirm", editedPayload })
            }
            variant="secondary"
          >
            Save edits
          </AppButton>
          <AppButton onClick={() => onReview({ action: "ignore" })} variant="ghost">
            Ignore
          </AppButton>
        </div>
      </div>
    </div>
  );
}

function RoutineFields({
  routine,
  setRoutine,
}: {
  routine: Routine;
  setRoutine: (routine: Routine) => void;
}) {
  const update = (patch: Partial<Routine>) => setRoutine({ ...routine, ...patch });
  return (
    <div className="mb-5 space-y-3">
      <TextField label="Title" onChange={(title) => update({ title })} value={routine.title} />
      <TextField
        label="Recipient"
        onChange={(recipient) => update({ recipient })}
        value={routine.recipient}
      />
      <TextField
        label="Recipient contact ID"
        onChange={(recipientContactId) => update({ recipientContactId })}
        value={routine.recipientContactId}
      />
      <SelectField
        label="Frequency"
        onChange={(frequency) => update({ frequency: frequency as Routine["frequency"] })}
        options={ROUTINE_FREQUENCIES}
        value={routine.frequency}
      />
      <TextField
        label="Date rule"
        onChange={(dateRule) => update({ dateRule })}
        value={routine.dateRule}
      />
      <SelectField
        label="Channel"
        onChange={(channel) => update({ channel: channel as Routine["channel"] })}
        options={ROUTINE_CHANNELS}
        value={routine.channel}
      />
      <label className="flex items-center justify-between rounded-xl border border-[var(--app-line)] px-3 py-2 text-sm font-semibold text-[var(--ink)]">
        Candidate audio only
        <input
          checked={routine.useVoiceClone}
          onChange={(event) => update({ useVoiceClone: event.target.checked })}
          type="checkbox"
        />
      </label>
      <SelectField
        label="Status"
        onChange={(status) => update({ status: status as Routine["status"] })}
        options={ROUTINE_STATUSES}
        value={routine.status}
      />
      <label className="block text-sm font-semibold text-[var(--ink)]">
        Action message
        <textarea
          className="mt-2 min-h-20 w-full rounded-xl border border-[var(--app-line)] px-3 py-2"
          onChange={(event) => update({ actionMessage: event.target.value })}
          value={routine.actionMessage}
        />
      </label>
    </div>
  );
}

function TextField({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className="block text-sm font-semibold text-[var(--ink)]">
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-[var(--app-line)] px-3 py-2"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      />
    </label>
  );
}

function SelectField({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  options: readonly string[];
  value: string;
}) {
  return (
    <label className="block text-sm font-semibold text-[var(--ink)]">
      {label}
      <select
        className="mt-2 w-full rounded-xl border border-[var(--app-line)] px-3 py-2"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function preferredMimeType() {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return candidates.find((candidate) => MediaRecorder.isTypeSupported(candidate)) ?? "";
}

function annotationStatusFromProposal(
  status: AgentProposal["status"],
): JournalAnnotation["status"] {
  if (status === "confirmed" || status === "edit_confirmed" || status === "ignored") {
    return status;
  }
  return "pending_review";
}

function formatElapsed(ms: number) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
