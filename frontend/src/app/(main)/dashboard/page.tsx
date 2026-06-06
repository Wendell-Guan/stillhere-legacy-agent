"use client";

import { AlertCircle, ChevronRight, Briefcase, Clock, FileText } from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  return (
    <section className="w-full flex-1 pt-12 px-7 relative overflow-x-hidden" aria-label="StillHere Dashboard">
      <header className="flex items-center justify-center min-h-[42px] relative mb-8">
        <div className="flex items-center gap-2 text-[var(--ink)] font-serif text-3xl font-bold" aria-label="Dashboard">
          <span>Control Panel</span>
        </div>
      </header>

      <section className="space-y-6 pb-24">
        {/* To-Do Alert Area */}
        <div className="bg-orange-50/80 border border-orange-100 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-start gap-4 relative z-10">
            <AlertCircle className="text-orange-500 flex-shrink-0" size={28} />
            <div className="flex-1">
              <h3 className="font-bold text-orange-900 text-lg">Incomplete Setup</h3>
              <p className="text-orange-800 text-sm mt-1 mb-4 leading-relaxed">
                Your agent is half-configured. Please finish emergency contacts and assets.
              </p>
              <Link href="/profile" className="inline-block text-sm font-bold bg-white text-orange-600 px-5 py-2.5 rounded-full shadow-sm hover:shadow transition-shadow">
                Complete Now
              </Link>
            </div>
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
                <p className="text-[var(--muted)] text-sm">Real Estate, Crypto, Banks</p>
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
                <p className="text-[var(--muted)] text-sm">Automated greetings & wishes</p>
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
