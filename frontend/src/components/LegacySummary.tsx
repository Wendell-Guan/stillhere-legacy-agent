"use client";

import { useRouter } from "next/navigation";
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
import { contactLabel, useStillHereData } from "@/lib/stillhere-data";

type LegacySummaryMode = "profile" | "onboarding";

type LegacySummaryProps = {
  mode?: LegacySummaryMode;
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

export function LegacySummary({ mode = "profile" }: LegacySummaryProps) {
  const router = useRouter();
  const { data } = useStillHereData();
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
  const profileHref = (section: string) => `/profile/plan#${section}`;
  const editButton = (label: string, onboardingHref: string, section: string) => (
    <button
      aria-label={label}
      className="summary-edit"
      onClick={go(isOnboarding ? onboardingHref : profileHref(section))}
      type="button"
    >
      <Pencil size={18} strokeWidth={2} />
    </button>
  );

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
                <div className="summary-items">
                  <button
                    className="summary-additem"
                    onClick={go(isOnboarding ? "/onboarding/property" : profileHref("assets"))}
                    type="button"
                  >
                    <Plus size={15} strokeWidth={2.4} />
                    <span>Add property or asset</span>
                  </button>
                </div>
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
                {compactList(data.bills, 3).map((bill) => (
                  <span className="summary-item" key={bill.id}>
                    <span className="summary-item-icon soft">
                      <CreditCard size={17} strokeWidth={2} />
                    </span>
                    <span>{bill.serviceName || "Untitled subscription"}</span>
                  </span>
                ))}
                <button
                  className="summary-additem"
                  onClick={go(isOnboarding ? "/onboarding/legacy" : profileHref("bills"))}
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
                  <span className="summary-empty">Add document locations.</span>
                )}
              </div>
            </article>

            <article className="summary-card" id="digital">
              <div className="summary-card-head">
                <h2>4. Digital & crypto</h2>
                {editButton("Edit digital and crypto", "/onboarding/legacy", "digital")}
              </div>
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
                {compactList(data.routines, 3).map((routine) => (
                  <span className="summary-item" key={routine.id}>
                    <span className="summary-item-icon soft">
                      <Bell size={17} strokeWidth={2} />
                    </span>
                    <span>{routine.title || "Untitled routine"}</span>
                  </span>
                ))}
                <button
                  className="summary-additem"
                  onClick={go(isOnboarding ? "/onboarding/legacy" : profileHref("routines"))}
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
                {compactList(data.wishes, 3).map((wish) => (
                  <span className="summary-item" key={wish.id}>
                    <span className="summary-item-icon soft">
                      <BookOpen size={17} strokeWidth={2} />
                    </span>
                    <span>{wish.title || "Untitled wish"}</span>
                  </span>
                ))}
                <button
                  className="summary-additem"
                  onClick={go(isOnboarding ? "/journal" : "/journal/new")}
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
    </main>
  );
}
