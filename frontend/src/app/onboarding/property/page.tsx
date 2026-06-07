"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  CircleCheck,
  FileText,
  Flower2,
  Folder,
  Home,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react";
import { Asset, contactLabel, useStillHereData } from "@/lib/stillhere-data";

const assetTypes: Asset["type"][] = [
  "Real Estate",
  "Bank Account",
  "Crypto Wallet",
  "Vehicle",
  "Other",
];

const sensitivityLevels: Asset["sensitivityLevel"][] = ["Low", "Medium", "High"];

const assetStatuses: Asset["status"][] = [
  "Draft",
  "Needs review",
  "Verified",
  "Secured",
];

export default function OnboardingPropertyPage() {
  const router = useRouter();
  const { data, addAsset, updateAsset, removeAsset } = useStillHereData();
  const [selectedAssetId, setSelectedAssetId] = useState("");

  const selectedAsset =
    data.assets.find((asset) => asset.id === selectedAssetId) ?? data.assets[0];

  const updateSelectedAsset = (patch: Partial<Asset>) => {
    if (!selectedAsset) {
      return;
    }

    updateAsset(selectedAsset.id, patch);
  };

  const handleAddAsset = () => {
    const id = addAsset();
    setSelectedAssetId(id);
  };

  return (
    <main className="property-page">
      <section className="property-phone" aria-label="Review your property">
        <header className="live-topbar">
          <button
            aria-label="Back"
            className="live-back"
            onClick={() => router.push("/onboarding/legacy")}
            type="button"
          >
            <ChevronLeft size={24} strokeWidth={2.4} />
          </button>
          <div className="live-title">
            <h1>Live Conversation</h1>
            <p className="live-status">
              <span className="live-status-dot" aria-hidden="true" />
              Agent is speaking
            </p>
          </div>
        </header>

        <div className="property-thread">
          <div className="live-row agent">
            <div className="live-avatar" aria-hidden="true">
              <Flower2 size={26} strokeWidth={1.8} />
            </div>
            <div className="live-bubble agent">
              <p>
                Thank you. I&rsquo;ll help you remember the important things your
                family may need one day.
              </p>
              <span className="live-time">10:47 AM</span>
            </div>
          </div>

          <div className="live-row agent">
            <div className="live-avatar" aria-hidden="true">
              <Flower2 size={26} strokeWidth={1.8} />
            </div>
            <div className="live-bubble agent">
              <p>
                You mentioned a house. Would you like to add a few details now?
                You can also skip and come back later.
              </p>
              <span className="live-time">10:47 AM</span>
            </div>
          </div>

          <div className="live-row user">
            <div className="live-bubble user">
              <p>
                It&rsquo;s my home in Seattle. The papers are in a blue folder in
                my bedroom drawer.
              </p>
              <span className="live-time">10:48 AM</span>
            </div>
          </div>

          <div className="live-extract">
            <p className="live-extract-label">
              <Sparkles size={16} strokeWidth={2.2} />
              Extracting key details
            </p>
            <div className="live-chips">
              <span className="live-chip">
                <Home size={16} strokeWidth={2} />
                House
              </span>
              <span className="live-chip">
                <Folder size={16} strokeWidth={2} />
                Blue folder
              </span>
              <span className="live-chip">
                <MapPin size={16} strokeWidth={2} />
                Seattle home
              </span>
            </div>
          </div>
        </div>

        <section className="property-card">
          <div className="property-card-head">
            <div className="property-card-heading">
              <h2 className="property-title">Review your assets</h2>
              <p className="property-subtitle">
                I found these from our conversation. You can edit now or complete
                it later.
              </p>
            </div>
            <div className="property-illustration" aria-hidden="true">
              <Home size={40} strokeWidth={1.6} />
            </div>
          </div>

          <div className="property-asset-tabs">
            {data.assets.map((asset) => (
              <button
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${
                  asset.id === selectedAsset?.id
                    ? "border-[#9a7fe0] bg-[#eee6ff] text-[#7053c3]"
                    : "border-[#ddd5ed] bg-white/70 text-[#6f6880]"
                }`}
                key={asset.id}
                onClick={() => setSelectedAssetId(asset.id)}
                type="button"
              >
                {asset.title || "Untitled asset"}
              </button>
            ))}
          </div>

          {selectedAsset ? (
            <div className="property-fields">
              <div className="property-row">
                <span className="property-row-icon" aria-hidden="true">
                  <Tag size={18} strokeWidth={2} />
                </span>
                <span className="property-row-label">Label</span>
                <input
                  aria-label="Label"
                  className="property-row-input"
                  onChange={(e) => updateSelectedAsset({ title: e.target.value })}
                  placeholder="Add later"
                  value={selectedAsset.title}
                />
                <button aria-label="Edit label" className="property-row-edit" type="button">
                  <Pencil size={17} strokeWidth={2} />
                </button>
              </div>

              <div className="property-row">
                <span className="property-row-icon" aria-hidden="true">
                  <Home size={18} strokeWidth={2} />
                </span>
                <span className="property-row-label">Type</span>
                <select
                  aria-label="Type"
                  className="property-row-input"
                  onChange={(e) =>
                    updateSelectedAsset({ type: e.target.value as Asset["type"] })
                  }
                  value={selectedAsset.type}
                >
                  {assetTypes.map((type) => (
                    <option key={type}>{type}</option>
                  ))}
                </select>
                <button aria-label="Edit type" className="property-row-edit" type="button">
                  <Pencil size={17} strokeWidth={2} />
                </button>
              </div>

              <div className="property-row">
                <span className="property-row-icon" aria-hidden="true">
                  <MapPin size={18} strokeWidth={2} />
                </span>
                <span className="property-row-label">Address</span>
                <input
                  aria-label="Address"
                  className="property-row-input"
                  onChange={(e) =>
                    updateSelectedAsset({ address: e.target.value })
                  }
                  placeholder="Add later"
                  value={selectedAsset.address}
                />
                <button aria-label="Edit address" className="property-row-edit" type="button">
                  <Pencil size={17} strokeWidth={2} />
                </button>
              </div>

              <div className="property-row">
                <span className="property-row-icon" aria-hidden="true">
                  <Folder size={18} strokeWidth={2} />
                </span>
                <span className="property-row-label">Documents</span>
                <input
                  aria-label="Documents"
                  className="property-row-input"
                  onChange={(e) =>
                    updateSelectedAsset({ documentsLocation: e.target.value })
                  }
                  placeholder="Add later"
                  value={selectedAsset.documentsLocation}
                />
                <button aria-label="Edit documents" className="property-row-edit" type="button">
                  <Pencil size={17} strokeWidth={2} />
                </button>
              </div>

              <div className="property-row">
                <span className="property-row-icon" aria-hidden="true">
                  <FileText size={18} strokeWidth={2} />
                </span>
                <span className="property-row-label">Notes</span>
                <input
                  aria-label="Notes"
                  className="property-row-input"
                  onChange={(e) => updateSelectedAsset({ notes: e.target.value })}
                  placeholder="Add later"
                  value={selectedAsset.notes}
                />
                <button aria-label="Edit notes" className="property-row-edit" type="button">
                  <Pencil size={17} strokeWidth={2} />
                </button>
              </div>

              <div className="property-row">
                <span className="property-row-icon" aria-hidden="true">
                  <Lock size={18} strokeWidth={2} />
                </span>
                <span className="property-row-label">Access</span>
                <input
                  aria-label="Access details"
                  className="property-row-input"
                  onChange={(e) =>
                    updateSelectedAsset({ accessDetails: e.target.value })
                  }
                  placeholder="Add later"
                  value={selectedAsset.accessDetails}
                />
                <button aria-label="Edit access details" className="property-row-edit" type="button">
                  <Pencil size={17} strokeWidth={2} />
                </button>
              </div>

              <div className="property-row">
                <span className="property-row-icon" aria-hidden="true">
                  <UserIcon />
                </span>
                <span className="property-row-label">Recipient</span>
                <select
                  aria-label="Beneficiary"
                  className="property-row-input"
                  onChange={(e) =>
                    updateSelectedAsset({
                      beneficiaryContactId: e.target.value,
                    })
                  }
                  value={selectedAsset.beneficiaryContactId}
                >
                  <option value="">Add later</option>
                  {data.contacts.map((contact) => (
                    <option key={contact.id} value={contact.id}>
                      {contactLabel(contact)}
                    </option>
                  ))}
                </select>
                <button aria-label="Edit recipient" className="property-row-edit" type="button">
                  <Pencil size={17} strokeWidth={2} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3">
                <label className="text-xs font-bold text-[#6f6880]">
                  Sensitivity
                  <select
                    className="mt-1 w-full rounded-xl border border-[#ded2f0] bg-white/80 px-3 py-2 text-[#2c2440]"
                    onChange={(e) =>
                      updateSelectedAsset({
                        sensitivityLevel: e.target
                          .value as Asset["sensitivityLevel"],
                      })
                    }
                    value={selectedAsset.sensitivityLevel}
                  >
                    {sensitivityLevels.map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-bold text-[#6f6880]">
                  Status
                  <select
                    className="mt-1 w-full rounded-xl border border-[#ded2f0] bg-white/80 px-3 py-2 text-[#2c2440]"
                    onChange={(e) =>
                      updateSelectedAsset({ status: e.target.value as Asset["status"] })
                    }
                    value={selectedAsset.status}
                  >
                    {assetStatuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          ) : (
            <button className="property-add" onClick={handleAddAsset} type="button">
              <Plus size={18} strokeWidth={2.4} />
              Add your first asset
            </button>
          )}

          <div className="property-actions">
            <button
              className="property-skip"
              onClick={() => router.push("/onboarding/summary")}
              type="button"
            >
              Skip for now
            </button>
            <button
              className="property-save"
              onClick={() => router.push("/onboarding/summary")}
              type="button"
            >
              <CircleCheck size={17} strokeWidth={2.4} />
              Save & continue
            </button>
          </div>

          <p className="property-hint">You can add more details later.</p>
        </section>

        <button className="property-add property-add-outside" onClick={handleAddAsset} type="button">
          <Plus size={18} strokeWidth={2.4} />
          Add another asset
        </button>
        {selectedAsset && data.assets.length > 1 ? (
          <button
            className="property-add property-add-outside mt-3"
            onClick={() => {
              removeAsset(selectedAsset.id);
              setSelectedAssetId(data.assets[0]?.id ?? "");
            }}
            type="button"
          >
            <Trash2 size={18} strokeWidth={2.4} />
            Remove selected asset
          </button>
        ) : null}
      </section>
    </main>
  );
}

function UserIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="18"
      viewBox="0 0 24 24"
      width="18"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}
