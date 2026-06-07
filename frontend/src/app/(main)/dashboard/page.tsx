"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  ChevronRight,
  Clock,
  Database,
  FileText,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import {
  fetchReadinessReport,
  type ReadinessReport,
  useStillHereData,
} from "@/lib/stillhere-data";

export default function DashboardPage() {
  const { data, lastSyncError, syncStatus } = useStillHereData();
  const [report, setReport] = useState<ReadinessReport | null>(null);
  const [isReportLoading, setIsReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const hasEmergencyContact = data.contacts.some((contact) =>
    contact.roles.includes("emergency_contact"),
  );
  const hasAsset = data.assets.some((asset) => asset.title.trim());
  const hasRoutine = data.routines.some((routine) => routine.title.trim());
  const missingItems = [
    !hasEmergencyContact ? "emergency contact" : null,
    !hasAsset ? "asset details" : null,
    !data.settings.secretPassphrase.trim() ? "secret phrase" : null,
  ].filter(Boolean);
  const setupComplete = missingItems.length === 0;

  const loadReadinessReport = useCallback(async () => {
    setIsReportLoading(true);
    setReportError(null);

    try {
      const nextReport = await fetchReadinessReport();
      setReport(nextReport);
    } catch {
      setReportError("Agent report is waiting for the backend connection.");
    } finally {
      setIsReportLoading(false);
    }
  }, []);

  useEffect(() => {
    if (syncStatus === "loading" || syncStatus === "saving") {
      return;
    }

    const reportTimer = window.setTimeout(() => {
      void loadReadinessReport();
    }, 0);

    return () => {
      window.clearTimeout(reportTimer);
    };
  }, [loadReadinessReport, syncStatus]);

  return (
    <section className="w-full flex-1 pt-12 px-7 relative overflow-x-hidden" aria-label="StillHere Dashboard">
      <header className="flex items-center justify-center min-h-[42px] relative mb-8">
        <div className="flex items-center gap-2 text-[var(--ink)] font-serif text-3xl font-bold" aria-label="Dashboard">
          <span>Control Panel</span>
        </div>
      </header>

      <section className="space-y-6 pb-24">
        <div className={`${setupComplete ? "bg-emerald-50/80 border-emerald-100" : "bg-orange-50/80 border-orange-100"} border rounded-2xl p-5 shadow-sm relative overflow-hidden`}>
          <div className="flex items-start gap-4 relative z-10">
            <AlertCircle className={setupComplete ? "text-emerald-500" : "text-orange-500"} size={28} />
            <div className="flex-1">
              <h3 className={`font-bold text-lg ${setupComplete ? "text-emerald-900" : "text-orange-900"}`}>
                {setupComplete ? "Core Setup Ready" : "Incomplete Setup"}
              </h3>
              <p className={`text-sm mt-1 mb-4 leading-relaxed ${setupComplete ? "text-emerald-800" : "text-orange-800"}`}>
                {setupComplete
                  ? "Your agent has the minimum information needed for the MVP demo."
                  : `Please finish ${missingItems.join(", ")}.`}
              </p>
              <Link href="/profile" className="inline-block text-sm font-bold bg-white text-orange-600 px-5 py-2.5 rounded-full shadow-sm hover:shadow transition-shadow">
                Complete Now
              </Link>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-purple-100 bg-white/85 p-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-11 w-11 items-center justify-center rounded-full bg-purple-50 text-purple-500">
                <Sparkles size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase text-purple-400">
                  MongoDB Agent
                </p>
                <h3 className="font-serif text-xl font-bold text-[var(--ink)]">
                  Readiness Report
                </h3>
              </div>
            </div>
            <button
              aria-label="Refresh readiness report"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-purple-100 bg-white text-purple-500 shadow-sm"
              disabled={isReportLoading}
              onClick={loadReadinessReport}
              type="button"
            >
              <RefreshCw
                className={isReportLoading ? "animate-spin" : ""}
                size={18}
              />
            </button>
          </div>

          <div className="mt-5 border-y border-purple-50 py-4">
            {report ? (
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="font-serif text-3xl font-bold text-[var(--ink)]">
                    {report.completionScore}
                  </p>
                  <p className="text-[11px] font-bold text-[var(--muted)]">
                    Score
                  </p>
                </div>
                <div>
                  <p className="font-serif text-3xl font-bold text-[var(--ink)]">
                    {report.missingItems.length}
                  </p>
                  <p className="text-[11px] font-bold text-[var(--muted)]">
                    Missing
                  </p>
                </div>
                <div>
                  <p className="font-serif text-3xl font-bold text-[var(--ink)]">
                    {report.risks.length}
                  </p>
                  <p className="text-[11px] font-bold text-[var(--muted)]">
                    Risks
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm font-semibold text-[var(--muted)]">
                {isReportLoading
                  ? "Reading your saved profile and assets..."
                  : syncStatus === "loading" || syncStatus === "saving"
                    ? "Syncing profile data before the agent run..."
                    : reportError ?? "Run the agent report when ready."}
              </p>
            )}
          </div>

          {report ? (
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex gap-3">
                <Database className="mt-0.5 shrink-0 text-purple-400" size={18} />
                <p className="font-semibold text-[var(--muted)]">
                  {syncStatus === "synced"
                    ? "Profile data synced to MongoDB."
                    : "Profile data is using local fallback."}
                </p>
              </div>
              <div>
                <p className="mb-2 font-bold text-[var(--ink)]">Next actions</p>
                <ul className="space-y-1 text-[var(--muted)]">
                  {report.nextActions.slice(0, 3).map((action) => (
                    <li key={action}>{action}</li>
                  ))}
                </ul>
              </div>
              {report.risks.length > 0 ? (
                <p className="rounded-xl bg-purple-50/70 px-4 py-3 text-xs font-semibold leading-relaxed text-purple-700">
                  {report.risks[0]}
                </p>
              ) : null}
            </div>
          ) : null}

          {lastSyncError || reportError ? (
            <p className="mt-3 text-xs font-semibold text-orange-600">
              {lastSyncError ?? reportError}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-purple-100 bg-white/80 p-3 text-center shadow-sm">
            <p className="font-serif text-2xl font-bold text-[var(--ink)]">{data.contacts.length}</p>
            <p className="text-[11px] font-bold text-[var(--muted)]">People</p>
          </div>
          <div className="rounded-2xl border border-purple-100 bg-white/80 p-3 text-center shadow-sm">
            <p className="font-serif text-2xl font-bold text-[var(--ink)]">{data.assets.length}</p>
            <p className="text-[11px] font-bold text-[var(--muted)]">Assets</p>
          </div>
          <div className="rounded-2xl border border-purple-100 bg-white/80 p-3 text-center shadow-sm">
            <p className="font-serif text-2xl font-bold text-[var(--ink)]">{hasRoutine ? data.routines.length : 0}</p>
            <p className="text-[11px] font-bold text-[var(--muted)]">Routines</p>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="font-bold text-[var(--ink)] text-xl font-serif mb-2">Assets & Routines</h2>

          <Link href="/dashboard/assets" className="block bg-white/80 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between group">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-500 group-hover:scale-105 transition-transform">
                <Briefcase size={22} />
              </div>
              <div>
                <h4 className="font-bold text-[var(--ink)] text-lg">My Assets</h4>
                <p className="text-[var(--muted)] text-sm">
                  {data.assets.length} saved item{data.assets.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <ChevronRight className="text-[var(--muted)] opacity-50" />
          </Link>

          <Link href="/dashboard/routines" className="block bg-white/80 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm hover:shadow-md transition-shadow flex items-center justify-between group">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-green-50 flex items-center justify-center text-green-500 group-hover:scale-105 transition-transform">
                <Clock size={22} />
              </div>
              <div>
                <h4 className="font-bold text-[var(--ink)] text-lg">Social Routines</h4>
                <p className="text-[var(--muted)] text-sm">
                  {data.routines.length} editable automation{data.routines.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <ChevronRight className="text-[var(--muted)] opacity-50" />
          </Link>

          <div className="bg-white/50 backdrop-blur-md rounded-2xl border border-gray-200 p-5 shadow-sm flex items-center justify-between opacity-70">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
                <FileText size={22} />
              </div>
              <div>
                <h4 className="font-bold text-[var(--ink)] text-lg">Raw Journals</h4>
                <p className="text-[var(--muted)] text-sm">Fallback unstructured data</p>
              </div>
            </div>
            <span className="text-xs font-bold bg-gray-200 text-gray-600 px-2 py-1 rounded-md">Coming Soon</span>
          </div>
        </div>
      </section>
      <div className="checkin-florals" aria-hidden="true" />
    </section>
  );
}
