"use client";

import { HeartHandshake } from "lucide-react";
import {
  ModuleContactSelect,
  ModuleField,
  ModuleReadonlyField,
  ModuleSelect,
  ModuleTextArea,
  ModuleTextInput,
  PlanModulePage,
} from "@/components/PlanModulePage";
import { WISH_CHANNELS, WISH_FREQUENCIES } from "@/lib/stillhere-contract";
import { useStillHereData } from "@/lib/stillhere-data";

export default function WishesModulePage() {
  const {
    addWish,
    data,
    lastSyncError,
    removeWish,
    syncStatus,
    updateWish,
  } = useStillHereData();

  return (
    <PlanModulePage
      addLabel="Add wish"
      emptyDescription="Add personal messages or instructions, then assign who may receive them after verified release gates."
      emptyTitle="No personal wishes yet"
      icon={HeartHandshake}
      items={data.wishes}
      lastSyncError={lastSyncError}
      onAdd={() => {
        addWish();
      }}
      onRemove={removeWish}
      renderSummary={(wish) => wish.title || "Personal wish"}
      syncStatus={syncStatus}
      title="Wishes"
      subtitle="Personal messages, recipients, delivery channels, and frequency"
      renderFields={(wish) => (
        <>
          <ModuleReadonlyField label="ID" value={wish.id} />
          <ModuleField label="Title">
            <ModuleTextInput
              onChange={(title) => updateWish(wish.id, { title })}
              placeholder="A note for my daughter"
              value={wish.title}
            />
          </ModuleField>
          <ModuleField label="Recipient contact">
            <ModuleContactSelect
              contacts={data.contacts}
              onChange={(recipientContactId) =>
                updateWish(wish.id, { recipientContactId })
              }
              value={wish.recipientContactId}
            />
          </ModuleField>
          <ModuleField label="Channel">
            <ModuleSelect
              onChange={(channel) => updateWish(wish.id, { channel })}
              options={WISH_CHANNELS}
              value={wish.channel}
            />
          </ModuleField>
          <ModuleField label="Frequency">
            <ModuleSelect
              onChange={(frequency) => updateWish(wish.id, { frequency })}
              options={WISH_FREQUENCIES}
              value={wish.frequency}
            />
          </ModuleField>
          <ModuleField label="Message">
            <ModuleTextArea
              onChange={(message) => updateWish(wish.id, { message })}
              placeholder="What should trusted people know?"
              rows={4}
              value={wish.message}
            />
          </ModuleField>
        </>
      )}
    />
  );
}
