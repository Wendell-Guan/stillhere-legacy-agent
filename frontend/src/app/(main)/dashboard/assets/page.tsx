"use client";

import { ArrowLeft, Home, Building, CreditCard, Plus } from "lucide-react";
import Link from "next/link";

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

      {/* Asset List */}
      <div className="space-y-4">
        {/* Real Estate */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm relative overflow-hidden group cursor-pointer hover:shadow-md transition-shadow">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-400"></div>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Home size={16} className="text-blue-500" />
                <span className="text-xs font-bold text-blue-500 uppercase tracking-wider">Real Estate</span>
              </div>
              <h3 className="font-bold text-[var(--ink)] text-lg mb-1">Seattle Family Home</h3>
              <p className="text-[var(--muted)] text-sm">1234 Emerald St, Seattle, WA</p>
            </div>
            <span className="bg-emerald-50 text-emerald-600 text-xs font-bold px-2 py-1 rounded">Verified</span>
          </div>
        </div>

        {/* Bank Account */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm relative overflow-hidden group cursor-pointer hover:shadow-md transition-shadow">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-indigo-400"></div>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Building size={16} className="text-indigo-500" />
                <span className="text-xs font-bold text-indigo-500 uppercase tracking-wider">Bank Account</span>
              </div>
              <h3 className="font-bold text-[var(--ink)] text-lg mb-1">Chase Savings</h3>
              <p className="text-[var(--muted)] text-sm">Ending in •••• 4092</p>
            </div>
          </div>
        </div>

        {/* Crypto */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm relative overflow-hidden group cursor-pointer hover:shadow-md transition-shadow">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-orange-400"></div>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <CreditCard size={16} className="text-orange-500" />
                <span className="text-xs font-bold text-orange-500 uppercase tracking-wider">Crypto Wallet</span>
              </div>
              <h3 className="font-bold text-[var(--ink)] text-lg mb-1">Ledger Nano X</h3>
              <p className="text-[var(--muted)] text-sm">Seed phrase encrypted</p>
            </div>
            <span className="bg-orange-50 text-orange-600 text-xs font-bold px-2 py-1 rounded">Secured</span>
          </div>
        </div>
      </div>

      <Link href="/dashboard/assets/new" className="mt-8 w-full flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-purple-600 bg-purple-50 border border-purple-100 hover:bg-purple-100 transition-colors">
        <Plus size={20} />
        Add New Asset
      </Link>

    </section>
  );
}
