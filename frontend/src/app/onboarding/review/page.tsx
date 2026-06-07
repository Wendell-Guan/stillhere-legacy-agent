"use client";

import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  Plus,
  Sparkles,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { ContactRole, useStillHereData } from "@/lib/stillhere-data";

const roleOptions: { label: string; value: ContactRole }[] = [
  { label: "Family", value: "family_member" },
  { label: "Emergency", value: "emergency_contact" },
  { label: "Recipient", value: "legacy_recipient" },
];

export default function OnboardingReviewPage() {
  const router = useRouter();
  const { data, addContact, updateContact, removeContact } = useStillHereData();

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

  return (
    <main className="review-page">
      <section className="review-phone" aria-label="Review important people">
        <header className="live-topbar">
          <button
            aria-label="Back"
            className="live-back"
            onClick={() => router.push("/onboarding/live")}
            type="button"
          >
            <ChevronLeft size={24} strokeWidth={2.4} />
          </button>
          <div className="live-title">
            <h1>Live Conversation</h1>
            <p className="live-status">
              <span className="live-status-dot" aria-hidden="true" />
              Agent is listening
            </p>
          </div>
        </header>

        <div className="review-thread">
          <div className="live-row agent">
            <div className="live-avatar" aria-hidden="true">
              <Sparkles size={26} strokeWidth={1.8} />
            </div>
            <div className="live-bubble agent">
              <p>Tell me about the people who matter most to you.</p>
              <span className="live-time">10:12 AM</span>
            </div>
          </div>

          <div className="live-row user">
            <div className="live-bubble user">
              <p>
                My family lives in a few different places, and one trusted
                friend helps me with important decisions.
              </p>
              <span className="live-time">10:14 AM</span>
            </div>
          </div>
        </div>

        <section className="review-card">
          <div className="review-floral" aria-hidden="true" />

          <div className="review-pills">
            <span className="review-pill">
              <Users size={16} strokeWidth={2} />
              Family
            </span>
            <span className="review-pill">
              <Sparkles size={16} strokeWidth={2} />
              Detected from conversation
            </span>
          </div>

          <h2 className="review-title">Review the important people in your life</h2>
          <p className="review-subtitle">
            I found these people from our conversation. Please review and edit
            before saving.
          </p>

          <div className="review-list">
            {data.contacts.map((person) => (
              <div className="review-item" key={person.id}>
                <span className="review-avatar" aria-hidden="true">
                  <User size={26} strokeWidth={2} />
                </span>

                <div className="review-fields">
                  <input
                    aria-label="Name"
                    className="review-name-input"
                    onChange={(e) =>
                      updateContact(person.id, { name: e.target.value })
                    }
                    placeholder="Name"
                    value={person.name}
                  />
                  <div className="review-meta">
                    <label className="review-meta-group rel">
                      <span className="review-meta-label">Relationship:</span>
                      <input
                        aria-label="Relationship"
                        className="review-meta-input rel"
                        onChange={(e) =>
                          updateContact(person.id, {
                            relationship: e.target.value,
                          })
                        }
                        placeholder="—"
                        value={person.relationship}
                      />
                    </label>
                    <label className="review-meta-group rel">
                      <span className="review-meta-label">Phone:</span>
                      <input
                        aria-label="Phone"
                        className="review-meta-input rel"
                        onChange={(e) =>
                          updateContact(person.id, { phone: e.target.value })
                        }
                        placeholder="Add later"
                        value={person.phone}
                      />
                    </label>
                    <label className="review-meta-group note">
                      <span className="review-meta-label">Note:</span>
                      <input
                        aria-label="Note"
                        className="review-meta-input note"
                        onChange={(e) =>
                          updateContact(person.id, { note: e.target.value })
                        }
                        placeholder="—"
                        value={person.note}
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {roleOptions.map((role) => (
                        <button
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            person.roles.includes(role.value)
                              ? "border-[#9a7fe0] bg-[#eee6ff] text-[#7053c3]"
                              : "border-[#ddd5ed] bg-white/70 text-[#8a849a]"
                          }`}
                          key={role.value}
                          onClick={() => toggleRole(person.id, role.value)}
                          type="button"
                        >
                          {role.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  aria-label="Remove contact"
                  className="review-edit"
                  onClick={() => removeContact(person.id)}
                  type="button"
                >
                  <Trash2 size={18} strokeWidth={2} />
                </button>
              </div>
            ))}
          </div>

          <button className="review-add" onClick={addContact} type="button">
            <span className="review-add-icon" aria-hidden="true">
              <Plus size={16} strokeWidth={2.4} />
            </span>
            Add another person
          </button>

          <div className="review-actions">
            <button
              className="review-later"
              onClick={() => router.push("/onboarding/legacy")}
              type="button"
            >
              Edit later
            </button>
            <button
              className="review-save"
              onClick={() => router.push("/onboarding/legacy")}
              type="button"
            >
              <span className="review-save-icon" aria-hidden="true">
                <Check size={17} strokeWidth={3} />
              </span>
              Save family
            </button>
          </div>
        </section>
      </section>
    </main>
  );
}
