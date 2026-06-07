"use client";

import { AlertCircle, Briefcase, ChevronRight, Clock, FileText } from "lucide-react";
import Link from "next/link";
import { useStillHereData } from "@/lib/stillhere-data";

export default function DashboardPage() {
  const { data } = useStillHereData();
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
