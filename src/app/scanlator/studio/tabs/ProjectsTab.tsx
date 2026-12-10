"use client";

import { FiBookOpen, FiChevronLeft, FiClock, FiEye, FiImage, FiMoreHorizontal, FiPlus, FiSave, FiTrash2 } from "react-icons/fi";
import { Badge, Button, Card, CardHeader, EmptyState, Menu, MenuItem } from "@/components/ui/kit";
import { Field, inputClass } from "@/components/scanlator/ui";
import { StatusBadge } from "../components/StatusBadge";
import type { StudioApi } from "../useStudio";
import { SERIES_TYPES } from "../types";

/** Daftar project sebagai baris (bukan grid kartu) + panel detail. */
export function ProjectsTab({ s }: { s: StudioApi }) {
  if (s.openSlug) return <ProjectDetail s={s} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-[var(--muted-soft)]">Katalog</p>
          <h2 className="mt-1 text-[20px] font-bold leading-tight">Project ({s.works.length})</h2>
          <p className="mt-0.5 text-[11.5px] text-white/40">
            {s.pendingWorks > 0 ? `${s.pendingWorks} menunggu review admin` : "Semua sudah ditinjau"}
          </p>
        </div>
        <Button size="sm" onClick={() => { s.setTab("upload"); s.setMode("seri"); }}>
          <FiPlus size={12} /> Seri baru
        </Button>
      </div>

      <Card>
        {s.works.length === 0 ? (
          <EmptyState
            icon={<FiBookOpen size={16} />}
            title="Belum ada project"
            desc="Unggah seri pertama, lalu tambahkan chapter."
            action={<Button size="sm" onClick={() => { s.setTab("upload"); s.setMode("seri"); }}><FiPlus size={12} /> Upload seri</Button>}
          />
        ) : (
          <ul className="divide-y divide-[var(--line-soft)]">
            {s.works.map((w) => (
              <li key={w.slug}>
                <button
                  type="button"
                  onClick={() => void s.openProject(w.slug)}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-white/[.03] sm:px-4"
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
                    <span className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-white/35">
                      {w.type || "—"}
                      {w.is_adult && <Badge tone="bad">18+</Badge>}
                    </span>
                  </span>

                  <span className="hidden w-16 shrink-0 text-right text-[11px] tabular-nums text-white/55 sm:block">
                    {w.chapters ?? 0} ch
                  </span>
                  <span className="hidden w-20 shrink-0 text-right text-[11px] tabular-nums text-white/40 sm:block">
                    {s.stats?.projects.find((p) => p.slug === w.slug)?.views.toLocaleString("id-ID") ?? "—"}
                  </span>

                  <StatusBadge work={w} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function ProjectDetail({ s }: { s: StudioApi }) {
  const active = s.activeWork;

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => s.setOpenSlug(null)}
        className="inline-flex min-h-[36px] items-center gap-1.5 text-[11px] font-semibold text-white/45 hover:text-white"
      >
        <FiChevronLeft size={13} /> Semua project
      </button>

      <div className="flex flex-wrap items-start gap-3">
        {active?.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={active.cover_url} alt="" className="h-24 w-17 shrink-0 rounded-[8px] border border-[var(--line-soft)] object-cover" style={{ width: 68 }} />
        ) : (
          <span className="flex h-24 shrink-0 items-center justify-center rounded-[8px] border border-[var(--line-soft)] bg-white/[.03] text-white/20" style={{ width: 68 }}>
            <FiBookOpen size={18} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[18px] font-bold leading-tight">{active?.title || "Project"}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-white/40">
            <span>{active?.type || "—"}</span>
            <span className="text-white/15">·</span>
            <span>{s.chapters.length} chapter</span>
            <span className="text-white/15">·</span>
            <span className="tabular-nums">{(s.stats?.projects.find((p) => p.slug === s.openSlug)?.views ?? 0).toLocaleString("id-ID")} tayangan</span>
            {active && <StatusBadge work={active} />}
          </p>
        </div>
      </div>

      {s.detailLoading ? (
        <Card>
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-md bg-white/[.04]" />)}
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
          <Card>
            <CardHeader
              title="Chapter"
              desc={s.topChapter ? `Terpopuler: Ch. ${s.topChapter.chapter_number} · ${s.topChapter.views.toLocaleString("id-ID")} tayangan` : "Belum ada chapter terbit"}
              right={
                <Button size="sm" onClick={() => { s.setChapterSlug(s.openSlug || ""); s.setMode("chapter"); s.setTab("upload"); }}>
                  <FiPlus size={12} /> Chapter
                </Button>
              }
            />
            {s.chapters.length === 0 ? (
              <EmptyState icon={<FiImage size={16} />} title="Belum ada chapter" desc="Unggah chapter pertama untuk project ini." />
            ) : (
              <ul className="divide-y divide-[var(--line-soft)]">
                {s.chapters.map((c) => (
                  <li key={c.id} className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
                    <span className="w-14 shrink-0 text-[11.5px] font-bold tabular-nums text-white/80">Ch. {c.chapter_number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] text-white/65">{c.title || "Tanpa judul"}</span>
                      <span className="mt-0.5 flex items-center gap-2 text-[10px] text-white/30">
                        <span>{c.pages} halaman</span>
                        <span className="inline-flex items-center gap-0.5"><FiEye size={10} /> {s.chapterViews[c.chapter_number] ?? 0}</span>
                        {!c.is_published && (
                          <span className={c.review_status === "rejected" ? "text-rose-300" : "text-amber-300"}>
                            {c.review_status === "rejected" ? "ditolak" : "belum terbit"}
                          </span>
                        )}
                      </span>
                    </span>
                    <Menu trigger={<FiMoreHorizontal size={15} />}>
                      <MenuItem onClick={() => void s.openChapterPreview(c.id, c.chapter_number, c.title)}><FiEye size={12} /> Pratinjau</MenuItem>
                      <MenuItem onClick={() => void s.openChapterEditor(c.id, c.chapter_number, c.title)}><FiImage size={12} /> Edit halaman</MenuItem>
                      <MenuItem onClick={() => void s.openChapterHistory(c.id, c.chapter_number)}><FiClock size={12} /> Riwayat</MenuItem>
                      <MenuItem danger onClick={() => void s.removeChapter(c.id, c.chapter_number)}><FiTrash2 size={12} /> Hapus</MenuItem>
                    </Menu>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <ProjectForm s={s} />
        </div>
      )}

      {s.chapters.some((c) => !c.is_published && c.review_status === "rejected" && c.review_note) && (
        <Card>
          <CardHeader title="Catatan penolakan" />
          <ul className="divide-y divide-[var(--line-soft)]">
            {s.chapters.filter((c) => !c.is_published && c.review_status === "rejected" && c.review_note).map((c) => (
              <li key={c.id} className="px-4 py-2.5 text-[11px] leading-relaxed text-rose-200/85">
                <strong className="font-bold text-rose-200">Ch. {c.chapter_number}</strong> — {c.review_note}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function ProjectForm({ s }: { s: StudioApi }) {
  return (
    <Card>
      <CardHeader title="Detail project" desc="Judul, cover, genre, dan status 18+." />
      <div className="space-y-3 p-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-[var(--muted-soft)]">Cover</p>
            <span className={`text-[10px] ${s.editCover ? "text-emerald-300/80" : "text-white/30"}`}>
              {s.editCoverUploading ? "mengunggah…" : s.editCover ? "siap" : "belum ada"}
            </span>
          </div>
          <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-dashed border-white/[.14] bg-white/[.02] p-2.5 hover:border-[var(--accent)]/50">
            {s.editCover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.editCover} alt="Cover" className="h-14 w-10 shrink-0 rounded-[6px] border border-[var(--line-soft)] object-cover" />
            ) : (
              <span className="flex h-14 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[var(--line-soft)] bg-white/[.04] text-white/25"><FiImage size={14} /></span>
            )}
            <span className="min-w-0 flex-1 text-[11px] leading-snug text-white/45">JPG/PNG/WebP · otomatis WebP 95</span>
            <input type="file" accept="image/*" disabled={s.editCoverUploading} onChange={(e) => { void s.onEditCoverFile(e.target.files); e.currentTarget.value = ""; }} className="hidden" />
          </label>
        </div>

        <Field label="Judul">
          <input value={s.editTitle} onChange={(e) => s.setEditTitle(e.target.value)} className={inputClass} />
        </Field>
        <Field label="Author">
          <input value={s.editAuthor} onChange={(e) => s.setEditAuthor(e.target.value)} maxLength={100} className={inputClass} />
        </Field>
        <Field label="Deskripsi">
          <textarea value={s.editDesc} onChange={(e) => s.setEditDesc(e.target.value)} rows={3} className={inputClass} />
        </Field>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Field label="Tipe">
            <select value={s.editType} onChange={(e) => s.setEditType(e.target.value)} className={inputClass}>
              {SERIES_TYPES.map((t) => <option key={t} value={t} className="bg-[#14121c]">{t}</option>)}
            </select>
          </Field>
          <Field label="Genre">
            <input value={s.editGenres} onChange={(e) => s.setEditGenres(e.target.value)} className={inputClass} />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-[11px] text-white/55">
          <input type="checkbox" checked={s.editAdult} onChange={(e) => s.setEditAdult(e.target.checked)} className="h-4 w-4 accent-[#8b5cf6]" />
          Konten 18+
        </label>

        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => void s.saveProjectEdit()} disabled={s.savingEdit}>
            <FiSave size={12} /> {s.savingEdit ? "Menyimpan…" : "Simpan"}
          </Button>
          <Button variant="danger" onClick={() => void s.removeProject(s.activeWork?.slug || "", s.activeWork?.title || "")}>
            <FiTrash2 size={12} /> Hapus
          </Button>
        </div>
      </div>
    </Card>
  );
}
