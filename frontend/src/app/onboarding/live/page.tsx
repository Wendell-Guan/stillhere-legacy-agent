"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  ChevronLeft,
  CircleCheck,
  FileText,
  Flower2,
  Folder,
  Home,
  Image as ImageIcon,
  Mic,
  Pencil,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";

type OnboardingStep = "people" | "legacy" | "wrapUp";
type ReviewSheet = "people" | "assets";

type ConversationMessage = {
  id: string;
  role: "agent" | "user";
  text: string;
  time: string;
  icon?: "flower" | "sparkles";
};

type ExtractChip = {
  label: string;
  icon: typeof User;
};

const peopleChips: ExtractChip[] = [
  { label: "Trusted friend", icon: User },
  { label: "Family", icon: Users },
  { label: "Family stories", icon: BookOpen },
];

const legacyChips: ExtractChip[] = [
  { label: "Blue folder", icon: Folder },
  { label: "House papers", icon: FileText },
  { label: "Family photos", icon: ImageIcon },
];

const peopleReviewRows = [
  {
    label: "Trusted friend",
    relationship: "Important decisions",
    note: "Name can be added later.",
  },
  {
    label: "Family",
    relationship: "Family group",
    note: "Stories behind family photos.",
  },
];

const assetReviewRows = [
  {
    label: "Seattle home",
    type: "Property",
    detail: "House papers are in the blue folder.",
  },
  {
    label: "Blue folder",
    type: "Document clue",
    detail: "Bedroom drawer.",
  },
  {
    label: "Family photos",
    type: "Memory clue",
    detail: "Stories for family to review later.",
  },
];

export default function OnboardingLivePage() {
  const router = useRouter();
  const [step, setStep] = useState<OnboardingStep>("people");
  const [activeSheet, setActiveSheet] = useState<ReviewSheet | null>(null);
  const [expandedSheet, setExpandedSheet] = useState<ReviewSheet | null>(null);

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

    if (!nextStep && !nextSheet) {
      return undefined;
    }

    const handle = window.setTimeout(() => {
      if (nextStep) {
        setStep(nextStep);
      }
      if (nextSheet) {
        setActiveSheet(nextSheet);
      }
    }, 0);

    return () => window.clearTimeout(handle);
  }, []);

  const isListening = !activeSheet && (step === "people" || step === "legacy");
  const status = activeSheet
    ? "Review together"
    : isListening
      ? "Agent is listening"
      : "Agent is speaking";

  const messages = useMemo(() => buildMessages(step, activeSheet), [step, activeSheet]);
  const chips = step === "people" ? peopleChips : step === "legacy" ? legacyChips : [];

  const openSheet = (sheet: ReviewSheet) => {
    setActiveSheet(sheet);
    setExpandedSheet(null);
  };

  const closeSheet = () => {
    setActiveSheet(null);
    setExpandedSheet(null);
  };

  const keepSheet = () => {
    if (activeSheet === "people") {
      setStep("legacy");
    } else if (activeSheet === "assets") {
      setStep("wrapUp");
    }
    closeSheet();
  };

  const skipSheet = () => {
    if (activeSheet === "people") {
      setStep("legacy");
    } else if (activeSheet === "assets") {
      setStep("wrapUp");
    }
    closeSheet();
  };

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
            <p className="live-status">
              <span className="live-status-dot" aria-hidden="true" />
              {status}
            </p>
          </div>
        </header>

        <div className="live-scroll" aria-live="polite">
          <div className="live-thread live-thread-flow">
            {messages.map((message) => (
              <ConversationBubble key={message.id} message={message} />
            ))}
          </div>

          {chips.length ? <ExtractionPanel chips={chips} /> : null}

          {step === "wrapUp" ? (
            <div className="live-wrap-note">
              <span className="live-wrap-icon" aria-hidden="true">
                <CircleCheck size={18} strokeWidth={2.6} />
              </span>
              <span>
                This is a gentle first pass. You can review everything before
                entering the app.
              </span>
            </div>
          ) : null}
        </div>

        {isListening ? (
          <div className="live-dock">
            <div className="live-listening">
              <div className="live-wave" aria-hidden="true">
                {Array.from({ length: 9 }).map((_, index) => (
                  <span key={index} style={{ animationDelay: `${index * 0.09}s` }} />
                ))}
              </div>
              <span className="live-listening-text">I&apos;m listening...</span>
            </div>

            <p className="live-transcript">
              <span className="live-status-dot" aria-hidden="true" />
              {step === "people" ? (
                <>
                  <span className="live-transcript-strong">My closest friend...</span>{" "}
                  has always been there for me...
                </>
              ) : (
                <>
                  The blue folder has my{" "}
                  <span className="live-transcript-strong">insurance papers</span>{" "}
                  too...
                </>
              )}
            </p>

            <button
              className="live-footer live-footer-primary"
              onClick={() => openSheet(step === "people" ? "people" : "assets")}
              type="button"
            >
              <Mic size={20} strokeWidth={2} />
              Review what I said
            </button>
          </div>
        ) : (
          <div className="live-dock">
            <div className="live-dock-actions">
              <button
                className="live-secondary-action"
                onClick={() => setStep("legacy")}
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
          </div>
        )}

        {activeSheet ? (
          <ReviewBottomSheet
            expanded={expandedSheet === activeSheet}
            onClose={closeSheet}
            onEdit={() => setExpandedSheet(activeSheet)}
            onKeep={keepSheet}
            onSkip={skipSheet}
            sheet={activeSheet}
          />
        ) : null}
      </section>
    </main>
  );
}

