"use client";

import type { StateMachineMapProps } from "./types";
import { STATE_COLOR } from "./types";

/**
 * Stub — renders a labelled placeholder.
 * Fully replaced by Plan 07-04.
 */
export default function StateMachineMap({ livenessState, visitedStates }: StateMachineMapProps) {
  const stateColor = livenessState ? STATE_COLOR[livenessState] : "#a39ab8";

  return (
    <div
      style={{
        background: "rgba(255,255,255,0.7)",
        border: "1px solid rgba(166,139,247,0.18)",
        borderRadius: 14,
        minHeight: 260,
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
        State Machine Map
      </div>
      <div style={{ fontSize: 12, color: "#8a7fa8", textAlign: "center", lineHeight: 1.4 }}>
        Current state
        {livenessState ? (
          <span
            style={{
              display: "inline-block",
              marginLeft: 6,
              padding: "2px 10px",
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 700,
              color: stateColor,
              border: `1px solid ${stateColor}44`,
            }}
          >
            {livenessState}
          </span>
        ) : (
          <span style={{ color: "#b0a8c0" }}> — none selected</span>
        )}
      </div>
      <div style={{ fontSize: 11, color: "#b0a8c0" }}>
        {visitedStates.size > 0
          ? `${visitedStates.size} states visited`
          : "No states visited yet"}
      </div>
      <div
        style={{
          marginTop: 4,
          fontSize: 10,
          color: "#c8c0d8",
          fontStyle: "italic",
        }}
      >
        Replaced by Plan 07-04 (full state-machine map + token animation)
      </div>
    </div>
  );
}
