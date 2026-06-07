"use client";

import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  ChevronLeft,
  CreditCard,
  Folder,
  Home,
  Lock,
  Pencil,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import {
  Asset,
  BillSubscription,
  ContactRole,
  DigitalAccount,
  PersonalWish,
  contactLabel,
  useStillHereData,
} from "@/lib/stillhere-data";

const contactRoles: { label: string; value: ContactRole }[] = [
  { label: "Family", value: "family_member" },
  { label: "Emergency", value: "emergency_contact" },
  { label: "Recipient", value: "legacy_recipient" },
];

const assetTypes: Asset["type"][] = [
  "Real Estate",
  "Bank Account",
  "Crypto Wallet",
  "Vehicle",
  "Other",
];

const billCycles: BillSubscription["billingCycle"][] = [
  "Monthly",
  "Annual",
  "One-time",
  "Unknown",
];

const billStatuses: BillSubscription["status"][] = [
  "Active",
  "Review later",
  "Cancel after release",
];

const digitalSensitivity: DigitalAccount["sensitivityLevel"][] = [
  "Low",
  "Medium",
  "High",
];

const wishChannels: PersonalWish["channel"][] = [
  "Voice call",
  "Text message",
  "Email",
  "WhatsApp",
];

const wishFrequencies: PersonalWish["frequency"][] = [
  "One-time",
  "Annual",
  "Monthly",
];

