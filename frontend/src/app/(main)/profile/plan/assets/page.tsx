"use client";

import { Home } from "lucide-react";
import {
  ModuleContactSelect,
  ModuleField,
  ModuleReadonlyField,
  ModuleSelect,
  ModuleTextArea,
  ModuleTextInput,
  PlanModulePage,
} from "@/components/PlanModulePage";
import {
  ASSET_STATUSES,
  ASSET_UI_TYPES,
  SENSITIVITY_LEVELS,
} from "@/lib/stillhere-contract";
import type { Asset } from "@/lib/stillhere-data";
import { useStillHereData } from "@/lib/stillhere-data";

export default function AssetsModulePage() {
  const {
    addAsset,
    data,
    lastSyncError,
    removeAsset,
    syncStatus,
    updateAsset,
  } = useStillHereData();

  return (
    <PlanModulePage
      addLabel="Add asset"
      emptyDescription="Add non-crypto property, bank accounts, vehicles, documents, or other important assets."
      emptyTitle="No assets yet"
      footerNote="Crypto wallets and exchange recovery context belong in Digital Accounts for this MVP. Do not add VINs, bank branches, card numbers, seed phrases, or crypto network fields until the backend schema supports them."
      icon={Home}
      items={data.assets}
      lastSyncError={lastSyncError}
      onAdd={() => {
        addAsset();
      }}
      onRemove={removeAsset}
      renderSummary={(asset) => asset.title || asset.type}
      syncStatus={syncStatus}
      title="Assets"
      subtitle="Property, accounts, vehicles, documents, notes, and beneficiaries"
      renderFields={(asset) => (
        <>
          <ModuleReadonlyField label="ID" value={asset.id} />
          <ModuleField label="Title">
            <ModuleTextInput
              onChange={(title) => updateAsset(asset.id, { title })}
              placeholder="House, bank account, car"
              value={asset.title}
            />
          </ModuleField>
          <ModuleField label="Type">
            <ModuleSelect
              onChange={(type) =>
                updateAsset(asset.id, { type: type as Asset["type"] })
              }
              options={ASSET_UI_TYPES}
              value={
                ASSET_UI_TYPES.includes(asset.type as (typeof ASSET_UI_TYPES)[number])
                  ? (asset.type as (typeof ASSET_UI_TYPES)[number])
                  : "Other"
              }
            />
          </ModuleField>
          <ModuleField label="Address">
            <ModuleTextInput
              onChange={(address) => updateAsset(asset.id, { address })}
              placeholder="Property address or location"
              value={asset.address}
            />
          </ModuleField>
          <ModuleField label="Documents location">
            <ModuleTextInput
              onChange={(documentsLocation) =>
                updateAsset(asset.id, { documentsLocation })
              }
              placeholder="Where supporting documents are kept"
              value={asset.documentsLocation}
            />
          </ModuleField>
          <ModuleField label="Beneficiary">
            <ModuleContactSelect
              contacts={data.contacts}
              onChange={(beneficiaryContactId) =>
                updateAsset(asset.id, { beneficiaryContactId })
              }
              value={asset.beneficiaryContactId}
            />
          </ModuleField>
          <ModuleField label="Sensitivity">
            <ModuleSelect
              onChange={(sensitivityLevel) =>
                updateAsset(asset.id, { sensitivityLevel })
              }
              options={SENSITIVITY_LEVELS}
              value={asset.sensitivityLevel}
            />
          </ModuleField>
          <ModuleField label="Status">
            <ModuleSelect
              onChange={(status) => updateAsset(asset.id, { status })}
              options={ASSET_STATUSES}
              value={asset.status}
            />
          </ModuleField>
          <ModuleField label="Access details">
            <ModuleTextArea
              onChange={(accessDetails) =>
                updateAsset(asset.id, { accessDetails })
              }
              placeholder="Sensitive context; avoid raw secrets in the MVP"
              value={asset.accessDetails}
            />
          </ModuleField>
          <ModuleField label="Notes">
            <ModuleTextArea
              onChange={(notes) => updateAsset(asset.id, { notes })}
              placeholder="Helpful context for trusted people"
              value={asset.notes}
            />
          </ModuleField>
        </>
      )}
    />
  );
}
