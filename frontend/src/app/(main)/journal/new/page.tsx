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
  saveJournalEntry,
  stillHereErrorMessage,
  type AgentProposal,
  type JournalAnnotation,
  type JournalDecision,
  type JournalEntry,
  type JournalParagraph,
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
type StagedDecisionMap = Record<string, JournalDecision>;

export default function NewJournalEntryPage() {
  const router = useRouter();
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const elapsedRef = useRef(0);
  const recordingNumberRef = useRef(0);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const [flowState, setFlowState] = useState<FlowState>("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(waveformHeights.length).fill(0));
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [proposals, setProposals] = useState<AgentProposal[]>([]);
  const [activeProposalId, setActiveProposalId] = useState<string | null>(null);
  const [isReviewSheetOpen, setIsReviewSheetOpen] = useState(false);
  const [stagedDecisions, setStagedDecisions] = useState<StagedDecisionMap>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Live mic level meter: drives the waveform bars from real input so the
  // user sees immediately that StillHere is hearing them.
  function startLevelMeter(stream: MediaStream) {
    const audioCtx = new AudioContext();
    // Some browsers create the context suspended; without resume() the
    // analyser outputs silence for a couple of seconds (or forever).
    void audioCtx.resume().catch(() => {});
    const source = audioCtx.createMediaStreamSource(stream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.6;
    source.connect(analyser);
    audioCtxRef.current = audioCtx;

    const data = new Uint8Array(analyser.frequencyBinCount);
    const buckets = waveformHeights.length;
    const tick = () => {
      analyser.getByteTimeDomainData(data);
      const size = Math.floor(data.length / buckets);
      const next: number[] = [];
      for (let b = 0; b < buckets; b += 1) {
        let sum = 0;
        for (let i = b * size; i < (b + 1) * size; i += 1) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        next.push(Math.sqrt(sum / size));
      }
      setLevels(next);
      meterRafRef.current = requestAnimationFrame(tick);
    };
    meterRafRef.current = requestAnimationFrame(tick);
  }

  function stopLevelMeter() {
    if (meterRafRef.current !== null) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    void audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setLevels(Array(waveformHeights.length).fill(0));
  }

  function stopActiveStream() {
    stopLevelMeter();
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

  const reviewProposals = useMemo(
    () => proposals.filter((proposal) => proposalNeedsReview(proposal)),
    [proposals],
  );
  const activeProposal = useMemo(
    () =>
      activeProposalId
        ? proposals.find((proposal) => proposal.id === activeProposalId) ?? null
        : null,
    [activeProposalId, proposals],
  );
  const stagedDecisionList = useMemo(
    () => Object.values(stagedDecisions),
    [stagedDecisions],
  );
  const canSave = flowState === "review_ready";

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
      startLevelMeter(stream);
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
      // The mic pipeline lags a few hundred ms behind real speech — stopping
      // immediately clips the last word. Let the recorder run briefly after
      // the tap so the tail of the sentence lands in the final chunk.
      window.setTimeout(() => {
        if (mediaRecorderRef.current?.state === "recording") {
          mediaRecorderRef.current.requestData();
          mediaRecorderRef.current.stop();
        }
      }, 600);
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
      const proposalsNeedingReview = response.proposals.filter((proposal) =>
        proposalNeedsReview(proposal),
      );
      setStagedDecisions({});
      setActiveProposalId(
        proposalsNeedingReview.length === 1 ? proposalsNeedingReview[0]?.id ?? null : null,
      );
      setIsReviewSheetOpen(proposalsNeedingReview.length > 0);
      setEntry(response.entry);
      setProposals(response.proposals);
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
    setActiveProposalId(null);
    setIsReviewSheetOpen(false);
    setStagedDecisions({});
    setErrorMessage(null);
    setFlowState("idle");
    setElapsedMs(0);
  };

  const stageDecision = (proposal: AgentProposal, decision: JournalDecision) => {
    const nextStatus: AgentProposal["status"] =
      decision.action === "ignore" ? "ignored" : "edit_confirmed";

    setStagedDecisions((current) => ({
      ...current,
      [proposal.id]: decision,
    }));
    setProposals((current) =>
      current.map((item) =>
        item.id === proposal.id ? { ...item, status: nextStatus } : item,
      ),
    );
    if (proposal.sourceAnnotationId) {
      setEntry((current) =>
        current
          ? {
              ...current,
              annotations: current.annotations.map((annotation) =>
                annotation.id === proposal.sourceAnnotationId
                  ? {
                      ...annotation,
                      status: annotationStatusFromProposal(nextStatus),
                      setupRecordId: decision.targetRecordId ?? annotation.setupRecordId ?? null,
                    }
                  : annotation,
              ),
            }
          : current,
      );
    }

    if (reviewProposals.length > 1) {
      setActiveProposalId(null);
    } else {
      setActiveProposalId(null);
      setIsReviewSheetOpen(false);
    }
  };

  const keepProposalAsNote = (proposal: AgentProposal) => {
    setStagedDecisions((current) => {
      const next = { ...current };
      delete next[proposal.id];
      return next;
    });
    setProposals((current) =>
      current.map((item) =>
        item.id === proposal.id ? { ...item, status: "shown" } : item,
      ),
    );
    if (proposal.sourceAnnotationId) {
      setEntry((current) =>
        current
          ? {
              ...current,
              annotations: current.annotations.map((annotation) =>
                annotation.id === proposal.sourceAnnotationId
                  ? { ...annotation, status: "pending_review", setupRecordId: null }
                  : annotation,
              ),
            }
          : current,
      );
    }
    setActiveProposalId(null);
    if (reviewProposals.length <= 1) {
      setIsReviewSheetOpen(false);
    }
  };

  const refreshActionableProposalsForEntry = async (entryId: string) => {
    const proposalResponse = await fetchAgentProposals();
    const scoped = proposalResponse.proposals.filter(
      (proposal) => proposal.sourceRecordId === entryId,
    );
    const scopedById = new Map(scoped.map((proposal) => [proposal.id, proposal]));
    setProposals((current) => {
      const merged = current.map((proposal) => scopedById.get(proposal.id) ?? proposal);
      const knownIds = new Set(merged.map((proposal) => proposal.id));
      return [
        ...merged,
        ...scoped.filter((proposal) => !knownIds.has(proposal.id)),
      ];
    });
    return scoped;
  };

  const handleSave = async () => {
    if (!entry || !canSave) {
      return;
    }
    setFlowState("saving");
    try {
      const response = await saveJournalEntry(entry.id, {
        decisions: stagedDecisionList,
        retainAudioForVoiceCloneCandidate: false,
      });
      setEntry(response.entry);
      setFlowState("saved");
      router.push("/journal");
    } catch (error) {
      setFlowState("review_ready");
      setErrorMessage(
        stillHereErrorMessage(error) ||
          "Review the highlighted suggestion, save your edits, or ignore it before saving.",
      );
      try {
        const refreshed = await refreshActionableProposalsForEntry(entry.id);
        const validationFailed = refreshed.filter(
          (proposal) => proposal.status === "validation_failed",
        );
        if (validationFailed.length > 0) {
          setStagedDecisions((current) => {
            const next = { ...current };
            for (const proposal of validationFailed) {
              delete next[proposal.id];
            }
            return next;
          });
          setActiveProposalId(validationFailed[0]?.id ?? null);
          setIsReviewSheetOpen(true);
        }
      } catch {
        // Keep the original save error visible if proposal refresh fails.
      }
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
          activeProposal={activeProposal}
          entry={entry}
          errorMessage={errorMessage}
          flowState={flowState}
          isReviewSheetOpen={isReviewSheetOpen}
          onDismissReview={() => {
            setIsReviewSheetOpen(false);
            setActiveProposalId(null);
          }}
          onKeepProposal={keepProposalAsNote}
          onOpenProposal={(proposalId) => {
            const proposal = proposals.find((item) => item.id === proposalId);
            if (proposal) {
              setActiveProposalId(proposal.id);
              setIsReviewSheetOpen(true);
            }
          }}
          onRetake={() => {
            void cleanupAndReset();
          }}
          onSave={handleSave}
          onShowReviewList={() => {
            setActiveProposalId(null);
            setIsReviewSheetOpen(true);
          }}
          onStageDecision={stageDecision}
          reviewProposals={reviewProposals}
          stagedDecisions={stagedDecisions}
        />
      ) : (
        <RecordingPanel
          elapsedMs={elapsedMs}
          errorMessage={errorMessage}
          flowState={flowState}
          levels={levels}
          onStart={startRecording}
          onStop={stopRecording}
        />
      )}

    </AppScreen>
  );
}

// Shown in sequence while the backend uploads, transcribes, and drafts.
// There's no real progress API for a single request, but pacing the copy to
// the actual pipeline stages keeps the wait from feeling stuck.
const processingSteps = [
  "Uploading your recording…",
  "Listening to your words…",
  "Writing your journal draft…",
];

function RecordingPanel({
  elapsedMs,
  errorMessage,
  flowState,
  levels,
  onStart,
  onStop,
}: {
  elapsedMs: number;
  errorMessage: string | null;
  flowState: FlowState;
  levels: number[];
  onStart: () => void;
  onStop: () => void;
}) {
  const isRecording = flowState === "recording";
  const isProcessing = flowState === "processing";
  const [processingStep, setProcessingStep] = useState(0);

  useEffect(() => {
    if (!isProcessing) {
      setProcessingStep(0);
      return;
    }
    const timer = window.setInterval(() => {
      setProcessingStep((current) => Math.min(current + 1, processingSteps.length - 1));
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isProcessing]);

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
            className={`w-1.5 rounded-full bg-purple-500 ${isRecording ? "" : "animate-pulse"}`}
            key={`${height}-${index}`}
            style={{
              animationDelay: `${index * 0.1}s`,
              // Live: bar height follows the user's actual mic level for this
              // slice of the signal. Idle: flat 5px resting bars as before.
              height: isRecording
                ? `${Math.min(64, Math.round(6 + (levels[index] ?? 0) * 280))}px`
                : "5px",
              transition: "height 0.1s ease-out",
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
        className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-red-500 shadow-xl transition-transform hover:scale-105 disabled:opacity-100"
        disabled={isProcessing}
        onClick={isRecording ? onStop : onStart}
        type="button"
      >
        {isProcessing ? (
          <span
            aria-hidden="true"
            className="h-9 w-9 animate-spin rounded-full border-[3px] border-purple-200 border-t-purple-500"
          />
        ) : isRecording ? (
          <Square fill="currentColor" size={24} />
        ) : (
          <Mic size={28} />
        )}
      </button>

      {isProcessing ? (
        <p aria-live="polite" className="mt-5 animate-pulse text-sm text-[var(--muted)]">
          {processingSteps[processingStep]}
        </p>
      ) : null}
    </div>
  );
}

function ReviewPanel({
  canSave,
  activeProposal,
  entry,
  errorMessage,
  flowState,
  isReviewSheetOpen,
  onDismissReview,
  onKeepProposal,
  onOpenProposal,
  onRetake,
  onSave,
  onShowReviewList,
  onStageDecision,
  reviewProposals,
  stagedDecisions,
}: {
  canSave: boolean;
  activeProposal: AgentProposal | null;
  entry: JournalEntry | null;
  errorMessage: string | null;
  flowState: FlowState;
  isReviewSheetOpen: boolean;
  onDismissReview: () => void;
  onKeepProposal: (proposal: AgentProposal) => void;
  onOpenProposal: (proposalId: string) => void;
  onRetake: () => void;
  onSave: () => void;
  onShowReviewList: () => void;
  onStageDecision: (proposal: AgentProposal, decision: JournalDecision) => void;
  reviewProposals: AgentProposal[];
  stagedDecisions: StagedDecisionMap;
}) {
  return (
    <div className="journal-review-host flex flex-1 flex-col pb-6">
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

        {reviewProposals.length > 0 ? (
          <button
            className="journal-review-summary"
            onClick={onShowReviewList}
            type="button"
          >
            <span>
              {reviewProposals.length} optional suggestion
              {reviewProposals.length === 1 ? "" : "s"} ready to review
            </span>
            <span>Review</span>
          </button>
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
            data-testid="journal-save-button"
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
      {isReviewSheetOpen ? (
        <JournalReviewSheet
          activeProposal={activeProposal}
          onDismiss={onDismissReview}
          onKeepProposal={onKeepProposal}
          onOpenProposal={onOpenProposal}
          onShowList={onShowReviewList}
          onStageDecision={onStageDecision}
          reviewProposals={reviewProposals}
          stagedDecisions={stagedDecisions}
        />
      ) : null}
    </div>
  );
}

function JournalReviewSheet({
  activeProposal,
  onDismiss,
  onKeepProposal,
  onOpenProposal,
  onShowList,
  onStageDecision,
  reviewProposals,
  stagedDecisions,
}: {
  activeProposal: AgentProposal | null;
  onDismiss: () => void;
  onKeepProposal: (proposal: AgentProposal) => void;
  onOpenProposal: (proposalId: string) => void;
  onShowList: () => void;
  onStageDecision: (proposal: AgentProposal, decision: JournalDecision) => void;
  reviewProposals: AgentProposal[];
  stagedDecisions: StagedDecisionMap;
}) {
  const title = activeProposal ? "Review suggestion" : "Review suggestions";

  return (
    <div className="journal-review-backdrop" onClick={onDismiss} role="presentation">
      <section
        aria-labelledby="journal-review-sheet-title"
        className="journal-review-sheet"
        data-testid="journal-review-panel"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="journal-review-sheet-header">
          <div className="min-w-0">
            <h2 id="journal-review-sheet-title">{title}</h2>
            <p>
              Save stays available. These choices are staged until you save the
              entry.
            </p>
          </div>
          <button
            aria-label="Dismiss review panel"
            className="journal-review-icon-button"
            onClick={onDismiss}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        {activeProposal ? (
          <ProposalDetailPanel
            key={activeProposal.id}
            decision={stagedDecisions[activeProposal.id]}
            onBack={reviewProposals.length > 1 ? onShowList : undefined}
            onKeep={() => onKeepProposal(activeProposal)}
            onStageDecision={(decision) => onStageDecision(activeProposal, decision)}
            proposal={activeProposal}
          />
        ) : (
          <div className="journal-review-list">
            {reviewProposals.map((proposal) => (
              <button
                className="journal-review-row"
                key={proposal.id}
                onClick={() => onOpenProposal(proposal.id)}
                type="button"
              >
                <span>
                  <span className="journal-review-row-title">{proposal.title}</span>
                  <span className="journal-review-row-copy">
                    {proposalResolutionLabel(proposal)}
                  </span>
                </span>
                <span className="journal-review-row-status">
                  {decisionLabel(stagedDecisions[proposal.id])}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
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

function ProposalDetailPanel({
  decision,
  onBack,
  onKeep,
  onStageDecision,
  proposal,
}: {
  decision?: JournalDecision;
  onBack?: () => void;
  onKeep: () => void;
  onStageDecision: (decision: JournalDecision) => void;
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
  const defaultCandidateChoice =
    proposal.resolution === "ambiguous"
      ? "new"
      : proposal.matchedRecordId ?? "new";
  const [candidateChoice, setCandidateChoice] = useState(defaultCandidateChoice);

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
  const targetRecordId =
    proposal.resolution === "match"
      ? proposal.matchedRecordId ?? ""
      : candidateChoice === "new"
        ? ""
        : candidateChoice;
  const primaryAction =
    proposal.resolution === "new" || !targetRecordId ? "add" : "update";
  const primaryLabel =
    proposal.status === "validation_failed"
      ? "Save corrected suggestion"
      : primaryAction === "add"
      ? `Add ${proposalNoun(proposal)}`
      : `Update ${candidateDisplayName(targetRecordId, proposal)}`;

  return (
    <div className="journal-review-detail">
      {onBack ? (
        <button className="journal-review-back" onClick={onBack} type="button">
          Back to suggestions
        </button>
      ) : null}

      <div className="journal-review-status-line">
        <span>{proposalResolutionLabel(proposal)}</span>
        {decision ? <strong>{decisionLabel(decision)}</strong> : null}
      </div>

      {proposal.status === "validation_failed" ? (
        <p className="mb-4 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          {proposal.validationReason ||
            "This suggestion needs edits before it can be saved."}
        </p>
      ) : null}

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

      {proposal.resolution === "ambiguous" ? (
        <fieldset className="journal-candidate-picker" data-testid="journal-candidate-picker">
          <legend>Save this as</legend>
          <label>
            <input
              checked={candidateChoice === "new"}
              name={`candidate-${proposal.id}`}
              onChange={() => setCandidateChoice("new")}
              type="radio"
            />
            <span>Create a new {proposalNoun(proposal)}</span>
          </label>
          {(proposal.candidateIds ?? []).map((candidateId) => (
            <label key={candidateId}>
              <input
                checked={candidateChoice === candidateId}
                name={`candidate-${proposal.id}`}
                onChange={() => setCandidateChoice(candidateId)}
                type="radio"
              />
              <span>Update {candidateDisplayName(candidateId, proposal)}</span>
            </label>
          ))}
        </fieldset>
      ) : null}

      <div className="grid grid-cols-1 gap-3">
        <AppButton
          onClick={() =>
            onStageDecision({
              action: primaryAction,
              editedPayload,
              proposalId: proposal.id,
              targetRecordId: primaryAction === "update" ? targetRecordId : null,
            })
          }
        >
          {primaryLabel}
        </AppButton>
        <AppButton
          onClick={() =>
            onStageDecision({
              action: "ignore",
              proposalId: proposal.id,
            })
          }
          variant="secondary"
        >
          Ignore suggestion
        </AppButton>
        {proposal.status !== "validation_failed" ? (
          <AppButton onClick={onKeep} variant="ghost">
            Keep as journal note
          </AppButton>
        ) : null}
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

function proposalNeedsReview(proposal: AgentProposal) {
  if (proposal.status === "validation_failed") {
    return true;
  }
  if (proposal.status !== "pending") {
    return false;
  }
  return proposal.resolution === "new" || proposal.resolution === "ambiguous";
}

function proposalNoun(proposal: AgentProposal) {
  if (proposal.proposalType === "routine") {
    return "routine";
  }
  if (proposal.proposalType === "asset") {
    return "asset";
  }
  return "person";
}

function proposalResolutionLabel(proposal: AgentProposal) {
  if (proposal.status === "validation_failed") {
    return "Needs edits";
  }
  if (proposal.resolution === "match") {
    const target = proposal.matchedRecordId
      ? candidateDisplayName(proposal.matchedRecordId, proposal)
      : "existing record";
    return `Matched ${target}`;
  }
  if (proposal.resolution === "ambiguous") {
    return "Ambiguous match";
  }
  return "New suggestion";
}

function candidateDisplayName(candidateId: string, proposal: AgentProposal) {
  if (candidateId === proposal.matchedRecordId && proposal.title) {
    return proposal.title;
  }
  return candidateId.replace(/_/g, " ");
}

function decisionLabel(decision?: JournalDecision) {
  if (!decision) {
    return "Not staged";
  }
  if (decision.action === "add") {
    return "Add staged";
  }
  if (decision.action === "update") {
    return "Update staged";
  }
  return "Ignored";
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
