"use client";

import { useState } from "react";
import { apiRequest } from "@/lib/stillhere-data";

/**
 * SystemDiagnostics — one-click live health check of every external
 * dependency (MongoDB, Gemini, Vertex, Vapi, Resend, Firebase). Each row is
 * a real API call made by the backend, so green means "works right now".
 * Collapsed by default to keep the operator column uncluttered.
 */

type DiagnosticCheck = {
  name: string;
  label: string;
  ok: boolean;
  latencyMs: number;
  detail: string;
};

type DiagnosticsResponse = {
  ok: boolean;
  checks: DiagnosticCheck[];
  generatedAt: string;
};

const PANEL: React.CSSProperties = {
  background: "rgba(255,255,255,0.7)",
  border: "1px solid rgba(166,139,247,0.18)",
  borderRadius: 14,
  padding: "14px 20px",
};

export default function SystemDiagnostics() {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<DiagnosticsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runChecks = async () => {
    setRunning(true);
    setError(null);
    try {
      const data = await apiRequest<DiagnosticsResponse>("/api/admin/diagnostics");
      setResult(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  };

  return (
    <details style={PANEL}>
      <summary
        style={{
          cursor: "pointer",
          userSelect: "none",
          fontSize: 13,
          fontWeight: 700,
          color: "#5a5070",
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          listStyle: "none",
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <span style={{ color: "#a68bf7" }}>▸</span>
        System Diagnostics
        {result && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: result.ok ? "#6aa139" : "#d94f4f",
              textTransform: "none",
              letterSpacing: 0,
            }}
          >
            {result.ok ? "all systems go" : "issues found"}
          </span>
        )}
      </summary>

      <div style={{ marginTop: 12 }}>
        <button
          onClick={runChecks}
          disabled={running}
          style={{
            background: "#2d7bbf",
            color: "#fff",
            border: "none",
            borderRadius: 9,
            padding: "8px 14px",
            fontSize: 12,
            fontWeight: 700,
            cursor: running ? "not-allowed" : "pointer",
            opacity: running ? 0.55 : 1,
            marginBottom: result || error || running ? 12 : 0,
          }}
        >
          {running ? "Checking…" : "Run All Checks"}
        </button>

        {error && (
          <div
            style={{
              background: "#fff0f0",
              border: "1px solid #f5c6c6",
              borderRadius: 8,
              padding: "6px 10px",
              color: "#d94f4f",
              fontSize: 11,
            }}
          >
            {error}
          </div>
        )}

        {running && !result && (
          <div style={{ fontSize: 11, color: "#a39ab8" }}>
            Pinging MongoDB, Gemini, Vertex, Vapi, Resend, Firebase…
          </div>
        )}

        {result && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {result.checks.map((check) => (
              <div
                key={check.name}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 8,
                  background: check.ok ? "rgba(106,161,57,0.06)" : "rgba(217,79,79,0.07)",
                  border: `1px solid ${check.ok ? "rgba(106,161,57,0.25)" : "rgba(217,79,79,0.3)"}`,
                  borderRadius: 8,
                  padding: "7px 10px",
                }}
              >
                <span style={{ fontSize: 12, lineHeight: 1 }}>{check.ok ? "🟢" : "🔴"}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#3d3060", whiteSpace: "nowrap" }}>
                  {check.label}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    color: check.ok ? "#6a6080" : "#d94f4f",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    flex: 1,
                  }}
                  title={check.detail}
                >
                  {check.detail}
                </span>
                <span style={{ fontSize: 10, color: "#a39ab8", whiteSpace: "nowrap" }}>
                  {check.latencyMs} ms
                </span>
              </div>
            ))}
            <div style={{ fontSize: 10, color: "#a39ab8", marginTop: 2 }}>
              Live API calls from the backend · {new Date(result.generatedAt).toLocaleTimeString()}
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
