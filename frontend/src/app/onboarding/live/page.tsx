"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronLeft,
  FileText,
  Flower2,
  Folder,
  Gift,
  KeyRound,
  Receipt,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  agentOnboardingTurn,
  type AgentTurnMessage,
  type StillHereData,
} from "@/lib/stillhere-data";

const GREETING =
  "Hi, I'm StillHere — your legacy companion. I'll help you remember the people and things your family may need one day. We'll go one step at a time, and you can skip anything. First, who should your family reach if something happens?";

type Chip = { id: string; label: string; Icon: LucideIcon };

function chipsFromSnapshot(s: StillHereData | null): Chip[] {
  if (!s) return [];
  const chips: Chip[] = [];
  for (const c of s.contacts ?? [])
    if (c.name)
      chips.push({
        id: c.id,
        label: c.relationship ? `${c.relationship}: ${c.name}` : c.name,
        Icon: User,
      });
  for (const a of s.assets ?? [])
    if (a.title || a.documentsLocation)
      chips.push({
        id: a.id,
        label: a.title || a.documentsLocation,
        Icon: a.documentsLocation && !a.title ? Folder : FileText,
      });
  for (const d of s.digitalAccounts ?? [])
    if (d.serviceName)
      chips.push({ id: d.id, label: d.serviceName, Icon: KeyRound });
  for (const b of s.bills ?? [])
    if (b.serviceName)
      chips.push({ id: b.id, label: b.serviceName, Icon: Receipt });
  for (const w of s.wishes ?? [])
    if (w.title) chips.push({ id: w.id, label: w.title, Icon: Gift });
  return chips;
}

export default function OnboardingLivePage() {
  const router = useRouter();
  const [messages, setMessages] = useState<AgentTurnMessage[]>([
    { role: "agent", text: GREETING },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chips, setChips] = useState<Chip[]>([]);
  const [error, setError] = useState<string | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [messages, sending]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    const history: AgentTurnMessage[] = [...messages, { role: "user", text }];
    setMessages(history);
    setInput("");
    setSending(true);
    setError(null);
    try {
      const res = await agentOnboardingTurn(history);
      setMessages((prev) => [...prev, { role: "agent", text: res.reply }]);
      setChips(chipsFromSnapshot(res.snapshot));
    } catch {
      setError("Couldn't reach the agent. Is the backend running on :8000?");
      setMessages((prev) => [
        ...prev,
        { role: "agent", text: "Sorry, I lost connection for a moment. Please try again." },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="live-page">
      <section className="live-phone" aria-label="StillHere live conversation">
        <header className="live-topbar">
          <button
            aria-label="Back"
            className="live-back"
            onClick={() => router.push("/onboarding/start")}
            type="button"
          >
            <ChevronLeft size={24} strokeWidth={2.4} />
          </button>
          <div className="live-title">
            <h1>Live Conversation</h1>
            <p className="live-status">
              <span className="live-status-dot" aria-hidden="true" />
              {sending ? "Agent is thinking…" : "Agent is listening"}
            </p>
          </div>
        </header>

        <div className="live-thread live-thread-scroll" ref={threadRef}>
          {messages.map((m, i) =>
            m.role === "agent" ? (
              <div className="live-row agent" key={i}>
                <div className="live-avatar" aria-hidden="true">
                  <Flower2 size={26} strokeWidth={1.8} />
                </div>
                <div className="live-bubble agent">
                  <p>{m.text}</p>
                </div>
              </div>
            ) : (
              <div className="live-row user" key={i}>
                <div className="live-bubble user">
                  <p>{m.text}</p>
                </div>
              </div>
            ),
          )}
          {sending && (
            <div className="live-row agent">
              <div className="live-avatar" aria-hidden="true">
                <Flower2 size={26} strokeWidth={1.8} />
              </div>
              <div className="live-bubble agent">
                <p className="live-typing">· · ·</p>
              </div>
            </div>
          )}
        </div>

        {chips.length > 0 && (
          <div className="live-extract">
            <p className="live-extract-label">
              <Sparkles size={16} strokeWidth={2.2} />
              Captured so far
            </p>
            <div className="live-chips live-chips-wrap">
              {chips.map(({ id, label, Icon }) => (
                <span className="live-chip" key={id}>
                  <Icon size={15} strokeWidth={2} />
                  {label}
                </span>
              ))}
            </div>
          </div>
        )}

        {error && <p className="live-error">{error}</p>}

        <div className="live-inputbar">
          <input
            className="live-input"
            disabled={sending}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") send();
            }}
            placeholder="Type your answer…"
            value={input}
          />
          <button
            aria-label="Send"
            className="live-send"
            disabled={sending || !input.trim()}
            onClick={send}
            type="button"
          >
            <Send size={20} strokeWidth={2.2} />
          </button>
        </div>

        <button
          className="live-finish"
          onClick={() => router.push("/onboarding/summary")}
          type="button"
        >
          Review what I captured
          <ArrowRight size={18} strokeWidth={2.2} />
        </button>
      </section>
    </main>
  );
}
