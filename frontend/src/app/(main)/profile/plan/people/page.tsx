"use client";

import { Users } from "lucide-react";
import {
  ModuleCheckboxGroup,
  ModuleField,
  ModuleReadonlyField,
  ModuleTextArea,
  ModuleTextInput,
  PlanModulePage,
} from "@/components/PlanModulePage";
import { CONTACT_ROLES, DELIVERY_METHODS } from "@/lib/stillhere-contract";
import type { ContactRole, DeliveryMethod } from "@/lib/stillhere-data";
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
          {contact.roles.includes("death_verifier") && (
            <ModuleField
              label="Death verifier"
              help="This person will receive a call from StillHere to confirm your status when you haven't been heard from for an extended period. Choose someone who would know quickly if something happened to you."
            >
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                ⚠️ This contact will be called by the StillHere AI agent to confirm your unavailability before any messages are delivered.
              </p>
            </ModuleField>
          )}
          {contact.roles.includes("legacy_recipient") && (
            <>
              <ModuleField
                label="Notify via"
                help="How should we reach this person when the time comes?"
              >
                <ModuleCheckboxGroup
                  onChange={(methods) =>
                    updateContact(contact.id, {
                      deliveryMethods: methods as DeliveryMethod[],
                    })
                  }
                  options={DELIVERY_METHODS}
                  values={contact.deliveryMethods ?? ["phone"]}
                />
              </ModuleField>
              <ModuleField
                label="Executor role"
                help="Executor or lawyer receives a full estate summary email"
              >
                <select
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-300"
                  value={contact.executorRole ?? ""}
                  onChange={(e) =>
                    updateContact(contact.id, {
                      executorRole: e.target.value as "" | "executor" | "lawyer",
                    })
                  }
                >
                  <option value="">None</option>
                  <option value="executor">Estate Executor</option>
                  <option value="lawyer">Lawyer</option>
                </select>
              </ModuleField>
            </>
          )}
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
