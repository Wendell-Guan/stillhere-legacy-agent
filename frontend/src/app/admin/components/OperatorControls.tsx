"use client";

import type { OperatorControlsProps } from "./types";
import { STATE_COLOR } from "./types";

/**
 * Stub — renders a labelled placeholder.
 * Fully replaced by Plan 07-06.
 */
export default function OperatorControls({
  userId,
  livenessState,
  simulateDaysAgo,
}: OperatorControlsProps) {
  const stateColor = livenessState ? STATE_COLOR[livenessState] : "#a39ab8";

  return (
    <div
      style={{
        background: "rgba(255,255,255,0.7)",
        border: "1px solid rgba(166,139,247,0.18)",
        borderRadius: 14,
        minHeight: 160,
        padding: "22px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
      }}
    >
      <div
        style={{
          fontSize: 13,
          fontWeight: 700,
          color: "#a39ab8",
          textTransform: "uppercase",
          letterSpacing: "0.06em",
        }}
      >
        Operator Controls
      </div>
      <div style={{ fontSize: 12, color: "#8a7fa8", textAlign: "center", lineHeight: 1.4 }}>
        User{" "}
        <code
          style={{
            fontSize: 10,
            background: "rgba(166,139,247,0.08)",
            padding: "1px 6px",
            borderRadius: 4,
          }}
        >
          {userId ? userId.slice(0, 10) + "…" : "—"}
        </code>{" "}
        · State{" "}
        <span style={{ color: stateColor, fontWeight: 700 }}>
          {livenessState || "—"}
        </span>
        {" · "}
        Sim day {simulateDaysAgo}
      </div>
      <div
        style={{
          marginTop: 4,
          fontSize: 10,
          color: "#c8c0d8",
          fontStyle: "italic",
        }}
      >
        Replaced by Plan 07-06 (full driver controls: simulate, detect, escalate, override, reset)
      </div>
    </div>
  );
}
