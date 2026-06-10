"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/stillhere-data";
import {
  type LivenessState,
  ALL_STATES,
  STATE_LABELS,
  STATE_COLOR,
  MOOD_COLOR,
  type AdminUserRow,
  type AdminUserDetail,
  type AdminStats,
} from "./components/types";
import { useAgentFeed } from "./components/useAgentFeed";
import StateMachineMap from "./components/StateMachineMap";
import LiveLogFeed from "./components/LiveLogFeed";
import OperatorControls from "./components/OperatorControls";
import SystemDiagnostics from "./components/SystemDiagnostics";

const card: React.CSSProperties = {
  background: "rgba(255,255,255,0.7)",
  border: "1px solid rgba(166,139,247,0.18)",
  borderRadius: 14, padding: "18px 22px", flex: 1, minWidth: 120,
};

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div style={card}>
      <div style={{ fontSize: 28, fontWeight: 700, color: "#3d3060" }}>{value}</div>
      <div style={{ fontSize: 12, color: "#8a7fa8", marginTop: 2 }}>{label}</div>
    </div>
  );
}

function StateBadge({ state }: { state: LivenessState }) {
  return (
    <span style={{
      background: STATE_COLOR[state] + "22", color: STATE_COLOR[state],
      border: `1px solid ${STATE_COLOR[state]}44`, borderRadius: 999,
      padding: "2px 10px", fontSize: 11, fontWeight: 700,
      letterSpacing: "0.03em", whiteSpace: "nowrap",
    }}>{state}</span>
  );
}

function DataPill({ label, value }: { label: string; value: number }) {
  return (
    <span style={{
      background: value > 0 ? "rgba(166,139,247,0.12)" : "rgba(0,0,0,0.04)",
      color: value > 0 ? "#7c5cbf" : "#b0a8c0",
      border: `1px solid ${value > 0 ? "rgba(166,139,247,0.25)" : "rgba(0,0,0,0.08)"}`,
      borderRadius: 8, padding: "3px 9px", fontSize: 11, fontWeight: 600,
    }}>
      {value} {label}
    </span>
  );
}

