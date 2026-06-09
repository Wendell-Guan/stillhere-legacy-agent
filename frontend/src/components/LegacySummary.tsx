"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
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
import { ReadinessPanel } from "@/components/ReadinessPanel";
import {
  ASSET_UI_TYPES,
  BILL_STATUSES,
  BILLING_CYCLES,
  PLAN_MODULES,
} from "@/lib/stillhere-contract";
import {
  contactLabel,
  createId,
  type Asset,
  type BillSubscription,
  type Contact,
  type DigitalAccount,
  type PersonalWish,
  type Routine,
  type StillHereData,
  useStillHereData,
} from "@/lib/stillhere-data";
import { useBackendReadiness } from "@/lib/stillhere-readiness";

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
  const { data, setData, syncStatus } = useStillHereData();
  const backendReadiness = useBackendReadiness({ syncStatus });
  const [activeSection, setActiveSection] = useState<PlanSection | null>(null);
  const isOnboarding = mode === "onboarding";
  const backHref = isOnboarding ? "/onboarding/live?step=wrap-up" : "/profile";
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

  const moduleRoute = (key: string) =>
    PLAN_MODULES.find((module) => module.key === key)?.route ?? "/profile/plan";
  const profileSectionRoutes: Record<PlanSection, string> = {
    people: moduleRoute("people"),
    assets: moduleRoute("assets"),
    documents: moduleRoute("assets"),
    bills: moduleRoute("bills"),
    digital: moduleRoute("digitalAccounts"),
    routines: moduleRoute("routines"),
    wishes: moduleRoute("wishes"),
  };

  const go = (href: string) => () => router.push(href);
  const openOnboardingSection = (section: PlanSection) => () => setActiveSection(section);
  const saveOnboardingSection = (
    section: PlanSection,
    draft: Record<string, string>,
  ) => {
    setData((current) => updateOnboardingSectionDraft(current, section, draft));
    setActiveSection(null);
  };
  const editButton = (label: string, section: PlanSection) => {
    return (
      <button
        aria-label={label}
        className="summary-edit"
        onClick={isOnboarding ? openOnboardingSection(section) : go(profileSectionRoutes[section])}
        type="button"
      >
        <Pencil size={18} strokeWidth={2} />
      </button>
    );
  };

  const sectionAction = (section: PlanSection) =>
    isOnboarding ? openOnboardingSection(section) : go(profileSectionRoutes[section]);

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
            <ReadinessPanel
              className="mt-4 text-left"
              state={backendReadiness}
              surface="bare"
              title="Backend readiness"
            />
          ) : null}
        </header>

        <div className="summary-grid">
          <div className="summary-column">
            <article className="summary-card" id="people">
              <div className="summary-card-head">
                <h2>1. Important people</h2>
                {editButton("Edit important people", "people")}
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
                  onClick={sectionAction("people")}
                />
              ) : null}
            </article>

            <article className="summary-card" id="assets">
              <div className="summary-card-head">
                <h2>3. Property & assets</h2>
                {editButton("Edit property and assets", "assets")}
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
                  onClick={sectionAction("assets")}
                />
              )}
            </article>

            <article className="summary-card" id="bills">
              <div className="summary-card-head">
                <h2>5. Bills & subscriptions</h2>
                {editButton("Edit bills and subscriptions", "bills")}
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
                  onClick={sectionAction("bills")}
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
                {editButton("Edit important documents and clues", "documents")}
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
                {editButton("Edit digital and crypto", "digital")}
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
                  onClick={sectionAction("digital")}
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
                {editButton("Edit future routines", "routines")}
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
                  onClick={sectionAction("routines")}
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
                {editButton("Edit personal wishes", "wishes")}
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
                  onClick={sectionAction("wishes")}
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
      {isOnboarding && activeSection ? (
        <OnboardingSummaryEditor
          data={data}
          onClose={() => setActiveSection(null)}
          onSave={saveOnboardingSection}
          section={activeSection}
        />
      ) : null}
    </main>
  );
}

type SummaryEditorField = {
  key: string;
  label: string;
  multiline?: boolean;
  options?: readonly string[];
  value: string;
};

function pickOption<T extends readonly string[]>(
  value: string | undefined,
  options: T,
  fallback: T[number],
) {
  return options.includes(value as T[number]) ? (value as T[number]) : fallback;
}

function assetType(value: string | undefined): Asset["type"] {
  return pickOption(value, ASSET_UI_TYPES, "Other");
}

function hasDraftValue(draft: Record<string, string>, keys: string[]) {
  return keys.some((key) => draft[key]?.trim());
}