function buildMessages(
  step: OnboardingStep,
  activeSheet: ReviewSheet | null,
): ConversationMessage[] {
  const messages: ConversationMessage[] = [
    {
      id: "welcome",
      role: "agent",
      icon: "flower",
      text: "Hi, I'm your Legacy Agent. I'm here to listen and help you preserve what matters most.",
      time: "10:42 AM",
    },
    {
      id: "people-prompt",
      role: "agent",
      icon: "flower",
      text: "Tell me a little about the people most important to you.",
      time: "10:42 AM",
    },
    {
      id: "people-user",
      role: "user",
      text: "My closest friend means a lot to me. I'd also want my family to know the stories behind our photos.",
      time: "10:43 AM",
    },
  ];

  if (step === "people" && activeSheet === "people") {
    messages.push({
      id: "people-review-prompt",
      role: "agent",
      icon: "sparkles",
      text: "I found a few important people and story clues. Let's quickly review them together.",
      time: "10:44 AM",
    });
  }

  if (step === "legacy" || step === "wrapUp" || activeSheet === "assets") {
    messages.push(
      {
        id: "legacy-thanks",
        role: "agent",
        icon: "flower",
        text: "Thank you. I'll keep those people and stories organized.",
        time: "10:46 AM",
      },
      {
        id: "legacy-prompt",
        role: "agent",
        icon: "flower",
        text: "Now let's make sure I remember the important things your family may need one day. We can go one by one, and you can skip anything.",
        time: "10:46 AM",
      },
      {
        id: "legacy-user",
        role: "user",
        text: "There's a blue folder in my bedroom drawer, my house papers, and some family photos.",
        time: "10:47 AM",
      },
    );
  }

  if (activeSheet === "assets") {
    messages.push({
      id: "asset-review-prompt",
      role: "agent",
      icon: "sparkles",
      text: "I heard a few useful clues about documents and property. Let's keep only what looks right.",
      time: "10:48 AM",
    });
  }

  if (step === "wrapUp") {
    messages.push(
      {
        id: "wrap-thanks",
        role: "agent",
        icon: "flower",
        text: "Thank you. That is enough for a gentle first pass.",
        time: "10:50 AM",
      },
      {
        id: "wrap-next",
        role: "agent",
        icon: "flower",
        text: "Next, I'll show you a simple summary. You can edit anything or finish and come back later.",
        time: "10:50 AM",
      },
    );
  }

  return messages;
}

