"use client";

import { ArrowLeft, Briefcase, Plus } from "lucide-react";
import Link from "next/link";
import { assetSummaries, productDisclaimer } from "@/lib/stillhere-demo-data";

export default function AssetsPage() {
  return (
    <section className="w-full flex-1 pt-8 px-6 pb-24 relative overflow-x-hidden" aria-label="Assets">
      
      {/* Top Navigation */}
      <header className="flex items-center justify-between mb-8">
        <Link href="/dashboard" className="w-10 h-10 flex items-center justify-center rounded-full bg-white/50 text-[var(--ink)] hover:bg-white transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <span className="font-serif font-bold text-xl text-[var(--ink)]">My Assets</span>
        <div className="w-10"></div>
      </header>

      <div className="space-y-4">
        {assetSummaries.map((asset) => (
          <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm" key={asset.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex gap-3">
                <span className="mt-1 flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                  <Briefcase size={18} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-600">{asset.type}</p>
                  <h3 className="mt-1 font-bold text-[var(--ink)] text-lg">{asset.label}</h3>
                  <p className="mt-1 text-[var(--muted)] text-sm leading-5">{asset.detail}</p>
                </div>
              </div>
              <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">
                {asset.status}
              </span>
            </div>
          </div>
        ))}
      </div>

      <p className="mt-5 rounded-2xl border border-[#eadbb8] bg-[#fff8e8] p-4 text-sm leading-6 text-[#6d5520]">
        {productDisclaimer}
      </p>

      <Link href="/dashboard/assets/new" className="mt-8 w-full flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-purple-600 bg-purple-50 border border-purple-100 hover:bg-purple-100 transition-colors">
        <Plus size={20} />
        Add New Asset
      </Link>

    </section>
  );
}
