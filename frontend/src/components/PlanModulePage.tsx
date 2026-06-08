"use client";

import type { ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  AppButton,
  AppCard,
  AppHeader,
  AppScreen,
  IconBadge,
} from "@/components/AppUI";
import type { Contact, StillHereSyncStatus } from "@/lib/stillhere-data";
import { contactLabel } from "@/lib/stillhere-data";

type PlanModulePageProps<T extends { id: string }> = {
  addLabel: string;
  backHref?: string;
  emptyDescription: string;
  emptyTitle: string;
  footerNote?: ReactNode;
  icon: LucideIcon;
  items: T[];
  lastSyncError?: string | null;
  onAdd: () => void;
  onRemove: (id: string) => void;
  renderFields: (item: T) => ReactNode;
  renderSummary?: (item: T) => ReactNode;
  syncStatus?: StillHereSyncStatus;
  title: string;
  subtitle: string;
};

type FieldProps = {
  children: ReactNode;
  help?: ReactNode;
  label: string;
};

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function syncStatusLabel(syncStatus?: StillHereSyncStatus) {
  if (syncStatus === "saving") {
    return "Saving changes...";
  }

  if (syncStatus === "synced") {
    return "Saved to backend snapshot";
  }

  if (syncStatus === "loading") {
    return "Loading backend snapshot...";
  }

  return "Local-only mode";
}

function itemTitle(item: { id: string }, index: number) {
  return `Record ${index + 1}`;
}

export function ModuleField({ children, help, label }: FieldProps) {
  return (
    <div className="block">
      <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
        {label}
      </span>
      <span className="mt-1 block">{children}</span>
      {help ? (
        <span className="mt-1 block text-xs leading-5 text-[var(--muted)]">
          {help}
        </span>
      ) : null}
    </div>
  );
}

export function ModuleReadonlyField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
        {label}
      </p>
      <p className="mt-1 rounded-xl border border-[var(--app-line)] bg-[#f8f5fb] px-3 py-2 font-mono text-xs text-[var(--ink)]">
        {value}
      </p>
    </div>
  );
}

export function ModuleTextInput({
  inputMode,
  onChange,
  placeholder,
  type = "text",
  value,
}: {
  inputMode?: "email" | "tel" | "text" | "url";
  onChange: (value: string) => void;
  placeholder?: string;
  type?: "email" | "tel" | "text" | "url";
  value: string;
}) {
  return (
    <input
      className="min-h-11 w-full rounded-xl border border-[var(--app-line)] bg-[#f8f5fb] px-3 text-sm font-semibold text-[var(--ink)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[rgba(135,81,181,0.18)]"
      inputMode={inputMode}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      type={type}
      value={value}
    />
  );
}

export function ModuleTextArea({
  onChange,
  placeholder,
  rows = 3,
  value,
}: {
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  value: string;
}) {
  return (
    <textarea
      className="w-full resize-none rounded-xl border border-[var(--app-line)] bg-[#f8f5fb] px-3 py-2 text-sm font-semibold leading-6 text-[var(--ink)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[rgba(135,81,181,0.18)]"
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      rows={rows}
      value={value}
    />
  );
}

export function ModuleSelect<T extends string>({
  onChange,
  options,
  value,
}: {
  onChange: (value: T) => void;
  options: readonly T[];
  value: T;
}) {
  return (
    <select
      className="min-h-11 w-full rounded-xl border border-[var(--app-line)] bg-[#f8f5fb] px-3 text-sm font-bold text-[var(--ink)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[rgba(135,81,181,0.18)]"
      onChange={(event) => onChange(event.target.value as T)}
      value={value}
    >
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

export function ModuleToggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      aria-label={label}
      aria-pressed={checked}
      className={cx(
        "relative h-8 w-14 shrink-0 rounded-full shadow-inner transition",
        checked ? "bg-[var(--accent)]" : "bg-[#d8d1df]",
      )}
      onClick={() => onChange(!checked)}
      type="button"
    >
      <span
        className={cx(
          "absolute top-1 h-6 w-6 rounded-full bg-white shadow transition",
          checked ? "right-1" : "left-1",
        )}
      />
    </button>
  );
}

