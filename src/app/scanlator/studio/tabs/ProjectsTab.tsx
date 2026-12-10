"use client";

import { FiBookOpen, FiChevronLeft, FiClock, FiEye, FiImage, FiPlus, FiSave, FiTrash2 } from "react-icons/fi";
import { Button, Field, Panel, PanelHead, inputClass } from "@/components/scanlator/ui";
import type { StudioApi } from "../useStudio";
import { SERIES_TYPES } from "../types";

/** Grid project + panel detail (edit judul & kelola chapter). */
export function ProjectsTab({ s }: { s: StudioApi }) {
  return (
    <div className="space-y-3">
      <Panel>
        <PanelHead
          title={`Project (${s.works.length})`}
          desc={s.pendingWorks > 0 ? `${s.pendingWorks} menunggu review` : "Ketuk salah satu project untuk kelola chapter"}
          right={s.works.length > 0 ? (
            <Button variant="ghost" onClick={() => { s.setTab("upload"); s.setMode("seri"); }}>
              <FiPlus size={12} /> Seri
            </Button>
          ) : undefined}
        />

        {s.works.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <FiBookOpen size={20} className="mx-auto text-white/20" />
            <p className="mt-2 text-[12px] text-white/35">Belum ada project.</p>
            <Button className="mt-3" onClick={() => { s.setTab("upload"); s.setMode("seri"); }}>
              <FiPlus size={12} /> Upload seri
            </Button>
          </div>
        ) : s.openSlug ? (
          <ProjectDetail s={s} />
        ) : (
          <ProjectGrid s={s} />
        )}
      </Panel>
    </div>
  );
}

function ProjectGrid({ s }: { s: StudioApi }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 p-3 md:grid-cols-3">
      {s.works.map((w) => (
        <button key={w.slug} type="button" onClick={() => void s.openProject(w.slug)} className="group min-w-0 text-left">
          <div className="relative aspect-[3/4] overflow-hidden rounded-lg border border-white/[.07] bg-white/[.04]">
            {w.cover_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={w.cover_url} alt={w.title} loading="lazy" className="h-full w-full object-cover transition-opacity group-hover:opacity-85" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-white/20"><FiBookOpen size={18} /></div>
            )}
            <span className={`absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[8.5px] font-black uppercase tracking-wide ${
              w.is_published ? "bg-emerald-400/90 text-black" : w.review_status === "rejected" ? "bg-rose-400/90 text-black" : "bg-amber-300/90 text-black"
            }`}>
              {w.is_published ? "Terbit" : w.review_status === "approved" ? "Sudah ACC · Tunggu Ch" : w.review_status === "rejected" ? "Ditolak" : "Menunggu ACC"}
            </span>
            {w.chapters ? (
              <span className="absolute right-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[8.5px] font-bold text-white/80">{w.chapters} ch</span>
            ) : null}
          </div>
          <p className="mt-1.5 truncate text-[11.5px] font-semibold leading-tight text-white/85">{w.title}</p>
          <p className="truncate text-[10px] text-white/35">{w.type || "—"}{w.is_adult ? " · 18+" : ""}</p>
        </button>
      ))}
    </div>
  );
}

function ProjectDetail({ s }: { s: StudioApi }) {
  const active = s.activeWork;

  return (
    <div className="p-3">
      <button
        type="button"
        onClick={() => s.setOpenSlug(null)}
        className="mb-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-1 text-[11px] font-semibold text-white/45 transition-colors hover:text-white"
      >
        <FiChevronLeft size={13} /> Semua project
      </button>

      {active && (
        <div className="mb-3 flex items-center gap-2.5">
          {active.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={active.cover_url} alt="" className="h-12 w-9 shrink-0 rounded border border-white/[.08] object-cover" />
          ) : null}
          <div className="min-w-0">
            <p className="truncate text-[12.5px] font-bold text-white/90">{active.title}</p>
            <p className="text-[10px] text-white/35">{s.chapters.length} chapter · {active.type || "—"}</p>
          </div>
        </div>
      )}

      {s.detailLoading ? (
        <p className="py-4 text-center text-[11px] text-white/35">Memuat…</p>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-1 rounded-lg border border-white/[.07] p-1">
            {(["detail", "chapter"] as const).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => s.setProjectTab(pt)}
                className={`min-h-[36px] flex-1 rounded-md text-[11px] font-bold capitalize transition-colors ${s.projectTab === pt ? "bg-white/[.08] text-white" : "text-white/40"}`}
              >
                {pt === "detail" ? "Detail" : `Chapter (${s.chapters.length})`}
              </button>
            ))}
          </div>

          {s.projectTab === "detail" ? <ProjectEditForm s={s} /> : <ChapterManager s={s} />}
        </div>
      )}
    </div>
  );
}

