"use client";

import Link from "next/link";
import { FiArrowRight, FiBookOpen, FiPlus } from "react-icons/fi";
import { Button, Card, CardBody, CardHeader, EmptyState, Metric, Progress } from "@/components/ui/kit";
import { StatusBadge } from "../components/StatusBadge";
import type { StudioApi } from "../useStudio";

/** Ringkasan: satu baris metrik besar, daftar project aktif, kuota, aktivitas. */
export function RingkasanTab({ s }: { s: StudioApi }) {
  const recent = s.works.slice(0, 4);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-[var(--muted-soft)]">
            {s.profile?.team_name ?? "Studio"}
          </p>
          <h2 className="mt-1 text-[22px] font-bold leading-tight sm:text-[26px]">Meja produksi</h2>
        </div>
        <Button onClick={() => { s.setTab("upload"); s.setMode("chapter"); }}>
          <FiPlus size={14} /> Upload chapter
        </Button>
      </div>

      {/* Satu baris metrik, bukan 5 kartu kecil */}
      <Card>
        <div className="grid grid-cols-2 gap-px bg-[var(--line-soft)] sm:grid-cols-4">
          {[
            { label: "Project", value: s.works.length },
            { label: "Chapter", value: s.stats?.totalChapters ?? 0 },
            { label: "Menunggu ACC", value: s.pendingWorks },
            { label: "Tayangan", value: (s.stats?.totalViews ?? 0).toLocaleString("id-ID") },
          ].map((m) => (
            <div key={m.label} className="bg-[var(--surface-1)] px-4 py-3">
              <Metric label={m.label} value={m.value} />
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <Card>
          <CardHeader
            title="Project aktif"
            desc={s.pendingWorks > 0 ? `${s.pendingWorks} menunggu review admin` : "Semua project sudah ditinjau"}
            right={<Button size="sm" variant="ghost" onClick={() => s.setTab("karya")}>Semua</Button>}
          />
          {recent.length === 0 ? (
            <EmptyState
              icon={<FiBookOpen size={16} />}
              title="Belum ada project"
              desc="Mulai dengan mengunggah seri pertama."
              action={<Button size="sm" onClick={() => { s.setTab("upload"); s.setMode("seri"); }}><FiPlus size={12} /> Upload seri</Button>}
            />
          ) : (
            <ul className="divide-y divide-[var(--line-soft)]">
              {recent.map((w) => (
                <li key={w.slug}>
                  <button
                    type="button"
                    onClick={() => { s.setTab("karya"); void s.openProject(w.slug); }}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-white/[.03]"
                  >
                    {w.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={w.cover_url} alt="" loading="lazy" className="h-14 w-10 shrink-0 rounded-[6px] border border-[var(--line-soft)] object-cover" />
                    ) : (
                      <span className="flex h-14 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[var(--line-soft)] bg-white/[.03] text-white/20">
                        <FiBookOpen size={14} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-white/90">{w.title}</span>
                      <span className="mt-0.5 block text-[10.5px] text-white/35">
                        {w.type || "—"} · {w.chapters ?? 0} chapter
                      </span>
                    </span>
                    <StatusBadge work={w} />
                    <FiArrowRight size={13} className="shrink-0 text-white/25" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Kuota storage" desc={s.quota ? `${s.quota.fileCount} file terpakai` : "Memuat…"} />
            <CardBody>
              <div className="flex items-baseline justify-between">
                <span className="text-[15px] font-bold tabular-nums">{s.quota?.usedLabel ?? "—"}</span>
                <span className="text-[10.5px] tabular-nums text-white/35">/ {s.quota?.limitLabel ?? "—"}</span>
              </div>
              <Progress
                className="mt-2"
                value={s.quota?.percent ?? 0}
                tone={(s.quota?.percent ?? 0) >= 90 ? "bad" : (s.quota?.percent ?? 0) >= 70 ? "warn" : "accent"}
              />
              <button
                type="button"
                onClick={() => void s.cleanupStorage()}
                disabled={s.cleaning}
                className="mt-2 min-h-[34px] text-[11px] font-semibold text-[var(--accent-2)] hover:underline disabled:opacity-50"
              >
                {s.cleaning ? "Membersihkan…" : "Bersihkan file tak terpakai"}
              </button>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Alur kerja" />
            <ol className="divide-y divide-[var(--line-soft)]">
              {["Ajukan akun", "Upload seri", "Upload chapter", "Review admin", "Terbit"].map((t, i) => (
                <li key={t} className="flex items-center gap-2.5 px-4 py-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--line-soft)] text-[10px] font-bold text-white/40">{i + 1}</span>
                  <span className="text-[11.5px] text-white/65">{t}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
        <Link href="/aturan/scanlator" className="min-h-[34px] rounded-[8px] border border-[var(--line-soft)] px-3 leading-[34px] text-white/55 hover:text-white">Aturan & sanksi</Link>
        <Link href="/scanlator/direktori" className="min-h-[34px] rounded-[8px] border border-[var(--line-soft)] px-3 leading-[34px] text-white/55 hover:text-white">Direktori user</Link>
        <Link href="/scanlator/panduan" className="min-h-[34px] rounded-[8px] border border-[var(--line-soft)] px-3 leading-[34px] text-white/55 hover:text-white">Panduan</Link>
      </div>
    </div>
  );
}
