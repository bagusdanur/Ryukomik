"use client";

import Link from "next/link";
import { FiArrowRight } from "react-icons/fi";
import { Panel, PanelHead, Stat } from "@/components/scanlator/ui";
import type { StudioApi } from "../useStudio";

/** Ringkasan: angka utama, project terpopuler, alur kerja, tautan cepat. */
export function RingkasanTab({ s }: { s: StudioApi }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Project" value={s.works.length} />
        <Stat label="Terbit" value={s.published} tone="ok" />
        <Stat label="Menunggu ACC" value={s.pendingWorks} tone="warn" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Stat label="Total tayangan" value={(s.stats?.totalViews ?? 0).toLocaleString("id-ID")} />
        <Stat label="Total chapter" value={(s.stats?.totalChapters ?? 0).toLocaleString("id-ID")} />
      </div>

      <Panel>
        <PanelHead title="Pendapatan" desc="Sistem coin sedang disiapkan." />
        <div className="px-4 py-3">
          <p className="text-[12px] leading-relaxed text-white/45">
            Nanti setiap chapter yang dibuka pembaca dengan coin akan memberi bagian untuk tim kamu,
            dan bisa dicairkan dari halaman ini.
          </p>
        </div>
      </Panel>

      {s.stats && s.stats.projects.length > 0 && (
        <Panel>
          <PanelHead title="Project terpopuler" desc="Berdasarkan jumlah tayangan." />
          <ul className="divide-y divide-white/[.05]">
            {s.stats.projects.slice(0, 3).map((p) => (
              <li key={p.slug} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="truncate text-[12px] text-white/75">{p.title}</span>
                <span className="shrink-0 text-[11px] font-semibold tabular-nums text-white/40">{p.views.toLocaleString("id-ID")} tayangan</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel>
        <PanelHead title="Cara kerja" desc="Lima langkah dari pengajuan sampai terbit." />
        <ol className="divide-y divide-white/[.05]">
          {[
            ["Ajukan Akun Translation", "Sekali saja, menunggu ACC admin."],
            ["Upload seri", "Judul, cover, genre, tandai 18+ bila perlu."],
            ["Upload chapter", "Gambar banyak sekaligus, otomatis jadi WebP."],
            ["Review admin", "Disetujui → seri & chapter terbit."],
            ["Dapat donasi", "Tautan donate tampil di halaman serimu."],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3 px-4 py-2.5">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/[.1] text-[10px] font-bold text-white/45">{i + 1}</span>
              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-white/85">{t}</p>
                <p className="text-[11px] leading-relaxed text-white/35">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel>
        <div className="flex items-center justify-between px-4 py-3">
          <span className="text-[12px] text-white/60">Aturan & sanksi</span>
          <Link href="/aturan/scanlator" className="flex items-center gap-1 text-[11px] font-bold text-[var(--accent-2)]">Baca <FiArrowRight size={11} /></Link>
        </div>
        <div className="flex items-center justify-between border-t border-white/[.05] px-4 py-3">
          <span className="text-[12px] text-white/60">Direktori user</span>
          <Link href="/scanlator/direktori" className="flex items-center gap-1 text-[11px] font-bold text-[var(--accent-2)]">Buka <FiArrowRight size={11} /></Link>
        </div>
        <div className="flex items-center justify-between border-t border-white/[.05] px-4 py-3">
          <span className="text-[12px] text-white/60">Halaman publik user</span>
          <Link href={`/scanlator/${s.profile?.handle ?? ""}`} className="flex items-center gap-1 text-[11px] font-bold text-[var(--accent-2)]">Lihat <FiArrowRight size={11} /></Link>
        </div>
      </Panel>
    </div>
  );
}
