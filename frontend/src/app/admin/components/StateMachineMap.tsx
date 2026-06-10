"use client";

import type { StateMachineMapProps, LivenessState } from "./types";
import { STATE_COLOR, MAIN_PIPELINE, BRANCH_STATES } from "./types";

/**
 * StateMachineMap (D-01/D-02/D-03)
 * 11-state pipeline + branches, laid out VERTICALLY (soft path top→bottom, side
 * states branching to the right) so the whole map fits without horizontal scroll.
 * Dimmed/marked/lit nodes + a travelling token that slides along the traversed
 * edge on each transition. Pure CSS transitions + absolutely-positioned divs.
 *
 * Z-LAYERING (top→bottom): active node > inactive node > token > connector lines.
 */

const NODE_W = 124;
const NODE_H = 34;
const TOKEN_SIZE = 13;
const CANVAS_W = 360;
const CANVAS_H = 588;

// Node CENTER coordinates (Pitfall 3: parent is position:relative, fixed height).
const NODE_POSITIONS: Record<LivenessState, { x: number; y: number }> = {
  // main pipeline — vertical column, top→bottom
  ACTIVE: { x: 92, y: 40 },
  CHECKIN_MISSED: { x: 92, y: 112 },
  AT_RISK: { x: 92, y: 184 },
  UNRESPONSIVE: { x: 92, y: 256 },
  VERIFYING: { x: 92, y: 328 },
  CONFIRMED_UNAVAILABLE: { x: 92, y: 400 },
  LEGACY_EXECUTION_READY: { x: 92, y: 472 },
  // branch states — right column
  PAUSED: { x: 270, y: 256 }, // off UNRESPONSIVE
  ESCALATED: { x: 270, y: 328 }, // off VERIFYING
  EXECUTING: { x: 270, y: 472 }, // off LEGACY_EXECUTION_READY
  ARCHIVED: { x: 270, y: 544 }, // terminal, after EXECUTING
};

// Edges (center → center): main soft path + branch connectors.
const EDGES: [LivenessState, LivenessState][] = [
  ["ACTIVE", "CHECKIN_MISSED"],
  ["CHECKIN_MISSED", "AT_RISK"],
  ["AT_RISK", "UNRESPONSIVE"],
  ["UNRESPONSIVE", "VERIFYING"],
  ["VERIFYING", "CONFIRMED_UNAVAILABLE"],
  ["CONFIRMED_UNAVAILABLE", "LEGACY_EXECUTION_READY"],
  // branches
  ["UNRESPONSIVE", "PAUSED"],
  ["VERIFYING", "ESCALATED"],
  ["LEGACY_EXECUTION_READY", "EXECUTING"],
  ["EXECUTING", "ARCHIVED"],
];

function Connector({ from, to, lit }: { from: LivenessState; to: LivenessState; lit: boolean }) {
  const a = NODE_POSITIONS[from];
  const b = NODE_POSITIONS[to];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    <div
      style={{
        position: "absolute",
        left: a.x,
        top: a.y,
        width: length,
        height: 2,
        background: lit ? STATE_COLOR[to] : "#d8d0e8",
        opacity: lit ? 0.75 : 0.5,
        transformOrigin: "left center",
        transform: `rotate(${angle}deg)`,
        zIndex: 1, // bottom layer
        transition: "background 0.3s, opacity 0.3s",
      }}
    />
  );
}

function MapNode({
  state,
  isCurrent,
  isVisited,
}: {
  state: LivenessState;
  isCurrent: boolean;
  isVisited: boolean;
}) {
  const color = STATE_COLOR[state];
  const pos = NODE_POSITIONS[state];
  return (
    <div
      style={{
        position: "absolute",
        left: pos.x,
        top: pos.y,
        transform: "translate(-50%, -50%)",
        width: NODE_W,
        minHeight: NODE_H,
        padding: "5px 6px",
        borderRadius: 9,
        // All nodes are fully OPAQUE (no alpha fills, no opacity) so the
        // connector lines beneath never bleed through. Inactive/visited are
        // greyed/unfocused via solid colors, not transparency.
        background: isCurrent ? color : isVisited ? "#ffffff" : "#e8e2f2",
        border: `2px solid ${isCurrent ? color : isVisited ? color : "#d2c9e4"}`,
        boxShadow: isCurrent ? `0 0 14px ${color}aa` : "none",
        color: isCurrent ? "#fff" : isVisited ? color : "#9a90b0",
        fontSize: 9.5,
        fontWeight: 700,
        lineHeight: 1.15,
        letterSpacing: "0.02em",
        textAlign: "center",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        wordBreak: "break-word",
        zIndex: isCurrent ? 6 : 4, // active node above inactive nodes (both above token)
        transition: "all 0.3s ease",
      }}
      title={state}
    >
      {state}
    </div>
  );
}

export default function StateMachineMap({ livenessState, visitedStates }: StateMachineMapProps) {
  const token = NODE_POSITIONS[livenessState] ?? NODE_POSITIONS.ACTIVE;
  const allStates = [...MAIN_PIPELINE, ...BRANCH_STATES];

  return (
    <div
      style={{
        background: "rgba(255,255,255,0.7)",
        border: "1px solid rgba(166,139,247,0.18)",
        borderRadius: 14,
        padding: "18px 20px",
      }}
    >
      <div
        style={{
          fontSize: 13,
          fontWeight: 700,
          color: "#5a5070",
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          marginBottom: 4,
        }}
      >
        State Machine Map
      </div>
      <div style={{ fontSize: 11, color: "#a39ab8", marginBottom: 8 }}>
        Current:{" "}
        <span style={{ fontWeight: 700, color: STATE_COLOR[livenessState] }}>{livenessState}</span>
        {" · "}
        {visitedStates.size} state{visitedStates.size === 1 ? "" : "s"} visited
      </div>

      <div style={{ position: "relative", width: CANVAS_W, height: CANVAS_H, margin: "0 auto", maxWidth: "100%" }}>
        {/* connector lines — bottom layer (zIndex 1) */}
        {EDGES.map(([from, to]) => (
          <Connector
            key={`${from}-${to}`}
            from={from}
            to={to}
            lit={visitedStates.has(from) && visitedStates.has(to)}
          />
        ))}

        {/* travelling token (zIndex 3) — above lines, below nodes. CSS transition
            slides it old→new on state change; no animation on first mount. */}
        <div
          style={{
            position: "absolute",
            left: token.x,
            top: token.y,
            width: TOKEN_SIZE,
            height: TOKEN_SIZE,
            marginLeft: -TOKEN_SIZE / 2,
            marginTop: -TOKEN_SIZE / 2,
            borderRadius: "50%",
            background: "#8751b5",
            boxShadow: "0 0 10px #8751b5",
            zIndex: 3,
            transition: "left 0.6s ease-in-out, top 0.6s ease-in-out",
          }}
        />

        {/* nodes — inactive zIndex 4, current zIndex 6 (top) */}
        {allStates.map(state => (
          <MapNode
            key={state}
            state={state}
            isCurrent={state === livenessState}
            isVisited={visitedStates.has(state)}
          />
        ))}
      </div>
    </div>
  );
}
