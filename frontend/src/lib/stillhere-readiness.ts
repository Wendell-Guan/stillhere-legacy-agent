"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReadinessReport, StillHereSyncStatus } from "./stillhere-data";
import { fetchReadinessReport, stillHereErrorMessage } from "./stillhere-data";

export type BackendReadinessStatus = "loading" | "ready" | "unavailable";

export type BackendReadinessState = {
  report: ReadinessReport | null;
  status: BackendReadinessStatus;
  isRefreshing: boolean;
  stale: boolean;
  errorMessage: string | null;
  refresh: () => Promise<void>;
};

type UseBackendReadinessOptions = {
  syncStatus?: StillHereSyncStatus;
  autoLoad?: boolean;
};

type ReadinessCache = {
  ownerKey: string;
  report: ReadinessReport;
};

let cachedReadiness: ReadinessCache | null = null;

function readinessOwnerKey() {
  if (typeof window === "undefined") {
    return "server";
  }

  return window.sessionStorage.getItem("firebase_uid") ?? "local";
}

function readCachedReadinessReport() {
  const ownerKey = readinessOwnerKey();
  return cachedReadiness?.ownerKey === ownerKey ? cachedReadiness.report : null;
}

function toErrorMessage(error: unknown) {
  const message = stillHereErrorMessage(error);
  return message === "Backend is unavailable"
    ? "Backend readiness is unavailable"
    : message;
}

export function useBackendReadiness({
  autoLoad = true,
  syncStatus,
}: UseBackendReadinessOptions = {}): BackendReadinessState {
  const initialReport = readCachedReadinessReport();
  const [report, setReport] = useState<ReadinessReport | null>(
    () => initialReport,
  );
  const [status, setStatus] = useState<BackendReadinessStatus>(
    initialReport ? "ready" : autoLoad ? "loading" : "unavailable",
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [stale, setStale] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const reportRef = useRef<ReadinessReport | null>(initialReport);
  const previousSyncStatusRef = useRef<StillHereSyncStatus | undefined>(syncStatus);

  const refresh = useCallback(async () => {
    const hasPreviousReport = Boolean(reportRef.current);

    if (!hasPreviousReport) {
      setStatus("loading");
    }

    setIsRefreshing(true);
    setErrorMessage(null);

    try {
      const nextReport = await fetchReadinessReport();
      cachedReadiness = {
        ownerKey: readinessOwnerKey(),
        report: nextReport,
      };
      reportRef.current = nextReport;
      setReport(nextReport);
      setStatus("ready");
      setStale(false);
    } catch (error) {
      const message = toErrorMessage(error);
      setErrorMessage(message);

      if (reportRef.current) {
        setReport(reportRef.current);
        setStatus("ready");
        setStale(true);
      } else {
        setStatus("unavailable");
        setStale(false);
      }
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!autoLoad) {
      return;
    }

    const handle = window.setTimeout(() => {
      void refresh();
    }, 0);

    return () => window.clearTimeout(handle);
  }, [autoLoad, refresh]);

  useEffect(() => {
    const previousSyncStatus = previousSyncStatusRef.current;
    previousSyncStatusRef.current = syncStatus;

    if (previousSyncStatus === "saving" && syncStatus === "synced") {
      const handle = window.setTimeout(() => {
        void refresh();
      }, 0);

      return () => window.clearTimeout(handle);
    }

    return undefined;
  }, [refresh, syncStatus]);

  return {
    report,
    status,
    isRefreshing,
    stale,
    errorMessage,
    refresh,
  };
}
