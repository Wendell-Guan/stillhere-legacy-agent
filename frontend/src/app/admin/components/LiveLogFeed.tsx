"use client";

import { useEffect, useState } from "react";
import type { LiveLogFeedProps, AgentFeedRow, LivenessState } from "./types";
import { AGENT_NAMES, STATE_COLOR } from "./types";

/**
 * LiveLogFeed (D-04/D-05/D-06/D-07)
 * A chronological agent decision stream where every row shows evidence/reason/
 * confidence inline (never behind an expand), topped by a roster of exactly the
 * six real-emitter chips that pulse when their agent appears in a new row.
 * Raw agentName labels for authenticity; no Guardian/Policy placeholder chips.
 */

const PULSE_WINDOW_MS = 1500;

// Distinct accent per real emitter so rows/chips are visually separable.
const AGENT_COLOR: Record<string, string> = {
  StatusDetection: "#2d7bbf",
  HumanEscalation: "#b54e9e",
  EmailDelivery: "#6aa139",
  AdminOverride: "#a68bf7",
  LivenessAgent: "#e07a1a",
  ReminderAgent: "#ef9e20",
};

function agentColor(name: string): string {
  return AGENT_COLOR[name] ?? "#8a7fa8";
}

function fmtTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function FeedRow({ row }: { row: AgentFeedRow }) {
  const color = agentColor(row.agentName);
  const result = row.result || {};
  const prevState = result.previousState as string | undefined;
  const nextState = result.nextState as string | undefined;
  const reason = result.reason as string | undefined;
  const confidence = result.confidence as number | string | undefined;

  // Tint the row by the destination state where available, else by agent color.
  const stateColor = nextState ? STATE_COLOR[nextState as LivenessState] : undefined;

  return (
    <div
      style={{
        borderLeft: `3px solid ${stateColor ?? color}`,
        background: "rgba(255,255,255,0.6)",
        borderRadius: 8,
        padding: "8px 10px",
        marginBottom: 6,
      }}
    >
      {/* header line: agentName · eventType · time */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <span style={{ fontSize: 11, fontWeight: 800, color, letterSpacing: "0.02em" }}>
          {row.agentName || "—"}
        </span>
        <span style={{ fontSize: 10, color: "#a39ab8", fontFamily: "monospace" }}>
          {row.eventType}
        </span>
        <span style={{ marginLeft: "auto", fontSize: 10, color: "#b0a8c0" }}>
          {fmtTime(row.createdAt)}
        </span>
      </div>

      {/* summary */}
      {row.summary && (
        <div style={{ fontSize: 12, color: "#5a5070", marginTop: 3, lineHeight: 1.4 }}>
          {row.summary}
        </div>
      )}

      {/* transition + confidence (inline, D-05) */}
      {(prevState || nextState || confidence !== undefined) && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, flexWrap: "wrap" }}>
          {(prevState || nextState) && (
            <span style={{ fontSize: 10, fontWeight: 700, color: "#6a6080" }}>
              {prevState ?? "?"}
              {" → "}
              <span style={{ color: stateColor ?? "#6a6080" }}>{nextState ?? "?"}</span>
            </span>
          )}
          {confidence !== undefined && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "#7c5cbf",
                background: "rgba(166,139,247,0.12)",
                borderRadius: 6,
                padding: "1px 6px",
              }}
            >
              conf {typeof confidence === "number" ? confidence.toFixed(2) : confidence}
            </span>
          )}
        </div>
      )}

      {/* reason (inline, D-05) */}
      {reason && (
        <div style={{ fontSize: 11, color: "#8a7fa8", marginTop: 4, fontStyle: "italic", lineHeight: 1.4 }}>
          {reason}
        </div>
      )}

      {/* evidence chips (inline, D-05) */}
      {row.evidence && row.evidence.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
          {row.evidence.map((e, i) => (
            <span
              key={i}
              style={{
                fontSize: 10,
                color: "#6a6080",
                background: "rgba(0,0,0,0.04)",
                borderRadius: 5,
                padding: "1px 6px",
                fontFamily: "monospace",
              }}
            >
              {e}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function LiveLogFeed({ feed, rosterLastSeen }: LiveLogFeedProps) {
  // Tick so pulse styling clears ~1.5s after the agent's last event, without
  // needing a new feed row to trigger a re-render.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  return (
    <div
      style={{
        background: "rgba(255,255,255,0.7)",
        border: "1px solid rgba(166,139,247,0.18)",
        borderRadius: 14,
        padding: "18px 20px",
      }}
    >
      <style>{`
        @keyframes agentPulse {
          0%   { box-shadow: 0 0 0 0 rgba(135,81,181,0.55); }
          100% { box-shadow: 0 0 0 7px rgba(135,81,181,0); }
        }
      `}</style>

      <div
        style={{
          fontSize: 13,
          fontWeight: 700,
          color: "#5a5070",
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          marginBottom: 10,
        }}
      >
        Live Log Feed
      </div>

      {/* ── Agent roster (exactly the six real emitters — D-07) ── */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
        {AGENT_NAMES.map(name => {
          const lastSeen = rosterLastSeen[name];
          const everSeen = Boolean(lastSeen);
          const pulsing = everSeen && now - new Date(lastSeen).getTime() < PULSE_WINDOW_MS;
          const color = agentColor(name);
          return (
            <span
              key={name}
              title={lastSeen ? `last event ${fmtTime(lastSeen)}` : "no events yet"}
              style={{
                fontSize: 10,
                fontWeight: 700,
                fontFamily: "monospace",
                padding: "3px 8px",
                borderRadius: 999,
                color: everSeen ? color : "#b0a8c0",
                background: everSeen ? color + "18" : "rgba(0,0,0,0.03)",
                border: `1px solid ${everSeen ? color + "55" : "rgba(0,0,0,0.08)"}`,
                animation: pulsing ? "agentPulse 0.7s ease-out" : "none",
              }}
            >
              {name}
            </span>
          );
        })}
      </div>

      {/* ── Chronological decision stream (newest-first from the hook) ── */}
      <div style={{ maxHeight: 360, overflowY: "auto" }}>
        {feed.length === 0 ? (
          <div style={{ fontSize: 12, color: "#a39ab8", padding: "24px 0", textAlign: "center" }}>
            No agent activity logged. Waiting for events...
          </div>
        ) : (
          feed.map((row, i) => <FeedRow key={row.id || `${row.createdAt}-${i}`} row={row} />)
        )}
      </div>
    </div>
  );
}
