"use client";

import { CalendarClock } from "lucide-react";
import {
  ModuleContactSelect,
  ModuleField,
  ModuleReadonlyField,
  ModuleSelect,
  ModuleTextArea,
  ModuleTextInput,
  ModuleToggle,
  PlanModulePage,
} from "@/components/PlanModulePage";
import {
  ROUTINE_CHANNELS,
  ROUTINE_FREQUENCIES,
  ROUTINE_STATUSES,
} from "@/lib/stillhere-contract";
import { useStillHereData } from "@/lib/stillhere-data";

export default function RoutinesModulePage() {
  const {
    addRoutine,
    data,
    lastSyncError,
    removeRoutine,
    syncStatus,
    updateRoutine,
  } = useStillHereData();

  return (
    <PlanModulePage
      addLabel="Add routine"
      emptyDescription="Add future birthday, holiday, reminder, or one-time actions after choosing who should receive them."
      emptyTitle="No future routines yet"
      footerNote="Journal routine confirmation is deferred while Journal remains a mock surface. This page manually edits backend-backed Routine records only."
      icon={CalendarClock}
      items={data.routines}
      lastSyncError={lastSyncError}
      onAdd={() => {
        addRoutine();
      }}
      onRemove={removeRoutine}
      renderSummary={(routine) => routine.title || routine.recipient || "Future routine"}
      syncStatus={syncStatus}
      title="Routines"
      subtitle="Future actions, recipients, channels, messages, and voice usage"
      renderFields={(routine) => (
        <>
          <ModuleReadonlyField label="ID" value={routine.id} />
          <ModuleField label="Title">
            <ModuleTextInput
              onChange={(title) => updateRoutine(routine.id, { title })}
              placeholder="Birthday message, annual check-in"
              value={routine.title}
            />
          </ModuleField>
          <ModuleField label="Recipient">
            <ModuleTextInput
              onChange={(recipient) => updateRoutine(routine.id, { recipient })}
              placeholder="Freeform recipient label"
              value={routine.recipient}
            />
          </ModuleField>
          <ModuleField label="Recipient contact">
            <ModuleContactSelect
              contacts={data.contacts}
              onChange={(recipientContactId) =>
                updateRoutine(routine.id, { recipientContactId })
              }
              value={routine.recipientContactId}
            />
          </ModuleField>
          <ModuleField label="Frequency">
            <ModuleSelect
              onChange={(frequency) => updateRoutine(routine.id, { frequency })}
              options={ROUTINE_FREQUENCIES}
              value={routine.frequency}
            />
          </ModuleField>
          <ModuleField label="Date rule">
            <ModuleTextInput
              onChange={(dateRule) => updateRoutine(routine.id, { dateRule })}
              placeholder="Immediate after verification"
              value={routine.dateRule}
            />
          </ModuleField>
          <ModuleField label="Channel">
            <ModuleSelect
              onChange={(channel) => updateRoutine(routine.id, { channel })}
              options={ROUTINE_CHANNELS}
              value={routine.channel}
            />
          </ModuleField>
          <ModuleField label="Status">
            <ModuleSelect
              onChange={(status) => updateRoutine(routine.id, { status })}
              options={ROUTINE_STATUSES}
              value={routine.status}
            />
          </ModuleField>
          <ModuleField label="Use voice clone">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--app-line)] bg-white px-3 py-2">
              <span className="text-sm font-semibold text-[var(--ink)]">
                {routine.useVoiceClone ? "Voice clone requested" : "No voice clone"}
              </span>
              <ModuleToggle
                checked={routine.useVoiceClone}
                label="Use voice clone"
                onChange={(useVoiceClone) =>
                  updateRoutine(routine.id, { useVoiceClone })
                }
              />
            </div>
          </ModuleField>
          <ModuleField label="Action message">
            <ModuleTextArea
              onChange={(actionMessage) =>
                updateRoutine(routine.id, { actionMessage })
              }
              placeholder="What StillHere should send or do later"
              value={routine.actionMessage}
            />
          </ModuleField>
        </>
      )}
    />
  );
}