function ProjectEditForm({ s }: { s: StudioApi }) {
  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <p className="text-[11px] font-semibold text-white/55">Cover</p>
          <span className={`text-[10px] ${s.editCover ? "text-emerald-300/80" : "text-white/30"}`}>
            {s.editCoverUploading ? "mengunggah…" : s.editCover ? "siap" : "belum ada"}
          </span>
        </div>
        <label className="flex items-center gap-3 rounded-lg border border-dashed border-white/[.14] bg-white/[.02] p-3 transition-colors hover:border-[var(--accent)]/50 hover:bg-white/[.04]">
          {s.editCover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.editCover} alt="Cover" className="h-16 w-12 shrink-0 rounded border border-white/[.08] object-cover" />
          ) : (
            <span className="flex h-16 w-12 shrink-0 items-center justify-center rounded border border-white/[.08] bg-white/[.04] text-white/25">
              <FiImage size={16} />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-[11.5px] font-semibold text-white/75">{s.editCover ? "Ganti cover" : "Pilih cover"}</span>
            <span className="mt-0.5 block text-[10px] leading-snug text-white/35">JPG/PNG/WebP · otomatis jadi WebP 95 · maks 30 MB</span>
          </span>
          <input type="file" accept="image/*" disabled={s.editCoverUploading} onChange={(e) => { void s.onEditCoverFile(e.target.files); e.currentTarget.value = ""; }} className="hidden" />
          <span className="shrink-0 rounded-md border border-white/[.12] px-2.5 py-1.5 text-[10.5px] font-bold text-white/70">{s.editCoverUploading ? "…" : "Pilih"}</span>
        </label>
      </div>

      <Field label="Judul project">
        <input value={s.editTitle} onChange={(e) => s.setEditTitle(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Author komik (opsional)">
        <input value={s.editAuthor} onChange={(e) => s.setEditAuthor(e.target.value)} maxLength={100} placeholder="Nama author / kreator asli" className={inputClass} />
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
  );
}

function ChapterManager({ s }: { s: StudioApi }) {
  return (
    <div className="pt-1">
      <button
        type="button"
        onClick={() => {
          if (!s.openSlug || !s.activeWork) return;
          s.setChapterSlug(s.openSlug);
          s.setMode("chapter");
          s.setTab("upload");
        }}
        className="mb-2 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-[color-mix(in_srgb,var(--accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[11.5px] font-bold text-white"
      >
        <FiPlus size={13} /> Chapter baru
      </button>

      {s.topChapter && (
        <p className="mb-2 rounded-md border border-white/[.06] bg-white/[.02] px-2.5 py-1.5 text-[10px] text-white/45">
          Terpopuler: <strong className="font-bold text-white/75">Ch. {s.topChapter.chapter_number}</strong> · {s.topChapter.views.toLocaleString("id-ID")} tayangan
        </p>
      )}

      <div className="mt-1.5 space-y-1.5">
        {s.chapters.map((c) => (
          <div key={c.id} className="rounded-md border border-white/[.06] bg-white/[.02] p-2">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-[11px] text-white/70">
                Ch. {c.chapter_number} · {c.title || "Tanpa judul"} · {c.pages} gambar
                <span className="ml-1 inline-flex items-center gap-0.5 text-[10px] text-white/35">
                  <FiEye size={10} /> {s.chapterViews[c.chapter_number] ?? 0}
                </span>
                {!c.is_published && (
                  <span className={`ml-1 text-[10px] ${c.review_status === "rejected" ? "text-rose-300" : "text-amber-300"}`}>
                    {c.review_status === "rejected" ? "(ditolak)" : "(belum terbit)"}
                  </span>
                )}
              </p>
              <button type="button" onClick={() => void s.removeChapter(c.id, c.chapter_number)} aria-label={`Hapus chapter ${c.chapter_number}`} className="shrink-0 rounded p-1 text-rose-300/70 transition-colors hover:text-rose-300">
                <FiTrash2 size={12} />
              </button>
            </div>

            {!c.is_published && c.review_status === "rejected" && c.review_note && (
              <p className="mt-1.5 rounded-md border border-rose-400/20 bg-rose-400/[.06] px-2 py-1 text-[10px] leading-snug text-rose-200/90">
                Ditolak: {c.review_note}
              </p>
            )}

            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              <button type="button" onClick={() => void s.openChapterPreview(c.id, c.chapter_number, c.title)} className="flex min-h-[34px] items-center justify-center gap-1 rounded-md border border-white/[.08] text-[10px] font-bold text-white/60 transition-colors hover:bg-white/[.04] hover:text-white">
                <FiEye size={11} /> Pratinjau
              </button>
              <button type="button" onClick={() => void s.openChapterEditor(c.id, c.chapter_number, c.title)} className="flex min-h-[34px] items-center justify-center gap-1 rounded-md border border-white/[.08] text-[10px] font-bold text-[var(--accent-2)] transition-colors hover:bg-white/[.04]">
                <FiImage size={11} /> Halaman
              </button>
              <button type="button" onClick={() => void s.openChapterHistory(c.id, c.chapter_number)} disabled={s.loadingHistory} className="flex min-h-[34px] items-center justify-center gap-1 rounded-md border border-white/[.08] text-[10px] font-bold text-white/55 transition-colors hover:bg-white/[.04] hover:text-white">
                <FiClock size={11} /> Riwayat
              </button>
            </div>

            <div className="mt-1.5 flex gap-1.5">
              <input
                value={s.chapterDraft[c.id] ?? ""}
                onChange={(e) => s.setChapterDraft((d) => ({ ...d, [c.id]: e.target.value }))}
                placeholder="Ubah judul chapter…"
                className="min-w-0 flex-1 rounded-md border border-white/[.08] bg-white/[.03] px-2 py-1.5 text-[11px] text-white placeholder:text-white/25 outline-none focus:border-[var(--accent)]/60"
              />
              <button type="button" onClick={() => void s.saveChapterTitle(c.id)} className="shrink-0 rounded-md border border-white/[.1] px-2.5 text-[11px] font-bold text-white/70 transition-colors hover:text-white">
                Simpan
              </button>
            </div>
          </div>
        ))}
        {s.chapters.length === 0 && <p className="py-3 text-center text-[11px] text-white/30">Belum ada chapter.</p>}
      </div>
    </div>
  );
}
