"use client";

import { ArrowLeft, Plus, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function NewAssetPage() {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    await new Promise(r => setTimeout(r, 800));
    router.push('/dashboard/assets');
  };

  return (
    <section className="w-full flex-1 pt-8 px-6 pb-24 relative overflow-x-hidden bg-[#fbf2e7]" aria-label="Add Asset">
      <header className="flex items-center justify-between mb-8">
        <Link href="/dashboard/assets" className="w-10 h-10 flex items-center justify-center rounded-full bg-white/50 text-[var(--ink)] hover:bg-white transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <span className="font-serif font-bold text-xl text-[var(--ink)]">New Asset</span>
        <div className="w-10"></div>
      </header>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Asset Type</label>
              <select className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400">
                <option>Real Estate</option>
                <option>Bank Account</option>
                <option>Crypto Wallet</option>
                <option>Other</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Description / Name</label>
              <input type="text" placeholder="e.g. Chase Checking Account" className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400" required />
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Access Details</label>
              <textarea placeholder="e.g. Account ends in 4092. See my physical safe for password." rows={3} className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"></textarea>
            </div>
          </div>
        </div>

        <button 
          type="submit" 
          disabled={isSaving}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-white bg-gradient-to-r from-purple-500 to-purple-600 shadow-md hover:shadow-lg transition-all"
        >
          {isSaving ? "Saving..." : <><Check size={20} /> Save Asset</>}
        </button>
      </form>
    </section>
  );
}
