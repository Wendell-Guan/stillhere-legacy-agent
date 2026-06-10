"use client";

import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/stillhere-data";
import type { OperatorControlsProps, LivenessState } from "./types";
import { ALL_STATES, STATE_LABELS } from "./types";

/**
 * OperatorControls (D-09/D-10/D-11/D-13)
 * Four live drivers (incremental Simulate, Run Detection Now, Trigger
 * Verification, Manual override), inline-confirm reset/replay, and a real
 * budget tile — every driver force-polls the feed/map after it resolves.
 * Inline-styled to match the existing admin aesthetic (not AppButton, which
 * carries the owner-app mobile theme).
 */

type BudgetSnapshot = {
  hasData: boolean;
  monthlyBudgetUsd?: number;
  totalSpentUsd?: number;
  budgetUsedPct?: number;
  remainingUsd?: number;
  status?: string;
  updatedAt?: string;
};

const PANEL: React.CSSProperties = {
  background: "rgba(255,255,255,0.7)",
  border: "1px solid rgba(166,139,247,0.18)",
  borderRadius: 14,
  padding: "18px 20px",
};

const SECTION_LABEL: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  color: "#a39ab8",
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  marginBottom: 8,
};

function btnStyle(bg: string, disabled: boolean): React.CSSProperties {
  return {
    background: bg,
    color: "#fff",
    border: "none",
    borderRadius: 9,
    padding: "8px 14px",
    fontSize: 12,
    fontWeight: 700,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.55 : 1,
  };
}

const STATUS_COLOR: Record<string, string> = {
  ok: "#6aa139",
  healthy: "#6aa139",
  warning: "#e07a1a",
  critical: "#d94f4f",
};

