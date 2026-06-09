"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import NextImage from "next/image";
import {
  Check,
  ChevronLeft,
  CircleCheck,
  Folder,
  Home,
  Image as ImageIcon,
  Send,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import {
  agentOnboardingTurn,
  ONBOARDING_LIVE_STATE_KEY,
  type AgentTurnMessage,
  type StillHereData,
} from "@/lib/stillhere-data";

type OnboardingStep = "people" | "legacy" | "wrapUp";
type ReviewSheet = "people" | "assets";

type ConversationMessage = {
  id: string;
  role: "agent" | "user";
  text: string;
  time: string;
  icon?: "flower" | "sparkles";
};

type PeopleRow = { label: string; relationship: string; note: string };
type AssetRow = { label: string; type: string; detail: string };

type PersistedLiveState = {
  messages: ConversationMessage[];
  agentHistory: AgentTurnMessage[];
  step: OnboardingStep;
  readyToReview: boolean;
  snapshot: StillHereData | null;
};

// Restore a previously persisted conversation so Back from the review page
// resumes the QA in place. Returns null on first visit or unreadable storage.
function loadLiveState(): PersistedLiveState | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(ONBOARDING_LIVE_STATE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as PersistedLiveState;
    if (!Array.isArray(parsed.messages) || parsed.messages.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const GREETING =
  "Hi, I'm your Legacy Agent. I'm here to listen and help you preserve what matters most. Who should your family reach if something happens?";
const REVIEW_TURN_THRESHOLD = 8;

function now() {
  return new Date().toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });
}

function hasCapturedData(s: StillHereData | null): boolean {
  return Boolean(s?.contacts?.length || s?.assets?.length);
}

// Words that scope a phrase to a single onboarding topic. "No more contacts" or
// "that's all my assets" should end that section, not the whole conversation, so
// they must not force the final review. A genuine global finish ("I'm done") has
// no topic word; review also still triggers via agent readiness or turn count.
const TOPIC_WORDS =
  /\b(contacts?|people|persons?|family|families|friends?|names?|relatives?|assets?|property|properties|homes?|house|houses|documents?|papers?|accounts?|bills?|vehicles?|cars?|insurance)\b/;

function isDonePhrase(text: string) {
  const normalized = text.toLowerCase().replace(/[^\w\s']/g, " ").replace(/\s+/g, " ").trim();
  if (TOPIC_WORDS.test(normalized)) return false;
  return /\b(i'?m done|i am done|done|finished|that'?s all|that is all|nothing else|no more)\b/.test(
    normalized,
  );
}

function peopleRowsFromSnapshot(s: StillHereData | null): PeopleRow[] {
  if (!s?.contacts?.length) return [];
  return s.contacts.map((c) => ({
    label: c.name || "Unnamed contact",
    relationship: c.relationship || "",
    note: c.note || "",
  }));
}

function assetRowsFromSnapshot(s: StillHereData | null): AssetRow[] {
  if (!s?.assets?.length) return [];
  return s.assets.map((a) => ({
    label: a.title || "Untitled asset",
    type: "Asset",
    detail: a.documentsLocation || a.notes || "",
  }));
}

export default function OnboardingLivePage() {
  const router = useRouter();
  // Restored once from sessionStorage so Back from review resumes the thread.
  const [restored] = useState(loadLiveState);
  const [messages, setMessages] = useState<ConversationMessage[]>(
    () =>
      restored?.messages ?? [
        { id: "welcome", role: "agent", text: GREETING, time: now(), icon: "flower" },
      ],
  );
  const [agentHistory, setAgentHistory] = useState<AgentTurnMessage[]>(
    () => restored?.agentHistory ?? [{ role: "agent", text: GREETING }],
  );
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [step, setStep] = useState<OnboardingStep>(() => restored?.step ?? "people");
  const [activeSheet, setActiveSheet] = useState<ReviewSheet | null>(null);
  const [snapshot, setSnapshot] = useState<StillHereData | null>(
    () => restored?.snapshot ?? null,
  );
  const [readyToReview, setReadyToReview] = useState(() => restored?.readyToReview ?? false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedSheet = params.get("sheet");
    const requestedStep = params.get("step");
    let nextStep: OnboardingStep | null = null;
    let nextSheet: ReviewSheet | null = null;

    if (requestedSheet === "people") {
      nextStep = "people";
      nextSheet = "people";
    } else if (requestedSheet === "assets") {
      nextStep = "legacy";
      nextSheet = "assets";
    } else if (requestedStep === "legacy") {
      nextStep = "legacy";
    } else if (requestedStep === "wrap-up") {
      nextStep = "wrapUp";
    }

    if (!nextStep && !nextSheet) return;

    const handle = window.setTimeout(() => {
      if (nextStep) setStep(nextStep);
      if (nextSheet) setActiveSheet(nextSheet);
    }, 0);

    return () => window.clearTimeout(handle);
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  // Persist the conversation so navigating to review and back resumes the QA.
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    try {
      const state: PersistedLiveState = {
        messages,
        agentHistory,
        step,
        readyToReview,
        snapshot,
      };
      window.sessionStorage.setItem(ONBOARDING_LIVE_STATE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage write failures (private mode, quota, etc.).
    }
  }, [messages, agentHistory, step, readyToReview, snapshot]);



  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;

    const t = now();
    const msgId = `msg-${messages.length}`;
    const userMessage: ConversationMessage = { id: msgId, role: "user", text, time: t };
    const newHistory: AgentTurnMessage[] = [...agentHistory, { role: "user", text }];
    const userTurnCount = newHistory.filter((message) => message.role === "user").length;
    const userIsDone = isDonePhrase(text);

    setMessages((prev) => [...prev, userMessage]);
    setAgentHistory(newHistory);
    setInput("");
    setSending(true);
    setError(null);

    try {
      const res = await agentOnboardingTurn(newHistory);
      const replyId = `msg-${messages.length + 1}`;
      const replyMessage: ConversationMessage = {
        id: replyId,
        role: "agent",
        text: res.reply,
        time: now(),
        icon: "flower",
      };
      setMessages((prev) => [...prev, replyMessage]);
      setAgentHistory((prev) => [...prev, { role: "agent", text: res.reply }]);

      if (res.snapshot) {
        setSnapshot(res.snapshot);

        const shouldReview =
          res.readyToReview || userIsDone || userTurnCount >= REVIEW_TURN_THRESHOLD;

        if (shouldReview) {
          setReadyToReview(true);
          setStep("wrapUp");
        } else if (res.snapshot.assets?.length) {
          setStep("legacy");
        }
      }
    } catch {
      setError(null);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-err-${Date.now()}`,
          role: "agent",
          text: "Sorry, I lost connection for a moment. Please try again.",
          time: now(),
          icon: "flower",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const openSheet = (sheet: ReviewSheet) => {
    setActiveSheet(sheet);
  };

  const closeSheet = () => {
    setActiveSheet(null);
  };

  const keepSheet = () => {
    if (activeSheet === "people") setStep("legacy");
    else if (activeSheet === "assets" && readyToReview) setStep("wrapUp");
    closeSheet();
  };

  const isInputVisible = !sending && !activeSheet && step !== "wrapUp";
  const hasCaptured = hasCapturedData(snapshot);
  const reviewSheetTarget: ReviewSheet = snapshot?.assets?.length ? "assets" : "people";

  return (
    <main className="live-page">
      <section className="live-phone" aria-label="StillHere live conversation">
        <header className="live-topbar">
          <button
            aria-label="Back"
            className="live-back"
            onClick={() => router.push("/login")}
            type="button"
          >
            <ChevronLeft size={24} strokeWidth={2.4} />
          </button>
          <div className="live-title">
            <h1>Live Conversation</h1>
          </div>
        </header>

        <div className="live-scroll" aria-live="polite" ref={scrollRef}>
          <div className="live-thread live-thread-flow">
            {messages.map((message) => (
              <ConversationBubble key={message.id} message={message} />
            ))}
            {sending && (
              <ConversationBubble
                message={{ id: "thinking", role: "agent", text: "· · ·", time: "", icon: "flower" }}
              />
            )}
          </div>

          {step === "wrapUp" ? (
            <div className="live-wrap-note">
              <span className="live-wrap-icon" aria-hidden="true">
                <CircleCheck size={18} strokeWidth={2.6} />
              </span>
              <span>
                This is a gentle first pass. You can review everything before entering the app.
              </span>
            </div>
          ) : null}
        </div>

        <div className="live-dock">
          {sending ? (
            <div className="live-listening">
              <div className="live-wave" aria-hidden="true">
                {Array.from({ length: 9 }).map((_, index) => (
                  <span key={index} style={{ animationDelay: `${index * 0.09}s` }} />
                ))}
              </div>
              <span className="live-listening-text">Processing your message…</span>
            </div>
          ) : step === "wrapUp" ? (
            <div className="live-dock-actions">
              <button
                className="live-secondary-action"
                onClick={() => {
                  setReadyToReview(false);
                  setStep("legacy");
                }}
                type="button"
              >
                Add another detail
              </button>
              <button
                className="live-primary-action"
                onClick={() => router.push("/onboarding/summary")}
                type="button"
              >
                <Check size={18} strokeWidth={2.8} />
                Review my plan
              </button>
            </div>
          ) : isInputVisible ? (
            <>
              {hasCaptured && (
                <button
                  className="live-footer-secondary"
                  onClick={() => openSheet(reviewSheetTarget)}
                  type="button"
                >
                  <Sparkles size={16} strokeWidth={2.2} />
                  Review what I captured
                </button>
              )}
              <div className="live-inputbar">
                <input
                  aria-label="Your message"
                  className="live-input"
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  placeholder={
                    step === "people"
                      ? "Add names, phones, relationships..."
                      : "Add home, bank details, documents..."
                  }
                  type="text"
                  value={input}
                />
                <button
                  aria-label="Send message"
                  className="live-send"
                  onClick={send}
                  type="button"
                >
                  <Send size={20} strokeWidth={2.2} />
                </button>
              </div>
              {error && <p className="live-error">{error}</p>}
            </>
          ) : null}
        </div>

        {activeSheet ? (
          <ReviewBottomSheet
            onClose={closeSheet}
            onKeep={keepSheet}
            peopleRows={peopleRowsFromSnapshot(snapshot)}
            assetRows={assetRowsFromSnapshot(snapshot)}
            sheet={activeSheet}
          />
        ) : null}
      </section>
    </main>
  );
}

function ConversationBubble({ message }: { message: ConversationMessage }) {
  return (
    <div className={`live-row ${message.role}`}>
      {message.role === "agent" ? (
        message.icon === "sparkles" ? (
          <div className="live-avatar" aria-hidden="true">
            <Sparkles size={26} strokeWidth={1.8} />
          </div>
        ) : (
          <NextImage src="/assets/agent-avatar.png" alt="" width={67} height={67} style={{ objectFit: "contain", flexShrink: 0, filter: "drop-shadow(0 3px 6px rgba(140, 104, 214, 0.35))" }} aria-hidden="true" />
        )
      ) : null}
      <div className={`live-bubble ${message.role}`}>
        <p>{message.text}</p>
        {message.time ? <span className="live-time">{message.time}</span> : null}
      </div>
    </div>
  );
}

function ReviewBottomSheet({
  onClose,
  onKeep,
  peopleRows,
  assetRows,
  sheet,
}: {
  onClose: () => void;
  onKeep: () => void;
  peopleRows: PeopleRow[];
  assetRows: AssetRow[];
  sheet: ReviewSheet;
}) {
  const isPeople = sheet === "people";
  const rows = isPeople ? peopleRows : assetRows;
  const title = isPeople
    ? "Review the important people in your life"
    : "Review your assets and clues";
  const subtitle = isPeople
    ? "I found these from our conversation. Keep what looks right, or adjust it later."
    : "I found these useful clues. Keep the simple version now, then complete it later.";

  return (
    <div className="onboarding-sheet-backdrop">
      <section
        aria-label={title}
        aria-modal="true"
        className="onboarding-sheet"
        role="dialog"
      >
        <div className="onboarding-sheet-head">
          <div className="review-pills">
            <span className="review-pill">
              {isPeople ? (
                <Users size={16} strokeWidth={2} />
              ) : (
                <Home size={16} strokeWidth={2} />
              )}
              {isPeople ? "People" : "Assets"}
            </span>
            <span className="review-pill">
              <Sparkles size={16} strokeWidth={2} />
              Detected from conversation
            </span>
          </div>
          <button
            aria-label="Close review"
            className="onboarding-sheet-close"
            onClick={onClose}
            type="button"
          >
            <X size={18} strokeWidth={2.4} />
          </button>
        </div>

        <div className="onboarding-sheet-body">
          <h2 className="review-title onboarding-sheet-title">{title}</h2>
          <p className="review-subtitle onboarding-sheet-subtitle">{subtitle}</p>

          {rows.length > 0 ? (
            <div className="onboarding-review-list">
              {rows.map((row) => (
                <div className="onboarding-review-row" key={row.label}>
                  <span className="review-avatar" aria-hidden="true">
                    {isPeople ? (
                      <User size={25} strokeWidth={2} />
                    ) : (row as AssetRow).label.toLowerCase().includes("folder") ? (
                      <Folder size={24} strokeWidth={2} />
                    ) : (row as AssetRow).label.toLowerCase().includes("photo") ? (
                      <ImageIcon size={24} strokeWidth={2} />
                    ) : (
                      <Home size={24} strokeWidth={2} />
                    )}
                  </span>
                  <div className="onboarding-review-copy">
                    <strong>{row.label}</strong>
                    <span>
                      {isPeople
                        ? (row as PeopleRow).relationship
                        : (row as AssetRow).type}
                    </span>
                    <p>
                      {isPeople
                        ? (row as PeopleRow).note
                        : (row as AssetRow).detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="review-subtitle">Nothing captured yet. Keep talking and I&apos;ll fill this in.</p>
          )}
        </div>

        <div className="onboarding-sheet-actions">
          <button className="review-save" onClick={onKeep} type="button">
            <span className="review-save-icon" aria-hidden="true">
              <Check size={17} strokeWidth={3} />
            </span>
            {isPeople ? "Keep these people" : "Keep these clues"}
          </button>
        </div>
      </section>
    </div>
  );
}
