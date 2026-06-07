"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertCircle,
  Bell,
  BookOpen,
  Check,
  ChevronLeft,
  CreditCard,
  Folder,
  Home,
  Lock,
  Pencil,
  Plus,
  User,
} from "lucide-react";
import type { Asset } from "@/lib/stillhere-data";
import { contactLabel, useStillHereData } from "@/lib/stillhere-data";

type LegacySummaryMode = "profile" | "onboarding";

type LegacySummaryProps = {
  mode?: LegacySummaryMode;
};

type PlanSection =
  | "people"
  | "assets"
  | "documents"
  | "bills"
  | "digital"
  | "routines"
  | "wishes";

const sectionTitles: Record<PlanSection, string> = {
  people: "Important people",
  assets: "Property & assets",
  documents: "Important documents & clues",
  bills: "Bills & subscriptions",
  digital: "Digital & crypto",
  routines: "Future routines",
  wishes: "Personal wishes",
};

function GoogleMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.61 20.08H42V20H24v8h11.3C33.65 32.66 29.22 36 24 36c-6.63 0-12-5.37-12-12s5.37-12 12-12c3.06 0 5.84 1.15 7.96 3.04l5.66-5.66C34.05 6.05 29.27 4 24 4 12.95 4 4 12.95 4 24s8.95 20 20 20 20-8.95 20-20c0-1.34-.14-2.65-.39-3.92Z" />
      <path fill="#FF3D00" d="m6.31 14.69 6.57 4.82C14.66 15.11 18.96 12 24 12c3.06 0 5.84 1.15 7.96 3.04l5.66-5.66C34.05 6.05 29.27 4 24 4 16.32 4 9.66 8.34 6.31 14.69Z" />
      <path fill="#4CAF50" d="M24 44c5.17 0 9.86-1.98 13.41-5.19l-6.19-5.24C29.21 35.09 26.72 36 24 36c-5.2 0-9.62-3.32-11.28-7.95l-6.52 5.02C9.51 39.56 16.23 44 24 44Z" />
      <path fill="#1976D2" d="M43.61 20.08H42V20H24v8h11.3a12.04 12.04 0 0 1-4.09 5.57l6.19 5.24C36.97 39.2 44 34 44 24c0-1.34-.14-2.65-.39-3.92Z" />
    </svg>
  );
}

function compactList<T>(items: T[], limit: number) {
  return items.slice(0, limit);
}

function EmptySectionAction({
  action,
  body,
  heading,
  onClick,
}: {
  action: string;
  body: string;
  heading: string;
  onClick: () => void;
}) {
  return (
    <div className="summary-items">
      <div className="summary-empty">
        <strong>{heading}</strong>
        <span>{body}</span>
      </div>
      <button className="summary-additem" onClick={onClick} type="button">
        <Plus size={15} strokeWidth={2.4} />
        <span>{action}</span>
      </button>
    </div>
  );
}

