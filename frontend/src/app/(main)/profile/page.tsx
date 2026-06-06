"use client";

import { useState } from "react";
import { ShieldAlert, User, KeyRound, Settings, ChevronRight, Check } from "lucide-react";
import Link from "next/link";

export default function ProfilePage() {
  const [persona, setPersona] = useState<"first" | "third">("first");
  const [hasEmergencyContact, setHasEmergencyContact] = useState(false);

  return (
    <section className="w-full flex-1 pt-12 px-7 relative overflow-x-hidden" aria-label="StillHere Profile">
      <header className="flex items-center justify-center min-h-[42px] relative mb-8">
        <div className="flex items-center gap-2 text-[var(--ink)] font-serif text-3xl font-bold" aria-label="Profile">
          <span>Legacy Setup</span>
        </div>
      </header>

      <section className="space-y-6 pb-24 relative z-10">
        
        {/* Persona Identity */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <User className="text-[var(--purple)]" size={24} />
            <h3 className="font-bold text-[var(--ink)] text-lg">Agent Persona</h3>
          </div>
          <p className="text-sm text-[var(--muted)] mb-5 leading-relaxed">
            How should your agent speak when communicating on your behalf?
          </p>
          <div className="flex bg-gray-100 p-1.5 rounded-xl gap-1">
            <button 
              onClick={() => setPersona("first")}
              className={`flex-1 shadow-sm rounded-lg py-2.5 text-sm font-bold transition-colors ${persona === "first" ? "bg-white text-[var(--purple)]" : "text-gray-500 hover:bg-gray-200"}`}
            >
              First-person (Me)
            </button>
            <button 
              onClick={() => setPersona("third")}
              className={`flex-1 shadow-sm rounded-lg py-2.5 text-sm font-bold transition-colors ${persona === "third" ? "bg-white text-[var(--purple)]" : "text-gray-500 hover:bg-gray-200"}`}
            >
              Third-person
            </button>
          </div>
        </div>

        {/* Emergency Contacts */}
        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <ShieldAlert className={hasEmergencyContact ? "text-emerald-500" : "text-red-400"} size={24} />
            <h3 className="font-bold text-[var(--ink)] text-lg">Emergency Contact</h3>
          </div>
          <p className="text-sm text-[var(--muted)] mb-5 leading-relaxed">
            Who should we contact to verify if you are unresponsive for 7 days?
          </p>
          
          {!hasEmergencyContact ? (
            <button 
              onClick={() => setHasEmergencyContact(true)}
              className="w-full flex items-center justify-between bg-red-50 text-red-600 px-5 py-3.5 rounded-xl border border-red-200 border-dashed font-bold text-sm hover:bg-red-100 transition-colors"
            >
              <span>+ Add Emergency Contact</span>
              <ChevronRight size={18} />
            </button>
          ) : (
            <div className="w-full flex items-center justify-between bg-emerald-50 text-emerald-700 px-5 py-3.5 rounded-xl border border-emerald-200 font-bold text-sm">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-200 rounded-full p-1"><Check size={14} /></div>
                <span>Sarah (Sister) • verified</span>
              </div>
              <span className="text-xs bg-emerald-100 px-2 py-1 rounded text-emerald-800 cursor-pointer">Edit</span>
            </div>
          )}
        </div>

        {/* Secret Key */}
        <Link href="/profile/secret" className="block bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm cursor-pointer flex items-center justify-between hover:shadow-md transition-shadow">
           <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-full bg-purple-50 flex items-center justify-center text-[var(--purple)]">
               <KeyRound size={22} />
             </div>
             <div>
               <h4 className="font-bold text-[var(--ink)] text-[16px]">The &quot;Open Sesame&quot;</h4>
               <p className="text-[var(--muted)] text-[13px] mt-0.5">Set a secret verification phrase</p>
             </div>
           </div>
           <ChevronRight className="text-[var(--muted)] opacity-50" />
        </Link>

        {/* Settings */}
        <Link href="/profile/settings" className="block bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm cursor-pointer flex items-center justify-between hover:shadow-md transition-shadow">
           <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center text-[var(--muted)]">
               <Settings size={22} />
             </div>
             <div>
               <h4 className="font-bold text-[var(--ink)] text-[16px]">Account Settings</h4>
               <p className="text-[var(--muted)] text-[13px] mt-0.5">Language, Notifications, Billing</p>
             </div>
           </div>
           <ChevronRight className="text-[var(--muted)] opacity-50" />
        </Link>

      </section>

      <div className="checkin-florals" aria-hidden="true" />
    </section>
  );
}