function ConversationBubble({ message }: { message: ConversationMessage }) {
  return (
    <div className={`live-row ${message.role}`}>
      {message.role === "agent" ? (
        <div className="live-avatar" aria-hidden="true">
          {message.icon === "sparkles" ? (
            <Sparkles size={26} strokeWidth={1.8} />
          ) : (
            <Flower2 size={30} strokeWidth={1.8} />
          )}
        </div>
      ) : null}
      <div className={`live-bubble ${message.role}`}>
        <p>{message.text}</p>
        <span className="live-time">{message.time}</span>
      </div>
    </div>
  );
}

function ExtractionPanel({ chips }: { chips: ExtractChip[] }) {
  return (
    <div className="live-extract">
      <p className="live-extract-label">
        <Sparkles size={17} strokeWidth={2.2} />
        Extracting key details
      </p>
      <div className="live-chips">
        {chips.map((chip) => {
          const Icon = chip.icon;
          return (
            <span className="live-chip" key={chip.label}>
              <Icon size={17} strokeWidth={2} />
              {chip.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function ReviewBottomSheet({
  expanded,
  onClose,
  onEdit,
  onKeep,
  onSkip,
  sheet,
}: {
  expanded: boolean;
  onClose: () => void;
  onEdit: () => void;
  onKeep: () => void;
  onSkip: () => void;
  sheet: ReviewSheet;
}) {
  const isPeople = sheet === "people";
  const rows = isPeople ? peopleReviewRows : assetReviewRows;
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

          <div className="onboarding-review-list">
            {rows.map((row) => (
              <div className="onboarding-review-row" key={row.label}>
                <span className="review-avatar" aria-hidden="true">
                  {isPeople ? (
                    <User size={25} strokeWidth={2} />
                  ) : row.label.toLowerCase().includes("folder") ? (
                    <Folder size={24} strokeWidth={2} />
                  ) : row.label.toLowerCase().includes("photo") ? (
                    <ImageIcon size={24} strokeWidth={2} />
                  ) : (
                    <Home size={24} strokeWidth={2} />
                  )}
                </span>
                <div className="onboarding-review-copy">
                  <strong>{row.label}</strong>
                  <span>
                    {isPeople
                      ? `${"relationship" in row ? row.relationship : ""}`
                      : `${"type" in row ? row.type : ""}`}
                  </span>
                  <p>
                    {isPeople
                      ? `${"note" in row ? row.note : ""}`
                      : `${"detail" in row ? row.detail : ""}`}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {expanded ? (
            <div className="onboarding-detail-fields">
              {isPeople ? (
                <>
                  <label>
                    <span>Primary label</span>
                    <input defaultValue="Trusted friend" />
                  </label>
                  <label>
                    <span>Relationship</span>
                    <input defaultValue="Important decisions" />
                  </label>
                  <label>
                    <span>Note</span>
                    <textarea defaultValue="Family stories and photo context." rows={2} />
                  </label>
                </>
              ) : (
                <>
                  <label>
                    <span>Label</span>
                    <input defaultValue="Seattle home" />
                  </label>
                  <label>
                    <span>Location or documents</span>
                    <input defaultValue="Blue folder in bedroom drawer" />
                  </label>
                  <label>
                    <span>Notes</span>
                    <textarea defaultValue="House papers and insurance papers are together." rows={2} />
                  </label>
                </>
              )}
            </div>
          ) : null}
        </div>

        <div className="onboarding-sheet-actions">
          <button className="review-later" onClick={onSkip} type="button">
            Skip for now
          </button>
          <button className="onboarding-edit-details" onClick={onEdit} type="button">
            <Pencil size={17} strokeWidth={2.2} />
            Edit details
          </button>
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
