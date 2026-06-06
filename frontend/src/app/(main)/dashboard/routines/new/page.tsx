"use client";

import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function NewRoutinePage() {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    await new Promise(r => setTimeout(r, 800));
    router.push('/dashboard/routines');
  };

  return (
    <section className="w-full flex-1 pt-8 px-6 pb-24 relative overflow-x-hidden bg-[#fbf2e7]" aria-label="Add Routine">
      <header className="flex items-center justify-between mb-8">
        <Link href="/dashboard/routines" className="w-10 h-10 flex items-center justify-center rounded-full bg-white/50 text-[var(--ink)] hover:bg-white transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <span className="font-serif font-bold text-xl text-[var(--ink)]">New Routine</span>
        <div className="w-10"></div>
      </header>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Recipient</label>
              <input type="text" placeholder="e.g. Sarah (Sister)" className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400" required />
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Frequency</label>
              <select className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400">
                <option>One-time (Immediate upon escalation)</option>
                <option>Annually on a specific date</option>
                <option>Monthly</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Action / Message</label>
              <textarea placeholder="e.g. Send a WhatsApp voice note saying goodbye." rows={4} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400" required></textarea>
            </div>
          </div>
        </div>

        <button 
          type="submit" 
          disabled={isSaving}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-purple-500 to-purple-600 shadow-md hover:shadow-lg transition-all"
        >
          {isSaving ? "Saving..." : <><Check size={20} /> Schedule Routine</>}
        </button>
      </form>
    </section>
  );
}
