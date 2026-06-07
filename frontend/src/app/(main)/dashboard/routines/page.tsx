"use client";

import { ArrowLeft, Mail, MessageSquare, PhoneCall, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { contactLabel, Routine, useStillHereData } from "@/lib/stillhere-data";

const routineFrequencies: Routine["frequency"][] = [
  "One-time",
  "Annual",
  "Monthly",
];

const routineChannels: Routine["channel"][] = [
  "Voice Call",
  "WhatsApp",
  "SMS",
  "Email",
];

const routineStatuses: Routine["status"][] = ["Active", "Paused", "Draft"];

function ChannelIcon({ channel }: { channel: Routine["channel"] }) {
  if (channel === "Email") {
    return <Mail size={16} className="text-purple-500" />;
  }

  if (channel === "WhatsApp" || channel === "SMS") {
    return <MessageSquare size={16} className="text-purple-500" />;
  }

  return <PhoneCall size={16} className="text-purple-500" />;
}

export default function RoutinesPage() {
  const { data, removeRoutine, updateRoutine } = useStillHereData();

  return (
    <section className="w-full flex-1 pt-8 px-6 pb-24 relative overflow-x-hidden" aria-label="Routines">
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

      <div className="space-y-4">
        {data.routines.map((routine) => (
          <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm group" key={routine.id}>
            <div className="flex justify-between items-start gap-3 mb-3">
              <div className="grid flex-1 grid-cols-2 gap-2">
                <select
                  className="rounded-lg border border-emerald-100 bg-emerald-50 px-2.5 py-2 text-xs font-bold text-emerald-600 outline-none"
                  onChange={(event) =>
                    updateRoutine(routine.id, {
                      frequency: event.target.value as Routine["frequency"],
                    })
                  }
                  value={routine.frequency}
                >
                  {routineFrequencies.map((frequency) => (
                    <option key={frequency}>{frequency}</option>
                  ))}
                </select>
                <input
                  className="rounded-lg border border-blue-100 bg-blue-50 px-2.5 py-2 text-xs font-bold text-blue-600 outline-none"
                  onChange={(event) =>
                    updateRoutine(routine.id, { dateRule: event.target.value })
                  }
                  placeholder="Date rule"
                  value={routine.dateRule}
                />
              </div>
              <button
                aria-label="Remove routine"
                className="rounded-full bg-red-50 p-2 text-red-500"
                onClick={() => removeRoutine(routine.id)}
                type="button"
              >
                <Trash2 size={16} />
              </button>
            </div>

            <input
              className="mb-3 w-full bg-transparent font-bold text-[var(--ink)] text-lg outline-none"
              onChange={(event) =>
                updateRoutine(routine.id, { title: event.target.value })
              }
              placeholder="Routine title"
              value={routine.title}
            />

            <div className="mb-3 grid grid-cols-2 gap-2">
              <select
                className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none"
                onChange={(event) => {
                  const contact = data.contacts.find(
                    (item) => item.id === event.target.value,
                  );
                  updateRoutine(routine.id, {
                    recipientContactId: event.target.value,
                    recipient: contact ? contactLabel(contact) : routine.recipient,
                  });
                }}
                value={routine.recipientContactId}
              >
                <option value="">Custom recipient</option>
                {data.contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contactLabel(contact)}
                  </option>
                ))}
              </select>
              <input
                className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none"
                onChange={(event) =>
                  updateRoutine(routine.id, { recipient: event.target.value })
                }
                placeholder="Recipient"
                value={routine.recipient}
              />
            </div>

            <div className="mb-3 grid grid-cols-3 gap-2">
              <select
                className="rounded-xl border border-gray-200 bg-gray-50 px-2 py-2 text-xs font-bold text-[var(--ink)] outline-none"
                onChange={(event) =>
                  updateRoutine(routine.id, {
                    channel: event.target.value as Routine["channel"],
                  })
                }
                value={routine.channel}
              >
                {routineChannels.map((channel) => (
                  <option key={channel}>{channel}</option>
                ))}
              </select>
              <select
                className="rounded-xl border border-gray-200 bg-gray-50 px-2 py-2 text-xs font-bold text-[var(--ink)] outline-none"
                onChange={(event) =>
                  updateRoutine(routine.id, {
                    status: event.target.value as Routine["status"],
                  })
                }
                value={routine.status}
              >
                {routineStatuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
              <label className="flex items-center justify-center gap-1 rounded-xl border border-gray-200 bg-gray-50 px-2 py-2 text-[11px] font-bold text-[var(--ink)]">
                <input
                  checked={routine.useVoiceClone}
                  className="accent-purple-500"
                  onChange={(event) =>
                    updateRoutine(routine.id, {
                      useVoiceClone: event.target.checked,
                    })
                  }
                  type="checkbox"
                />
                Voice
              </label>
            </div>

            <div className="flex items-start gap-2 text-sm font-medium text-[var(--ink)] bg-gray-50 px-3 py-2 rounded-lg">
              <ChannelIcon channel={routine.channel} />
              <textarea
                className="min-h-[54px] flex-1 resize-y bg-transparent text-sm outline-none"
                onChange={(event) =>
                  updateRoutine(routine.id, {
                    actionMessage: event.target.value,
                  })
                }
                placeholder="Action / message"
                value={routine.actionMessage}
              />
            </div>
          </div>
        ))}
      </div>

      <Link href="/dashboard/routines/new" className="mt-8 w-full flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-purple-600 bg-purple-50 border border-purple-100 hover:bg-purple-100 transition-colors">
        <Plus size={20} />
        Create New Routine
      </Link>
    </section>
  );
}
