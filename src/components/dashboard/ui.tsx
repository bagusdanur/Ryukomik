"use client";

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { FiX } from "react-icons/fi";

/**
 * Shared UI kit untuk Ryukomik Admin Dashboard.
 * Flat monochrome editorial dark UI menggunakan token global globals.css
 * (--background, --surface-0/1/2/3, --line-soft, --line-strong, --accent, --accent-fg).
 * Target sentuh mobile >= 40px, tanpa gradient/glow/dekorasi berlebih.
 */

export const dashInputClass =
  "w-full min-h-[42px] rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-0)] px-3.5 py-2.5 text-[13px] text-[var(--foreground)] placeholder:text-[var(--muted-soft)] outline-none transition-colors focus:border-[var(--line-strong)] focus:bg-[var(--surface-1)] disabled:opacity-50";

export const dashTextareaClass =
  "w-full rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-0)] px-3.5 py-2.5 text-[13px] text-[var(--foreground)] placeholder:text-[var(--muted-soft)] outline-none transition-colors focus:border-[var(--line-strong)] focus:bg-[var(--surface-1)] disabled:opacity-50";

export function DashCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`min-w-0 max-w-full overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] ${className}`}
    >
      {children}
    </div>
  );
}

export function DashCardHeader({
  title,
  description,
  icon,
  right,
  className = "",
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex min-w-0 items-start justify-between gap-2.5 border-b border-[var(--line-soft)] px-3.5 py-3 sm:px-4 sm:py-3.5 ${className}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        {icon && (
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted)]">
            {icon}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13.5px] font-bold leading-snug text-[var(--foreground)]">
            {title}
          </h3>
          {description && (
            <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--muted-soft)]">
              {description}
            </p>
          )}
        </div>
      </div>
      {right && (
        <div className="flex shrink-0 items-center gap-1.5">{right}</div>
      )}
    </div>
  );
}

export function DashPageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        {eyebrow && (
          <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-soft)]">
            {eyebrow}
          </p>
        )}
        <h1 className="truncate text-[17px] font-bold tracking-tight text-[var(--foreground)] sm:text-xl">
          {title}
        </h1>
        {description && (
          <p className="mt-0.5 text-[12px] leading-snug text-[var(--muted-soft)]">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {actions}
        </div>
      )}
    </div>
  );
}

export type DashTone = "neutral" | "ok" | "warn" | "bad" | "info";

const BADGE_TONES: Record<DashTone, string> = {
  neutral:
    "border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted)]",
  ok: "border-emerald-500/25 bg-emerald-500/10 text-emerald-300",
  warn: "border-amber-500/25 bg-amber-500/10 text-amber-300",
  bad: "border-rose-500/25 bg-rose-500/10 text-rose-300",
  info: "border-sky-500/25 bg-sky-500/10 text-sky-300",
};

export function DashBadge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: DashTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-semibold leading-tight ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function DashStat({
  label,
  value,
  detail,
  icon,
  badge,
  tone,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  tone?: DashTone;
}) {
  const valueTone =
    tone === "ok"
      ? "text-emerald-300"
      : tone === "warn"
        ? "text-amber-300"
        : tone === "bad"
          ? "text-rose-300"
          : tone === "info"
            ? "text-sky-300"
            : "text-[var(--foreground)]";

  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-3 sm:p-4">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="truncate text-[11px] font-medium text-[var(--muted-soft)] sm:text-[11.5px]">
          {label}
        </span>
        {badge ??
          (icon && (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted)]">
              {icon}
            </span>
          ))}
      </div>
      <p
        className={`mt-2 truncate text-lg font-bold leading-none tracking-tight tabular-nums sm:text-2xl ${valueTone}`}
      >
        {value}
      </p>
      {detail && (
        <p className="mt-1.5 truncate text-[10.5px] text-[var(--muted-soft)] sm:text-[11px]">
          {detail}
        </p>
      )}
    </div>
  );
}

type BtnVariant = "primary" | "ghost" | "subtle" | "danger" | "warn" | "ok";

const BTN_VARIANTS: Record<BtnVariant, string> = {
  primary:
    "border border-transparent bg-[var(--accent)] text-[var(--accent-fg)] hover:opacity-90",
  ghost:
    "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--foreground)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-3)]",
  subtle:
    "border border-[var(--line-soft)] bg-transparent text-[var(--muted)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]",
  danger:
    "border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20",
  warn: "border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20",
  ok: "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20",
};

export function DashBtn({
  variant = "ghost",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant;
  size?: "sm" | "md";
}) {
  const sizeCls =
    size === "sm"
      ? "min-h-[36px] px-3 text-[12px]"
      : "min-h-[40px] px-3.5 text-[12.5px]";
  return (
    <button
      type={type}
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[10px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${sizeCls} ${BTN_VARIANTS[variant]} ${className}`}
    />
  );
}

export function DashIconBtn({
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      {...props}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)] disabled:opacity-40 ${className}`}
    />
  );
}

export function DashInput({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${dashInputClass} ${className}`} />;
}

export function DashTextarea({
  className = "",
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea {...props} className={`${dashTextareaClass} ${className}`} />
  );
}

export function DashField({
  label,
  hint,
  right,
  children,
}: {
  label: string;
  hint?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label className="text-[12px] font-semibold text-[var(--muted)]">
          {label}
          {hint && (
            <span className="ml-1.5 font-normal text-[var(--muted-soft)]">
              {hint}
            </span>
          )}
        </label>
        {right}
      </div>
      {children}
    </div>
  );
}

export function DashTabs<T extends string>({
  tabs,
  active,
  onChange,
  className = "",
}: {
  tabs: Array<{ id: T; label: string; count?: number | string }>;
  active: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      className={`w-full max-w-full overflow-x-auto border-b border-[var(--line-soft)] no-scrollbar ${className}`}
    >
      <div className="flex min-w-max items-center gap-1">
        {tabs.map((tab) => {
          const isActive = tab.id === active;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              className={`-mb-px inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[12.5px] font-semibold transition-colors ${
                isActive
                  ? "border-[var(--foreground)] text-[var(--foreground)]"
                  : "border-transparent text-[var(--muted-soft)] hover:text-[var(--foreground)]"
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && tab.count !== "" && (
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${
                    isActive
                      ? "bg-[var(--surface-3)] text-[var(--foreground)]"
                      : "bg-[var(--surface-2)] text-[var(--muted-soft)]"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DashFilterBar<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ id: T; label: string; count?: number }>;
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold transition-colors ${
              active
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
            }`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`tabular-nums text-[10.5px] ${
                  active ? "opacity-75" : "text-[var(--muted-soft)]"
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function DashNotice({
  children,
  tone = "info",
  className = "",
}: {
  children: ReactNode;
  tone?: DashTone;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 text-[12.5px] leading-relaxed ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </div>
  );
}

export function DashEmpty({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--line-soft)] bg-[var(--surface-1)] px-5 py-10 text-center">
      {icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]">
          {icon}
        </div>
      )}
      <p className="text-[13.5px] font-semibold text-[var(--foreground)]">
        {title}
      </p>
      {description && (
        <p className="mt-1 max-w-sm text-[12px] text-[var(--muted-soft)]">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function DashModal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-2xl border border-[var(--line-strong)] bg-[var(--surface-1)] sm:rounded-2xl ${maxWidth}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line-soft)] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h3 className="text-[14.5px] font-bold text-[var(--foreground)]">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-[12px] text-[var(--muted-soft)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            <FiX size={16} />
          </button>
        </div>
        <div className="overflow-y-auto p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
}
