"use client";

import { ReceiptText } from "lucide-react";
import {
  ModuleField,
  ModuleReadonlyField,
  ModuleSelect,
  ModuleTextArea,
  ModuleTextInput,
  PlanModulePage,
} from "@/components/PlanModulePage";
import { BILL_STATUSES, BILLING_CYCLES } from "@/lib/stillhere-contract";
import { useStillHereData } from "@/lib/stillhere-data";

export default function BillsModulePage() {
  const {
    addBill,
    data,
    lastSyncError,
    removeBill,
    syncStatus,
    updateBill,
  } = useStillHereData();

  return (
    <PlanModulePage
      addLabel="Add bill"
      emptyDescription="Add services that trusted people may need to review, cancel, or keep active after verification."
      emptyTitle="No bills or subscriptions yet"
      icon={ReceiptText}
      items={data.bills}
      lastSyncError={lastSyncError}
      onAdd={() => {
        addBill();
      }}
      onRemove={removeBill}
      renderSummary={(bill) => bill.serviceName || bill.category || "Bill or subscription"}
      syncStatus={syncStatus}
      title="Bills"
      subtitle="Subscriptions, account emails, cancellation instructions, and handling status"
      renderFields={(bill) => (
        <>
          <ModuleReadonlyField label="ID" value={bill.id} />
          <ModuleField label="Service name">
            <ModuleTextInput
              onChange={(serviceName) => updateBill(bill.id, { serviceName })}
              placeholder="Phone bill, storage unit, hosting"
              value={bill.serviceName}
            />
          </ModuleField>
          <ModuleField label="Category">
            <ModuleTextInput
              onChange={(category) => updateBill(bill.id, { category })}
              placeholder="Utilities, insurance, online service"
              value={bill.category}
            />
          </ModuleField>
          <ModuleField label="Billing cycle">
            <ModuleSelect
              onChange={(billingCycle) => updateBill(bill.id, { billingCycle })}
              options={BILLING_CYCLES}
              value={bill.billingCycle}
            />
          </ModuleField>
          <ModuleField label="Amount">
            <ModuleTextInput
              onChange={(amount) => updateBill(bill.id, { amount })}
              placeholder="$25/month"
              value={bill.amount}
            />
          </ModuleField>
          <ModuleField label="Account email">
            <ModuleTextInput
              inputMode="email"
              onChange={(accountEmail) => updateBill(bill.id, { accountEmail })}
              placeholder="name@example.com"
              type="email"
              value={bill.accountEmail}
            />
          </ModuleField>
          <ModuleField label="Status">
            <ModuleSelect
              onChange={(status) => updateBill(bill.id, { status })}
              options={BILL_STATUSES}
              value={bill.status}
            />
          </ModuleField>
          <ModuleField label="Cancel instructions">
            <ModuleTextArea
              onChange={(cancelInstructions) =>
                updateBill(bill.id, { cancelInstructions })
              }
              placeholder="How trusted people should handle this service"
              value={bill.cancelInstructions}
            />
          </ModuleField>
          <ModuleField label="Notes">
            <ModuleTextArea
              onChange={(notes) => updateBill(bill.id, { notes })}
              placeholder="Additional context"
              value={bill.notes}
            />
          </ModuleField>
        </>
      )}
    />
  );
}
