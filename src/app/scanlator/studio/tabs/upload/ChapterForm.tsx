"use client";

import { FiBookOpen, FiChevronLeft, FiChevronRight, FiImage, FiSend, FiX } from "react-icons/fi";
import { Button, Field, Panel, PanelHead, inputClass } from "@/components/scanlator/ui";
import type { StudioApi } from "../../useStudio";
import { MAX_CHAPTER_IMAGES } from "../../types";

/** Form chapter: pilih seri, nomor, antrean gambar + pratinjau urutan. */
export function ChapterForm({ s }: { s: StudioApi }) {
  const selected = s.works.find((w) => w.slug === s.chapterSlug);

  return (
    <form onSubmit={s.createChapter} className="space-y-3">
      <Panel>
        <PanelHead title="Upload chapter" desc="Pilih seri, isi nomor, lalu unggah gambarnya." />
        <div className="space-y-4 p-4">
          {selected ? (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold text-white/55">Seri</p>
              <div className="flex items-center gap-2.5 rounded-lg border border-white/[.07] bg-white/[.02] p-2.5">
                {selected.cover_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={selected.cover_url} alt="" className="h-12 w-9 shrink-0 rounded border border-white/[.08] object-cover" />
                ) : (
                  <span className="flex h-12 w-9 shrink-0 items-center justify-center rounded border border-white/[.08] bg-white/[.04] text-white/25"><FiBookOpen size={13} /></span>
                )}
                <p className="min-w-0 flex-1 truncate text-[12px] font-semibold text-white/85">{selected.title}</p>
                <button type="button" onClick={() => s.setTab("karya")} className="min-h-[32px] shrink-0 text-[10.5px] font-bold text-[var(--accent-2)]">
                  Ganti
                </button>
              </div>
            </div>
          ) : (
            <Field label="Seri">
              <select value={s.chapterSlug} onChange={(e) => s.setChapterSlug(e.target.value)} required className={inputClass}>
                <option value="" className="bg-[#14121c]">Pilih seri…</option>
                {s.works.map((w) => <option key={w.slug} value={w.slug} className="bg-[#14121c]">{w.title}</option>)}
              </select>
            </Field>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Nomor">
              <input value={s.chapterNumber} onChange={(e) => s.setChapterNumber(e.target.value)} placeholder="12 / 12.5" inputMode="decimal" required className={inputClass} />
            </Field>
            <Field label="Judul">
              <input value={s.chapterTitle} onChange={(e) => s.setChapterTitle(e.target.value)} placeholder="Opsional" className={inputClass} />
            </Field>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-semibold text-white/55">Gambar chapter</p>
              <span className="text-[10px] tabular-nums text-white/30">{s.chapterImages.length}/{MAX_CHAPTER_IMAGES}</span>
            </div>
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files?.length) void s.uploadBatch(Array.from(e.dataTransfer.files));
              }}
              className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/[.14] bg-white/[.02] px-4 py-6 text-center transition-colors hover:border-[var(--accent)]/50 hover:bg-white/[.04]"
            >
              <FiImage size={20} className="text-white/30" />
              <span className="text-[12px] font-semibold text-white/75">
                {s.uploadingChapter ? "Mengunggah gambar…" : "Tarik gambar ke sini, atau ketuk untuk pilih"}
              </span>
              <span className="text-[10px] leading-snug text-white/35">
                Bisa banyak file sekaligus · diurutkan otomatis (p1, p2, p10) · maks 30 MB/gambar
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={s.uploadingChapter}
                onChange={(e) => { void s.onChapterFiles(e.target.files); e.currentTarget.value = ""; }}
                className="hidden"
              />
            </label>

            {s.chapterImages.length > 0 && (
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-white/35">
                <span>{s.chapterImages.length} gambar · {s.formatSize(s.chapterBytes)}</span>
                <button
                  type="button"
                  onClick={() => { s.setChapterImages([]); s.setChapterBytes(0); s.setProgress(null); }}
                  className="min-h-[32px] font-semibold text-white/45 transition-colors hover:text-rose-300"
                >
                  Kosongkan
                </button>
              </div>
            )}
          </div>

          {s.progress && <UploadProgress s={s} />}
          {s.chapterImages.length > 0 && <ImageOrder s={s} />}
        </div>
      </Panel>

      <div className="flex items-center justify-between rounded-lg border border-white/[.07] bg-white/[.02] px-3 py-2 text-[10.5px]">
        <span className={s.chapterImages.length ? "text-white/60" : "text-white/30"}>
          {s.chapterImages.length ? `${s.chapterImages.length} gambar · ${s.formatSize(s.chapterBytes)}` : "Belum ada gambar"}
        </span>
        <span className={s.chapterSlug ? "text-emerald-300/80" : "text-amber-300/70"}>
          {s.chapterSlug ? "seri dipilih" : "pilih seri dulu"}
        </span>
      </div>

      <Button type="submit" disabled={s.busyChapter || !s.chapterSlug || s.chapterImages.length === 0 || s.blocked} className="w-full">
        <FiSend size={13} /> {s.busyChapter ? "Mengirim…" : `Kirim chapter${s.chapterImages.length ? ` (${s.chapterImages.length} gambar)` : ""}`}
      </Button>
    </form>
  );
}

