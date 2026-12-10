"use client";

// Kit dasar bergaya shadcn (anatomi & API sama) tapi memakai token Ryukomik
// langsung, tanpa dependensi Radix/cva. Dipisah supaya studio punya bahasa
// visual sendiri: radius 10/14, garis 1px, tanpa shadow.

import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "ghost" | "danger" | "subtle";
type Size = "sm" | "md";

const VARIANT: Record<Variant, string> = {
  primary: "bg-[var(--accent)] text-white hover:bg-[#7c4ded] border border-transparent",
  ghost: "bg-transparent text-white/70 hover:text-white hover:bg-white/[.05] border border-[var(--line-soft)]",
  danger: "bg-[var(--accent-3)]/12 text-[#fda4af] hover:bg-[var(--accent-3)]/20 border border-[var(--accent-3)]/25",
  subtle: "bg-[var(--surface-2)] text-white/85 hover:bg-[var(--surface-3)] border border-transparent",
};

const SIZE: Record<Size, string> = {
  sm: "min-h-[34px] px-3 text-[11.5px] gap-1.5 rounded-[8px]",
  md: "min-h-[40px] px-4 text-[12.5px] gap-2 rounded-[10px]",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${VARIANT[variant]} ${SIZE[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <section className={`rounded-[14px] border border-[var(--line-soft)] bg-[var(--surface-1)] ${className}`}>
      {children}
    </section>
  );
}

export function CardHeader({ title, desc, right }: { title: ReactNode; desc?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[var(--line-soft)] px-4 py-3">
      <div className="min-w-0">
        <h2 className="truncate text-[13.5px] font-semibold text-white">{title}</h2>
        {desc && <p className="mt-0.5 text-[11px] leading-snug text-[var(--muted-soft)]">{desc}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

export function CardBody({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`px-4 py-3 ${className}`}>{children}</div>;
}

type Tone = "ok" | "warn" | "bad" | "neutral" | "info";

const TONE: Record<Tone, string> = {
  ok: "bg-emerald-400/10 text-emerald-300 border-emerald-400/20",
  warn: "bg-amber-400/10 text-amber-300 border-amber-400/20",
  bad: "bg-rose-400/10 text-rose-300 border-rose-400/20",
  neutral: "bg-white/[.05] text-white/55 border-white/[.08]",
  info: "bg-[var(--accent-2)]/10 text-[var(--accent-2)] border-[var(--accent-2)]/25",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TONE[tone]}`}>
      {children}
    </span>
  );
}

export function Progress({ value, tone = "accent", className = "" }: { value: number; tone?: "accent" | "warn" | "bad" | "ok"; className?: string }) {
  const color = tone === "bad" ? "bg-rose-400" : tone === "warn" ? "bg-amber-400" : tone === "ok" ? "bg-emerald-400" : "bg-[var(--accent)]";
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-white/[.06] ${className}`}>
      <div className={`h-full rounded-full transition-[width] duration-200 ${color}`} style={{ width: `${Math.max(1, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-white/[.05] ${className}`} />;
}

export function EmptyState({ icon, title, desc, action }: { icon?: ReactNode; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="px-4 py-10 text-center">
      {icon && <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/[.07] text-white/25">{icon}</div>}
      <p className="mt-2.5 text-[12.5px] font-semibold text-white/70">{title}</p>
      {desc && <p className="mx-auto mt-1 max-w-xs text-[11px] leading-relaxed text-white/35">{desc}</p>}
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </div>
  );
}

/** Metrik ringkas: label kecil uppercase + angka besar tabular. */
export function Metric({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-[var(--muted-soft)]">{label}</p>
      <p className="mt-1 truncate text-[24px] font-bold leading-none tabular-nums text-white sm:text-[26px]">{value}</p>
      {hint && <p className="mt-1 truncate text-[10.5px] text-[var(--muted-soft)]">{hint}</p>}
    </div>
  );
}

/** Menu dropdown sederhana berbasis <details> — tanpa JS state, tetap bisa keyboard. */
export function Menu({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  return (
    <details className="relative">
      <summary className="flex min-h-[32px] min-w-[32px] cursor-pointer list-none items-center justify-center rounded-md border border-[var(--line-soft)] text-white/55 hover:bg-white/[.05] hover:text-white [&::-webkit-details-marker]:hidden">
        {trigger}
      </summary>
      <div className="absolute right-0 z-30 mt-1 w-40 overflow-hidden rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] py-1">
        {children}
      </div>
    </details>
  );
}

export function MenuItem({ children, onClick, danger = false }: { children: ReactNode; onClick?: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-[11.5px] font-medium ${danger ? "text-rose-300 hover:bg-rose-500/10" : "text-white/75 hover:bg-white/[.06] hover:text-white"}`}
    >
      {children}
    </button>
  );
}
