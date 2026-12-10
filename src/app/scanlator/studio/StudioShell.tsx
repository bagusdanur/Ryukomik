"use client";

import Link from "next/link";
import { FiAlertTriangle, FiArrowRight, FiBookOpen, FiGrid, FiImage, FiUser, FiDollarSign, FiDatabase } from "react-icons/fi";
import type { IconType } from "react-icons";
import { Badge } from "@/components/ui/kit";
import { StatusDot } from "@/components/scanlator/ui";
import type { StudioApi } from "./useStudio";
import type { StudioTab } from "./types";

const NAV: Array<{ id: StudioTab; label: string; icon: IconType }> = [
  { id: "ringkasan", label: "Ringkasan", icon: FiGrid },
  { id: "karya", label: "Project", icon: FiBookOpen },
  { id: "upload", label: "Upload", icon: FiImage },
  { id: "pendapatan", label: "Pendapatan", icon: FiDollarSign },
  { id: "profil", label: "Profil", icon: FiUser },
];

const TITLES: Record<StudioTab, string> = {
  ringkasan: "Ringkasan",
  karya: "Project",
  upload: "Upload",
  pendapatan: "Pendapatan",
  profil: "Profil",
  raw: "RAW",
};

/** Kerangka studio: rail di desktop, bottom nav di mobile, topbar tipis. */
export function StudioShell({ s, children }: { s: StudioApi; children: React.ReactNode }) {
  const profile = s.profile;
  const nav = profile?.raw_access ? [...NAV, { id: "raw" as StudioTab, label: "RAW", icon: FiDatabase }] : NAV;

  return (
    <div className="min-h-screen bg-[var(--surface-0)] text-white">
      {/* Rail desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r border-[var(--line-soft)] bg-[var(--surface-0)] lg:flex">
        <div className="px-4 pb-4 pt-5">
          <Link href="/scanlator" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[var(--accent)] text-[13px] font-black">R</span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-bold leading-tight">Ryukomik</span>
              <span className="block text-[10px] uppercase tracking-[.08em] text-[var(--muted-soft)]">Studio</span>
            </span>
          </Link>
        </div>

        <nav className="flex-1 space-y-0.5 px-2">
          {nav.map((item) => {
            const active = s.tab === item.id || (item.id === "karya" && s.tab === "upload");
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { s.setTab(item.id); s.setError(""); s.setNotice(""); }}
                className={`flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-[12.5px] font-semibold transition-colors ${
                  s.tab === item.id
                    ? "bg-[var(--surface-2)] text-white"
                    : "text-white/55 hover:bg-white/[.04] hover:text-white"
                }`}
              >
                <item.icon size={16} className={s.tab === item.id ? "text-[var(--accent-2)]" : ""} />
                {item.label}
                {active && s.tab === item.id && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />}
              </button>
            );
          })}
        </nav>

        {s.quota && (
          <div className="mx-3 mb-3 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-1)] p-3">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-[.08em] text-[var(--muted-soft)]">
              <span>Storage</span>
              <span className="tabular-nums">{Math.round(s.quota.percent)}%</span>
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/[.07]">
              <div
                className={`h-full rounded-full ${s.quota.percent >= 90 ? "bg-rose-400" : s.quota.percent >= 70 ? "bg-amber-400" : "bg-[var(--accent)]"}`}
                style={{ width: `${Math.max(2, Math.min(100, s.quota.percent))}%` }}
              />
            </div>
            <p className="mt-1 text-[10px] tabular-nums text-white/35">{s.quota.usedLabel} / {s.quota.limitLabel}</p>
          </div>
        )}

        {profile && (
          <Link href={`/scanlator/${profile.handle}`} className="mx-2 mb-4 flex items-center gap-2 rounded-[8px] px-3 py-2 text-[11px] font-semibold text-white/45 hover:text-white">
            Halaman publik <FiArrowRight size={11} />
          </Link>
        )}
      </aside>

      {/* Konten */}
      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-20 border-b border-[var(--line-soft)] bg-[var(--surface-0)]/95 backdrop-blur">
          <div className="mx-auto flex h-[52px] w-full max-w-[1100px] items-center gap-3 px-4">
            <h1 className="min-w-0 flex-1 truncate text-[15px] font-bold">{TITLES[s.tab]}</h1>
            {profile && (
              <>
                <span className="hidden items-center gap-1.5 text-[11px] text-white/40 sm:flex">
                  <StatusDot tone={profile.status === "active" ? "ok" : profile.status === "suspended" ? "warn" : "bad"} />
                  {profile.status === "active" ? "Aktif" : profile.status === "suspended" ? "Suspend" : "Dicabut"}
                </span>
                <Link href={`/scanlator/${profile.handle}`} aria-label="Halaman publik" className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line-soft)] text-[11px] font-bold text-white/70">
                  {profile.team_name.slice(0, 1).toUpperCase()}
                </Link>
              </>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1100px] px-4 pb-[calc(76px+env(safe-area-inset-bottom))] pt-4 lg:pb-10">
          {(s.notice || s.error) && (
            <p className={`mb-3 rounded-[10px] border px-3 py-2 text-[11.5px] font-semibold ${
              s.error
                ? "border-rose-400/20 bg-rose-500/10 text-rose-200"
                : "border-emerald-400/20 bg-emerald-500/10 text-emerald-200"
            }`}>
              {s.error || s.notice}
            </p>
          )}

          {s.blocked && profile && profile.status !== "active" && (
            <div className="mb-3 flex items-start gap-2.5 rounded-[10px] border border-amber-400/20 bg-amber-500/[.06] px-3 py-2.5">
              <FiAlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-300" />
              <div className="text-[11px] leading-relaxed text-amber-100/80">
                <p className="font-bold">{profile.status === "revoked" ? "Akses dicabut" : "Akun disuspend"}</p>
                <p className="text-amber-100/50">
                  {profile.status === "revoked" ? "Tidak bisa upload." : `Upload dibekukan${profile.suspended_until ? ` s.d. ${new Date(profile.suspended_until).toLocaleDateString("id-ID")}` : ""}.`}
                </p>
                <Link href="/scanlator/lapor?kind=appeal" className="mt-2 inline-flex min-h-[32px] items-center rounded-md border border-amber-300/30 px-2.5 text-[11px] font-bold text-amber-200">
                  Ajukan banding
                </Link>
              </div>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Bottom nav mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line-soft)] bg-[var(--surface-0)]/98 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <div className="grid grid-cols-5">
          {NAV.map((item) => {
            const active = s.tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { s.setTab(item.id); s.setError(""); s.setNotice(""); }}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 text-[10px] font-semibold ${active ? "text-[var(--accent-2)]" : "text-white/40"}`}
              >
                {active && <span className="absolute inset-x-4 top-0 h-[2px] rounded-b bg-[var(--accent-2)]" />}
                <item.icon size={18} />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

/** Status kosong: loading, belum login, belum jadi scanlator. */
export function StudioGuards({ s }: { s: StudioApi }) {
  if (s.loading) {
    return (
      <div className="mx-auto max-w-md space-y-3 px-4 py-16">
        <div className="h-6 w-40 animate-pulse rounded bg-white/[.05]" />
        <div className="h-24 animate-pulse rounded-[14px] bg-white/[.04]" />
        <div className="h-24 animate-pulse rounded-[14px] bg-white/[.04]" />
      </div>
    );
  }

  if (s.needLogin) {
    return (
      <div className="mx-auto mt-10 max-w-md rounded-[14px] border border-[var(--line-soft)] bg-[var(--surface-1)] p-6 text-center">
        <p className="text-[13px] text-white/60">Masuk dulu untuk membuka studio.</p>
        <div className="mt-4 grid gap-2">
          <Link href="/" className="inline-flex min-h-[40px] items-center justify-center rounded-[10px] bg-[var(--accent)] text-[12px] font-bold">Ke beranda</Link>
          <Link href="/scanlator/panduan" className="inline-flex min-h-[40px] items-center justify-center rounded-[10px] border border-[var(--line-soft)] text-[12px] font-bold text-white/70">Baca panduan</Link>
          <Link href="/scanlator/daftar" className="inline-flex min-h-[40px] items-center justify-center rounded-[10px] border border-[var(--line-soft)] text-[12px] font-bold text-white/70">Ajukan akun</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-10 max-w-md rounded-[14px] border border-[var(--line-soft)] bg-[var(--surface-1)] p-6">
      <Badge tone="warn">Tidak aktif</Badge>
      <p className="mt-3 text-[14px] font-bold">Akun Translation tidak aktif</p>
      <p className="mt-1.5 text-[12px] leading-relaxed text-white/45">
        Studio hanya untuk user yang sudah ACC admin. Kalau akun kamu baru dihapus atau dicabut,
        akses ini memang tertutup — ajukan ulang untuk membuka studio lagi.
      </p>
      <Link href="/scanlator/daftar" className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center rounded-[10px] bg-[var(--accent)] text-[12px] font-bold">
        Ajukan Akun Translation
      </Link>
      <Link href="/scanlator/panduan" className="mt-2 inline-flex min-h-[40px] w-full items-center justify-center rounded-[10px] border border-[var(--line-soft)] text-[12px] font-bold text-white/70">
        Baca panduan scanlator
      </Link>
    </div>
  );
}
