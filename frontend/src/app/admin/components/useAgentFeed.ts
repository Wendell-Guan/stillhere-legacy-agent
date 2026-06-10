"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/lib/stillhere-data";
import type { LivenessState, AgentFeedRow, AgentFeedResponse } from "./types";

const POLL_INTERVAL_MS = 2500;
const MAX_FEED_ROWS = 100;

export interface UseAgentFeedResult {
  livenessState: LivenessState | null;
  feed: AgentFeedRow[];
  visitedStates: Set<string>;
  rosterLastSeen: Record<string, string>;
  forcePoll: () => void;
  simulateDaysAgo: number;
  bumpSimulate: () => void;
  resetSimulate: () => void;
}

export function useAgentFeed(selectedUserId: string | null): UseAgentFeedResult {
  const [livenessState, setLivenessState] = useState<LivenessState | null>(null);
  const [feed, setFeed] = useState<AgentFeedRow[]>([]);
  const [visitedStates, setVisitedStates] = useState<Set<string>>(new Set());
  const [rosterLastSeen, setRosterLastSeen] = useState<Record<string, string>>({});
  const [simulateDaysAgo, setSimulateDaysAgo] = useState(1);

  // Refs to avoid stale closures in the interval callback
  const lastSeenAtRef = useRef<string | null>(null);
  const feedRef = useRef<AgentFeedRow[]>([]);
  const livenessRef = useRef<LivenessState | null>(null);

  // ── poll implementation ──────────────────────────────────────
  const poll = useCallback(async () => {
    const id = selectedUserId;
    if (!id) return;

    try {
      const params = lastSeenAtRef.current
        ? `?since=${encodeURIComponent(lastSeenAtRef.current)}`
        : "";
      const data = await apiRequest<AgentFeedResponse>(
        `/api/admin/users/${id}/agent-feed${params}`,
      );

      // Update liveness state
      if (data.livenessState) {
        setLivenessState(data.livenessState);
        livenessRef.current = data.livenessState;
        setVisitedStates(prev => {
          const next = new Set(prev);
          next.add(data.livenessState);
          return next;
        });
      }

      // Merge new rows (deduped by id, newest-first, capped)
      if (data.recentFeed && data.recentFeed.length > 0) {
        const existingIds = new Set(feedRef.current.map(r => r.id));
        const newRows = data.recentFeed.filter(r => !existingIds.has(r.id));

        if (newRows.length > 0) {
          const merged = [...newRows, ...feedRef.current]
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, MAX_FEED_ROWS);

          feedRef.current = merged;
          setFeed(merged);

          // Advance cursor to newest createdAt
          const newestAt = newRows.reduce((latest, r) =>
            r.createdAt > latest ? r.createdAt : latest,
          data.recentFeed[0].createdAt);
          lastSeenAtRef.current = newestAt;

          // Update roster last-seen timestamps
          setRosterLastSeen(prev => {
            const next = { ...prev };
            for (const row of newRows) {
              if (row.agentName && row.createdAt) {
                next[row.agentName] = row.createdAt;
              }
            }
            return next;
          });

          // Fold state transitions into visitedStates
          setVisitedStates(prev => {
            const next = new Set(prev);
            for (const row of newRows) {
              if (row.result) {
                const prevState = row.result.previousState as string | undefined;
                const nextState = row.result.nextState as string | undefined;
                if (prevState) next.add(prevState);
                if (nextState) next.add(nextState);
              }
            }
            if (data.livenessState) next.add(data.livenessState);
            return next;
          });
        }
      }
    } catch {
      // Poll failures are silent — the next interval will retry
    }
  }, [selectedUserId]);

  // Keep feedRef in sync with feed state
  useEffect(() => {
    feedRef.current = feed;
  }, [feed]);

  // ── setInterval polling ──────────────────────────────────────
  useEffect(() => {
    if (!selectedUserId) return;

    // Run initial poll immediately on user change
    void poll();

    const timer = setInterval(() => {
      void poll();
    }, POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [selectedUserId, poll]);

  // ── forcePoll: delayed poll to clear Gemini ADK async write lag (Pitfall 5) ──
  const forcePoll = useCallback(() => {
    // setTimeout delays the poll by ~1s so the backend Gemini ADK
    // state transition has time to land in audit_logs / liveness_state
    // before the map/feed read it. (Pitfall 5)
    const id = setTimeout(() => {
      void poll();
    }, 1000);
    return () => clearTimeout(id);
  }, [poll]);

  // ── Simulate counter controls ────────────────────────────────
  const bumpSimulate = useCallback(() => {
    setSimulateDaysAgo(n => n + 1);
  }, []);

  const resetSimulate = useCallback(() => {
    setSimulateDaysAgo(1);
  }, []);

  // ── Reset on user change (Pitfall 4) ─────────────────────────
  useEffect(() => {
    // When user changes, reset counter, feed, visited states, and cursor
    setSimulateDaysAgo(1);
    setFeed([]);
    feedRef.current = [];
    setVisitedStates(new Set());
    setRosterLastSeen({});
    setLivenessState(null);
    livenessRef.current = null;
    lastSeenAtRef.current = null;
  }, [selectedUserId]);

  return {
    livenessState,
    feed,
    visitedStates,
    rosterLastSeen,
    forcePoll,
    simulateDaysAgo,
    bumpSimulate,
    resetSimulate,
  };
}
