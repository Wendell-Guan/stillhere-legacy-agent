"use client";

import { ArrowLeft, Briefcase, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { Asset, contactLabel, useStillHereData } from "@/lib/stillhere-data";

const assetTypes: Asset["type"][] = [
  "Real Estate",
  "Bank Account",
  "Crypto Wallet",
  "Vehicle",
  "Other",
];

const assetStatuses: Asset["status"][] = [
  "Draft",
  "Needs review",
  "Verified",
  "Secured",
];

const sensitivityLevels: Asset["sensitivityLevel"][] = ["Low", "Medium", "High"];

export default function AssetsPage() {
  const { data, removeAsset, updateAsset } = useStillHereData();

  return (
    <section className="w-full flex-1 pt-8 px-6 pb-24 relative overflow-x-hidden" aria-label="Assets">
      <header className="flex items-center justify-between mb-8">
        <Link href="/dashboard" className="w-10 h-10 flex items-center justify-center rounded-full bg-white/50 text-[var(--ink)] hover:bg-white transition-colors">
          <ArrowLeft size={20} />
        </Link>
        <span className="font-serif font-bold text-xl text-[var(--ink)]">My Assets</span>
        <div className="w-10"></div>
      </header>

      <div className="space-y-4">
        {data.assets.map((asset) => (
          <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-purple-100 p-5 shadow-sm relative overflow-hidden group" key={asset.id}>
            <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-400"></div>
            <div className="flex items-start justify-between gap-3 mb-4 pl-1">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Briefcase size={16} className="text-blue-500" />
                  <select
                    className="rounded-lg border border-blue-100 bg-blue-50 px-2 py-1 text-xs font-bold uppercase tracking-wider text-blue-600 outline-none"
                    onChange={(event) =>
                      updateAsset(asset.id, {
                        type: event.target.value as Asset["type"],
                      })
                    }
                    value={asset.type}
                  >
                    {assetTypes.map((type) => (
                      <option key={type}>{type}</option>
                    ))}
                  </select>
                </div>
                <input
                  className="w-full bg-transparent font-bold text-[var(--ink)] text-lg outline-none"
                  onChange={(event) =>
                    updateAsset(asset.id, { title: event.target.value })
                  }
                  placeholder="Asset name"
                  value={asset.title}
                />
              </div>
              <button
                aria-label="Remove asset"
                className="rounded-full bg-red-50 p-2 text-red-500"
                onClick={() => removeAsset(asset.id)}
                type="button"
              >
                <Trash2 size={16} />
              </button>
            </div>

            <div className="space-y-3">
              <input
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-purple-300"
                onChange={(event) =>
                  updateAsset(asset.id, { address: event.target.value })
                }
                placeholder="Address or location"
                value={asset.address}
              />
              <input
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-purple-300"
                onChange={(event) =>
                  updateAsset(asset.id, {
                    documentsLocation: event.target.value,
                  })
                }
                placeholder="Document location"
                value={asset.documentsLocation}
              />
              <textarea
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-purple-300"
                onChange={(event) =>
                  updateAsset(asset.id, { accessDetails: event.target.value })
                }
                placeholder="Access details"
                rows={2}
                value={asset.accessDetails}
              />
              <input
                className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-purple-300"
                onChange={(event) =>
                  updateAsset(asset.id, { notes: event.target.value })
                }
                placeholder="Notes"
                value={asset.notes}
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  className="min-w-0 rounded-xl border border-gray-200 bg-gray-50 px-2 py-2 text-xs font-bold text-[var(--ink)] outline-none"
                  onChange={(event) =>
                    updateAsset(asset.id, {
                      beneficiaryContactId: event.target.value,
                    })
                  }
                  value={asset.beneficiaryContactId}
                >
                  <option value="">No recipient</option>
                  {data.contacts.map((contact) => (
                    <option key={contact.id} value={contact.id}>
                      {contactLabel(contact)}
                    </option>
                  ))}
                </select>
                <select
                  className="min-w-0 rounded-xl border border-gray-200 bg-gray-50 px-2 py-2 text-xs font-bold text-[var(--ink)] outline-none"
                  onChange={(event) =>
                    updateAsset(asset.id, {
                      sensitivityLevel: event.target
                        .value as Asset["sensitivityLevel"],
                    })
                  }
                  value={asset.sensitivityLevel}
                >
                  {sensitivityLevels.map((level) => (
                    <option key={level}>{level}</option>
                  ))}
                </select>
                <select
                  className="min-w-0 rounded-xl border border-gray-200 bg-gray-50 px-2 py-2 text-xs font-bold text-[var(--ink)] outline-none"
                  onChange={(event) =>
                    updateAsset(asset.id, {
                      status: event.target.value as Asset["status"],
                    })
                  }
                  value={asset.status}
                >
                  {assetStatuses.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Link href="/dashboard/assets/new" className="mt-8 w-full flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-purple-600 bg-purple-50 border border-purple-100 hover:bg-purple-100 transition-colors">
        <Plus size={20} />
        Add New Asset
      </Link>
    </section>
  );
}
