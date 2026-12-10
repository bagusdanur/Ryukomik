"use client";

import Link from "next/link";
import { FiArrowRight, FiBookOpen, FiPlus } from "react-icons/fi";
import { Panel } from "@/components/scanlator/ui";
import type { StudioApi } from "../useStudio";

/** Ringkasan: blok statistik sendiri, lalu project, lalu kuota. */
export function RingkasanTab({ s }: { s: StudioApi }) {
  const stats = [
    { label: "Project", value: s.works.length, hint: `${s.published} sudah terbit` },
    { label: "Chapter", value: s.stats?.totalChapters ?? 0, hint: "dari semua judul" },
    { label: "Tayangan", value: (s.stats?.totalViews ?? 0).toLocaleString("id-ID"), hint: "semua chapter" },
    { label: "Menunggu review", value: s.pendingWorks, hint: s.pendingWorks > 0 ? "perlu ditinjau admin" : "tidak ada antrean" },
  ];

  const recent = s.works.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Blok statistik — bagian sendiri, bukan kartu berserak */}
      <section>
        <div className="mb-2 flex items-end justify-between">
          <h2 className="text-[10.5px] font-semibold uppercase tracking-[.09em] text-white/40">Statistik</h2>
          <span className="text-[11px] text-white/40">Semua waktu</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {stats.map((item) => (
            <div key={item.label} className="rounded-xl border border-white/[.07] bg-[var(--surface-1)] p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-white/35">{item.label}</p>
              <p className="mt-2 text-[26px] font-bold leading-none tabular-nums text-white">{item.value}</p>
              <p className="mt-1.5 truncate text-[11px] text-white/45">{item.hint}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        {/* Project */}
        <section className="rounded-xl border border-white/[.07] bg-[var(--surface-1)]">
          <div className="flex items-center justify-between border-b border-white/[.06] px-4 py-3">
            <div className="min-w-0">
              <h3 className="text-[13px] font-semibold">Project</h3>
              <p className="mt-0.5 text-[11px] text-white/45">{recent.length ? "Terbaru lebih dulu" : "Belum ada judul"}</p>
            </div>
            <button
              type="button"
              onClick={() => { s.setTab("upload"); s.setMode("seri"); }}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--accent)] px-3 text-[11px] font-bold"
            >
              <FiPlus size={12} /> Seri
            </button>
          </div>

          {recent.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <FiBookOpen size={18} className="mx-auto text-white/20" />
              <p className="mt-2 text-[12px] text-white/40">Belum ada project.</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[.05]">
              {recent.map((w) => (
                <li key={w.slug}>
                  <button
                    type="button"
                    onClick={() => { s.setTab("karya"); void s.openProject(w.slug); }}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[.03]"
                  >
                    {w.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={w.cover_url} alt="" loading="lazy" className="h-12 w-9 shrink-0 rounded-md border border-white/[.07] object-cover" />
                    ) : (
                      <span className="flex h-12 w-9 shrink-0 items-center justify-center rounded-md border border-white/[.07] bg-white/[.03] text-white/20">
                        <FiBookOpen size={12} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold text-white/90">{w.title}</span>
                      <span className="mt-0.5 block truncate text-[11px] text-white/45">
                        {w.type || "—"} · {w.chapters ?? 0} chapter
                      </span>
                    </span>
                    <StatusPill work={w} />
                    <FiArrowRight size={12} className="shrink-0 text-white/20" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {s.works.length > recent.length && (
            <button
              type="button"
              onClick={() => s.setTab("karya")}
              className="flex min-h-[40px] w-full items-center justify-center gap-1 border-t border-white/[.06] text-[11px] font-bold text-[var(--accent-2)]"
            >
              Lihat semua ({s.works.length}) <FiArrowRight size={11} />
            </button>
          )}
        </section>

        {/* Kuota + tautan */}
        <div className="space-y-4">
          <section className="rounded-xl border border-white/[.07] bg-[var(--surface-1)] p-4">
            <h3 className="text-[13px] font-semibold">Kuota penyimpanan</h3>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-[16px] font-bold tabular-nums">{s.quota?.usedLabel ?? "—"}</span>
              <span className="text-[11px] tabular-nums text-white/45">/ {s.quota?.limitLabel ?? "—"}</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[.06]">
              <div
                className={`h-full rounded-full ${(s.quota?.percent ?? 0) >= 90 ? "bg-rose-400" : (s.quota?.percent ?? 0) >= 70 ? "bg-amber-400" : "bg-[var(--accent)]"}`}
                style={{ width: `${Math.max(1, Math.min(100, s.quota?.percent ?? 0))}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[10px]">
              <span className="text-white/45">{s.quota?.fileCount ?? 0} file</span>
              <button type="button" onClick={() => void s.cleanupStorage()} disabled={s.cleaning} className="min-h-[32px] font-semibold text-[var(--accent-2)] disabled:opacity-50">
                {s.cleaning ? "Membersihkan…" : "Bersihkan"}
              </button>
            </div>
          </section>

          <Panel>
            <div className="px-4 py-3">
              <h3 className="text-[13px] font-semibold">Pendapatan</h3>
              <p className="mt-1 text-[11.5px] leading-relaxed text-white/45">
                Sistem coin disiapkan. Bagian dari setiap chapter yang dibuka pembaca akan masuk ke saldo tim.
              </p>
              <p className="mt-2 text-[10.5px] font-semibold uppercase tracking-[.08em] text-white/30">Segera hadir</p>
            </div>
          </Panel>

          <section className="rounded-xl border border-white/[.07] bg-[var(--surface-1)] p-4">
            <h3 className="text-[13px] font-semibold">Status akun</h3>
            <dl className="mt-2 space-y-1.5 text-[11.5px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-white/45">Verifikasi</dt>
                <dd className="font-semibold text-emerald-300">
                  {s.profile?.status === "active" ? "Aktif" : "Perlu tinjauan"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-white/45">Peringatan</dt>
                <dd className="tabular-nums font-semibold text-white/70">{s.profile?.warnings ?? 0} SP</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-white/45">Akses RAW</dt>
                <dd className="font-semibold text-white/70">{s.profile?.raw_access ? "Terbuka" : "Belum"}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-white/[.07] bg-[var(--surface-1)]">
            <h3 className="border-b border-white/[.06] px-4 py-2.5 text-[13px] font-semibold">Bantuan</h3>
            <ul className="divide-y divide-white/[.05]">
              <li>
                <Link href="/aturan/scanlator" className="flex min-h-[40px] items-center justify-between px-4 text-[11.5px] font-semibold text-white/55 hover:text-white">
                  Aturan & sanksi <FiArrowRight size={12} />
                </Link>
              </li>
              <li>
                <Link href="/scanlator/direktori" className="flex min-h-[40px] items-center justify-between px-4 text-[11.5px] font-semibold text-white/55 hover:text-white">
                  Direktori scanlator <FiArrowRight size={12} />
                </Link>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

function StatusPill({ work }: { work: { is_published: boolean; review_status: string | null } }) {
  const label = work.is_published
    ? "Terbit"
    : work.review_status === "rejected"
      ? "Ditolak"
      : work.review_status === "approved"
        ? "ACC"
        : "Menunggu";
  const cls = work.is_published
    ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
    : work.review_status === "rejected"
      ? "border-rose-400/25 bg-rose-400/10 text-rose-300"
      : "border-amber-400/25 bg-amber-400/10 text-amber-300";

  return <span className={`hidden shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-bold sm:inline-flex ${cls}`}>{label}</span>;
}
