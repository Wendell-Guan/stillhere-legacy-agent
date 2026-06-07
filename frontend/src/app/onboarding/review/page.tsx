"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  Pencil,
  Plus,
  Sparkles,
  User,
  Users,
} from "lucide-react";

type Person = {
  id: number;
  name: string;
  relationship: string;
  note: string;
};

let nextId = 100;

const initialPeople: Person[] = [
  { id: 1, name: "Lily Chen", relationship: "Daughter", note: "Lives nearby" },
  { id: 2, name: "Daniel Chen", relationship: "Son", note: "Seattle" },
  {
    id: 3,
    name: "Emma Chen",
    relationship: "Sister",
    note: "Helps with appointments",
  },
];

export default function OnboardingReviewPage() {
  const router = useRouter();
  const [people, setPeople] = useState<Person[]>(initialPeople);

  const update = (id: number, field: keyof Person, value: string) =>
    setPeople((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p)),
    );

  const addPerson = () =>
    setPeople((prev) => [
      ...prev,
      { id: nextId++, name: "", relationship: "", note: "" },
    ]);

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
                My daughter Lily lives nearby. My son Daniel is in Seattle. My
                sister Emma also helps me a lot.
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
            {people.map((person) => (
              <div className="review-item" key={person.id}>
                <span className="review-avatar" aria-hidden="true">
                  <User size={26} strokeWidth={2} />
                </span>

                <div className="review-fields">
                  <input
                    aria-label="Name"
                    className="review-name-input"
                    onChange={(e) => update(person.id, "name", e.target.value)}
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
                          update(person.id, "relationship", e.target.value)
                        }
                        placeholder="—"
                        value={person.relationship}
                      />
                    </label>
                    <span className="review-meta-divider" aria-hidden="true" />
                    <label className="review-meta-group note">
                      <span className="review-meta-label">Note:</span>
                      <input
                        aria-label="Note"
                        className="review-meta-input note"
                        onChange={(e) => update(person.id, "note", e.target.value)}
                        placeholder="—"
                        value={person.note}
                      />
                    </label>
                  </div>
                </div>

                <button aria-label="Edit" className="review-edit" type="button">
                  <Pencil size={19} strokeWidth={2} />
                </button>
              </div>
            ))}
          </div>

          <button className="review-add" onClick={addPerson} type="button">
            <span className="review-add-icon" aria-hidden="true">
              <Plus size={16} strokeWidth={2.4} />
            </span>
            Add another family member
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
