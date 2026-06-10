"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ListChecks,
  RefreshCcw,
  ShieldCheck,
} from "lucide-react";
import { AppButton, AppCard, IconBadge } from "@/components/AppUI";
import type { BackendReadinessState } from "@/lib/stillhere-readiness";
import type { ReadinessMissingItem } from "@/lib/stillhere-data";

type ReadinessPanelProps = {
  className?: string;
  showRefresh?: boolean;
  state: BackendReadinessState;
  surface?: "card" | "bare";
  title?: string;
  variant?: "full" | "compact";
};

const severityTone: Record<ReadinessMissingItem["severity"], string> = {
  high: "bg-red-50 text-red-700",
  medium: "bg-amber-50 text-amber-700",
  low: "bg-sky-50 text-sky-700",
};

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function readinessLabel(score: number) {
  if (score >= 85) {
    return "Core setup ready";
  }

  if (score >= 50) {
    return "Needs review";
  }

  return "Setup incomplete";
}

function PrimaryActions({ actions }: { actions: string[] }) {
  const visibleActions = actions.slice(0, 3);

  if (!visibleActions.length) {
    return (
      <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
        No next actions are available from the backend report.
      </p>
    );
  }

  return (
    <ul className="mt-3 space-y-2">
      {visibleActions.map((action) => (
        <li className="flex gap-2 text-sm leading-5 text-[var(--ink)]" key={action}>
          <CheckCircle2
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-emerald-600"
            size={16}
          />
          <span>{action}</span>
        </li>
      ))}
    </ul>
  );
}

function MissingItems({ items }: { items: ReadinessMissingItem[] }) {
  if (!items.length) {
    return (
      <p className="text-sm leading-6 text-[var(--muted)]">
        No missing readiness items in the latest backend report.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li
          className="rounded-lg border border-[#eee3f2] bg-white px-3 py-2"
          key={item.code}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-[var(--ink)]">
              {item.label}
            </span>
            <span
              className={cx(
                "rounded-full px-2 py-0.5 text-[11px] font-bold uppercase",
                severityTone[item.severity],
              )}
            >
              {item.severity}
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--muted)]">{item.code}</p>
        </li>
      ))}
    </ul>
  );
}

function Risks({ risks }: { risks: string[] }) {
  if (!risks.length) {
    return (
      <p className="text-sm leading-6 text-[var(--muted)]">
        No backend risk messages in the latest report.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {risks.map((risk) => (
        <li className="flex gap-2 text-sm leading-5 text-[#7a4f00]" key={risk}>
          <AlertTriangle
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-amber-600"
            size={16}
          />
          <span>{risk}</span>
        </li>
      ))}
    </ul>
  );
}

export function ReadinessPanel({
  className,
  showRefresh = true,
  state,
  surface = "card",
  title = "Backend readiness",
  variant = "full",
}: ReadinessPanelProps) {
  const { errorMessage, isRefreshing, refresh, report, stale, status } = state;
  const compact = variant === "compact";
  const unavailable = status === "unavailable" && !report;

  const content = (
    <div className={cx(compact ? "" : "space-y-4")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {!compact ? (
            <IconBadge
              icon={unavailable ? AlertTriangle : ShieldCheck}
              tone={unavailable || stale ? "warning" : "success"}
            />
          ) : null}
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
              {title}
            </p>
            <h2
              className={cx(
                "mt-1 font-serif font-semibold leading-tight text-[var(--ink)]",
                compact ? "text-3xl" : "text-4xl",
              )}
            >
              {report
                ? `${report.completionScore}%`
                : status === "loading"
                  ? "Loading"
                  : "Unavailable"}
            </h2>
            <p className="mt-1 text-sm leading-5 text-[var(--muted)]">
              {report
                ? readinessLabel(report.completionScore)
                : status === "loading"
                  ? "Loading readiness from the backend..."
                  : "Readiness unavailable"}
            </p>
          </div>
        </div>

        {showRefresh ? (
          <AppButton
            aria-label="Refresh backend readiness"
            className="shrink-0 px-3"
            disabled={isRefreshing}
            onClick={() => void refresh()}
            variant="secondary"
          >
            <RefreshCcw
              aria-hidden="true"
              className={isRefreshing ? "animate-spin" : undefined}
              size={16}
            />
            <span className="sr-only">Refresh</span>
          </AppButton>
        ) : null}
      </div>

      {report ? (
        <>
          <div className="h-2.5 overflow-hidden rounded-full bg-[#efe6f4]">
            <div
              aria-label={`${report.completionScore}% backend readiness`}
              className="h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${report.completionScore}%` }}
            />
          </div>

          {stale ? (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-700">
              Showing the last successful readiness report. Refresh failed
              {errorMessage ? `: ${errorMessage}` : "."}
            </p>
          ) : null}

          {!compact ? (
            <>
              <PrimaryActions actions={report.nextActions} />

              <details className="group rounded-xl border border-[#eee3f2] bg-[#fcf8fd] px-3 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[var(--ink)]">
                  <span className="flex items-center gap-2">
                    <ListChecks aria-hidden="true" size={17} />
                    Missing items and risks
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className="transition-transform group-open:rotate-180"
                    size={17}
                  />
                </summary>

                <div className="mt-4 space-y-4">
                  <section aria-label="Missing readiness items">
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
                      Missing items
                    </h3>
                    <MissingItems items={report.missingItems} />
                  </section>

                  <section aria-label="Readiness risks">
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
                      Risks
                    </h3>
                    <Risks risks={report.risks} />
                  </section>
                </div>
              </details>
            </>
          ) : (
            <PrimaryActions actions={report.nextActions} />
          )}
        </>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3">
          <p className="text-sm font-semibold text-amber-800">
            {status === "loading" ? "Loading readiness..." : "Readiness unavailable"}
          </p>
          {errorMessage ? (
            <p className="mt-1 text-xs leading-5 text-amber-700">{errorMessage}</p>
          ) : null}
        </div>
      )}
    </div>
  );

  if (surface === "bare") {
    return <div className={className}>{content}</div>;
  }

  return <AppCard className={className}>{content}</AppCard>;
}