function updateOnboardingSectionDraft(
  current: StillHereData,
  section: PlanSection,
  draft: Record<string, string>,
): StillHereData {
  if (section === "people") {
    const contact = current.contacts[0];
    if (!contact && !hasDraftValue(draft, ["name", "relationship", "note"])) {
      return current;
    }

    const nextContact: Contact = {
      id: contact?.id ?? createId("contact"),
      name: draft.name?.trim() ?? "",
      relationship: draft.relationship?.trim() ?? "",
      note: draft.note?.trim() ?? "",
      phone: contact?.phone ?? "",
      email: contact?.email ?? "",
      whatsapp: contact?.whatsapp ?? "",
      roles: contact?.roles.length ? contact.roles : ["family_member"],
      verified: contact?.verified ?? false,
    };

    return {
      ...current,
      contacts: contact ? [nextContact, ...current.contacts.slice(1)] : [nextContact],
    };
  }

  if (section === "assets" || section === "documents") {
    const asset = current.assets[0];
    const draftKeys =
      section === "assets"
        ? ["title", "documentsLocation"]
        : ["documentsLocation", "title", "notes"];
    if (!asset && !hasDraftValue(draft, draftKeys)) {
      return current;
    }

    const nextAsset: Asset = {
      id: asset?.id ?? createId("asset"),
      type: section === "assets" ? assetType(draft.type) : (asset?.type ?? "Other"),
      title: (draft.title ?? asset?.title ?? "").trim(),
      address: asset?.address ?? "",
      documentsLocation: (draft.documentsLocation ?? asset?.documentsLocation ?? "").trim(),
      notes: (draft.notes ?? asset?.notes ?? "").trim(),
      accessDetails: asset?.accessDetails ?? "",
      beneficiaryContactId: asset?.beneficiaryContactId ?? "",
      sensitivityLevel: asset?.sensitivityLevel ?? "Medium",
      status: asset?.status ?? "Draft",
    };

    return {
      ...current,
      assets: asset ? [nextAsset, ...current.assets.slice(1)] : [nextAsset],
    };
  }

  if (section === "bills") {
    const bill = current.bills[0];
    if (!bill && !hasDraftValue(draft, ["serviceName", "notes"])) {
      return current;
    }

    const nextBill: BillSubscription = {
      id: bill?.id ?? createId("bill"),
      serviceName: draft.serviceName?.trim() ?? "",
      category: bill?.category ?? "",
      billingCycle: pickOption(draft.billingCycle, BILLING_CYCLES, "Unknown"),
      amount: bill?.amount ?? "",
      accountEmail: bill?.accountEmail ?? "",
      cancelInstructions: bill?.cancelInstructions ?? "",
      notes: draft.notes?.trim() ?? "",
      status: pickOption(draft.status, BILL_STATUSES, "Review later"),
    };

    return {
      ...current,
      bills: bill ? [nextBill, ...current.bills.slice(1)] : [nextBill],
    };
  }

  if (section === "digital") {
    const account = current.digitalAccounts[0];
    if (!account && !hasDraftValue(draft, ["serviceName", "recoveryInstructions"])) {
      return current;
    }

    const nextAccount: DigitalAccount = {
      id: account?.id ?? createId("digital"),
      serviceName: draft.serviceName?.trim() ?? "",
      accountEmail: account?.accountEmail ?? "",
      username: account?.username ?? "",
      loginUrl: account?.loginUrl ?? "",
      recoveryInstructions: draft.recoveryInstructions?.trim() ?? "",
      sensitivityLevel: account?.sensitivityLevel ?? "Medium",
    };

    return {
      ...current,
      digitalAccounts: account
        ? [nextAccount, ...current.digitalAccounts.slice(1)]
        : [nextAccount],
    };
  }

  if (section === "routines") {
    const routine = current.routines[0];
    if (!routine && !hasDraftValue(draft, ["title", "recipient", "actionMessage"])) {
      return current;
    }

    const nextRoutine: Routine = {
      id: routine?.id ?? createId("routine"),
      title: draft.title?.trim() ?? "",
      recipient: draft.recipient?.trim() ?? "",
      recipientContactId: routine?.recipientContactId ?? "",
      frequency: routine?.frequency ?? "One-time",
      dateRule: routine?.dateRule ?? "Immediate after verification",
      channel: routine?.channel ?? "Voice Call",
      actionMessage: draft.actionMessage?.trim() ?? "",
      useVoiceClone: routine?.useVoiceClone ?? false,
      status: routine?.status ?? "Draft",
    };

    return {
      ...current,
      routines: routine ? [nextRoutine, ...current.routines.slice(1)] : [nextRoutine],
    };
  }

  const wish = current.wishes[0];
  if (!wish && !hasDraftValue(draft, ["title", "message"])) {
    return current;
  }

  const nextWish: PersonalWish = {
    id: wish?.id ?? createId("wish"),
    title: draft.title?.trim() ?? "",
    recipientContactId: wish?.recipientContactId ?? "",
    message: draft.message?.trim() ?? "",
    channel: wish?.channel ?? "Text message",
    frequency: wish?.frequency ?? "One-time",
  };

  return {
    ...current,
    wishes: wish ? [nextWish, ...current.wishes.slice(1)] : [nextWish],
  };
}

