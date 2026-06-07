"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  FileText,
  Flower2,
  Folder,
  Home,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  Tag,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Field = {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  Icon: LucideIcon;
};

const initialFields: Field[] = [
  { id: "label", label: "Label", value: "Seattle home", placeholder: "Add later", Icon: Tag },
  { id: "type", label: "Type", value: "Real Estate", placeholder: "Add later", Icon: Home },
  { id: "address", label: "Address", value: "", placeholder: "Add later", Icon: MapPin },
  {
    id: "documents",
    label: "Documents",
    value: "Blue folder in bedroom drawer",
    placeholder: "Add later",
    Icon: Folder,
  },
  { id: "notes", label: "Notes", value: "Family home", placeholder: "Add later", Icon: FileText },
];

export default function OnboardingPropertyPage() {
  const router = useRouter();
  const [fields, setFields] = useState<Field[]>(initialFields);

  const update = (id: string, value: string) =>
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, value } : f)));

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
              <h2 className="property-title">Review your property</h2>
              <p className="property-subtitle">
                I found this from our conversation. You can edit now or complete
                it later.
              </p>
            </div>
            <div className="property-illustration" aria-hidden="true">
              <Home size={40} strokeWidth={1.6} />
            </div>
          </div>

          <div className="property-fields">
            {fields.map(({ id, label, value, placeholder, Icon }) => (
              <div className="property-row" key={id}>
                <span className="property-row-icon" aria-hidden="true">
                  <Icon size={18} strokeWidth={2} />
                </span>
                <span className="property-row-label">{label}</span>
                <input
                  aria-label={label}
                  className="property-row-input"
                  onChange={(e) => update(id, e.target.value)}
                  placeholder={placeholder}
                  value={value}
                />
                <button aria-label={`Edit ${label}`} className="property-row-edit" type="button">
                  <Pencil size={17} strokeWidth={2} />
                </button>
              </div>
            ))}
          </div>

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
              Save & continue
            </button>
          </div>

          <p className="property-hint">You can add more details later.</p>
        </section>

        <button className="property-add" type="button">
          <Plus size={18} strokeWidth={2.4} />
          Add another property
        </button>
      </section>
    </main>
  );
}
