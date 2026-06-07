"use client";

import { ArrowLeft, Bell, ChevronRight, CreditCard, Globe } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/AuthContext";

export default function SettingsPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  };

  return (
    <section className="w-full flex-1 pt-8 px-6 pb-24 relative overflow-x-hidden bg-[#fbf2e7]" aria-label="Settings">
      <header className="flex items-center justify-between mb-8">
        <Link href="/profile" className="w-10 h-10 flex items-center justify-center rounded-full bg-white/50 text-[var(--ink)] hover:bg-white transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <span className="font-serif font-bold text-xl text-[var(--ink)]">Settings</span>
        <div className="w-10"></div>
      </header>

      <div className="space-y-4">
        {/* Language */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Globe className="text-[var(--muted)]" size={20} />
            <span className="font-bold text-[var(--ink)]">Language</span>
          </div>
          <select className="bg-gray-50 border border-gray-200 rounded-lg px-3 py-1 text-sm font-medium focus:outline-none">
            <option>English (US)</option>
            <option>中文</option>
            <option>Español</option>
          </select>
        </div>

        {/* Notifications */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Bell className="text-[var(--muted)]" size={20} />
            <div>
              <span className="font-bold text-[var(--ink)] block">Daily Reminders</span>
              <span className="text-xs text-[var(--muted)]">Push notifications for check-ins</span>
            </div>
          </div>
          <div className="w-12 h-6 bg-purple-500 rounded-full relative cursor-pointer shadow-inner">
            <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full shadow"></div>
          </div>
        </div>

        {/* Billing */}
        <Link
          className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm flex items-center justify-between transition hover:shadow-md"
          href="/profile/settings/usage"
        >
          <div className="flex items-center gap-3">
            <CreditCard className="text-[var(--muted)]" size={20} />
            <div>
              <span className="font-bold text-[var(--ink)] block">Billing & API Quota</span>
              <span className="text-xs text-[var(--muted)]">LLM token tracking and budget</span>
            </div>
          </div>
          <span className="flex items-center gap-2">
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded">36% used</span>
            <ChevronRight aria-hidden="true" className="text-[var(--muted)]" size={17} />
          </span>
        </Link>
      </div>

      <div className="mt-12 text-center">
        <button
          onClick={handleSignOut}
          disabled={signingOut}
          className="text-red-500 font-bold text-sm hover:underline disabled:opacity-60"
          type="button"
        >
          {signingOut ? "Signing out..." : "Sign Out"}
        </button>
      </div>
    </section>
  );
}