function editorFields(data: StillHereData, section: PlanSection): SummaryEditorField[] {
  const primaryContact = data.contacts[0];
  const primaryAsset = data.assets[0];
  const firstBill = data.bills[0];
  const firstDigital = data.digitalAccounts[0];
  const firstRoutine = data.routines[0];
  const firstWish = data.wishes[0];

  return {
    people: [
      { key: "name", label: "Name or label", value: primaryContact?.name ?? "" },
      { key: "relationship", label: "Relationship", value: primaryContact?.relationship ?? "" },
      { key: "note", label: "Note", value: primaryContact?.note ?? "", multiline: true },
    ],
    assets: [
      { key: "title", label: "Label", value: primaryAsset?.title ?? "" },
      {
        key: "type",
        label: "Type",
        options: ASSET_UI_TYPES,
        value: assetType(primaryAsset?.type),
      },
      {
        key: "documentsLocation",
        label: "Documents",
        value: primaryAsset?.documentsLocation ?? "",
      },
    ],
    documents: [
      {
        key: "documentsLocation",
        label: "Document clue",
        value: primaryAsset?.documentsLocation ?? "",
      },
      { key: "title", label: "Related item", value: primaryAsset?.title ?? "" },
      { key: "notes", label: "Notes", value: primaryAsset?.notes ?? "", multiline: true },
    ],
    bills: [
      { key: "serviceName", label: "Service", value: firstBill?.serviceName ?? "" },
      {
        key: "billingCycle",
        label: "Billing cycle",
        options: BILLING_CYCLES,
        value: firstBill?.billingCycle ?? "Unknown",
      },
      {
        key: "status",
        label: "Status",
        options: BILL_STATUSES,
        value: firstBill?.status ?? "Review later",
      },
      { key: "notes", label: "Notes", value: firstBill?.notes ?? "", multiline: true },
    ],
    digital: [
      { key: "serviceName", label: "Account", value: firstDigital?.serviceName ?? "" },
      {
        key: "recoveryInstructions",
        label: "Recovery context",
        value: firstDigital?.recoveryInstructions ?? "",
        multiline: true,
      },
    ],
    routines: [
      { key: "title", label: "Routine", value: firstRoutine?.title ?? "" },
      { key: "recipient", label: "Recipient", value: firstRoutine?.recipient ?? "" },
      {
        key: "actionMessage",
        label: "Message",
        value: firstRoutine?.actionMessage ?? "",
        multiline: true,
      },
    ],
    wishes: [
      { key: "title", label: "Wish", value: firstWish?.title ?? "" },
      { key: "message", label: "Message", value: firstWish?.message ?? "", multiline: true },
    ],
  }[section];
}

function OnboardingSummaryEditor({
  data,
  onClose,
  onSave,
  section,
}: {
  data: StillHereData;
  onClose: () => void;
  onSave: (section: PlanSection, draft: Record<string, string>) => void;
  section: PlanSection;
}) {
  const fields = editorFields(data, section);
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((field) => [field.key, field.value])),
  );

  const updateDraft = (key: string, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  return (
    <div
      aria-label={`Edit ${sectionTitles[section]}`}
      aria-modal="true"
      className="summary-editor-backdrop"
      role="dialog"
    >
      <section className="summary-editor-sheet">
        <div className="summary-editor-head">
          <div>
            <p>Edit</p>
            <h2>{sectionTitles[section]}</h2>
          </div>
          <button className="summary-editor-close" onClick={onClose} type="button">
            Cancel
          </button>
        </div>

        <div className="summary-editor-list">
          <div className="summary-editor-row">
            <strong>Onboarding draft</strong>
            {fields.map((field) => (
              <label key={field.key}>
                <span>{field.label}</span>
                {field.options ? (
                  <select
                    onChange={(event) => updateDraft(field.key, event.target.value)}
                    value={draft[field.key] ?? ""}
                  >
                    {field.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                ) : field.multiline ? (
                  <textarea
                    onChange={(event) => updateDraft(field.key, event.target.value)}
                    rows={3}
                    value={draft[field.key] ?? ""}
                  />
                ) : (
                  <input
                    onChange={(event) => updateDraft(field.key, event.target.value)}
                    value={draft[field.key] ?? ""}
                  />
                )}
              </label>
            ))}
          </div>
          <div className="summary-editor-actions">
            <button className="summary-editor-secondary" onClick={onClose} type="button">
              Cancel
            </button>
            <button
              className="summary-editor-primary"
              onClick={() => onSave(section, draft)}
              type="button"
            >
              <Check size={17} strokeWidth={3} />
              Save changes
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
