"use client";

import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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

export default function NewRoutinePage() {
  const router = useRouter();
  const { addRoutine, data } = useStillHereData();
  const [isSaving, setIsSaving] = useState(false);
  const [draft, setDraft] = useState({
    title: "",
    recipient: "",
    recipientContactId: "",
    frequency: "One-time" as Routine["frequency"],
    dateRule: "Immediate after verification",
    channel: "Voice Call" as Routine["channel"],
    actionMessage: "",
    useVoiceClone: false,
  });

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget as HTMLFormElement);
    setIsSaving(true);
    addRoutine({
      title: String(formData.get("title") ?? ""),
      recipient: String(formData.get("recipient") ?? ""),
      recipientContactId: String(formData.get("recipientContactId") ?? ""),
      frequency: formData.get("frequency") as Routine["frequency"],
      dateRule: String(formData.get("dateRule") ?? ""),
      channel: formData.get("channel") as Routine["channel"],
      actionMessage: String(formData.get("actionMessage") ?? ""),
      useVoiceClone: formData.get("useVoiceClone") === "on",
      status: "Draft",
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    router.push("/dashboard/routines");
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
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Title</label>
              <input
                type="text"
                name="title"
                placeholder="e.g. David's Birthday Wish"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, title: event.target.value }))
                }
                required
                defaultValue={draft.title}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Recipient</label>
              <select
                name="recipientContactId"
                className="mb-2 w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) => {
                  const contact = data.contacts.find(
                    (item) => item.id === event.target.value,
                  );
                  setDraft((current) => ({
                    ...current,
                    recipientContactId: event.target.value,
                    recipient: contact ? contactLabel(contact) : "",
                  }));
                }}
                defaultValue={draft.recipientContactId}
              >
                <option value="">Custom recipient</option>
                {data.contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contactLabel(contact)}
                  </option>
                ))}
              </select>
              <input
                type="text"
                name="recipient"
                placeholder="e.g. Sarah (Sister)"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    recipient: event.target.value,
                  }))
                }
                required
                defaultValue={draft.recipient}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Frequency</label>
              <select
                name="frequency"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    frequency: event.target.value as Routine["frequency"],
                  }))
                }
                defaultValue={draft.frequency}
              >
                {routineFrequencies.map((frequency) => (
                  <option key={frequency}>{frequency}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Date Rule</label>
              <input
                type="text"
                name="dateRule"
                placeholder="e.g. Aug 13 or Immediate after verification"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    dateRule: event.target.value,
                  }))
                }
                defaultValue={draft.dateRule}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Channel</label>
              <select
                name="channel"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    channel: event.target.value as Routine["channel"],
                  }))
                }
                defaultValue={draft.channel}
              >
                {routineChannels.map((channel) => (
                  <option key={channel}>{channel}</option>
                ))}
              </select>
            </div>

            <label className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-bold text-[var(--ink)]">
              Use voice clone
              <input
                name="useVoiceClone"
                defaultChecked={draft.useVoiceClone}
                className="h-5 w-5 accent-purple-500"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    useVoiceClone: event.target.checked,
                  }))
                }
                type="checkbox"
              />
            </label>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Action / Message</label>
              <textarea
                name="actionMessage"
                placeholder="e.g. Send a WhatsApp voice note saying goodbye."
                rows={4}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    actionMessage: event.target.value,
                  }))
                }
                required
                defaultValue={draft.actionMessage}
              />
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
