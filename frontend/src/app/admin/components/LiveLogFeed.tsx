"use client";

import type { LiveLogFeedProps } from "./types";

/**
 * Stub — renders a labelled placeholder.
 * Fully replaced by Plan 07-05.
 */
export default function LiveLogFeed({ feed, rosterLastSeen }: LiveLogFeedProps) {
  const agentCount = Object.keys(rosterLastSeen).length;

  return (
    <div
      style={{
        background: "rgba(255,255,255,0.7)",
        border: "1px solid rgba(166,139,247,0.18)",
        borderRadius: 14,
        minHeight: 240,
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
        Live Log Feed
      </div>
      <div style={{ fontSize: 12, color: "#8a7fa8", textAlign: "center", lineHeight: 1.4 }}>
        {feed.length > 0 ? `${feed.length} feed rows` : "No events yet"}
        {agentCount > 0 && ` · ${agentCount} agent${agentCount !== 1 ? "s" : ""} seen`}
      </div>
      <div
        style={{
          marginTop: 4,
          fontSize: 10,
          color: "#c8c0d8",
          fontStyle: "italic",
        }}
      >
        Replaced by Plan 07-05 (chronological decision stream + agent roster chips)
      </div>
    </div>
  );
}