export function LegacySummary({ mode = "profile" }: LegacySummaryProps) {
  const router = useRouter();
  const {
    data,
    addAsset,
    addBill,
    addContact,
    addDigitalAccount,
    addRoutine,
    addWish,
    updateAsset,
    updateBill,
    updateContact,
    updateDigitalAccount,
    updateRoutine,
    updateWish,
  } = useStillHereData();
  const [activeSection, setActiveSection] = useState<PlanSection | null>(null);
  const isOnboarding = mode === "onboarding";
  const backHref = isOnboarding ? "/onboarding/property" : "/profile";
  const doneHref = isOnboarding ? "/onboarding/success" : "/profile";
  const pageClassName = isOnboarding
    ? "summary-page"
    : "summary-page summary-page-in-app";
  const phoneClassName = isOnboarding
    ? "summary-phone"
    : "summary-phone summary-phone-in-app";

  const emergencyContact = data.contacts.find((contact) =>
    contact.roles.includes("emergency_contact"),
  );
  const familyMembers = compactList(
    data.contacts.filter(
      (contact) =>
        contact.roles.includes("family_member") &&
        contact.id !== emergencyContact?.id,
    ),
    3,
  );
  const primaryAsset = data.assets[0];
  const documentItems = compactList(
    data.assets
      .flatMap((asset) => [
        asset.documentsLocation.trim(),
        asset.notes.trim(),
      ])
      .filter(Boolean),
    4,
  );
  const readinessChecks = [
    Boolean(emergencyContact),
    data.assets.length > 0,
    documentItems.length > 0,
    data.digitalAccounts.length > 0,
    data.bills.length > 0,
    data.routines.length > 0,
    data.wishes.length > 0,
  ];
  const readiness = Math.round(
    (readinessChecks.filter(Boolean).length / readinessChecks.length) * 100,
  );
  const attentionCount =
    data.wishes.filter((wish) => !wish.recipientContactId.trim()).length +
    data.routines.filter(
      (routine) => !routine.recipientContactId.trim() && !routine.recipient.trim(),
    ).length;

  const go = (href: string) => () => router.push(href);
  const openSection = (section: PlanSection) => () => setActiveSection(section);
  const editButton = (label: string, onboardingHref: string, section: PlanSection) => (
    <button
      aria-label={label}
      className="summary-edit"
      onClick={isOnboarding ? go(onboardingHref) : openSection(section)}
      type="button"
    >
      <Pencil size={18} strokeWidth={2} />
    </button>
  );

  const sectionAction = (section: PlanSection, onboardingHref: string) =>
    isOnboarding ? go(onboardingHref) : openSection(section);

  return (
    <main className={pageClassName}>
      <section className={phoneClassName} aria-label="My legacy plan">
        <header className="summary-top">
          <button
            aria-label="Back"
            className="live-back"
            onClick={() => router.push(backHref)}
            type="button"
          >
            <ChevronLeft size={24} strokeWidth={2.4} />
          </button>
          <h1 className="summary-title">My Legacy Plan</h1>
          <p className="summary-subtitle">
            Your trusted people, property, documents, accounts, and wishes in
            one place.
          </p>
          {!isOnboarding ? (
            <div className="summary-readiness" aria-label="Legacy plan readiness">
              <span>
                <Check size={14} strokeWidth={2.6} />
                {readiness}% ready
              </span>
              <span className={attentionCount ? "warn" : ""}>
                <AlertCircle size={14} strokeWidth={2.4} />
                {attentionCount ? `${attentionCount} need attention` : "No urgent gaps"}
              </span>
            </div>
          ) : null}
        </header>

        <div className="summary-grid">
          <div className="summary-column">
            <article className="summary-card" id="people">
              <div className="summary-card-head">
                <h2>1. Important people</h2>
                {editButton("Edit important people", "/onboarding/review", "people")}
              </div>
              {emergencyContact ? (
                <div className="summary-contact">
                  <span className="summary-avatar lg" aria-hidden="true">
                    <User size={22} strokeWidth={2} />
                  </span>
                  <div>
                    <p className="summary-contact-role">
                      Primary emergency contact
                    </p>
                    <p className="summary-contact-name">
                      {contactLabel(emergencyContact)}
                    </p>
                    <p className="summary-contact-phone">
                      {emergencyContact.phone ||
                        emergencyContact.email ||
                        "Contact detail missing"}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="summary-empty">Add an emergency contact.</p>
              )}
              <hr className="summary-divider" />
              <p className="summary-subhead">Family members</p>
              <ul className="summary-people">
                {familyMembers.map((person) => (
                  <li key={person.id}>
                    <span className="summary-avatar" aria-hidden="true">
                      <User size={16} strokeWidth={2} />
                    </span>
                    <span className="summary-person-name">{person.name || "Unnamed"}</span>
                    <span className="summary-person-rel">
                      {person.relationship || "Relationship"}
                    </span>
                  </li>
                ))}
              </ul>
              {!data.contacts.length ? (
                <EmptySectionAction
                  action="Add person"
                  body="StillHere needs a real person you choose before any future verification path can be trusted."
                  heading="Add your first trusted person"
                  onClick={sectionAction("people", "/onboarding/review")}
                />
              ) : null}
            </article>

            <article className="summary-card" id="assets">
              <div className="summary-card-head">
                <h2>3. Property & assets</h2>
                {editButton("Edit property and assets", "/onboarding/property", "assets")}
              </div>
              {primaryAsset ? (
                <>
                  <div className="summary-contact">
                    <span className="summary-avatar lg" aria-hidden="true">
                      <Home size={22} strokeWidth={2} />
                    </span>
                    <p className="summary-contact-name">{primaryAsset.title}</p>
                  </div>
                  <dl className="summary-kv">
                    <div>
                      <dt>Type</dt>
                      <dd>{primaryAsset.type}</dd>
                    </div>
                    <div>
                      <dt>Address</dt>
                      <dd className={primaryAsset.address ? "" : "link"}>
                        {primaryAsset.address || "Add later"}
                      </dd>
                    </div>
                    <div>
                      <dt>Documents</dt>
                      <dd>{primaryAsset.documentsLocation || "Add location"}</dd>
                    </div>
                  </dl>
                </>
              ) : (
                <EmptySectionAction
                  action="Add asset"
                  body="Start with property, documents, accounts, or another item your trusted people may need context for later."
                  heading="Add your first asset"
                  onClick={sectionAction("assets", "/onboarding/property")}
                />
              )}
            </article>

            <article className="summary-card" id="bills">
              <div className="summary-card-head">
                <h2>5. Bills & subscriptions</h2>
                {editButton(
                  "Edit bills and subscriptions",
                  "/onboarding/legacy",
                  "bills",
                )}
              </div>
              <div className="summary-items">
                {data.bills.length ? (
                  compactList(data.bills, 3).map((bill) => (
                    <span className="summary-item" key={bill.id}>
                      <span className="summary-item-icon soft">
                        <CreditCard size={17} strokeWidth={2} />
                      </span>
                      <span>{bill.serviceName || "Untitled subscription"}</span>
                    </span>
                  ))
                ) : (
                  <div className="summary-empty">
                    <strong>No bills or subscriptions yet</strong>
                    <span>Add only the services trusted people may need to review later.</span>
                  </div>
                )}
                <button
                  className="summary-additem"
                  onClick={sectionAction("bills", "/onboarding/legacy")}
                  type="button"
                >
                  <Plus size={15} strokeWidth={2.4} />
                  <span>Add subscription</span>
                </button>
              </div>
            </article>
          </div>

          <div className="summary-column">
            <article className="summary-card" id="documents">
              <div className="summary-card-head">
                <h2>2. Important documents & clues</h2>
                {editButton(
                  "Edit important documents and clues",
                  "/onboarding/legacy",
                  "documents",
                )}
              </div>
              <div className="summary-items">
                {documentItems.length ? (
                  documentItems.map((item) => (
                    <span className="summary-item" key={item}>
                      <span className="summary-item-icon blue">
                        <Folder size={18} strokeWidth={2} />
                      </span>
                      <span>{item}</span>
                    </span>
                  ))
                ) : (
                  <div className="summary-empty">
                    <strong>No document locations yet</strong>
                    <span>Add locations or clues only after you are ready to review them.</span>
                  </div>
                )}
              </div>
            </article>

            <article className="summary-card" id="digital">
              <div className="summary-card-head">
                <h2>4. Digital & crypto</h2>
                {editButton("Edit digital and crypto", "/onboarding/legacy", "digital")}
              </div>
              {data.digitalAccounts.length ? (
                <ul className="summary-digital">
                  {compactList(data.digitalAccounts, 3).map((account) => (
                    <li key={account.id}>
                      {account.serviceName.toLowerCase().includes("google") ? (
                        <GoogleMark />
                      ) : (
                        <span className="brand-wallet" aria-hidden="true">
                          {(account.serviceName || "A").charAt(0)}
                        </span>
                      )}
                      <span>{account.serviceName || "Digital account"}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptySectionAction
                  action="Add account"
                  body="Add recovery context only. Do not store passwords, seed phrases, or raw secrets here."
                  heading="No digital accounts yet"
                  onClick={sectionAction("digital", "/onboarding/legacy")}
                />
              )}
              <div className="summary-note">
                <Lock size={15} strokeWidth={2} />
                <span>Passwords and seed phrases are not stored here.</span>
              </div>
            </article>

            <article className="summary-card" id="routines">
              <div className="summary-card-head">
                <h2>6. Future routines</h2>
                {editButton("Edit future routines", "/onboarding/legacy", "routines")}
              </div>
              <div className="summary-items">
                {data.routines.length ? (
                  compactList(data.routines, 3).map((routine) => (
                    <span className="summary-item" key={routine.id}>
                      <span className="summary-item-icon soft">
                        <Bell size={17} strokeWidth={2} />
                      </span>
                      <span>{routine.title || "Untitled routine"}</span>
                    </span>
                  ))
                ) : (
                  <div className="summary-empty">
                    <strong>No future routines yet</strong>
                    <span>Create a birthday, holiday, or one-time message only after you choose who should receive it.</span>
                  </div>
                )}
                <button
                  className="summary-additem"
                  onClick={sectionAction("routines", "/onboarding/legacy")}
                  type="button"
                >
                  <Plus size={15} strokeWidth={2.4} />
                  <span>Add routine</span>
                </button>
              </div>
            </article>

            <article className="summary-card" id="wishes">
              <div className="summary-card-head">
                <h2>7. Personal wishes</h2>
                {editButton("Edit personal wishes", "/journal", "wishes")}
              </div>
              <div className="summary-items">
                {data.wishes.length ? (
                  compactList(data.wishes, 3).map((wish) => (
                    <span className="summary-item" key={wish.id}>
                      <span className="summary-item-icon soft">
                        <BookOpen size={17} strokeWidth={2} />
                      </span>
                      <span>{wish.title || "Untitled wish"}</span>
                    </span>
                  ))
                ) : (
                  <div className="summary-empty">
                    <strong>No personal wishes yet</strong>
                    <span>Add a message or instruction, then assign who may see it after verified release gates.</span>
                  </div>
                )}
                <button
                  className="summary-additem"
                  onClick={sectionAction("wishes", "/journal")}
                  type="button"
                >
                  <Plus size={15} strokeWidth={2.4} />
                  <span>Add wish</span>
                </button>
              </div>
            </article>
          </div>
        </div>

        <div className="summary-foot">
          {isOnboarding ? (
            <div className="summary-foot-row">
              <button
                className="summary-foot-btn"
                onClick={go("/onboarding/legacy")}
                type="button"
              >
                <Pencil size={17} strokeWidth={2} />
                <span>Edit details</span>
              </button>
              <button
                className="summary-foot-btn"
                onClick={go("/onboarding/review")}
                type="button"
              >
                <Plus size={18} strokeWidth={2.2} />
                <span>Add more</span>
              </button>
            </div>
          ) : null}
          <button
            className="summary-save"
            onClick={() => router.push(doneHref)}
            type="button"
          >
            <span className="summary-save-icon" aria-hidden="true">
              <Check size={18} strokeWidth={3} />
            </span>
            <span>{isOnboarding ? "Save & finish" : "Done"}</span>
          </button>
        </div>
      </section>
      {activeSection ? (
        <div
          aria-label={`Edit ${sectionTitles[activeSection]}`}
          aria-modal="true"
          className="summary-editor-backdrop"
          role="dialog"
        >
          <section
            aria-label={`Edit ${sectionTitles[activeSection]}`}
            className="summary-editor-sheet"
          >
            <div className="summary-editor-head">
              <div>
                <p>Edit</p>
                <h2>{sectionTitles[activeSection]}</h2>
              </div>
              <button
                className="summary-editor-close"
                onClick={() => setActiveSection(null)}
                type="button"
              >
                Done
              </button>
            </div>

            {activeSection === "people" ? (
              <div className="summary-editor-list">
                {data.contacts.map((contact) => (
                  <div className="summary-editor-row" key={contact.id}>
                    <label>
                      <span>Name</span>
                      <input
                        onChange={(event) =>
                          updateContact(contact.id, { name: event.target.value })
                        }
                        placeholder="Name"
                        value={contact.name}
                      />
                    </label>
                    <label>
                      <span>Relationship</span>
                      <input
                        onChange={(event) =>
                          updateContact(contact.id, {
                            relationship: event.target.value,
                          })
                        }
                        placeholder="Relationship"
                        value={contact.relationship}
                      />
                    </label>
                    <label>
                      <span>Phone</span>
                      <input
                        onChange={(event) =>
                          updateContact(contact.id, { phone: event.target.value })
                        }
                        placeholder="Phone"
                        value={contact.phone}
                      />
                    </label>
                  </div>
                ))}
                <button className="summary-editor-add" onClick={addContact} type="button">
                  <Plus size={15} strokeWidth={2.4} />
                  Add person
                </button>
              </div>
            ) : null}

            {activeSection === "assets" ? (
              <div className="summary-editor-list">
                {data.assets.map((asset) => (
                  <div className="summary-editor-row" key={asset.id}>
                    <label>
                      <span>Title</span>
                      <input
                        onChange={(event) =>
                          updateAsset(asset.id, { title: event.target.value })
                        }
                        placeholder="Asset title"
                        value={asset.title}
                      />
                    </label>
                    <label>
                      <span>Type</span>
                      <select
                        onChange={(event) =>
                          updateAsset(asset.id, {
                            type: event.target.value as Asset["type"],
                          })
                        }
                        value={asset.type}
                      >
                        <option>Real Estate</option>
                        <option>Bank Account</option>
                        <option>Crypto Wallet</option>
                        <option>Vehicle</option>
                        <option>Other</option>
                      </select>
                    </label>
                    <label>
                      <span>Documents</span>
                      <input
                        onChange={(event) =>
                          updateAsset(asset.id, {
                            documentsLocation: event.target.value,
                          })
                        }
                        placeholder="Where supporting documents are kept"
                        value={asset.documentsLocation}
                      />
                    </label>
                  </div>
                ))}
                <button className="summary-editor-add" onClick={() => addAsset()} type="button">
                  <Plus size={15} strokeWidth={2.4} />
                  Add asset
                </button>
              </div>
            ) : null}

            {activeSection === "documents" ? (
              <div className="summary-editor-list">
                {data.assets.map((asset) => (
                  <div className="summary-editor-row" key={asset.id}>
                    <strong>{asset.title || "Asset"}</strong>
                    <label>
                      <span>Document location</span>
                      <input
                        onChange={(event) =>
                          updateAsset(asset.id, {
                            documentsLocation: event.target.value,
                          })
                        }
                        placeholder="Blue folder in bedroom drawer"
                        value={asset.documentsLocation}
                      />
                    </label>
                    <label>
                      <span>Notes or clues</span>
                      <textarea
                        onChange={(event) =>
                          updateAsset(asset.id, { notes: event.target.value })
                        }
                        placeholder="Helpful context for trusted people"
                        rows={2}
                        value={asset.notes}
                      />
                    </label>
                  </div>
                ))}
                <button className="summary-editor-add" onClick={() => addAsset()} type="button">
                  <Plus size={15} strokeWidth={2.4} />
                  Add document clue
                </button>
              </div>
            ) : null}

            {activeSection === "bills" ? (
              <div className="summary-editor-list">
                {data.bills.map((bill) => (
                  <div className="summary-editor-row" key={bill.id}>
                    <label>
                      <span>Service</span>
                      <input
                        onChange={(event) =>
                          updateBill(bill.id, {
                            serviceName: event.target.value,
                          })
                        }
                        placeholder="Phone bill"
                        value={bill.serviceName}
                      />
                    </label>
                    <label>
                      <span>Category</span>
                      <input
                        onChange={(event) =>
                          updateBill(bill.id, { category: event.target.value })
                        }
                        placeholder="Utilities"
                        value={bill.category}
                      />
                    </label>
                    <label>
                      <span>Notes</span>
                      <textarea
                        onChange={(event) =>
                          updateBill(bill.id, { notes: event.target.value })
                        }
                        placeholder="What should happen later"
                        rows={2}
                        value={bill.notes}
                      />
                    </label>
                  </div>
                ))}
                <button className="summary-editor-add" onClick={addBill} type="button">
                  <Plus size={15} strokeWidth={2.4} />
                  Add subscription
                </button>
              </div>
            ) : null}

            {activeSection === "digital" ? (
              <div className="summary-editor-list">
                {data.digitalAccounts.map((account) => (
                  <div className="summary-editor-row" key={account.id}>
                    <label>
                      <span>Service</span>
                      <input
                        onChange={(event) =>
                          updateDigitalAccount(account.id, {
                            serviceName: event.target.value,
                          })
                        }
                        placeholder="Google account"
                        value={account.serviceName}
                      />
                    </label>
                    <label>
                      <span>Login URL</span>
                      <input
                        onChange={(event) =>
                          updateDigitalAccount(account.id, {
                            loginUrl: event.target.value,
                          })
                        }
                        placeholder="https://..."
                        value={account.loginUrl}
                      />
                    </label>
                    <label>
                      <span>Recovery notes</span>
                      <textarea
                        onChange={(event) =>
                          updateDigitalAccount(account.id, {
                            recoveryInstructions: event.target.value,
                          })
                        }
                        placeholder="Do not store passwords or seed phrases here"
                        rows={2}
                        value={account.recoveryInstructions}
                      />
                    </label>
                  </div>
                ))}
                <button className="summary-editor-add" onClick={addDigitalAccount} type="button">
                  <Plus size={15} strokeWidth={2.4} />
                  Add digital account
                </button>
              </div>
            ) : null}

            {activeSection === "routines" ? (
              <div className="summary-editor-list">
                {data.routines.map((routine) => (
                  <div className="summary-editor-row" key={routine.id}>
                    <label>
                      <span>Title</span>
                      <input
                        onChange={(event) =>
                          updateRoutine(routine.id, {
                            title: event.target.value,
                          })
                        }
                        placeholder="Birthday wish"
                        value={routine.title}
                      />
                    </label>
                    <label>
                      <span>Recipient</span>
                      <input
                        onChange={(event) =>
                          updateRoutine(routine.id, {
                            recipient: event.target.value,
                          })
                        }
                        placeholder="Recipient"
                        value={routine.recipient}
                      />
                    </label>
                    <label>
                      <span>Message</span>
                      <textarea
                        onChange={(event) =>
                          updateRoutine(routine.id, {
                            actionMessage: event.target.value,
                          })
                        }
                        placeholder="What should StillHere send later"
                        rows={2}
                        value={routine.actionMessage}
                      />
                    </label>
                  </div>
                ))}
                <button className="summary-editor-add" onClick={() => addRoutine()} type="button">
                  <Plus size={15} strokeWidth={2.4} />
                  Add routine
                </button>
              </div>
            ) : null}

            {activeSection === "wishes" ? (
              <div className="summary-editor-list">
                {data.wishes.map((wish) => (
                  <div className="summary-editor-row" key={wish.id}>
                    <label>
                      <span>Title</span>
                      <input
                        onChange={(event) =>
                          updateWish(wish.id, { title: event.target.value })
                        }
                        placeholder="Wish title"
                        value={wish.title}
                      />
                    </label>
                    <label>
                      <span>Recipient</span>
                      <select
                        onChange={(event) =>
                          updateWish(wish.id, {
                            recipientContactId: event.target.value,
                          })
                        }
                        value={wish.recipientContactId}
                      >
                        <option value="">Unassigned</option>
                        {data.contacts.map((contact) => (
                          <option key={contact.id} value={contact.id}>
                            {contactLabel(contact)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Message</span>
                      <textarea
                        onChange={(event) =>
                          updateWish(wish.id, { message: event.target.value })
                        }
                        placeholder="What should trusted people know?"
                        rows={2}
                        value={wish.message}
                      />
                    </label>
                  </div>
                ))}
                <button className="summary-editor-add" onClick={addWish} type="button">
                  <Plus size={15} strokeWidth={2.4} />
                  Add wish
                </button>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </main>
  );
}
