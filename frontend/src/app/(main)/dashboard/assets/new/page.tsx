"use client";

import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Asset, contactLabel, useStillHereData } from "@/lib/stillhere-data";

const assetTypes: Asset["type"][] = [
  "Real Estate",
  "Bank Account",
  "Crypto Wallet",
  "Vehicle",
  "Other",
];

export default function NewAssetPage() {
  const router = useRouter();
  const { addAsset, data } = useStillHereData();
  const [isSaving, setIsSaving] = useState(false);
  const [draft, setDraft] = useState({
    type: "Real Estate" as Asset["type"],
    title: "",
    address: "",
    documentsLocation: "",
    accessDetails: "",
    notes: "",
    beneficiaryContactId: "",
  });

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget as HTMLFormElement);
    const type = formData.get("type") as Asset["type"];
    setIsSaving(true);
    addAsset({
      type,
      title: String(formData.get("title") ?? ""),
      address: String(formData.get("address") ?? ""),
      documentsLocation: String(formData.get("documentsLocation") ?? ""),
      beneficiaryContactId: String(formData.get("beneficiaryContactId") ?? ""),
      accessDetails: String(formData.get("accessDetails") ?? ""),
      notes: String(formData.get("notes") ?? ""),
      sensitivityLevel: type === "Bank Account" || type === "Crypto Wallet" ? "High" : "Medium",
      status: "Draft",
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    router.push("/dashboard/assets");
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
              <select
                name="type"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    type: event.target.value as Asset["type"],
                  }))
                }
                defaultValue={draft.type}
              >
                {assetTypes.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Description / Name</label>
              <input
                type="text"
                name="title"
                placeholder="e.g. Chase Checking Account"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, title: event.target.value }))
                }
                required
                defaultValue={draft.title}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Address / Location</label>
              <input
                type="text"
                name="address"
                placeholder="e.g. 1234 Emerald St, Seattle"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, address: event.target.value }))
                }
                defaultValue={draft.address}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Documents / Clues</label>
              <input
                type="text"
                name="documentsLocation"
                placeholder="e.g. Blue folder in bedroom drawer"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    documentsLocation: event.target.value,
                  }))
                }
                defaultValue={draft.documentsLocation}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Beneficiary / Recipient</label>
              <select
                name="beneficiaryContactId"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    beneficiaryContactId: event.target.value,
                  }))
                }
                defaultValue={draft.beneficiaryContactId}
              >
                <option value="">Add later</option>
                {data.contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contactLabel(contact)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Access Details</label>
              <textarea
                name="accessDetails"
                placeholder="e.g. Account ends in 4092. See my physical safe for password."
                rows={3}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    accessDetails: event.target.value,
                  }))
                }
                defaultValue={draft.accessDetails}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[var(--ink)] mb-2">Notes</label>
              <input
                type="text"
                name="notes"
                placeholder="Anything your family should know"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-purple-400"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, notes: event.target.value }))
                }
                defaultValue={draft.notes}
              />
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
