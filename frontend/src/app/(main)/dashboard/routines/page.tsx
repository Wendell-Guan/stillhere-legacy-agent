"use client";

import { ArrowLeft, Plus, PhoneCall, Mail, MessageSquare } from "lucide-react";
import Link from "next/link";

export default function RoutinesPage() {
  return (
    <section className="w-full flex-1 pt-8 px-6 pb-24 relative overflow-x-hidden" aria-label="Routines">
      
      {/* Top Navigation */}
      <header className="flex items-center justify-between mb-8">
        <Link href="/dashboard" className="w-10 h-10 flex items-center justify-center rounded-full bg-white/50 text-[var(--ink)] hover:bg-white transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <span className="font-serif font-bold text-xl text-[var(--ink)]">Social Routines</span>
        <div className="w-10"></div>
      </header>

      <p className="text-[var(--muted)] text-sm mb-6 leading-relaxed">
        These automations will only trigger after your designated emergency contacts verify your passing.
      </p>

      {/* Routine List */}
      <div className="space-y-4">
        
        {/* Routine 1 */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm group cursor-pointer hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-3">
            <div className="bg-emerald-50 text-emerald-600 text-xs font-bold px-2.5 py-1 rounded-md">
              Annually (Aug 13)
            </div>
            <button className="text-[var(--muted)] text-sm hover:text-purple-600 font-medium">Edit</button>
          </div>
          <h3 className="font-bold text-[var(--ink)] text-lg mb-1">David&apos;s Birthday Wish</h3>
          <p className="text-[var(--muted)] text-sm mb-4">Recipient: David (Son)</p>
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--ink)] bg-gray-50 px-3 py-2 rounded-lg">
            <PhoneCall size={16} className="text-purple-500" />
            Voice Call: &quot;I&apos;m proud of you...&quot;
          </div>
        </div>

        {/* Routine 2 */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm group cursor-pointer hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-3">
            <div className="bg-blue-50 text-blue-600 text-xs font-bold px-2.5 py-1 rounded-md">
              One-time (Immediate)
            </div>
            <button className="text-[var(--muted)] text-sm hover:text-purple-600 font-medium">Edit</button>
          </div>
          <h3 className="font-bold text-[var(--ink)] text-lg mb-1">Final Goodbye</h3>
          <p className="text-[var(--muted)] text-sm mb-4">Recipient: Sarah (Sister)</p>
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--ink)] bg-gray-50 px-3 py-2 rounded-lg">
            <MessageSquare size={16} className="text-purple-500" />
            WhatsApp: Voice note attached
          </div>
        </div>

      </div>

      <Link href="/dashboard/routines/new" className="mt-8 w-full flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-purple-600 bg-purple-50 border border-purple-100 hover:bg-purple-100 transition-colors">
        <Plus size={20} />
        Create New Routine
      </Link>

    </section>
  );
}
