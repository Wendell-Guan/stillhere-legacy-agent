"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Check,
  ChevronLeft,
  CreditCard,
  Folder,
  Home,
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

// One small meta line under each uniform entry, so every row in a section
// shares the same shape (title + optional single detail line).
function contactMeta(contact: Contact): string {
  const parts: string[] = [];
  if (contact.roles.includes("emergency_contact")) {
    parts.push("Emergency");
  }
  const detail = contact.phone || contact.email || contact.whatsapp;
  if (detail) {
    parts.push(detail);
  }
  return parts.join(" · ");
}

function assetMeta(asset: Asset): string {
  return [asset.type, asset.documentsLocation].filter(Boolean).join(" · ");
}

function EmptySectionMessage({
  body,
  heading,
}: {
  body: string;
  heading: string;
}) {
  return (
    <div className="summary-items">
      <div className="summary-empty">
        <strong>{heading}</strong>
        <span>{body}</span>
      </div>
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
  const peopleEntries = emergencyContact
    ? [
        emergencyContact,
        ...data.contacts.filter((contact) => contact.id !== emergencyContact.id),
      ]
    : data.contacts;
  const documentItems = Array.from(
    new Set(
      data.assets
        .flatMap((asset) => [
          asset.documentsLocation.trim(),
          asset.notes.trim(),
        ])
        .filter(Boolean),
    ),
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
  const saveOnboardingSection = (section: PlanSection, drafts: EditorDraft[]) => {
    setData((current) => updateOnboardingSectionList(current, section, drafts));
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

  // One consistent, bottom-pinned add affordance for every card.
  const addButton = (section: PlanSection) => (
    <button className="summary-additem summary-card-add" onClick={sectionAction(section)} type="button">
      <Plus size={15} strokeWidth={2.4} />
      <span>Add {sectionItemNoun[section]}</span>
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
            <ReadinessPanel
              className="mt-4 text-left"
              state={backendReadiness}
              surface="bare"
              title="Backend readiness"
            />
          ) : null}
        </header>

        <MasonryColumns
          className="summary-masonry"
          columnClassName="summary-masonry-col"
          items={[
            { key: "people", node: (
            <article className="summary-card" id="people">
              <div className="summary-card-head">
                <h2>1. Important people</h2>
                {editButton("Edit important people", "people")}
              </div>
              {peopleEntries.length ? (
                <div className="summary-entries">
                  {peopleEntries.map((person) => (
                    <div className="summary-entry" key={person.id}>
                      <span className="summary-avatar lg" aria-hidden="true">
                        <User size={20} strokeWidth={2} />
                      </span>
                      <div className="summary-entry-text">
                        <p className="summary-entry-title">{contactLabel(person)}</p>
                        {contactMeta(person) ? (
                          <p className="summary-entry-meta">{contactMeta(person)}</p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptySectionMessage
                  body="StillHere needs a real person you choose before any future verification path can be trusted."
                  heading="Add your first trusted person"
                />
              )}
              {addButton("people")}
            </article>
            ) },
            { key: "documents", node: (
            <article className="summary-card" id="documents">
              <div className="summary-card-head">
                <h2>2. Important documents & clues</h2>
                {editButton("Edit important documents and clues", "documents")}
              </div>
              <div className="summary-items">
                {documentItems.length ? (
                  documentItems.map((item, index) => (
                    <span className="summary-item" key={`doc-${index}`}>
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
              {addButton("documents")}
            </article>
            ) },
            { key: "assets", node: (
            <article className="summary-card" id="assets">
              <div className="summary-card-head">
                <h2>3. Property & assets</h2>
                {editButton("Edit property and assets", "assets")}
              </div>
              {data.assets.length ? (
                <div className="summary-entries">
                  {data.assets.map((asset) => (
                    <div className="summary-entry" key={asset.id}>
                      <span className="summary-avatar lg" aria-hidden="true">
                        <Home size={20} strokeWidth={2} />
                      </span>
                      <div className="summary-entry-text">
                        <p className="summary-entry-title">
                          {asset.title || "Untitled asset"}
                        </p>
                        {assetMeta(asset) ? (
                          <p className="summary-entry-meta">{assetMeta(asset)}</p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptySectionMessage
                  body="Start with property, documents, accounts, or another item your trusted people may need context for later."
                  heading="Add your first asset"
                />
              )}
              {addButton("assets")}
            </article>
            ) },
            { key: "digital", node: (
            <article className="summary-card" id="digital">
              <div className="summary-card-head">
                <h2>4. Digital & crypto</h2>
                {editButton("Edit digital and crypto", "digital")}
              </div>
              {data.digitalAccounts.length ? (
                <ul className="summary-digital">
                  {data.digitalAccounts.map((account) => (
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
                <EmptySectionMessage
                  body="Add recovery context only. Do not store passwords, seed phrases, or raw secrets here."
                  heading="No digital accounts yet"
                />
              )}
              {addButton("digital")}
            </article>
            ) },
            { key: "bills", node: (
            <article className="summary-card" id="bills">
              <div className="summary-card-head">
                <h2>5. Bills & subscriptions</h2>
                {editButton("Edit bills and subscriptions", "bills")}
              </div>
              <div className="summary-items">
                {data.bills.length ? (
                  data.bills.map((bill) => (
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
              </div>
              {addButton("bills")}
            </article>
            ) },
            { key: "routines", node: (
            <article className="summary-card" id="routines">
              <div className="summary-card-head">
                <h2>6. Future routines</h2>
                {editButton("Edit future routines", "routines")}
              </div>
              <div className="summary-items">
                {data.routines.length ? (
                  data.routines.map((routine) => (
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
              </div>
              {addButton("routines")}
            </article>
            ) },
            { key: "wishes", node: (
            <article className="summary-card" id="wishes">
              <div className="summary-card-head">
                <h2>7. Personal wishes</h2>
                {editButton("Edit personal wishes", "wishes")}
              </div>
              <div className="summary-items">
                {data.wishes.length ? (
                  data.wishes.map((wish) => (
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
              </div>
              {addButton("wishes")}
            </article>
            ) },
          ]}
        />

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

type MasonryItem = { key: string; node: ReactNode };

// Rednote/Pinterest-style masonry: walk the cards in order and drop each into
// whichever column is currently shortest. This keeps the two columns
// self-levelled (no ragged row-paired gaps) while preserving the numeric
// reading order, which a CSS multi-column layout cannot do (it flows
// column-major) and CSS grid cannot do (it forces equal-height rows).
function MasonryColumns({
  items,
  columnCount = 2,
  className,
  columnClassName,
}: {
  items: MasonryItem[];
  columnCount?: number;
  className?: string;
  columnClassName?: string;
}) {
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [assignment, setAssignment] = useState<number[]>(() =>
    items.map((_, index) => index % columnCount),
  );

  const balance = useCallback(() => {
    const columnHeights = new Array<number>(columnCount).fill(0);
    const next = items.map((_, index) => {
      let target = 0;
      for (let column = 1; column < columnCount; column += 1) {
        if (columnHeights[column] < columnHeights[target]) {
          target = column;
        }
      }
      columnHeights[target] += itemRefs.current[index]?.offsetHeight ?? 0;
      return target;
    });
    setAssignment((prev) =>
      prev.length === next.length && prev.every((value, index) => value === next[index])
        ? prev
        : next,
    );
  }, [items, columnCount]);

  useEffect(() => {
    balance();
    const observer = new ResizeObserver(() => balance());
    const observed = itemRefs.current.filter((el): el is HTMLDivElement => Boolean(el));
    observed.forEach((el) => observer.observe(el));
    window.addEventListener("resize", balance);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", balance);
    };
  }, [balance]);

  return (
    <div className={className}>
      {Array.from({ length: columnCount }, (_, column) => (
        <div className={columnClassName} key={column}>
          {items.map((item, index) =>
            assignment[index] === column ? (
              <div
                className="summary-masonry-item"
                key={item.key}
                ref={(el) => {
                  itemRefs.current[index] = el;
                }}
              >
                {item.node}
              </div>
            ) : null,
          )}
        </div>
      ))}
    </div>
  );
}

type SummaryEditorField = {
  key: string;
  label: string;
  multiline?: boolean;
  options?: readonly string[];
};

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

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

type EditorDraft = { id: string; values: Record<string, string> };

const sectionIdPrefix: Record<PlanSection, string> = {
  people: "contact",
  assets: "asset",
  documents: "asset",
  bills: "bill",
  digital: "digital",
  routines: "routine",
  wishes: "wish",
};

const sectionItemNoun: Record<PlanSection, string> = {
  people: "person",
  assets: "asset",
  documents: "document",
  bills: "subscription",
  digital: "account",
  routines: "routine",
  wishes: "wish",
};

function sectionRequiredKeys(section: PlanSection): string[] {
  switch (section) {
    case "people":
      return ["name", "relationship", "note"];
    case "assets":
      return ["title", "documentsLocation"];
    case "documents":
      return ["documentsLocation", "title", "notes"];
    case "bills":
      return ["serviceName", "notes"];
    case "digital":
      return ["serviceName", "recoveryInstructions"];
    case "routines":
      return ["title", "recipient", "actionMessage"];
    case "wishes":
      return ["title", "message"];
  }
}

function draftToContact(values: Record<string, string>, id: string, existing?: Contact): Contact {
  return {
    id: existing?.id ?? id,
    name: values.name?.trim() ?? "",
    relationship: values.relationship?.trim() ?? "",
    note: values.note?.trim() ?? "",
    phone: existing?.phone ?? "",
    email: existing?.email ?? "",
    whatsapp: existing?.whatsapp ?? "",
    roles: existing?.roles.length ? existing.roles : ["family_member"],
    verified: existing?.verified ?? false,
  };
}

function draftToAsset(
  section: PlanSection,
  values: Record<string, string>,
  id: string,
  existing?: Asset,
): Asset {
  return {
    id: existing?.id ?? id,
    type: section === "assets" ? assetType(values.type) : (existing?.type ?? "Other"),
    title: (values.title ?? existing?.title ?? "").trim(),
    address: existing?.address ?? "",
    documentsLocation: (values.documentsLocation ?? existing?.documentsLocation ?? "").trim(),
    notes: (values.notes ?? existing?.notes ?? "").trim(),
    accessDetails: existing?.accessDetails ?? "",
    beneficiaryContactId: existing?.beneficiaryContactId ?? "",
    sensitivityLevel: existing?.sensitivityLevel ?? "Medium",
    status: existing?.status ?? "Draft",
  };
}

function draftToBill(
  values: Record<string, string>,
  id: string,
  existing?: BillSubscription,
): BillSubscription {
  return {
    id: existing?.id ?? id,
    serviceName: values.serviceName?.trim() ?? "",
    category: existing?.category ?? "",
    billingCycle: pickOption(values.billingCycle, BILLING_CYCLES, "Unknown"),
    amount: existing?.amount ?? "",
    accountEmail: existing?.accountEmail ?? "",
    cancelInstructions: existing?.cancelInstructions ?? "",
    notes: values.notes?.trim() ?? "",
    status: pickOption(values.status, BILL_STATUSES, "Review later"),
  };
}

function draftToDigital(
  values: Record<string, string>,
  id: string,
  existing?: DigitalAccount,
): DigitalAccount {
  return {
    id: existing?.id ?? id,
    serviceName: values.serviceName?.trim() ?? "",
    accountEmail: existing?.accountEmail ?? "",
    username: existing?.username ?? "",
    loginUrl: existing?.loginUrl ?? "",
    recoveryInstructions: values.recoveryInstructions?.trim() ?? "",
    sensitivityLevel: existing?.sensitivityLevel ?? "Medium",
  };
}

function draftToRoutine(values: Record<string, string>, id: string, existing?: Routine): Routine {
  return {
    id: existing?.id ?? id,
    title: values.title?.trim() ?? "",
    recipient: values.recipient?.trim() ?? "",
    recipientContactId: existing?.recipientContactId ?? "",
    frequency: existing?.frequency ?? "One-time",
    dateRule: existing?.dateRule ?? "Immediate after verification",
    channel: existing?.channel ?? "Voice Call",
    actionMessage: values.actionMessage?.trim() ?? "",
    useVoiceClone: existing?.useVoiceClone ?? false,
    status: existing?.status ?? "Draft",
  };
}

function draftToWish(values: Record<string, string>, id: string, existing?: PersonalWish): PersonalWish {
  return {
    id: existing?.id ?? id,
    title: values.title?.trim() ?? "",
    recipientContactId: existing?.recipientContactId ?? "",
    message: values.message?.trim() ?? "",
    channel: existing?.channel ?? "Text message",
    frequency: existing?.frequency ?? "One-time",
  };
}

// Rebuild a whole section's record list from the editor drafts, dropping empty
// rows and preserving fields the editor does not expose (matched by id).
function updateOnboardingSectionList(
  current: StillHereData,
  section: PlanSection,
  drafts: EditorDraft[],
): StillHereData {
  const keep = drafts.filter((draft) => hasDraftValue(draft.values, sectionRequiredKeys(section)));

  if (section === "people") {
    const prev = new Map(current.contacts.map((contact) => [contact.id, contact]));
    return {
      ...current,
      contacts: keep.map((draft) => draftToContact(draft.values, draft.id, prev.get(draft.id))),
    };
  }

  if (section === "assets" || section === "documents") {
    const prev = new Map(current.assets.map((asset) => [asset.id, asset]));
    return {
      ...current,
      assets: keep.map((draft) => draftToAsset(section, draft.values, draft.id, prev.get(draft.id))),
    };
  }

  if (section === "bills") {
    const prev = new Map(current.bills.map((bill) => [bill.id, bill]));
    return {
      ...current,
      bills: keep.map((draft) => draftToBill(draft.values, draft.id, prev.get(draft.id))),
    };
  }

  if (section === "digital") {
    const prev = new Map(current.digitalAccounts.map((account) => [account.id, account]));
    return {
      ...current,
      digitalAccounts: keep.map((draft) =>
        draftToDigital(draft.values, draft.id, prev.get(draft.id)),
      ),
    };
  }

  if (section === "routines") {
    const prev = new Map(current.routines.map((routine) => [routine.id, routine]));
    return {
      ...current,
      routines: keep.map((draft) => draftToRoutine(draft.values, draft.id, prev.get(draft.id))),
    };
  }

  const prev = new Map(current.wishes.map((wish) => [wish.id, wish]));
  return {
    ...current,
    wishes: keep.map((draft) => draftToWish(draft.values, draft.id, prev.get(draft.id))),
  };
}

function sectionFieldSchema(section: PlanSection): SummaryEditorField[] {
  switch (section) {
    case "people":
      return [
        { key: "name", label: "Name or label" },
        { key: "relationship", label: "Relationship" },
        { key: "note", label: "Note", multiline: true },
      ];
    case "assets":
      return [
        { key: "title", label: "Label" },
        { key: "type", label: "Type", options: ASSET_UI_TYPES },
        { key: "documentsLocation", label: "Documents" },
      ];
    case "documents":
      return [
        { key: "documentsLocation", label: "Document clue" },
        { key: "title", label: "Related item" },
        { key: "notes", label: "Notes", multiline: true },
      ];
    case "bills":
      return [
        { key: "serviceName", label: "Service" },
        { key: "billingCycle", label: "Billing cycle", options: BILLING_CYCLES },
        { key: "status", label: "Status", options: BILL_STATUSES },
        { key: "notes", label: "Notes", multiline: true },
      ];
    case "digital":
      return [
        { key: "serviceName", label: "Account" },
        { key: "recoveryInstructions", label: "Recovery context", multiline: true },
      ];
    case "routines":
      return [
        { key: "title", label: "Routine" },
        { key: "recipient", label: "Recipient" },
        { key: "actionMessage", label: "Message", multiline: true },
      ];
    case "wishes":
      return [
        { key: "title", label: "Wish" },
        { key: "message", label: "Message", multiline: true },
      ];
  }
}

// Turn each existing record in a section into an editor draft keyed by record id.
function sectionDrafts(data: StillHereData, section: PlanSection): EditorDraft[] {
  switch (section) {
    case "people":
      return data.contacts.map((contact) => ({
        id: contact.id,
        values: { name: contact.name, relationship: contact.relationship, note: contact.note },
      }));
    case "assets":
      return data.assets.map((asset) => ({
        id: asset.id,
        values: {
          title: asset.title,
          type: assetType(asset.type),
          documentsLocation: asset.documentsLocation,
        },
      }));
    case "documents":
      return data.assets.map((asset) => ({
        id: asset.id,
        values: {
          documentsLocation: asset.documentsLocation,
          title: asset.title,
          notes: asset.notes,
        },
      }));
    case "bills":
      return data.bills.map((bill) => ({
        id: bill.id,
        values: {
          serviceName: bill.serviceName,
          billingCycle: bill.billingCycle,
          status: bill.status,
          notes: bill.notes,
        },
      }));
    case "digital":
      return data.digitalAccounts.map((account) => ({
        id: account.id,
        values: {
          serviceName: account.serviceName,
          recoveryInstructions: account.recoveryInstructions,
        },
      }));
    case "routines":
      return data.routines.map((routine) => ({
        id: routine.id,
        values: {
          title: routine.title,
          recipient: routine.recipient,
          actionMessage: routine.actionMessage,
        },
      }));
    case "wishes":
      return data.wishes.map((wish) => ({
        id: wish.id,
        values: { title: wish.title, message: wish.message },
      }));
  }
}

function OnboardingSummaryEditor({
  data,
  onClose,
  onSave,
  section,
}: {
  data: StillHereData;
  onClose: () => void;
  onSave: (section: PlanSection, drafts: EditorDraft[]) => void;
  section: PlanSection;
}) {
  const schema = sectionFieldSchema(section);
  const noun = sectionItemNoun[section];
  const blankValues = () => Object.fromEntries(schema.map((field) => [field.key, ""]));
  const newDraft = (): EditorDraft => ({
    id: createId(sectionIdPrefix[section]),
    values: blankValues(),
  });

  const [drafts, setDrafts] = useState<EditorDraft[]>(() => {
    const existing = sectionDrafts(data, section);
    return existing.length ? existing : [newDraft()];
  });

  const updateField = (draftId: string, key: string, value: string) => {
    setDrafts((current) =>
      current.map((draft) =>
        draft.id === draftId ? { ...draft, values: { ...draft.values, [key]: value } } : draft,
      ),
    );
  };

  const addDraft = () => setDrafts((current) => [...current, newDraft()]);
  const removeDraft = (draftId: string) =>
    setDrafts((current) => current.filter((draft) => draft.id !== draftId));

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
        </div>

        <div className="summary-editor-list">
          {drafts.map((draft, index) => (
            <div className="summary-editor-row" key={draft.id}>
              <div className="summary-editor-row-head">
                <strong>
                  {capitalize(noun)}
                  {drafts.length > 1 ? ` ${index + 1}` : ""}
                </strong>
                {drafts.length > 1 ? (
                  <button
                    className="summary-editor-remove"
                    onClick={() => removeDraft(draft.id)}
                    type="button"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
              {schema.map((field) => (
                <label key={field.key}>
                  <span>{field.label}</span>
                  {field.options ? (
                    <select
                      onChange={(event) => updateField(draft.id, field.key, event.target.value)}
                      value={draft.values[field.key] ?? ""}
                    >
                      {field.options.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : field.multiline ? (
                    <textarea
                      onChange={(event) => updateField(draft.id, field.key, event.target.value)}
                      rows={3}
                      value={draft.values[field.key] ?? ""}
                    />
                  ) : (
                    <input
                      onChange={(event) => updateField(draft.id, field.key, event.target.value)}
                      value={draft.values[field.key] ?? ""}
                    />
                  )}
                </label>
              ))}
            </div>
          ))}

          <button className="summary-editor-add" onClick={addDraft} type="button">
            <Plus size={16} strokeWidth={2.4} />
            Add another {noun}
          </button>

          <div className="summary-editor-actions">
            <button className="summary-editor-secondary" onClick={onClose} type="button">
              Cancel
            </button>
            <button
              className="summary-editor-primary"
              onClick={() => onSave(section, drafts)}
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