export default function OnboardingSummaryPage() {
  const router = useRouter();
  const {
    data,
    addAsset,
    addBill,
    addContact,
    addDigitalAccount,
    addWish,
    removeAsset,
    removeBill,
    removeContact,
    removeDigitalAccount,
    removeWish,
    updateAsset,
    updateBill,
    updateContact,
    updateDigitalAccount,
    updateWish,
  } = useStillHereData();

  const completedSignals = [
    data.contacts.some((contact) => contact.name.trim()),
    data.contacts.some((contact) => contact.roles.includes("emergency_contact")),
    data.assets.some((asset) => asset.title.trim()),
    data.assets.some((asset) => asset.documentsLocation.trim()),
    data.bills.some((bill) => bill.serviceName.trim()),
    data.digitalAccounts.some((account) => account.serviceName.trim()),
    data.wishes.some((wish) => wish.title.trim() || wish.message.trim()),
  ];
  const progress = Math.round(
    (completedSignals.filter(Boolean).length / completedSignals.length) * 100,
  );

  return (
    <main className="summary-page">
      <section className="summary-phone" aria-label="Review summary">
        <header className="summary-top">
          <button
            aria-label="Back"
            className="live-back"
            onClick={() => router.push("/onboarding/property")}
            type="button"
          >
            <ChevronLeft size={24} strokeWidth={2.4} />
          </button>
          <h1 className="summary-title">Review Summary</h1>
          <p className="summary-subtitle">
            Everything here can be edited now.
            <br />
            You can also add more details later.
          </p>
        </header>

        <div className="summary-progress">
          <span className="summary-progress-label">Setup progress</span>
          <div className="summary-progress-track" aria-hidden="true">
            <div className="summary-progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="summary-progress-pct">
            <strong>{progress}%</strong>
            <span>editable setup</span>
          </div>
        </div>

        <div className="summary-grid summary-grid-editable">
          <article className="summary-card">
            <div className="summary-card-head">
              <h2>1. Important people</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>

            <div className="summary-form-list">
              {data.contacts.map((contact) => (
                <div className="summary-form-row" key={contact.id}>
                  <div className="summary-form-row-head">
                    <span className="summary-avatar" aria-hidden="true">
                      <User size={16} strokeWidth={2} />
                    </span>
                    <select
                      className="summary-select compact"
                      onChange={(event) =>
                        updateContact(contact.id, {
                          roles: [event.target.value as ContactRole],
                        })
                      }
                      value={
                        contact.roles.includes("emergency_contact")
                          ? "emergency_contact"
                          : contact.roles.includes("legacy_recipient")
                            ? "legacy_recipient"
                            : "family_member"
                      }
                    >
                      {contactRoles.map((role) => (
                        <option key={role.value} value={role.value}>
                          {role.label}
                        </option>
                      ))}
                    </select>
                    <button
                      aria-label="Remove person"
                      className="summary-remove"
                      onClick={() => removeContact(contact.id)}
                      type="button"
                    >
                      <Trash2 size={15} strokeWidth={2.2} />
                    </button>
                  </div>
                  <div className="summary-inline-fields">
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateContact(contact.id, { name: event.target.value })
                      }
                      placeholder="Name"
                      value={contact.name}
                    />
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateContact(contact.id, {
                          relationship: event.target.value,
                        })
                      }
                      placeholder="Relationship"
                      value={contact.relationship}
                    />
                  </div>
                  <div className="summary-inline-fields">
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateContact(contact.id, { phone: event.target.value })
                      }
                      placeholder="Phone"
                      value={contact.phone}
                    />
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateContact(contact.id, { email: event.target.value })
                      }
                      placeholder="Email"
                      value={contact.email}
                    />
                  </div>
                  <input
                    className="summary-input"
                    onChange={(event) =>
                      updateContact(contact.id, { note: event.target.value })
                    }
                    placeholder="Note"
                    value={contact.note}
                  />
                </div>
              ))}
            </div>

            <button className="summary-additem" onClick={addContact} type="button">
              <Plus size={15} strokeWidth={2.4} />
              Add person
            </button>
          </article>

          <article className="summary-card">
            <div className="summary-card-head">
              <h2>2. Documents & clues</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>

            <div className="summary-form-list">
              {data.assets.map((asset) => (
                <div className="summary-form-row" key={`${asset.id}-docs`}>
                  <div className="summary-form-row-head">
                    <span className="summary-item-icon blue" aria-hidden="true">
                      <Folder size={17} strokeWidth={2} />
                    </span>
                    <strong>{asset.title || "Untitled asset"}</strong>
                  </div>
                  <input
                    className="summary-input"
                    onChange={(event) =>
                      updateAsset(asset.id, {
                        documentsLocation: event.target.value,
                      })
                    }
                    placeholder="Where are the documents?"
                    value={asset.documentsLocation}
                  />
                  <input
                    className="summary-input"
                    onChange={(event) =>
                      updateAsset(asset.id, { notes: event.target.value })
                    }
                    placeholder="Clues or notes"
                    value={asset.notes}
                  />
                </div>
              ))}
            </div>

            <button className="summary-additem" onClick={() => addAsset()} type="button">
              <Plus size={15} strokeWidth={2.4} />
              Add document clue
            </button>
          </article>

          <article className="summary-card">
            <div className="summary-card-head">
              <h2>3. Assets</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>

            <div className="summary-form-list">
              {data.assets.map((asset) => (
                <div className="summary-form-row" key={asset.id}>
                  <div className="summary-form-row-head">
                    <span className="summary-avatar" aria-hidden="true">
                      <Home size={16} strokeWidth={2} />
                    </span>
                    <select
                      className="summary-select compact"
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
                    <button
                      aria-label="Remove asset"
                      className="summary-remove"
                      onClick={() => removeAsset(asset.id)}
                      type="button"
                    >
                      <Trash2 size={15} strokeWidth={2.2} />
                    </button>
                  </div>
                  <div className="summary-inline-fields">
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateAsset(asset.id, { title: event.target.value })
                      }
                      placeholder="Asset name"
                      value={asset.title}
                    />
                    <select
                      className="summary-select"
                      onChange={(event) =>
                        updateAsset(asset.id, {
                          sensitivityLevel: event.target
                            .value as Asset["sensitivityLevel"],
                        })
                      }
                      value={asset.sensitivityLevel}
                    >
                      {digitalSensitivity.map((level) => (
                        <option key={level}>{level}</option>
                      ))}
                    </select>
                  </div>
                  <input
                    className="summary-input"
                    onChange={(event) =>
                      updateAsset(asset.id, { address: event.target.value })
                    }
                    placeholder="Address or location"
                    value={asset.address}
                  />
                  <select
                    className="summary-select"
                    onChange={(event) =>
                      updateAsset(asset.id, {
                        beneficiaryContactId: event.target.value,
                      })
                    }
                    value={asset.beneficiaryContactId}
                  >
                    <option value="">Beneficiary: add later</option>
                    {data.contacts.map((contact) => (
                      <option key={contact.id} value={contact.id}>
                        {contactLabel(contact)}
                      </option>
                    ))}
                  </select>
                  <input
                    className="summary-input"
                    onChange={(event) =>
                      updateAsset(asset.id, {
                        accessDetails: event.target.value,
                      })
                    }
                    placeholder="Access details"
                    value={asset.accessDetails}
                  />
                </div>
              ))}
            </div>

            <button className="summary-additem" onClick={() => addAsset()} type="button">
              <Plus size={15} strokeWidth={2.4} />
              Add asset
            </button>
          </article>

          <article className="summary-card">
            <div className="summary-card-head">
              <h2>4. Digital & crypto</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>

            <div className="summary-form-list">
              {data.digitalAccounts.map((account) => (
                <div className="summary-form-row" key={account.id}>
                  <div className="summary-form-row-head">
                    <span className="summary-item-icon blue" aria-hidden="true">
                      <Lock size={16} strokeWidth={2} />
                    </span>
                    <select
                      className="summary-select compact"
                      onChange={(event) =>
                        updateDigitalAccount(account.id, {
                          sensitivityLevel: event.target
                            .value as DigitalAccount["sensitivityLevel"],
                        })
                      }
                      value={account.sensitivityLevel}
                    >
                      {digitalSensitivity.map((level) => (
                        <option key={level}>{level}</option>
                      ))}
                    </select>
                    <button
                      aria-label="Remove digital account"
                      className="summary-remove"
                      onClick={() => removeDigitalAccount(account.id)}
                      type="button"
                    >
                      <Trash2 size={15} strokeWidth={2.2} />
                    </button>
                  </div>
                  <div className="summary-inline-fields">
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateDigitalAccount(account.id, {
                          serviceName: event.target.value,
                        })
                      }
                      placeholder="Service"
                      value={account.serviceName}
                    />
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateDigitalAccount(account.id, {
                          accountEmail: event.target.value,
                        })
                      }
                      placeholder="Account email"
                      value={account.accountEmail}
                    />
                  </div>
                  <div className="summary-inline-fields">
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateDigitalAccount(account.id, {
                          username: event.target.value,
                        })
                      }
                      placeholder="Username"
                      value={account.username}
                    />
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateDigitalAccount(account.id, {
                          loginUrl: event.target.value,
                        })
                      }
                      placeholder="Login URL"
                      value={account.loginUrl}
                    />
                  </div>
                  <textarea
                    className="summary-textarea"
                    onChange={(event) =>
                      updateDigitalAccount(account.id, {
                        recoveryInstructions: event.target.value,
                      })
                    }
                    placeholder="Recovery instructions"
                    rows={2}
                    value={account.recoveryInstructions}
                  />
                </div>
              ))}
            </div>

            <button
              className="summary-additem"
              onClick={addDigitalAccount}
              type="button"
            >
              <Plus size={15} strokeWidth={2.4} />
              Add digital account
            </button>
          </article>

          <article className="summary-card">
            <div className="summary-card-head">
              <h2>5. Bills & subscriptions</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>

            <div className="summary-form-list">
              {data.bills.map((bill) => (
                <div className="summary-form-row" key={bill.id}>
                  <div className="summary-form-row-head">
                    <span className="summary-item-icon soft" aria-hidden="true">
                      <CreditCard size={16} strokeWidth={2} />
                    </span>
                    <select
                      className="summary-select compact"
                      onChange={(event) =>
                        updateBill(bill.id, {
                          status: event.target.value as BillSubscription["status"],
                        })
                      }
                      value={bill.status}
                    >
                      {billStatuses.map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                    <button
                      aria-label="Remove bill"
                      className="summary-remove"
                      onClick={() => removeBill(bill.id)}
                      type="button"
                    >
                      <Trash2 size={15} strokeWidth={2.2} />
                    </button>
                  </div>
                  <div className="summary-inline-fields">
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateBill(bill.id, {
                          serviceName: event.target.value,
                        })
                      }
                      placeholder="Service"
                      value={bill.serviceName}
                    />
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateBill(bill.id, { category: event.target.value })
                      }
                      placeholder="Category"
                      value={bill.category}
                    />
                  </div>
                  <div className="summary-inline-fields">
                    <select
                      className="summary-select"
                      onChange={(event) =>
                        updateBill(bill.id, {
                          billingCycle: event.target
                            .value as BillSubscription["billingCycle"],
                        })
                      }
                      value={bill.billingCycle}
                    >
                      {billCycles.map((cycle) => (
                        <option key={cycle}>{cycle}</option>
                      ))}
                    </select>
                    <input
                      className="summary-input"
                      onChange={(event) =>
                        updateBill(bill.id, { amount: event.target.value })
                      }
                      placeholder="Amount"
                      value={bill.amount}
                    />
                  </div>
                  <input
                    className="summary-input"
                    onChange={(event) =>
                      updateBill(bill.id, { accountEmail: event.target.value })
                    }
                    placeholder="Account email"
                    value={bill.accountEmail}
                  />
                  <textarea
                    className="summary-textarea"
                    onChange={(event) =>
                      updateBill(bill.id, {
                        cancelInstructions: event.target.value,
                      })
                    }
                    placeholder="Cancel instructions"
                    rows={2}
                    value={bill.cancelInstructions}
                  />
                  <input
                    className="summary-input"
                    onChange={(event) =>
                      updateBill(bill.id, { notes: event.target.value })
                    }
                    placeholder="Notes"
                    value={bill.notes}
                  />
                </div>
              ))}
            </div>

            <button className="summary-additem" onClick={addBill} type="button">
              <Plus size={15} strokeWidth={2.4} />
              Add bill
            </button>
          </article>

          <article className="summary-card">
            <div className="summary-card-head">
              <h2>6. Personal wishes</h2>
              <Pencil className="summary-edit" size={18} strokeWidth={2} />
            </div>

            <div className="summary-form-list">
              {data.wishes.map((wish) => (
                <div className="summary-form-row" key={wish.id}>
                  <div className="summary-form-row-head">
                    <span className="summary-item-icon soft" aria-hidden="true">
                      <BookOpen size={16} strokeWidth={2} />
                    </span>
                    <select
                      className="summary-select compact"
                      onChange={(event) =>
                        updateWish(wish.id, {
                          frequency: event.target
                            .value as PersonalWish["frequency"],
                        })
                      }
                      value={wish.frequency}
                    >
                      {wishFrequencies.map((frequency) => (
                        <option key={frequency}>{frequency}</option>
                      ))}
                    </select>
                    <button
                      aria-label="Remove wish"
                      className="summary-remove"
                      onClick={() => removeWish(wish.id)}
                      type="button"
                    >
                      <Trash2 size={15} strokeWidth={2.2} />
                    </button>
                  </div>
                  <input
                    className="summary-input"
                    onChange={(event) =>
                      updateWish(wish.id, { title: event.target.value })
                    }
                    placeholder="Wish title"
                    value={wish.title}
                  />
                  <div className="summary-inline-fields">
                    <select
                      className="summary-select"
                      onChange={(event) =>
                        updateWish(wish.id, {
                          recipientContactId: event.target.value,
                        })
                      }
                      value={wish.recipientContactId}
                    >
                      <option value="">Recipient: add later</option>
                      {data.contacts.map((contact) => (
                        <option key={contact.id} value={contact.id}>
                          {contactLabel(contact)}
                        </option>
                      ))}
                    </select>
                    <select
                      className="summary-select"
                      onChange={(event) =>
                        updateWish(wish.id, {
                          channel: event.target.value as PersonalWish["channel"],
                        })
                      }
                      value={wish.channel}
                    >
                      {wishChannels.map((channel) => (
                        <option key={channel}>{channel}</option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    className="summary-textarea"
                    onChange={(event) =>
                      updateWish(wish.id, { message: event.target.value })
                    }
                    placeholder="Message or instruction"
                    rows={3}
                    value={wish.message}
                  />
                </div>
              ))}
            </div>

            <button className="summary-additem" onClick={addWish} type="button">
              <Plus size={15} strokeWidth={2.4} />
              Add wish
            </button>
          </article>
        </div>

        <div className="summary-note">
          <Lock size={15} strokeWidth={2} />
          Sensitive values are editable here for the demo. The backend should
          encrypt or hash secrets before production storage.
        </div>

        <div className="summary-foot">
          <div className="summary-foot-row">
            <button
              className="summary-foot-btn"
              onClick={() => router.push("/onboarding/final-review")}
              type="button"
            >
              <Pencil size={17} strokeWidth={2} />
              Review now
            </button>
            <button className="summary-foot-btn" onClick={() => addAsset()} type="button">
              <Plus size={18} strokeWidth={2.2} />
              Add asset
            </button>
          </div>
          <button
            className="summary-save"
            onClick={() => router.push("/onboarding/final-review")}
            type="button"
          >
            <span className="summary-save-icon" aria-hidden="true">
              <Check size={18} strokeWidth={3} />
            </span>
            Save & review
          </button>
        </div>
      </section>
    </main>
  );
}
