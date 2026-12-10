"use client";

import { FiAlertTriangle, FiArrowRight, FiBookOpen } from "react-icons/fi";
import Link from "next/link";
import { Panel, StatusDot, Tabs } from "@/components/scanlator/ui";
import type { StudioApi } from "./useStudio";

/** Kerangka halaman: kanvas sendiri (navbar global disembunyikan di /scanlator). */
export function StudioShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[var(--surface-0)] pb-16 text-white">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="flex items-center justify-between py-3">
          <Link href="/" className="inline-flex min-h-[36px] items-center gap-1 text-[11.5px] font-semibold text-white/40 hover:text-white">
            ‹ Ryukomik
          </Link>
          <Link href="/scanlator/panduan" className="inline-flex min-h-[36px] items-center text-[11.5px] font-semibold text-white/40 hover:text-white">
            Panduan
          </Link>
        </div>
        {children}
      </div>
    </main>
  );
}

/** Status kosong: loading, belum login, belum jadi scanlator. */
export function StudioGuards({ s }: { s: StudioApi }) {
  if (s.loading) {
    return (
      <div className="mx-auto max-w-md space-y-2.5 py-16">
        <div className="h-5 w-36 animate-pulse rounded bg-white/[.05]" />
        <div className="h-20 animate-pulse rounded-xl bg-white/[.04]" />
        <div className="h-20 animate-pulse rounded-xl bg-white/[.04]" />
      </div>
    );
  }

  if (s.needLogin) {
    return (
      <Panel className="mx-auto mt-8 max-w-md p-6 text-center">
        <p className="text-[13px] text-white/60">Masuk dulu untuk membuka studio.</p>
        <div className="mt-4 grid gap-2">
          <Link href="/" className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--accent)] text-[12px] font-bold">Ke beranda</Link>
          <Link href="/scanlator/panduan" className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-white/12 text-[12px] font-bold text-white/70">Baca panduan</Link>
          <Link href="/scanlator/daftar" className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-white/12 text-[12px] font-bold text-white/70">Ajukan akun</Link>
        </div>
      </Panel>
    );
  }

  return (
    <Panel className="mx-auto mt-8 max-w-md p-6">
      <p className="text-[13px] font-bold">Akun Translation tidak aktif</p>
      <p className="mt-1.5 text-[12px] leading-relaxed text-white/45">
        Studio hanya untuk user yang sudah ACC admin. Kalau akun kamu baru dihapus atau dicabut,
        akses ini memang tertutup — ajukan ulang untuk membuka studio lagi.
      </p>
      <Link href="/scanlator/daftar" className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center rounded-lg bg-[var(--accent)] text-[12px] font-bold">
        Ajukan Akun Translation
      </Link>
    </Panel>
  );
}

/** Identitas tim + tab. Semua tab tetap ada; hanya tampilannya yang dirapikan. */
export function StudioHeader({ s }: { s: StudioApi }) {
  const profile = s.profile;
  if (!profile) return null;

  return (
    <>
      <div className="flex items-center gap-3 pb-3">
        {profile.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.avatar_url} alt="" className="h-11 w-11 shrink-0 rounded-xl border border-white/[.08] object-cover" />
        ) : (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/[.08] bg-white/[.04] text-base font-bold text-white/80">
            {profile.team_name.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold leading-tight">{profile.team_name}</p>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-white/35">
            @{profile.handle}
            <span className="text-white/15">·</span>
            <StatusDot tone={profile.status === "active" ? "ok" : profile.status === "suspended" ? "warn" : "bad"} />
            {profile.status === "active" ? "Aktif" : profile.status === "suspended" ? "Suspend" : "Dicabut"}
            {profile.warnings > 0 && <><span className="text-white/15">·</span>{profile.warnings} SP</>}
          </p>
        </div>
        <Link href={`/scanlator/${profile.handle}`} aria-label="Halaman publik" className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-white/[.08] px-2.5 text-[11.5px] font-semibold text-white/55 transition-colors hover:text-white">
          <span className="hidden sm:inline">Halaman publik</span>
          <FiArrowRight size={14} />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <Tabs
          tabs={s.tabs}
          active={s.tab}
          onChange={(id) => { s.setTab(id); s.setError(""); s.setNotice(""); }}
        />
      </div>

      {(s.notice || s.error) && (
        <p className={`mt-3 rounded-lg px-3 py-2 text-[11.5px] font-semibold ${s.error ? "bg-rose-500/10 text-rose-200" : "bg-emerald-500/10 text-emerald-200"}`}>
          {s.error || s.notice}
        </p>
      )}

      {s.blocked && profile.status !== "active" && (
        <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-amber-400/20 bg-amber-500/[.06] px-3 py-2.5">
          <FiAlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-300" />
          <div className="text-[11px] leading-relaxed text-amber-100/80">
            <p className="font-bold">{profile.status === "revoked" ? "Akses dicabut" : "Akun disuspend"}</p>
            <p className="text-amber-100/50">
              {profile.status === "revoked" ? "Tidak bisa upload." : `Upload dibekukan${profile.suspended_until ? ` s.d. ${new Date(profile.suspended_until).toLocaleDateString("id-ID")}` : ""}.`}
            </p>
            <Link href="/scanlator/lapor?kind=appeal" className="mt-2 inline-flex min-h-[34px] items-center rounded-md border border-amber-300/30 px-2.5 text-[11px] font-bold text-amber-200">
              Ajukan banding
            </Link>
          </div>
        </div>
      )}
    </>
  );
}

export { FiBookOpen };
