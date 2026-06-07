"use client";

import Link from "next/link";
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  HTMLAttributes,
  ReactNode,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Tone = "accent" | "neutral" | "success" | "warning" | "danger";
type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function AppScreen({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLElement>) {
  return (
    <section className={cx("app-screen", className)} {...props}>
      {children}
    </section>
  );
}

type AppHeaderProps = {
  action?: ReactNode;
  backHref?: string;
  backLabel?: string;
  backVariant?: "icon" | "text";
  className?: string;
  icon?: LucideIcon;
  iconLabel?: string;
  onBack?: () => void;
  subtitle?: ReactNode;
  title: string;
  variant?: "top" | "detail";
};

export function AppHeader({
  action,
  backHref,
  backLabel = "Back",
  backVariant = "icon",
  className,
  icon: Icon,
  iconLabel,
  onBack,
  subtitle,
  title,
  variant = "top",
}: AppHeaderProps) {
  const backControl = backHref ? (
    <Link
      aria-label={backLabel}
      className={cx(
        "app-header-back",
        backVariant === "text" && "app-header-back-text",
      )}
      href={backHref}
    >
      {backVariant === "icon" ? <ChevronLeft aria-hidden="true" size={23} /> : backLabel}
    </Link>
  ) : onBack ? (
    <button
      aria-label={backLabel}
      className={cx(
        "app-header-back",
        backVariant === "text" && "app-header-back-text",
      )}
      onClick={onBack}
      type="button"
    >
      {backVariant === "icon" ? <ChevronLeft aria-hidden="true" size={23} /> : backLabel}
    </button>
  ) : null;

  const actionControl =
    action ??
    (Icon ? (
      <button aria-label={iconLabel ?? title} className="app-header-action" type="button">
        <Icon aria-hidden="true" size={24} strokeWidth={1.9} />
      </button>
    ) : null);

  if (variant === "detail") {
    return (
      <header className={cx("app-header app-header-detail", className)}>
        <span className="app-header-side">{backControl}</span>
        <div className="app-header-center">
          <h1 className="app-detail-title">{title}</h1>
          {subtitle ? <p className="app-detail-subtitle">{subtitle}</p> : null}
        </div>
        <span aria-hidden={!actionControl} className="app-header-side app-header-side-end">
          {actionControl}
        </span>
      </header>
    );
  }

  return (
    <header className={cx("app-header app-header-top", className)}>
      <div className="app-header-copy">
        <h1 className="app-title">{title}</h1>
        {subtitle ? <p className="app-subtitle">{subtitle}</p> : null}
      </div>
      {actionControl ? <div className="app-header-action-wrap">{actionControl}</div> : null}
    </header>
  );
}

export function AppCard({
  children,
  className,
  interactive = false,
  ...props
}: HTMLAttributes<HTMLElement> & { interactive?: boolean }) {
  return (
    <section className={cx("app-card", interactive && "app-card-interactive", className)} {...props}>
      {children}
    </section>
  );
}

export function IconBadge({
  className,
  icon: Icon,
  tone = "accent",
}: {
  className?: string;
  icon: LucideIcon;
  tone?: Tone;
}) {
  return (
    <span className={cx("app-icon-badge", `app-icon-${tone}`, className)}>
      <Icon aria-hidden="true" size={20} strokeWidth={2.2} />
    </span>
  );
}

type ActionRowProps = {
  description?: ReactNode;
  href: string;
  icon: LucideIcon;
  meta?: ReactNode;
  title: ReactNode;
  tone?: Tone;
};

export function ActionRow({
  description,
  href,
  icon,
  meta,
  title,
  tone = "accent",
}: ActionRowProps) {
  return (
    <Link className="app-action-row" href={href}>
      <span className="app-action-main">
        <IconBadge icon={icon} tone={tone} />
        <span className="app-action-copy">
          <span className="app-action-title">{title}</span>
          {description ? <span className="app-action-description">{description}</span> : null}
        </span>
      </span>
      <span className="app-action-trailing">
        {meta}
        <ChevronRight aria-hidden="true" size={19} strokeWidth={2.2} />
      </span>
    </Link>
  );
}

export function appButtonClass(variant: ButtonVariant = "primary", className?: string) {
  return cx("app-button", `app-button-${variant}`, className);
}

export function AppButton({
  children,
  className,
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button className={appButtonClass(variant, className)} type="button" {...props}>
      {children}
    </button>
  );
}

export function AppLinkButton({
  children,
  className,
  href,
  variant = "primary",
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: ButtonVariant;
}) {
  return (
    <Link className={appButtonClass(variant, className)} href={href} {...props}>
      {children}
    </Link>
  );
}

export function AppFab({
  href,
  icon: Icon,
  label,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
}) {
  return (
    <div className="app-fab-wrap">
      <Link aria-label={label} className="app-fab" href={href}>
        <Icon aria-hidden="true" size={29} strokeWidth={2.4} />
      </Link>
    </div>
  );
}
