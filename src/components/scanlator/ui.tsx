"use client";

import type { ReactNode } from "react";

/**
 * UI kit flat untuk halaman Scanlator.
 * Aturan desain: radius 10–12px, border 1px tipis, tanpa gradient/glow,
 * mengikuti token tema global Ryukomik (--surface-*, --line-*, --foreground, --accent),
 * target sentuh >= 40px, mobile-first.
 */

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] ${className}`}>
      {children}
    </div>
  );
}

export function PanelHead({ title, desc, right }: { title: string; desc?: string; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[var(--line-soft)] px-4 py-3">
      <div className="min-w-0">
        <p className="text-[13px] font-bold leading-tight text-[var(--foreground)]">{title}</p>
        {desc && <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--muted-soft)]">{desc}</p>}
      </div>
      {right}
    </div>
  );
}

export function Tabs<T extends string>({
  tabs, active, onChange, trailing,
}: {
  tabs: Array<{ id: T; label: string; count?: number | string }>;
  active: T;
  onChange: (id: T) => void;
  /** Elemen tambahan di ujung kanan tab (mis. tautan panduan). */
  trailing?: ReactNode;
}) {
  return (
    <div className="overflow-x-auto border-b border-[var(--line-soft)] no-scrollbar">
      <div className="flex min-w-max items-center gap-5 px-4">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            className={`-mb-px inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap border-b-2 text-[12px] font-bold transition-colors ${
              active === t.id
                ? "border-[var(--accent)] text-[var(--foreground)]"
                : "border-transparent text-[var(--muted-soft)] hover:text-[var(--foreground)]"
            }`}
          >
            <span>{t.label}</span>
            {t.count !== undefined && t.count !== "" && (
              <span className="text-[11px] font-semibold text-[var(--muted-soft)] tabular-nums">{t.count}</span>
            )}
          </button>
        ))}
        {trailing}
      </div>
    </div>
  );
}

export function Field({
  label, hint, right, children, htmlFor,
}: { label: string; hint?: string; right?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={htmlFor} className="block text-[11.5px] font-semibold text-[var(--muted)]">
          {label}
          {hint && <span className="ml-1.5 font-normal text-[var(--muted-soft)]">{hint}</span>}
        </label>
        {right}
      </div>
      {children}
    </div>
  );
}

export const inputClass =
  "w-full min-h-[42px] rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5 text-[13px] text-[var(--foreground)] placeholder:text-[var(--muted-soft)] outline-none transition-colors focus:border-[var(--accent)]";

export function Button({
  children, onClick, type = "button", variant = "primary", disabled, className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  variant?: "primary" | "ghost" | "danger" | "warn";
  disabled?: boolean;
  className?: string;
}) {
  const base =
    "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] px-3.5 text-[12px] font-bold transition-colors disabled:opacity-40";
  const variants = {
    primary: "bg-[var(--accent)] text-white hover:opacity-90",
    ghost:
      "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--foreground)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-3)]",
    danger: "border border-rose-500/30 bg-transparent text-rose-400 hover:bg-rose-500/10",
    warn: "border border-amber-500/30 bg-transparent text-amber-400 hover:bg-amber-500/10",
  };
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${base} ${variants[variant]} ${className}`}>
      {children}
    </button>
  );
}

export function StatusDot({ tone }: { tone: "ok" | "warn" | "bad" | "idle" }) {
  const cls = {
    ok: "bg-emerald-400",
    warn: "bg-amber-400",
    bad: "bg-rose-400",
    idle: "bg-[var(--muted-soft)]",
  }[tone];
  return <span className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${cls}`} />;
}

export function Row({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`border-b border-[var(--line-soft)] px-4 py-3 last:border-0 ${className}`}>{children}</div>;
}

/** Kartu ringkas tanpa border tebal — dipakai untuk angka statistik. */
export function Stat({ label, value, tone }: { label: string; value: number | string; tone?: "ok" | "warn" | "bad" }) {
  const color =
    tone === "ok"
      ? "text-emerald-400"
      : tone === "warn"
        ? "text-amber-400"
        : tone === "bad"
          ? "text-rose-400"
          : "text-[var(--foreground)]";
  return (
    <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] px-3.5 py-3">
      <p className="text-[11px] font-medium text-[var(--muted-soft)]">{label}</p>
      <p className={`mt-1 text-base font-bold leading-none tabular-nums ${color}`}>{value}</p>
    </div>
  );
}
