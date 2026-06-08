"use client";

import { Users } from "lucide-react";
import {
  ModuleCheckboxGroup,
  ModuleField,
  ModuleReadonlyField,
  ModuleTextArea,
  ModuleTextInput,
  ModuleToggle,
  PlanModulePage,
} from "@/components/PlanModulePage";
import { CONTACT_ROLES } from "@/lib/stillhere-contract";
import type { ContactRole } from "@/lib/stillhere-data";
import { contactLabel, useStillHereData } from "@/lib/stillhere-data";

export default function PeopleModulePage() {
  const {
    addContact,
    data,
    lastSyncError,
    removeContact,
    syncStatus,
    updateContact,
  } = useStillHereData();

  return (
    <PlanModulePage
      addLabel="Add person"
      emptyDescription="Add emergency contacts, family members, and legacy recipients before any release path can be trusted."
      emptyTitle="No trusted people yet"
      footerNote="Contact verification is editable in this MVP snapshot, but may become server-owned once real verification workflows are implemented."
      icon={Users}
      items={data.contacts}
      lastSyncError={lastSyncError}
      onAdd={() => {
        addContact();
      }}
      onRemove={removeContact}
      renderSummary={(contact) => contactLabel(contact)}
      syncStatus={syncStatus}
      title="People"
      subtitle="Emergency contacts, family members, and legacy recipients"
      renderFields={(contact) => (
        <>
          <ModuleReadonlyField label="ID" value={contact.id} />
          <ModuleField label="Name">
            <ModuleTextInput
              onChange={(name) => updateContact(contact.id, { name })}
              placeholder="Trusted person"
              value={contact.name}
            />
          </ModuleField>
          <ModuleField label="Relationship">
            <ModuleTextInput
              onChange={(relationship) =>
                updateContact(contact.id, { relationship })
              }
              placeholder="Daughter, sister, executor"
              value={contact.relationship}
            />
          </ModuleField>
          <ModuleField label="Phone">
            <ModuleTextInput
              inputMode="tel"
              onChange={(phone) => updateContact(contact.id, { phone })}
              placeholder="+1..."
              type="tel"
              value={contact.phone}
            />
          </ModuleField>
          <ModuleField label="Email">
            <ModuleTextInput
              inputMode="email"
              onChange={(email) => updateContact(contact.id, { email })}
              placeholder="name@example.com"
              type="email"
              value={contact.email}
            />
          </ModuleField>
          <ModuleField label="WhatsApp">
            <ModuleTextInput
              inputMode="tel"
              onChange={(whatsapp) => updateContact(contact.id, { whatsapp })}
              placeholder="WhatsApp number"
              type="tel"
              value={contact.whatsapp}
            />
          </ModuleField>
          <ModuleField label="Roles">
            <ModuleCheckboxGroup
              onChange={(roles) =>
                updateContact(contact.id, { roles: roles as ContactRole[] })
              }
              options={CONTACT_ROLES}
              values={contact.roles}
            />
          </ModuleField>
          <ModuleField label="Verified">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--app-line)] bg-white px-3 py-2">
              <span className="text-sm font-semibold text-[var(--ink)]">
                {contact.verified ? "Verified" : "Not verified"}
              </span>
              <ModuleToggle
                checked={contact.verified}
                label="Contact verified"
                onChange={(verified) => updateContact(contact.id, { verified })}
              />
            </div>
          </ModuleField>
          <ModuleField label="Note">
            <ModuleTextArea
              onChange={(note) => updateContact(contact.id, { note })}
              placeholder="Context for why this person matters"
              value={contact.note}
            />
          </ModuleField>
        </>
      )}
    />
  );
}