export default function OperatorControls({
  userId,
  livenessState,
  simulateDaysAgo,
  budgetUserId,
  onAfterDriver,
  bumpSimulate,
  resetSimulate,
}: OperatorControlsProps) {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [overrideState, setOverrideState] = useState<LivenessState>(livenessState);
  const [overrideReason, setOverrideReason] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null); // which destructive action is awaiting confirm
  const [budget, setBudget] = useState<BudgetSnapshot | null>(null);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the override select in sync when the live state changes underneath.
  useEffect(() => {
    setOverrideState(livenessState);
  }, [livenessState]);

  // ── budget tile (D-13) — real data or honest empty state ──
  useEffect(() => {
    let cancelled = false;
    if (!budgetUserId) {
      setBudget(null);
      return;
    }
    void (async () => {
      try {
        const data = await apiRequest<BudgetSnapshot>(`/api/admin/users/${budgetUserId}/budget-snapshot`);
        if (!cancelled) setBudget(data);
      } catch {
        if (!cancelled) setBudget({ hasData: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [budgetUserId]);

  const disabled = !userId || pending !== null;

  const runDriver = async (key: string, fn: () => Promise<unknown>, afterReset = false) => {
    if (!userId) return;
    setPending(key);
    setError(null);
    try {
      await fn();
      if (afterReset) resetSimulate();
      onAfterDriver(); // force-poll (delayed ~1s in the hook, Pitfall 5)
    } catch (e: unknown) {
      setError(`${key}: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setPending(null);
    }
  };

  const handleSimulate = () =>
    runDriver("simulate", async () => {
      await apiRequest(`/api/admin/users/${userId}/simulate-missed`, {
        method: "POST",
        body: JSON.stringify({ daysAgo: simulateDaysAgo }),
      });
      bumpSimulate(); // D-10: next press steps one more day
    });

  const handleDetect = () =>
    runDriver("detect", () => apiRequest(`/api/admin/users/${userId}/detect-now`, { method: "POST" }));

  const handleEscalate = () =>
    runDriver("escalate", () => apiRequest(`/api/admin/users/${userId}/escalate-now`, { method: "POST" }));

  // One-click legacy release: sets CONFIRMED_UNAVAILABLE, which fires the
  // unlock verification calls (wishes + voice notes) and legacy emails.
  // The backend only fires on a state *transition*, so it's disabled once
  // the user is already in CONFIRMED_UNAVAILABLE.
  const alreadyReleased = livenessState === "CONFIRMED_UNAVAILABLE";
  const handleLegacyRelease = () =>
    runDriver("legacy", () =>
      apiRequest(`/api/admin/users/${userId}/liveness`, {
        method: "POST",
        body: JSON.stringify({
          state: "CONFIRMED_UNAVAILABLE",
          reason: "Operator: trigger legacy release (unlock calls + emails)",
        }),
      }),
    );

  const handleOverride = () =>
    runDriver("override", () =>
      apiRequest(`/api/admin/users/${userId}/liveness`, {
        method: "POST",
        body: JSON.stringify({ state: overrideState, reason: overrideReason }),
      }),
    );

  // Two-step inline confirm (NOT a browser confirm() that can be dismissed mid-demo)
  const armConfirm = (key: string) => {
    setConfirm(key);
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
    confirmTimer.current = setTimeout(() => setConfirm(null), 4000);
  };

  const handlePurge = () =>
    runDriver("purge", () => apiRequest(`/api/admin/users/${userId}/data`, { method: "DELETE" }), true).then(() =>
      setConfirm(null),
    );

  const handleResetReminders = () =>
    runDriver("reminders", () => apiRequest(`/api/admin/users/${userId}/reminder-logs`, { method: "DELETE" }), true).then(
      () => setConfirm(null),
    );

  return (
    <div style={PANEL}>
      <div
        style={{
          fontSize: 13,
          fontWeight: 700,
          color: "#5a5070",
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          marginBottom: 12,
        }}
      >
        Operator Controls
      </div>

      {error && (
        <div
          style={{
            background: "#fff0f0",
            border: "1px solid #f5c6c6",
            borderRadius: 8,
            padding: "6px 10px",
            color: "#d94f4f",
            fontSize: 11,
            marginBottom: 10,
          }}
        >
          {error}
        </div>
      )}

      {livenessState === "VERIFYING" && (
        <div
          style={{
            background: "rgba(166,139,247,0.10)",
            border: "1px solid rgba(166,139,247,0.3)",
            borderRadius: 8,
            padding: "8px 10px",
            color: "#6a5a9a",
            fontSize: 11,
            lineHeight: 1.45,
            marginBottom: 12,
          }}
        >
          <b>VERIFYING</b> — automatic detection pauses here (human-gated). “Trigger
          Verification” places a real call to a <code>death_verifier</code> contact
          (needs a phone + <code>PUBLIC_BASE_URL</code>). To advance manually, use
          Manual Override → <b>CONFIRMED_UNAVAILABLE</b>, which fires the legacy
          EmailDelivery + unlock agents.
        </div>
      )}

      {/* ── Drivers (D-09) ── */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        <button onClick={handleSimulate} disabled={disabled} style={btnStyle("#8751b5", disabled)}>
          {pending === "simulate" ? "Simulating…" : `Trigger Missed Check-in (Day ${simulateDaysAgo})`}
        </button>
        <button onClick={handleDetect} disabled={disabled} style={btnStyle("#2d7bbf", disabled)}>
          {pending === "detect" ? "Detecting…" : "Run Detection Now"}
        </button>
        <button onClick={handleEscalate} disabled={disabled} style={btnStyle("#b54e9e", disabled)}>
          {pending === "escalate" ? "Escalating…" : "Trigger Verification"}
        </button>
        <button
          onClick={handleLegacyRelease}
          disabled={disabled || alreadyReleased}
          style={btnStyle("#3d3060", disabled || alreadyReleased)}
          title={
            alreadyReleased
              ? "Already in CONFIRMED_UNAVAILABLE — reset state first to re-fire"
              : "Sets CONFIRMED_UNAVAILABLE: places unlock calls (wishes + voice notes) and sends legacy emails"
          }
        >
          {pending === "legacy"
            ? "Releasing…"
            : alreadyReleased
              ? "🕊 Legacy Released"
              : "🕊 Trigger Legacy Calls"}
        </button>
      </div>

      {/* ── Manual override (D-09) ── */}
      <div style={{ marginBottom: 16 }}>
        <div style={SECTION_LABEL}>Manual Override</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <select
            value={overrideState}
            onChange={e => setOverrideState(e.target.value as LivenessState)}
            disabled={disabled}
            style={{
              border: "1px solid rgba(166,139,247,0.3)",
              borderRadius: 8,
              padding: "6px 10px",
              fontSize: 12,
              background: "white",
              color: "#3d3060",
              flex: 1,
              minWidth: 200,
            }}
          >
            {ALL_STATES.map(s => (
              <option key={s} value={s}>
                {s} — {STATE_LABELS[s]}
              </option>
            ))}
          </select>
          <input
            placeholder="Reason (optional)"
            value={overrideReason}
            onChange={e => setOverrideReason(e.target.value)}
            disabled={disabled}
            style={{
              border: "1px solid rgba(166,139,247,0.3)",
              borderRadius: 8,
              padding: "6px 10px",
              fontSize: 12,
              background: "white",
              color: "#3d3060",
              flex: 1,
              minWidth: 130,
            }}
          />
          <button onClick={handleOverride} disabled={disabled} style={btnStyle("#a68bf7", disabled)}>
            {pending === "override" ? "Applying…" : "Set State"}
          </button>
        </div>
      </div>

      {/* ── Reset / replay (D-09) — two-step inline confirm ── */}
      <div style={{ marginBottom: 16 }}>
        <div style={SECTION_LABEL}>Reset / Replay</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {confirm === "purge" ? (
            <button onClick={handlePurge} disabled={disabled} style={btnStyle("#d94f4f", disabled)}>
              {pending === "purge" ? "Purging…" : "Confirm — Purge Demo Data?"}
            </button>
          ) : (
            <button
              onClick={() => armConfirm("purge")}
              disabled={disabled}
              style={{
                background: "transparent",
                color: "#d94f4f",
                border: "1px solid #d94f4f55",
                borderRadius: 9,
                padding: "8px 14px",
                fontSize: 12,
                fontWeight: 700,
                cursor: disabled ? "not-allowed" : "pointer",
                opacity: disabled ? 0.55 : 1,
              }}
            >
              ⚠ Purge Demo Data
            </button>
          )}

          {confirm === "reminders" ? (
            <button onClick={handleResetReminders} disabled={disabled} style={btnStyle("#e07a1a", disabled)}>
              {pending === "reminders" ? "Resetting…" : "Confirm — Reset Cooldown?"}
            </button>
          ) : (
            <button
              onClick={() => armConfirm("reminders")}
              disabled={disabled}
              style={{
                background: "transparent",
                color: "#e07a1a",
                border: "1px solid #e07a1a55",
                borderRadius: 9,
                padding: "8px 14px",
                fontSize: 12,
                fontWeight: 700,
                cursor: disabled ? "not-allowed" : "pointer",
                opacity: disabled ? 0.55 : 1,
              }}
            >
              Reset Reminder Cooldown
            </button>
          )}
        </div>
      </div>

      {/* ── Real budget tile (D-13) — no fabricated health gauges ── */}
      <div>
        <div style={SECTION_LABEL}>Budget Monitor (real)</div>
        {!budget ? (
          <div style={{ fontSize: 11, color: "#a39ab8" }}>Loading…</div>
        ) : !budget.hasData ? (
          <div
            style={{
              fontSize: 11,
              color: "#a39ab8",
              background: "rgba(0,0,0,0.03)",
              borderRadius: 8,
              padding: "10px 12px",
            }}
          >
            No budget data yet — the budget agent has not recorded a snapshot for this user.
          </div>
        ) : (
          <div style={{ background: "rgba(0,0,0,0.03)", borderRadius: 8, padding: "10px 12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#5a5070", marginBottom: 6 }}>
              <span>
                ${(budget.totalSpentUsd ?? 0).toFixed(2)} spent
                {budget.monthlyBudgetUsd != null && ` / $${budget.monthlyBudgetUsd.toFixed(2)}`}
              </span>
              <span style={{ fontWeight: 700, color: STATUS_COLOR[budget.status ?? ""] ?? "#6a6080" }}>
                {budget.status ?? "—"}
              </span>
            </div>
            {budget.budgetUsedPct != null && (
              <div style={{ height: 8, background: "rgba(0,0,0,0.06)", borderRadius: 999, overflow: "hidden" }}>
                <div
                  style={{
                    width: `${Math.min(100, Math.max(0, budget.budgetUsedPct))}%`,
                    height: "100%",
                    background: STATUS_COLOR[budget.status ?? ""] ?? "#8751b5",
                    transition: "width 0.4s",
                  }}
                />
              </div>
            )}
            {budget.remainingUsd != null && (
              <div style={{ fontSize: 10, color: "#a39ab8", marginTop: 5 }}>
                ${budget.remainingUsd.toFixed(2)} remaining
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
