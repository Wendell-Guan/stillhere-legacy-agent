"use client";

import { MonitorSmartphone } from "lucide-react";
import {
  ModuleField,
  ModuleReadonlyField,
  ModuleSelect,
  ModuleTextArea,
  ModuleTextInput,
  PlanModulePage,
} from "@/components/PlanModulePage";
import {
  CRYPTO_DIGITAL_ACCOUNT_COPY,
  SENSITIVITY_LEVELS,
} from "@/lib/stillhere-contract";
import { useStillHereData } from "@/lib/stillhere-data";

export default function DigitalAccountsModulePage() {
  const {
    addDigitalAccount,
    data,
    lastSyncError,
    removeDigitalAccount,
    syncStatus,
    updateDigitalAccount,
  } = useStillHereData();

  return (
    <PlanModulePage
      addLabel="Add digital account"
      emptyDescription="Add online accounts, exchanges, wallet access context, and recovery instructions without storing raw passwords or seed phrases."
      emptyTitle="No digital accounts yet"
      footerNote={CRYPTO_DIGITAL_ACCOUNT_COPY}
      icon={MonitorSmartphone}
      items={data.digitalAccounts}
      lastSyncError={lastSyncError}
      onAdd={() => {
        addDigitalAccount();
      }}
      onRemove={removeDigitalAccount}
      renderSummary={(account) => account.serviceName || account.accountEmail || "Digital account"}
      syncStatus={syncStatus}
      title="Digital Accounts"
      subtitle="Online accounts, crypto platforms, login URLs, and recovery notes"
      renderFields={(account) => (
        <>
          <ModuleReadonlyField label="ID" value={account.id} />
          <ModuleField label="Service name">
            <ModuleTextInput
              onChange={(serviceName) =>
                updateDigitalAccount(account.id, { serviceName })
              }
              placeholder="Google, Coinbase, password manager"
              value={account.serviceName}
            />
          </ModuleField>
          <ModuleField label="Account email">
            <ModuleTextInput
              inputMode="email"
              onChange={(accountEmail) =>
                updateDigitalAccount(account.id, { accountEmail })
              }
              placeholder="name@example.com"
              type="email"
              value={account.accountEmail}
            />
          </ModuleField>
          <ModuleField label="Username">
            <ModuleTextInput
              onChange={(username) =>
                updateDigitalAccount(account.id, { username })
              }
              placeholder="Username"
              value={account.username}
            />
          </ModuleField>
          <ModuleField label="Login URL">
            <ModuleTextInput
              inputMode="url"
              onChange={(loginUrl) =>
                updateDigitalAccount(account.id, { loginUrl })
              }
              placeholder="https://..."
              type="url"
              value={account.loginUrl}
            />
          </ModuleField>
          <ModuleField label="Sensitivity">
            <ModuleSelect
              onChange={(sensitivityLevel) =>
                updateDigitalAccount(account.id, { sensitivityLevel })
              }
              options={SENSITIVITY_LEVELS}
              value={account.sensitivityLevel}
            />
          </ModuleField>
          <ModuleField
            help="Do not store raw passwords, private keys, or seed phrases in the MVP."
            label="Recovery instructions"
          >
            <ModuleTextArea
              onChange={(recoveryInstructions) =>
                updateDigitalAccount(account.id, { recoveryInstructions })
              }
              placeholder="Where recovery context can be found safely"
              value={account.recoveryInstructions}
            />
          </ModuleField>
        </>
      )}
    />
  );
}
