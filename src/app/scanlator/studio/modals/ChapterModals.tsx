"use client";

import { FiChevronLeft, FiChevronRight, FiSave, FiX } from "react-icons/fi";
import { Button } from "@/components/scanlator/ui";
import type { StudioApi } from "../useStudio";

/** Semua modal studio: riwayat revisi, editor halaman, pratinjau baca. */
export function ChapterModals({ s }: { s: StudioApi }) {
  return (
    <>
      <HistoryModal s={s} />
      <EditorModal s={s} />
      <PreviewModal s={s} />
    </>
  );
}

const HISTORY_LABELS: Record<string, string> = {
  edit_pages: "Ganti halaman",
  edit_title: "Ubah judul",
  approve: "Disetujui admin",
  reject: "Ditolak admin",
  delete: "Chapter dihapus",
};

function HistoryModal({ s }: { s: StudioApi }) {
  const history = s.historyChapter;
  if (!history) return null;

  return (
    <div className="fixed inset-0 z-[130] flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="max-h-[80vh] w-full max-w-md overflow-hidden rounded-t-xl border border-white/[.08] bg-[#111115] sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-white/[.07] px-4 py-3">
          <div>
            <p className="text-[13px] font-bold">Riwayat · Ch. {history.number}</p>
            <p className="text-[10px] text-white/35">{history.items.length} catatan terakhir</p>
          </div>
          <button type="button" onClick={() => s.setHistoryChapter(null)} aria-label="Tutup" className="min-h-[40px] min-w-[40px] rounded-md p-1.5 text-white/60">
            <FiX size={16} />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto">
          {history.items.length === 0 ? (
            <p className="py-10 text-center text-[11px] text-white/30">Belum ada catatan revisi.</p>
          ) : (
            <ul className="divide-y divide-white/[.05]">
              {history.items.map((r) => {
                const label = HISTORY_LABELS[r.action] || "Dibuat";
                const pages = (r.after?.pages ?? r.before?.pages) as number | undefined;
                return (
                  <li key={r.id} className="px-4 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-white/80">{label}</span>
                      <span className="shrink-0 text-[10px] tabular-nums text-white/30">
                        {new Date(r.created_at).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    {pages !== undefined && (
                      <p className="mt-0.5 text-[10px] text-white/35">
                        {r.before?.pages !== undefined && r.action === "edit_pages"
                          ? `${r.before.pages} → ${pages} gambar`
                          : `${pages} gambar`}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function EditorModal({ s }: { s: StudioApi }) {
  const edit = s.editChapter;
  if (!edit) return null;

  return (
    <div className="fixed inset-0 z-[130] flex flex-col bg-black/85" role="dialog" aria-modal="true">
      <div className="flex items-center justify-between border-b border-white/[.08] px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold">Edit halaman · Ch. {edit.number}</p>
          <p className="text-[10px] text-white/35">{edit.images.length} gambar · tarik atau pakai panah</p>
        </div>
        <button type="button" onClick={() => s.setEditChapter(null)} aria-label="Tutup" className="min-h-[40px] min-w-[40px] rounded-md p-1.5 text-white/60">
          <FiX size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div className="mx-auto grid max-w-2xl grid-cols-3 gap-1.5">
          {edit.images.map((url, i) => (
            <div
              key={`${url}-${i}`}
              draggable
              onDragStart={() => s.setDragIndex(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (s.dragIndex !== null) s.moveEditImage(s.dragIndex, i); s.setDragIndex(null); }}
              onDragEnd={() => s.setDragIndex(null)}
              className={`relative overflow-hidden rounded-md border ${s.dragIndex === i ? "border-[var(--accent)]" : "border-white/[.08]"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.withBust(url, s.editBust)} alt={`Halaman ${i + 1}`} loading="lazy" draggable={false} className="aspect-[3/4] w-full object-cover" />
              <span className="absolute left-1 top-1 rounded bg-black/75 px-1 text-[9px] font-bold">{i + 1}</span>
              <button
                type="button"
                onClick={() => s.setEditChapter((prev) => (prev ? { ...prev, images: prev.images.filter((_, idx) => idx !== i) } : prev))}
                aria-label={`Hapus halaman ${i + 1}`}
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded bg-black/75 text-rose-300"
              >
                <FiX size={11} />
              </button>
              <div className="absolute inset-x-0 bottom-0 flex">
                <button type="button" onClick={() => s.moveEditImage(i, i - 1)} disabled={i === 0} aria-label="Geser kiri" className="flex h-7 flex-1 items-center justify-center bg-black/65 text-white/70 disabled:opacity-25">
                  <FiChevronLeft size={12} />
                </button>
                <button type="button" onClick={() => s.moveEditImage(i, i + 1)} disabled={i === edit.images.length - 1} aria-label="Geser kanan" className="flex h-7 flex-1 items-center justify-center bg-black/65 text-white/70 disabled:opacity-25">
                  <FiChevronRight size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-white/[.08] px-4 py-3">
        <div className="mx-auto flex max-w-2xl gap-2">
          <Button variant="ghost" onClick={() => s.setEditChapter(null)} className="flex-1">Batal</Button>
          <Button onClick={() => void s.saveChapterPages()} disabled={s.savingPages} className="flex-1">
            <FiSave size={12} /> {s.savingPages ? "Menyimpan…" : "Simpan halaman"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function PreviewModal({ s }: { s: StudioApi }) {
  const preview = s.previewChapter;
  if (!preview) return null;

  return (
    <div className="fixed inset-0 z-[130] flex flex-col bg-black" role="dialog" aria-modal="true">
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-black px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-bold">Ch. {preview.number}{preview.title ? ` · ${preview.title}` : ""}</p>
          <p className="text-[10px] text-white/40">{preview.images.length} gambar · pratinjau</p>
        </div>
        <button type="button" onClick={() => s.setPreviewChapter(null)} aria-label="Tutup" className="min-h-[40px] min-w-[40px] rounded-md p-1.5 text-white/70">
          <FiX size={16} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y">
        <div className="mx-auto max-w-2xl">
          {preview.images.map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${url}-${i}`}
              src={s.withBust(url, s.previewBust)}
              alt={`Halaman ${i + 1}`}
              loading={i < 3 ? "eager" : "lazy"}
              decoding="async"
              className="block w-full select-none"
            />
          ))}
          {preview.images.length === 0 && <p className="py-16 text-center text-[12px] text-white/35">Belum ada gambar.</p>}
          {preview.images.length > 0 && (
            <p className="py-8 text-center text-[11px] text-white/30">Akhir chapter · {preview.images.length} halaman</p>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-white/10 bg-black px-4 py-2.5">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
          <span className="text-[10px] text-white/35">Pratinjau · tidak dihitung sebagai tayangan</span>
          <button type="button" onClick={() => s.setPreviewChapter(null)} className="min-h-[40px] rounded-md border border-white/[.12] px-3 text-[11px] font-bold text-white/70">
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
