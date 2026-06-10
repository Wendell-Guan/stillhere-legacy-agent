"use client";

import type { StateMachineMapProps, LivenessState } from "./types";
import { STATE_COLOR, MAIN_PIPELINE, BRANCH_STATES } from "./types";

/**
 * StateMachineMap (D-01/D-02/D-03)
 * 11-state pipeline + branches with dimmed/marked/lit nodes and a travelling
 * token that slides along the traversed edge on each liveness transition.
 * Pure CSS transitions + absolutely-positioned divs — no SVG, no new packages.
 */

// Node CENTER coordinates inside the relative canvas (Pitfall 3: parent is
// position:relative with a fixed height; positions are RESEARCH Q3 layout).
const NODE_POSITIONS: Record<LivenessState, { x: number; y: number }> = {
  // main pipeline, center row cy=100, ~110px spacing
  ACTIVE: { x: 64, y: 100 },
  CHECKIN_MISSED: { x: 174, y: 100 },
  AT_RISK: { x: 284, y: 100 },
  UNRESPONSIVE: { x: 394, y: 100 },
  VERIFYING: { x: 504, y: 100 },
  CONFIRMED_UNAVAILABLE: { x: 614, y: 100 },
  LEGACY_EXECUTION_READY: { x: 724, y: 100 },
  // branch states off the main line
  ESCALATED: { x: 504, y: 28 }, // above VERIFYING
  PAUSED: { x: 394, y: 172 }, // below UNRESPONSIVE
  EXECUTING: { x: 724, y: 28 }, // above LEGACY_EXECUTION_READY
  ARCHIVED: { x: 724, y: 172 }, // below LEGACY_EXECUTION_READY (terminal)
};

// Edges (center → center). Main pipeline soft path + branch connectors.
const EDGES: [LivenessState, LivenessState][] = [
  ["ACTIVE", "CHECKIN_MISSED"],
  ["CHECKIN_MISSED", "AT_RISK"],
  ["AT_RISK", "UNRESPONSIVE"],
  ["UNRESPONSIVE", "VERIFYING"],
  ["VERIFYING", "CONFIRMED_UNAVAILABLE"],
  ["CONFIRMED_UNAVAILABLE", "LEGACY_EXECUTION_READY"],
  // branches
  ["VERIFYING", "ESCALATED"],
  ["UNRESPONSIVE", "PAUSED"],
  ["LEGACY_EXECUTION_READY", "EXECUTING"],
  ["LEGACY_EXECUTION_READY", "ARCHIVED"],
];

const CANVAS_W = 788;
const CANVAS_H = 200;
const TOKEN_SIZE = 13;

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
        opacity: lit ? 0.7 : 0.5,
        transformOrigin: "left center",
        transform: `rotate(${angle}deg)`,
        zIndex: 1,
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
        width: 92,
        minHeight: 34,
        padding: "5px 6px",
        borderRadius: 9,
        background: isCurrent ? color : isVisited ? color + "22" : "#ece7f5",
        border: `2px solid ${isCurrent ? color : isVisited ? color + "66" : "#d8d0e8"}`,
        boxShadow: isCurrent ? `0 0 14px ${color}aa` : "none",
        opacity: isCurrent || isVisited ? 1 : 0.35,
        color: isCurrent ? "#fff" : isVisited ? "#5a5070" : "#9a90b0",
        fontSize: 9,
        fontWeight: 700,
        lineHeight: 1.15,
        letterSpacing: "0.02em",
        textAlign: "center",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        wordBreak: "break-word",
        zIndex: 5,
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
      <div style={{ fontSize: 11, color: "#a39ab8", marginBottom: 12 }}>
        Current:{" "}
        <span style={{ fontWeight: 700, color: STATE_COLOR[livenessState] }}>{livenessState}</span>
        {" · "}
        {visitedStates.size} state{visitedStates.size === 1 ? "" : "s"} visited
      </div>

      {/* Scroll wrapper keeps the fixed-width canvas usable on narrow columns */}
      <div style={{ overflowX: "auto", paddingBottom: 4 }}>
        <div style={{ position: "relative", width: CANVAS_W, height: CANVAS_H, margin: "0 auto" }}>
          {/* connectors first (under nodes) */}
          {EDGES.map(([from, to]) => (
            <Connector
              key={`${from}-${to}`}
              from={from}
              to={to}
              lit={visitedStates.has(from) && visitedStates.has(to)}
            />
          ))}

          {/* travelling token — CSS transition slides it old→new on state change.
              No animation on first mount (transitions don't run on initial paint). */}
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
              zIndex: 10,
              transition: "left 0.6s ease-in-out, top 0.6s ease-in-out",
            }}
          />

          {/* nodes */}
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
    </div>
  );
}
