"use client";

import { FiImage, FiSend } from "react-icons/fi";
import { Button, Field, Panel, PanelHead, inputClass } from "@/components/scanlator/ui";
import type { StudioApi } from "../../useStudio";
import { SERIES_TYPES } from "../../types";

/** Form seri baru: judul, cover, deskripsi, tipe, genre, hak terjemahan. */
export function SeriesForm({ s }: { s: StudioApi }) {
  return (
    <form onSubmit={s.createSeries} className="space-y-3">
      <Panel>
        <PanelHead title="Upload seri" desc="Isi data, unggah cover, lalu kirim untuk review." />
        <div className="space-y-4 p-4">
          <Field label="Judul seri" htmlFor="s-title">
            <input id="s-title" value={s.title} onChange={(e) => s.setTitle(e.target.value)} maxLength={200} required placeholder="Judul seri" className={inputClass} />
          </Field>
          <Field label="Author komik (opsional)" htmlFor="s-author">
            <input id="s-author" value={s.author} onChange={(e) => s.setAuthor(e.target.value)} maxLength={100} placeholder="Nama author / kreator asli" className={inputClass} />
          </Field>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-semibold text-white/55">Cover</p>
              <span className={`text-[10px] ${s.coverUrl ? "text-emerald-300/80" : "text-white/30"}`}>
                {s.uploadingCover ? "mengunggah…" : s.coverUrl ? "siap" : "wajib"}
              </span>
            </div>
            <label className="flex items-center gap-3 rounded-lg border border-dashed border-white/[.14] bg-white/[.02] p-3 transition-colors hover:border-[var(--accent)]/50 hover:bg-white/[.04]">
              {s.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.coverUrl} alt="Cover" className="h-16 w-12 shrink-0 rounded border border-white/[.08] object-cover" />
              ) : (
                <span className="flex h-16 w-12 shrink-0 items-center justify-center rounded border border-white/[.08] bg-white/[.04] text-white/25">
                  <FiImage size={16} />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-[11.5px] font-semibold text-white/75">{s.coverUrl ? "Ganti cover" : "Pilih cover"}</span>
                <span className="mt-0.5 block text-[10px] leading-snug text-white/35">JPG/PNG/WebP · otomatis jadi WebP 95</span>
              </span>
              <input type="file" accept="image/*" onChange={(e) => void s.onCoverFile(e.target.files)} className="hidden" />
              <span className="shrink-0 rounded-md border border-white/[.12] px-2.5 py-1.5 text-[10.5px] font-bold text-white/70">Pilih</span>
            </label>
          </div>

          <Field label="Deskripsi">
            <textarea value={s.description} onChange={(e) => s.setDescription(e.target.value)} rows={3} maxLength={3000} placeholder="Ringkasan cerita…" className={inputClass} />
          </Field>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field label="Tipe">
              <select value={s.type} onChange={(e) => s.setType(e.target.value)} className={inputClass}>
                {SERIES_TYPES.map((t) => <option key={t} value={t} className="bg-[#14121c]">{t}</option>)}
              </select>
            </Field>
            <Field label="Genre">
              <input value={s.genres} onChange={(e) => s.setGenres(e.target.value)} placeholder="Aksi, Fantasi" className={inputClass} />
            </Field>
          </div>

          <label className="flex items-start gap-2.5 rounded-lg border border-white/[.06] px-3 py-2.5 text-[11px] leading-relaxed text-white/55">
            <input type="checkbox" checked={s.isAdult} onChange={(e) => s.setIsAdult(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#8b5cf6]" />
            Konten 18+ (penentu filter, bukan genre)
          </label>
          <label className="flex items-start gap-2.5 rounded-lg border border-white/[.06] px-3 py-2.5 text-[11px] leading-relaxed text-white/55">
            <input type="checkbox" checked={s.rightsConfirmed} onChange={(e) => s.setRightsConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#8b5cf6]" />
            Karya ini hasil terjemahan saya sendiri, bukan re-upload dari user lain.
          </label>
        </div>
      </Panel>

      <Button type="submit" disabled={s.busySeries || !s.coverUrl || s.blocked || !s.rightsConfirmed} className="w-full">
        <FiSend size={13} /> {s.busySeries ? "Mengirim…" : "Kirim untuk review"}
      </Button>
    </form>
  );
}