export function ModuleCheckboxGroup<T extends string>({
  onChange,
  options,
  values,
}: {
  onChange: (values: T[]) => void;
  options: readonly T[];
  values: readonly T[];
}) {
  return (
    <div className="grid gap-2">
      {options.map((option) => {
        const checked = values.includes(option);

        return (
          <label
            className="flex min-h-10 items-center gap-3 rounded-xl border border-[var(--app-line)] bg-white px-3 text-sm font-semibold text-[var(--ink)]"
            key={option}
          >
            <input
              checked={checked}
              className="h-4 w-4 accent-[var(--accent)]"
              onChange={() => {
                onChange(
                  checked
                    ? values.filter((value) => value !== option)
                    : [...values, option],
                );
              }}
              type="checkbox"
            />
            <span>{option}</span>
          </label>
        );
      })}
    </div>
  );
}

export function ModuleContactSelect({
  contacts,
  onChange,
  value,
}: {
  contacts: Contact[];
  onChange: (contactId: string) => void;
  value: string;
}) {
  return (
    <select
      className="min-h-11 w-full rounded-xl border border-[var(--app-line)] bg-[#f8f5fb] px-3 text-sm font-bold text-[var(--ink)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[rgba(135,81,181,0.18)]"
      onChange={(event) => onChange(event.target.value)}
      value={value}
    >
      <option value="">Unassigned</option>
      {contacts.map((contact) => (
        <option key={contact.id} value={contact.id}>
          {contactLabel(contact)}
        </option>
      ))}
    </select>
  );
}

export function ModuleContactOptionLabel({
  contacts,
  value,
}: {
  contacts: Contact[];
  value: string;
}) {
  const contact = contacts.find((candidate) => candidate.id === value);
  return <>{value ? contactLabel(contact) : "Unassigned"}</>;
}

export function PlanModulePage<T extends { id: string }>({
  addLabel,
  backHref = "/profile/plan",
  emptyDescription,
  emptyTitle,
  footerNote,
  icon,
  items,
  lastSyncError,
  onAdd,
  onRemove,
  renderFields,
  renderSummary,
  syncStatus,
  title,
  subtitle,
}: PlanModulePageProps<T>) {
  return (
    <AppScreen aria-label={title}>
      <AppHeader backHref={backHref} subtitle={subtitle} title={title} variant="detail" />

      <div className="app-section-stack">
        <AppCard>
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <IconBadge icon={icon} />
              <div className="min-w-0">
                <h2 className="text-[15px] font-extrabold leading-5 text-[var(--ink)]">
                  {items.length} {items.length === 1 ? "record" : "records"}
                </h2>
                <p className="mt-1 text-[13.5px] leading-5 text-[#6f6880]">
                  {syncStatusLabel(syncStatus)}
                </p>
                {lastSyncError ? (
                  <p className="mt-2 text-xs font-semibold leading-5 text-amber-700">
                    {lastSyncError}
                  </p>
                ) : null}
              </div>
            </div>
            <AppButton className="shrink-0 px-3" onClick={onAdd}>
              <Plus aria-hidden="true" size={17} />
              <span className="sr-only">{addLabel}</span>
            </AppButton>
          </div>
        </AppCard>

        {items.length ? (
          items.map((item, index) => (
            <AppCard key={item.id}>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
                    {itemTitle(item, index)}
                  </p>
                  {renderSummary ? (
                    <div className="mt-1 text-sm leading-6 text-[var(--muted)]">
                      {renderSummary(item)}
                    </div>
                  ) : null}
                </div>
                <button
                  aria-label={`Delete ${itemTitle(item, index)}`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-700"
                  onClick={() => onRemove(item.id)}
                  type="button"
                >
                  <Trash2 aria-hidden="true" size={17} strokeWidth={2.3} />
                </button>
              </div>

              <div className="mt-4 grid gap-4">{renderFields(item)}</div>
            </AppCard>
          ))
        ) : (
          <AppCard>
            <div className="flex items-start gap-4">
              <IconBadge icon={icon} tone="neutral" />
              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] font-extrabold leading-5 text-[var(--ink)]">
                  {emptyTitle}
                </h2>
                <p className="mt-1 text-[13.5px] leading-6 text-[#6f6880]">
                  {emptyDescription}
                </p>
                <AppButton className="mt-4 w-full" onClick={onAdd}>
                  <Plus aria-hidden="true" size={17} />
                  {addLabel}
                </AppButton>
              </div>
            </div>
          </AppCard>
        )}

        {footerNote ? (
          <p className="rounded-2xl border border-[#eadbb8] bg-[#fff8e8] p-4 text-sm leading-6 text-[#6d5520]">
            {footerNote}
          </p>
        ) : null}
      </div>
    </AppScreen>
  );
}
