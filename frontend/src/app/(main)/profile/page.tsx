"use client";

import {
  Check,
  ChevronRight,
  KeyRound,
  Plus,
  Settings,
  ShieldAlert,
  Trash2,
  User,
} from "lucide-react";
import Link from "next/link";
import { ContactRole, useStillHereData } from "@/lib/stillhere-data";

const contactRoles: { label: string; value: ContactRole }[] = [
  { label: "Family", value: "family_member" },
  { label: "Emergency", value: "emergency_contact" },
  { label: "Recipient", value: "legacy_recipient" },
];

export default function ProfilePage() {
  const { data, addContact, removeContact, updateContact, updateSettings } =
    useStillHereData();

  const toggleRole = (contactId: string, role: ContactRole) => {
    const contact = data.contacts.find((item) => item.id === contactId);
    if (!contact) {
      return;
    }

    const roles = contact.roles.includes(role)
      ? contact.roles.filter((item) => item !== role)
      : [...contact.roles, role];

    updateContact(contactId, { roles });
  };

  const hasEmergencyContact = data.contacts.some((contact) =>
    contact.roles.includes("emergency_contact"),
  );

  return (
    <section className="w-full flex-1 pt-12 px-7 relative overflow-x-hidden" aria-label="StillHere Profile">
      <header className="flex items-center justify-center min-h-[42px] relative mb-8">
        <div className="flex items-center gap-2 text-[var(--ink)] font-serif text-3xl font-bold" aria-label="Profile">
          <span>Legacy Setup</span>
        </div>
      </header>

      <section className="space-y-6 pb-24 relative z-10">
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
              onClick={() => updateSettings({ agentPersonaMode: "first" })}
              className={`flex-1 shadow-sm rounded-lg py-2.5 text-sm font-bold transition-colors ${data.settings.agentPersonaMode === "first" ? "bg-white text-[var(--purple)]" : "text-gray-500 hover:bg-gray-200"}`}
              type="button"
            >
              First-person (Me)
            </button>
            <button
              onClick={() => updateSettings({ agentPersonaMode: "third" })}
              className={`flex-1 shadow-sm rounded-lg py-2.5 text-sm font-bold transition-colors ${data.settings.agentPersonaMode === "third" ? "bg-white text-[var(--purple)]" : "text-gray-500 hover:bg-gray-200"}`}
              type="button"
            >
              Third-person
            </button>
          </div>
        </div>

        <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <ShieldAlert className={hasEmergencyContact ? "text-emerald-500" : "text-red-400"} size={24} />
            <h3 className="font-bold text-[var(--ink)] text-lg">People & Emergency Contacts</h3>
          </div>
          <p className="text-sm text-[var(--muted)] mb-5 leading-relaxed">
            Add family members, recipients, and the people who can verify if you are unresponsive for {data.settings.emergencyVerifyAfterDays} days.
          </p>

          <div className="space-y-4">
            {data.contacts.map((contact) => (
              <div className="rounded-2xl border border-purple-100 bg-white/75 p-4 shadow-sm" key={contact.id}>
                <div className="flex items-start gap-3">
                  <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-purple-50 text-[var(--purple)]">
                    <User size={18} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        className="w-full rounded-xl border border-purple-100 bg-gray-50 px-3 py-2 text-sm font-semibold text-[var(--ink)] outline-none focus:ring-2 focus:ring-purple-300"
                        onChange={(event) =>
                          updateContact(contact.id, { name: event.target.value })
                        }
                        placeholder="Name"
                        value={contact.name}
                      />
                      <input
                        className="w-full rounded-xl border border-purple-100 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-purple-300"
                        onChange={(event) =>
                          updateContact(contact.id, {
                            relationship: event.target.value,
                          })
                        }
                        placeholder="Relationship"
                        value={contact.relationship}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        className="w-full rounded-xl border border-purple-100 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-purple-300"
                        onChange={(event) =>
                          updateContact(contact.id, { phone: event.target.value })
                        }
                        placeholder="Phone"
                        value={contact.phone}
                      />
                      <input
                        className="w-full rounded-xl border border-purple-100 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-purple-300"
                        onChange={(event) =>
                          updateContact(contact.id, {
                            whatsapp: event.target.value,
                          })
                        }
                        placeholder="WhatsApp"
                        value={contact.whatsapp}
                      />
                    </div>
                    <input
                      className="w-full rounded-xl border border-purple-100 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-purple-300"
                      onChange={(event) =>
                        updateContact(contact.id, { note: event.target.value })
                      }
                      placeholder="Note"
                      value={contact.note}
                    />
                    <div className="flex flex-wrap gap-2">
                      {contactRoles.map((role) => (
                        <button
                          className={`rounded-full border px-3 py-1.5 text-xs font-bold ${
                            contact.roles.includes(role.value)
                              ? "border-purple-200 bg-purple-100 text-purple-700"
                              : "border-gray-200 bg-white text-gray-500"
                          }`}
                          key={role.value}
                          onClick={() => toggleRole(contact.id, role.value)}
                          type="button"
                        >
                          {role.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    aria-label="Remove contact"
                    className="rounded-full bg-red-50 p-2 text-red-500"
                    onClick={() => removeContact(contact.id)}
                    type="button"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={addContact}
            className="mt-4 w-full flex items-center justify-between bg-purple-50 text-purple-700 px-5 py-3.5 rounded-xl border border-purple-100 border-dashed font-bold text-sm hover:bg-purple-100 transition-colors"
            type="button"
          >
            <span className="flex items-center gap-2">
              <Plus size={17} />
              Add person
            </span>
            <ChevronRight size={18} />
          </button>

          {hasEmergencyContact ? (
            <div className="mt-4 w-full flex items-center gap-3 bg-emerald-50 text-emerald-700 px-5 py-3.5 rounded-xl border border-emerald-200 font-bold text-sm">
              <div className="bg-emerald-200 rounded-full p-1"><Check size={14} /></div>
              <span>Emergency verification contact configured</span>
            </div>
          ) : null}
        </div>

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
