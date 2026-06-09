"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  ChevronLeft,
  CreditCard,
  Folder,
  Home,
  Image as ImageIcon,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  User,
} from "lucide-react";
import { contactLabel, useStillHereData } from "@/lib/stillhere-data";

function EmptyItem({ label }: { label: string }) {
  return (
    <span className="summary-item">
      <span className="summary-item-icon soft">
        <Plus size={15} strokeWidth={2.4} />
      </span>
      {label}
    </span>
  );
}

export default function OnboardingFinalReviewPage() {
  const router = useRouter();
  const { data } = useStillHereData();

  const emergencyContact = data.contacts.find((contact) =>
    contact.roles.includes("emergency_contact"),
  );
  const familyMembers = data.contacts.filter((contact) =>
    contact.roles.includes("family_member"),
  );
  const deathVerifier = data.contacts.find((contact) =>
    contact.roles.includes("death_verifier"),
  );
  const completedSignals = [
    data.contacts.some((contact) => contact.name.trim()),
    Boolean(emergencyContact),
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
      <section className="summary-phone" aria-label="Final review summary">
        <header className="summary-top">
          <button
            aria-label="Back"
            className="live-back"
            onClick={() => router.push("/onboarding/summary")}
            type="button"
          >
            <ChevronLeft size={24} strokeWidth={2.4} />
          </button>
          <h1 className="summary-title">Review Summary</h1>
          <p className="summary-subtitle">
            Here is what your agent captured.
            <br />
            You can go back and edit anything.
          </p>
        </header>

        <div className="summary-progress">
          <span className="summary-progress-label">Setup progress</span>
          <div className="summary-progress-track" aria-hidden="true">
            <div className="summary-progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="summary-progress-pct">
            <strong>{progress}%</strong>
            <span>ready to review</span>
          </div>
        </div>

        <div className="summary-grid">

          {/* Death verifier — who confirms your status */}
          <article className="summary-card" style={{ borderColor: deathVerifier ? "#d1fae5" : "#fde68a", background: deathVerifier ? "#f0fdf4" : "#fffbeb" }}>
            <div className="summary-card-head">
              <h2 className="flex items-center gap-2">
                <ShieldCheck size={16} className={deathVerifier ? "text-green-600" : "text-amber-500"} />
                Status verifier
              </h2>
              <Link href="/profile/plan/people" aria-label="Set status verifier">
                <Pencil className="summary-edit" size={18} strokeWidth={2} />
              </Link>
            </div>
            {deathVerifier ? (
              <div className="summary-contact">
                <span className="summary-avatar lg" aria-hidden="true">
                  <ShieldCheck size={22} strokeWidth={2} className="text-green-600" />
                </span>
                <div>
                  <p className="summary-contact-role">Will confirm your status</p>
                  <p className="summary-contact-name">{contactLabel(deathVerifier)}</p>
                  <p className="summary-contact-phone">{deathVerifier.phone || deathVerifier.email || "Contact detail missing"}</p>
                </div>
              </div>
            ) : (
              <div>
                <EmptyItem label="No status verifier set" />
                <p className="mt-2 text-xs text-amber-700">
                  Add someone from People who will confirm your status if StillHere can't reach you.
                </p>
                <Link href="/profile/plan/people" className="mt-3 inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1.5 text-xs font-bold text-white">
                  <Plus size={13} /> Add verifier
                </Link>
              </div>
            )}
          </article>

          <article className="summary-card">
            <div className="summary-card-head">
              <h2>1. Important people</h2>
              <Link href="/onboarding/summary" aria-label="Edit people">
                <Pencil className="summary-edit" size={18} strokeWidth={2} />
              </Link>
            </div>

            {emergencyContact ? (
              <div className="summary-contact">
                <span className="summary-avatar lg" aria-hidden="true">
                  <User size={22} strokeWidth={2} />
                </span>
                <div>
                  <p className="summary-contact-role">Primary emergency contact</p>
                  <p className="summary-contact-name">
                    {contactLabel(emergencyContact)}
                  </p>
                  <p className="summary-contact-phone">
                    {emergencyContact.phone || emergencyContact.email || "Contact detail missing"}
                  </p>
                </div>
              </div>
            ) : (
              <EmptyItem label="Emergency contact missing" />
            )}

            <hr className="summary-divider" />
            <p className="summary-subhead">Family members</p>
            {familyMembers.length ? (
              <ul className="summary-people">
                {familyMembers.slice(0, 4).map((contact) => (
                  <li key={contact.id}>
                    <span className="summary-avatar" aria-hidden="true">
                      <User size={16} strokeWidth={2} />
                    </span>
                    <span className="summary-person-name">
                      {contact.name || "Unnamed person"}
                    </span>
                    <span className="summary-person-rel">
                      {contact.relationship || "Add relation"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyItem label="Add family members later" />
            )}
          </article>

          <article className="summary-card">
            <div className="summary-card-head">
              <h2>2. Documents & clues</h2>
              <Link href="/onboarding/summary" aria-label="Edit documents">
                <Pencil className="summary-edit" size={18} strokeWidth={2} />
              </Link>
            </div>
            <div className="summary-items">
              {data.assets.some((asset) => asset.documentsLocation || asset.notes) ? (
                data.assets
                  .filter((asset) => asset.documentsLocation || asset.notes)
                  .slice(0, 4)
                  .map((asset) => (
                    <span className="summary-item" key={`${asset.id}-clue`}>
                      <span className="summary-item-icon blue">
                        <Folder size={18} strokeWidth={2} />
                      </span>
                      {asset.documentsLocation || asset.notes}
                    </span>
                  ))
              ) : (
                <EmptyItem label="Add document clues later" />
              )}
            </div>
          </article>

          <article className="summary-card">
            <div className="summary-card-head">
              <h2>3. Assets</h2>
              <Link href="/onboarding/summary" aria-label="Edit assets">
                <Pencil className="summary-edit" size={18} strokeWidth={2} />
              </Link>
            </div>
            {data.assets.length ? (
              data.assets.slice(0, 3).map((asset) => (
                <div className="summary-contact mb-3" key={asset.id}>
                  <span className="summary-avatar lg" aria-hidden="true">
                    <Home size={22} strokeWidth={2} />
                  </span>
                  <div>
                    <p className="summary-contact-role">{asset.type}</p>
                    <p className="summary-contact-name">
                      {asset.title || "Untitled asset"}
                    </p>
                    <p className="summary-contact-phone">
                      {asset.address || asset.documentsLocation || "Details missing"}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <EmptyItem label="Add assets later" />
            )}
          </article>

          <article className="summary-card">
            <div className="summary-card-head">
              <h2>4. Digital & crypto</h2>
              <Link href="/onboarding/summary" aria-label="Edit digital accounts">
                <Pencil className="summary-edit" size={18} strokeWidth={2} />
              </Link>
            </div>
            <ul className="summary-digital">
              {data.digitalAccounts.length ? (
                data.digitalAccounts.slice(0, 4).map((account) => (
                  <li key={account.id}>
                    <span className="summary-item-icon blue" aria-hidden="true">
                      <Lock size={16} strokeWidth={2} />
                    </span>
                    <span>
                      {account.serviceName || "Digital account"}
                      {account.accountEmail ? ` - ${account.accountEmail}` : ""}
                    </span>
                  </li>
                ))
              ) : (
                <li>
                  <Lock size={18} strokeWidth={2} />
                  Add digital accounts later
                </li>
              )}
            </ul>
            <div className="summary-note">
              <Lock size={15} strokeWidth={2} />
              Sensitive details should be encrypted by the backend.
            </div>
          </article>

          <article className="summary-card">
            <div className="summary-card-head">
              <h2>5. Bills & subscriptions</h2>
              <Link href="/onboarding/summary" aria-label="Edit bills">
                <Pencil className="summary-edit" size={18} strokeWidth={2} />
              </Link>
            </div>
            <div className="summary-items">
              {data.bills.length ? (
                data.bills.slice(0, 4).map((bill) => (
                  <span className="summary-item" key={bill.id}>
                    <span className="summary-item-icon soft">
                      <CreditCard size={17} strokeWidth={2} />
                    </span>
                    {bill.serviceName || "Untitled bill"} - {bill.status}
                  </span>
                ))
              ) : (
                <EmptyItem label="Add bills later" />
              )}
            </div>
          </article>

          <article className="summary-card">
            <div className="summary-card-head">
              <h2>6. Personal wishes</h2>
              <Link href="/onboarding/summary" aria-label="Edit wishes">
                <Pencil className="summary-edit" size={18} strokeWidth={2} />
              </Link>
            </div>
            <div className="summary-items">
              {data.wishes.length ? (
                data.wishes.slice(0, 4).map((wish) => (
                  <span className="summary-item" key={wish.id}>
                    <span className="summary-item-icon soft">
                      {wish.channel === "Voice call" ? (
                        <ImageIcon size={17} strokeWidth={2} />
                      ) : (
                        <BookOpen size={17} strokeWidth={2} />
                      )}
                    </span>
                    {wish.title || wish.message || "Untitled wish"}
                  </span>
                ))
              ) : (
                <EmptyItem label="Add wishes later" />
              )}
            </div>
          </article>
        </div>

        <div className="summary-foot">
          <div className="summary-foot-row">
            <button
              className="summary-foot-btn"
              onClick={() => router.push("/onboarding/summary")}
              type="button"
            >
              <Pencil size={17} strokeWidth={2} />
              Back to edit
            </button>
            <button
              className="summary-foot-btn"
              onClick={() => router.push("/onboarding/summary")}
              type="button"
            >
              <Plus size={18} strokeWidth={2.2} />
              Add more
            </button>
          </div>
          <button
            className="summary-save"
            onClick={() => router.push("/onboarding/success")}
            type="button"
          >
            <span className="summary-save-icon" aria-hidden="true">
              <Check size={18} strokeWidth={3} />
            </span>
            Finish setup
          </button>
        </div>
      </section>
    </main>
  );
}