function UploadProgress({ s }: { s: StudioApi }) {
  const p = s.progress!;
  const processed = p.done + p.failed.length;
  const percent = Math.round((processed / Math.max(1, p.total)) * 100);

  return (
    <div className="rounded-lg border border-white/[.07] bg-white/[.02] p-3">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-white/70">
          {s.uploadingChapter ? `Mengunggah ${processed + 1}/${p.total}` : `Selesai ${p.done}/${p.total}`}
        </span>
        <span className="tabular-nums text-white/35">{percent}%</span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[.07]">
        <div
          className={`h-full rounded-full transition-[width] ${p.failed.length > 0 ? "bg-amber-400" : "bg-[var(--accent)]"}`}
          style={{ width: `${Math.max(2, percent)}%` }}
        />
      </div>
      <p className="mt-1.5 truncate text-[10px] text-white/35">
        {s.uploadingChapter ? p.currentName || "menyiapkan…" : `${p.done} berhasil${p.failed.length ? ` · ${p.failed.length} gagal` : ""}`}
      </p>

      {!s.uploadingChapter && p.failedFiles.length > 0 && (
        <button
          type="button"
          onClick={() => void s.uploadBatch(p.failedFiles)}
          className="mt-2 flex min-h-[36px] w-full items-center justify-center rounded-md border border-amber-300/30 text-[11px] font-bold text-amber-200"
        >
          Ulangi {p.failedFiles.length} gambar yang gagal
        </button>
      )}

      {p.failed.length > 0 && (
        <ul className="mt-2 space-y-1">
          {p.failed.slice(0, 5).map((f, i) => (
            <li key={`${f.name}-${i}`} className="truncate rounded bg-rose-500/10 px-2 py-1 text-[10px] text-rose-200">
              {f.name}: {f.reason}
            </li>
          ))}
          {p.failed.length > 5 && <li className="text-[10px] text-white/35">+{p.failed.length - 5} lainnya</li>}
        </ul>
      )}
    </div>
  );
}

function ImageOrder({ s }: { s: StudioApi }) {
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-semibold text-white/55">Pratinjau urutan ({s.chapterImages.length})</p>
      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
        {s.chapterImages.map((url, i) => (
          <div
            key={`${url}-${i}`}
            draggable
            onDragStart={() => s.setDragIndex(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => { if (s.dragIndex !== null) s.moveImage(s.dragIndex, i); s.setDragIndex(null); }}
            onDragEnd={() => s.setDragIndex(null)}
            className={`relative select-none overflow-hidden rounded-md border ${s.dragIndex === i ? "border-[var(--accent)]" : "border-white/[.07]"}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Halaman ${i + 1}`} loading="lazy" draggable={false} className="aspect-[3/4] w-full object-cover" />
            <span className="absolute left-1 top-1 rounded bg-black/70 px-1 text-[9px] font-bold text-white/80">{i + 1}</span>
            <button
              type="button"
              onClick={() => s.setChapterImages((prev) => prev.filter((_, idx) => idx !== i))}
              aria-label={`Hapus halaman ${i + 1}`}
              className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded bg-black/70 text-rose-300"
            >
              <FiX size={11} />
            </button>
            <div className="absolute inset-x-0 bottom-0 flex">
              <button
                type="button"
                onClick={() => s.moveImage(i, i - 1)}
                disabled={i === 0}
                aria-label={`Geser halaman ${i + 1} ke kiri`}
                className="flex h-7 flex-1 items-center justify-center bg-black/60 text-white/70 disabled:opacity-25"
              >
                <FiChevronLeft size={12} />
              </button>
              <button
                type="button"
                onClick={() => s.moveImage(i, i + 1)}
                disabled={i === s.chapterImages.length - 1}
                aria-label={`Geser halaman ${i + 1} ke kanan`}
                className="flex h-7 flex-1 items-center justify-center bg-black/60 text-white/70 disabled:opacity-25"
              >
                <FiChevronRight size={12} />
              </button>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-1 text-[10px] text-white/30">Tarik gambar untuk mengubah urutan, atau pakai tombol panah.</p>
    </div>
  );
}