function UserRow({
  user, onStateChange, onReset,
}: {
  user: AdminUserRow;
  onStateChange: (userId: string, state: LivenessState, reason: string) => Promise<void>;
  onReset: (userId: string) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [selectedState, setSelectedState] = useState<LivenessState>(user.livenessState);
  const [reason, setReason] = useState("");
  const [applying, setApplying] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [currentState, setCurrentState] = useState<LivenessState>(user.livenessState);

  const toggle = async () => {
    setExpanded(v => !v);
    if (!detail && !loadingDetail) {
      setLoadingDetail(true);
      try {
        const d = await apiRequest<AdminUserDetail>(`/api/admin/users/${user.userId}`);
        setDetail(d);
        setCurrentState(d.livenessState as LivenessState);
        setSelectedState(d.livenessState as LivenessState);
      } catch { /* ignore */ }
      finally { setLoadingDetail(false); }
    }
  };

  const apply = async () => {
    setApplying(true);
    try {
      await onStateChange(user.userId, selectedState, reason);
      setCurrentState(selectedState);
      setReason("");
      if (detail) setDetail({ ...detail, livenessState: selectedState });
    } finally { setApplying(false); }
  };

  const reset = async () => {
    if (!confirm(`Reset all data for ${user.email || user.userId}? This cannot be undone.`)) return;
    setResetting(true);
    try { await onReset(user.userId); } finally { setResetting(false); }
  };

  const lastCI = user.lastCheckInAt
    ? new Date(user.lastCheckInAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";

  return (
    <div style={{ background: "rgba(255,255,255,0.65)", border: "1px solid rgba(166,139,247,0.15)", borderRadius: 14, marginBottom: 10, overflow: "hidden" }}>
      {/* Row header */}
      <div onClick={toggle} style={{ padding: "14px 18px", cursor: "pointer", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 160 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: "#3d3060" }}>
            {user.displayName || user.email || user.userId.slice(0, 12) + "…"}
          </div>
          <div style={{ fontSize: 11, color: "#a39ab8", marginTop: 1 }}>
            {user.email} · {user.userId.slice(0, 10)}…
          </div>
        </div>
        <StateBadge state={currentState} />
        <div style={{ fontSize: 11, color: "#8a7fa8", textAlign: "right" }}>
          <div>{user.checkInCount} check-ins</div>
          <div>Last: {lastCI}</div>
        </div>
        <span style={{ color: "#a39ab8", fontSize: 14 }}>{expanded ? "▲" : "▼"}</span>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div style={{ borderTop: "1px solid rgba(166,139,247,0.1)", padding: "16px 18px" }}>
          {loadingDetail && <div style={{ color: "#a39ab8", fontSize: 13 }}>Loading…</div>}

          {detail && (
            <>
              {/* Profile data pills */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
                <DataPill label="contacts" value={detail.contactCount} />
                <DataPill label="assets" value={detail.assetCount} />
                <DataPill label="bills" value={detail.billCount} />
                <DataPill label="accounts" value={detail.digitalAccountCount} />
                <DataPill label="wishes" value={detail.wishCount} />
                <DataPill label="routines" value={detail.routineCount} />
                <DataPill label="journal" value={detail.journalCount} />
              </div>

              {/* Profile settings */}
              {Object.keys(detail.profileSettings).length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#a39ab8", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>Profile Settings</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {Object.entries(detail.profileSettings).map(([k, v]) => (
                      <span key={k} style={{ fontSize: 11, background: "rgba(0,0,0,0.04)", borderRadius: 6, padding: "2px 8px", color: "#5a5070" }}>
                        <span style={{ fontWeight: 700 }}>{k}</span>: {String(v)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent check-ins */}
              {detail.recentCheckIns.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#a39ab8", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>Recent Check-ins</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {detail.recentCheckIns.map(ci => (
                      <div key={ci.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: MOOD_COLOR[ci.mood] || "#ccc", flexShrink: 0 }} />
                        <span style={{ fontWeight: 600, color: "#5a5070", minWidth: 60 }}>{ci.mood}</span>
                        <span style={{ color: "#8a7fa8", flex: 1 }}>{ci.note || "—"}</span>
                        <span style={{ color: "#b0a8c0", whiteSpace: "nowrap" }}>
                          {new Date(ci.checkedInAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent audit logs */}
              {detail.recentAuditLogs.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#a39ab8", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>Audit Logs (last 5)</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {detail.recentAuditLogs.map((a, i) => (
                      <div key={i} style={{ fontSize: 11, color: "#6a6080", background: "rgba(0,0,0,0.03)", borderRadius: 6, padding: "4px 8px" }}>
                        <span style={{ fontWeight: 700, color: "#8a7fa8" }}>{a.eventType}</span>
                        {" · "}
                        <span>{a.summary}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Google Activity Signals */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#a39ab8", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  Google Activity Signals
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {(["calendar","fit","gmail","drive","photos"] as const).map(src => {
                    const signal = detail.googleSignals?.find(s => s.source === src);
                    const labels: Record<string, string> = { calendar: "Google Calendar", fit: "Google Fit", gmail: "Gmail", drive: "Google Drive", photos: "Google Photos" };
                    return (
                      <div key={src} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, background: "rgba(0,0,0,0.03)", borderRadius: 6, padding: "5px 8px" }}>
                        <span style={{ width: 7, height: 7, borderRadius: "50%", background: signal ? "#6aa139" : "#c8c0d8", flexShrink: 0, display: "inline-block" }} />
                        <span style={{ fontWeight: 700, color: "#6a6080", minWidth: 100 }}>{labels[src]}</span>
                        <span style={{ color: "#a39ab8", flex: 1 }}>{signal ? signal.summary : "Not synced"}</span>
                        {signal?.syncedAt && (
                          <span style={{ color: "#c0b8d0", fontSize: 10, flexShrink: 0 }}>
                            {new Date(signal.syncedAt).toLocaleString("en-US", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* State override */}
          <div style={{ borderTop: "1px solid rgba(166,139,247,0.08)", paddingTop: 14, marginTop: 4 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#a39ab8", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.06em" }}>
              Override State
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
              <select
                value={selectedState}
                onChange={e => setSelectedState(e.target.value as LivenessState)}
                style={{ border: "1px solid rgba(166,139,247,0.3)", borderRadius: 8, padding: "6px 10px", fontSize: 12, background: "white", color: "#3d3060", flex: 1, minWidth: 220 }}
              >
                {ALL_STATES.map(s => (
                  <option key={s} value={s}>{s} — {STATE_LABELS[s]}</option>
                ))}
              </select>
              <input
                placeholder="Reason (optional)"
                value={reason}
                onChange={e => setReason(e.target.value)}
                style={{ border: "1px solid rgba(166,139,247,0.3)", borderRadius: 8, padding: "6px 10px", fontSize: 12, flex: 1, minWidth: 140, background: "white", color: "#3d3060" }}
              />
              <button
                disabled={applying}
                onClick={apply}
                style={{ background: "#a68bf7", color: "white", border: "none", borderRadius: 8, padding: "7px 18px", fontWeight: 700, fontSize: 12, cursor: applying ? "not-allowed" : "pointer", opacity: applying ? 0.6 : 1 }}
              >
                {applying ? "Applying…" : "Set State"}
              </button>
            </div>
            <button
              disabled={resetting}
              onClick={reset}
              style={{ background: "transparent", color: "#d94f4f", border: "1px solid #d94f4f44", borderRadius: 8, padding: "5px 14px", fontWeight: 700, fontSize: 11, cursor: resetting ? "not-allowed" : "pointer", opacity: resetting ? 0.6 : 1 }}
            >
              {resetting ? "Resetting…" : "⚠ Reset all user data"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const [statsRes, usersRes] = await Promise.all([
        apiRequest<AdminStats>("/api/admin/stats"),
        apiRequest<{ users: AdminUserRow[]; total: number }>("/api/admin/users"),
      ]);
      setStats(statsRes); setUsers(usersRes.users);
      // Default-select first user if none selected yet
      if (!selectedUserId && usersRes.users.length > 0) {
        setSelectedUserId(usersRes.users[0].userId);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);

  // ── Spotlight hook ──────────────────────────────────────────
  const {
    livenessState,
    feed,
    visitedStates,
    rosterLastSeen,
    forcePoll,
    simulateDaysAgo,
    bumpSimulate,
    resetSimulate,
  } = useAgentFeed(selectedUserId);

  // ── Handlers preserved from original admin page ─────────────
  const handleStateChange = async (userId: string, state: LivenessState, reason: string) => {
    await apiRequest(`/api/admin/users/${userId}/liveness`, { method: "POST", body: JSON.stringify({ state, reason }) });
    setUsers(prev => prev.map(u => u.userId === userId ? { ...u, livenessState: state } : u));
  };

  const handleReset = async (userId: string) => {
    await apiRequest(`/api/admin/users/${userId}/data`, { method: "DELETE" });
    resetSimulate();
    await load();
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const res = await apiRequest<{ ok: boolean; userId: string; checkInFrequencyDays: number }>(
        "/api/admin/seed-demo",
        { method: "POST" },
      );
      // Reload users and select the newly created demo user
      const usersRes = await apiRequest<{ users: AdminUserRow[]; total: number }>("/api/admin/users");
      setUsers(usersRes.users);
      setSelectedUserId(res.userId);
    } catch {
      // ignore seed failures
    } finally { setSeeding(false); }
  };

  const selectedUser = users.find(u => u.userId === selectedUserId) ?? null;

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(160deg,#f8f4ff 0%,#fef6fb 50%,#f0f7ff 100%)", padding: "0 0 40px", fontFamily: "system-ui,-apple-system,sans-serif" }}>
      {/* Header */}
      <div style={{ background: "rgba(255,255,255,0.85)", backdropFilter: "blur(12px)", borderBottom: "1px solid rgba(166,139,247,0.15)", padding: "16px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 10 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#3d3060" }}>StillHere Admin</h1>
          <p style={{ margin: 0, fontSize: 12, color: "#a39ab8" }}>User management · State control · Database</p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            onClick={handleSeedDemo}
            disabled={seeding}
            style={{
              background: "#6aa139", color: "#fff", border: "none", borderRadius: 10,
              padding: "7px 16px", fontSize: 12, fontWeight: 700,
              cursor: seeding ? "not-allowed" : "pointer", opacity: seeding ? 0.6 : 1,
            }}
          >
            {seeding ? "Seeding…" : "Seed demo user"}
          </button>
          <button onClick={load} style={{ background: "rgba(166,139,247,0.12)", border: "1px solid rgba(166,139,247,0.25)", borderRadius: 10, padding: "7px 16px", fontSize: 12, fontWeight: 700, color: "#7c5cbf", cursor: "pointer" }}>
            Refresh
          </button>
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 16px" }}>
        {error && (
          <div style={{ background: "#fff0f0", border: "1px solid #f5c6c6", borderRadius: 12, padding: 16, color: "#d94f4f", fontSize: 13, marginBottom: 20 }}>
            {error}
          </div>
        )}

        {/* Stats */}
        {stats && (
          <div style={{ display: "flex", gap: 12, marginBottom: 28, flexWrap: "wrap" }}>
            <StatCard label="Registered Users" value={stats.totalUsers} />
            <StatCard label="Check-ins" value={stats.totalCheckIns} />
            <StatCard label="Journal Entries" value={stats.totalJournalEntries} />
            <StatCard label="Audit Logs" value={stats.totalAuditLogs} />
          </div>
        )}

        {/* ── User Picker Bar ─────────────────────────────────── */}
        <div style={{
          display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap",
          marginBottom: 24, padding: "10px 16px",
          background: "rgba(255,255,255,0.6)", border: "1px solid rgba(166,139,247,0.15)", borderRadius: 12,
        }}>
          <label style={{ fontSize: 13, fontWeight: 700, color: "#5a5070", whiteSpace: "nowrap" }}>
            Spotlight User:
          </label>
          {loading ? (
            <span style={{ fontSize: 13, color: "#a39ab8" }}>Loading users…</span>
          ) : users.length === 0 ? (
            <span style={{ fontSize: 13, color: "#a39ab8" }}>No users — seed a demo user first</span>
          ) : (
            <select
              value={selectedUserId ?? ""}
              onChange={e => setSelectedUserId(e.target.value || null)}
              style={{
                border: "1px solid rgba(166,139,247,0.3)", borderRadius: 8,
                padding: "6px 10px", fontSize: 12, background: "white", color: "#3d3060",
                flex: 1, minWidth: 200, maxWidth: 360,
              }}
            >
              {users.map(u => (
                <option key={u.userId} value={u.userId}>
                  {u.displayName || u.email || u.userId.slice(0, 12) + "…"}
                  {" — "}
                  {u.livenessState}
                </option>
              ))}
            </select>
          )}
          {selectedUser && (
            <span style={{ fontSize: 11, color: "#8a7fa8", whiteSpace: "nowrap" }}>
              {selectedUser.checkInCount} check-ins · Last:{" "}
              {selectedUser.lastCheckInAt
                ? new Date(selectedUser.lastCheckInAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                : "—"}
            </span>
          )}
        </div>

        {/* ── Spotlight Two-Column Layout ─────────────────────── */}
        <div style={{ display: "flex", gap: 16, marginBottom: 32, flexWrap: "wrap", alignItems: "flex-start" }}>
          {/* LEFT panel ~55% — flex-basis:0 so the 16px gap doesn't push the
              percentage sum past 100% and force an unwanted wrap. Grow ratio
              1.25:1 yields the ~55/45 split; wrap is driven by minWidth only. */}
          <div style={{ flex: "1.25 1 0", minWidth: 320 }}>
            <StateMachineMap livenessState={livenessState ?? "ACTIVE"} visitedStates={visitedStates} />
          </div>
          {/* RIGHT panel ~45% */}
          <div style={{ flex: "1 1 0", minWidth: 300, display: "flex", flexDirection: "column", gap: 16 }}>
            <OperatorControls
              userId={selectedUserId ?? ""}
              livenessState={livenessState ?? "ACTIVE"}
              simulateDaysAgo={simulateDaysAgo}
              budgetUserId={selectedUserId ?? ""}
              onAfterDriver={forcePoll}
              bumpSimulate={bumpSimulate}
              resetSimulate={resetSimulate}
            />
            <SystemDiagnostics />
            <LiveLogFeed feed={feed} rosterLastSeen={rosterLastSeen} />
          </div>
        </div>

        {/* ── Legacy User List (preserved override/reset) ─────── */}
        <details style={{ marginBottom: 24 }}>
          <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 700, color: "#7c5cbf", userSelect: "none" }}>
            All Users ({users.length}) — expand for override/reset controls
          </summary>
          <div style={{ marginTop: 12 }}>
            {users.map(u => (
              <UserRow key={u.userId} user={u} onStateChange={handleStateChange} onReset={handleReset} />
            ))}
          </div>
        </details>

        {/* State legend */}
        <details style={{ marginBottom: 24 }}>
          <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 700, color: "#7c5cbf", userSelect: "none" }}>
            State Reference ({ALL_STATES.length} states)
          </summary>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
            {ALL_STATES.map(s => (
              <div key={s} style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12 }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: STATE_COLOR[s], flexShrink: 0, marginTop: 2 }} />
                <span style={{ fontWeight: 700, color: "#3d3060", minWidth: 200 }}>{s}</span>
                <span style={{ color: "#8a7fa8" }}>{STATE_LABELS[s]}</span>
              </div>
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
