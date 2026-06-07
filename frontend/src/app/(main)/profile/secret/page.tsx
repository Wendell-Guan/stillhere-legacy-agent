"use client";

import { ArrowLeft, KeyRound } from "lucide-react";
import Link from "next/link";
import { useStillHereData } from "@/lib/stillhere-data";

export default function SecretPage() {
  const { data, updateSettings } = useStillHereData();

  return (
    <section className="w-full flex-1 pt-8 px-6 pb-24 relative overflow-x-hidden bg-[#fbf2e7]" aria-label="Secret Key">
      <header className="flex items-center justify-between mb-8">
        <Link href="/profile" className="w-10 h-10 flex items-center justify-center rounded-full bg-white/50 text-[var(--ink)] hover:bg-white transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <span className="font-serif font-bold text-xl text-[var(--ink)]">Open Sesame</span>
        <div className="w-10"></div>
      </header>

      <div className="flex flex-col items-center justify-center text-center mt-12 mb-8">
        <div className="w-20 h-20 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 mb-6 shadow-inner">
          <KeyRound size={40} />
        </div>
        <h2 className="text-2xl font-serif font-bold text-[var(--ink)] mb-3">Verification Phrase</h2>
        <p className="text-[var(--muted)] text-sm px-4 leading-relaxed">
          Set a secret phrase. Your agent will require emergency contacts to say this phrase before revealing sensitive legacy information or voice notes.
        </p>
      </div>

      <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm mb-6">
        <label className="block text-sm font-bold text-[var(--ink)] mb-2">Secret Passphrase</label>
        <input 
          type="text" 
          onChange={(event) =>
            updateSettings({ secretPassphrase: event.target.value })
          }
          value={data.settings.secretPassphrase}
          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400 font-mono" 
        />
      </div>

      <button className="w-full py-4 rounded-xl font-bold text-white bg-[var(--ink)] shadow-md hover:bg-black transition-colors">
        Update Phrase
      </button>
    </section>
  );
}
