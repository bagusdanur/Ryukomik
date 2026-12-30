"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Play, Trash2, X } from "lucide-react";
import { useHistoryStore } from "@/store/historyStore";
import { resolveProjectTitles } from "@/utils/projectTitles";
import HistoryThumb from "@/components/history/HistoryThumb";
import useHistoryThumbBackfill from "@/hooks/useHistoryThumbBackfill";

/** Judul seri dari slug, untuk data lama yang terlanjur menyimpan "Chapter N". */
function prettifySlug(slug?: string | null) {
  return (slug || "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function displayTitle(item: { title?: string | null; comicSlug?: string | null }) {
  const title = (item.title || "")
    .trim()
    .replace(/\s+(?:chapter|ch\.?|bab)\s*\d+(?:\.\d+)?(?:\s+bahasa\s+indonesia)?\s*$/i, "")
    .replace(/\s+bahasa\s+indonesia\s*$/i, "")
    .trim();
  const chapterLike = !title || /^(chapter|ch\.?|bab)\s*[\d.]/i.test(title);
  return chapterLike ? prettifySlug(item.comicSlug) : title;
}

function chapterHref(item: { source?: string | null; lastChapterSlug?: string | null }) {
  const source = item.source || "komiku";
  const slug = item.lastChapterSlug || "";
  if (source === "meionovels") return `/novel/chapter/${slug}`;
  return `/chapter/${source}/${slug}`;
}

export default function HistoryPage() {
  const history = useHistoryStore((state) => state.history);
  const clearHistory = useHistoryStore((state) => state.clearHistory);
  const updateThumbs = useHistoryStore((state) => state.updateHistoryThumbs);
  const [resolvedTitles, setResolvedTitles] = useState<Record<string, string>>({});
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const slugs = history
      .filter((h) => h.source === "project" && !resolvedTitles[h.comicSlug])
      .map((h) => String(h.comicSlug || ""))
      .filter(Boolean)
      .slice(0, 20);
    if (!slugs.length) return;
    let alive = true;
    void resolveProjectTitles(slugs).then((titles) => {
      if (alive && Object.keys(titles).length) {
        setResolvedTitles((prev) => ({ ...prev, ...titles }));
      }
    });
    return () => {
      alive = false;
    };
  }, [history, resolvedTitles]);

  // Cover riwayat lama diisi bertahap (maks 12 per kunjungan) lewat cache.
  useHistoryThumbBackfill(history);

  return (
    <div className="rk-page rk-app-surface px-4 pb-24 pt-20 text-white md:px-18">
      <div className="rk-shell">
        {/* HEADER */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent-2)]/80">
              Riwayat Baca
            </p>
            <h1 className="mt-0.5 text-2xl font-black">History Komik</h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/riwayat-tonton"
              className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-bold text-white/80 transition hover:bg-white/[0.09] hover:text-white"
            >
              <Play size={12} />
              Riwayat Tonton
            </Link>
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-black text-white transition hover:bg-rose-400"
              >
                Hapus semua
              </button>
            )}
          </div>
        </div>

        <div className="mb-4 h-px bg-white/10" />

        {/* HISTORY LIST */}
        <div className="flex flex-col gap-2.5">
          {history.map((item, i) => (
            <Link
              key={`${item.source || "komiku"}-${item.comicSlug || i}`}
              prefetch={false}
              href={chapterHref(item)}
              className="rk-card-soft flex items-center gap-3 rounded-xl border border-white/[0.07] p-3 transition hover:border-[var(--accent)]/35"
            >
              <HistoryThumb
                thumbnail={item.thumbnail}
                title={resolvedTitles[item.comicSlug || ""] || displayTitle(item)}
                source={item.source || "komiku"}
                slug={item.comicSlug}
                onResolvedThumb={(url) => {
                  if (item.comicSlug) updateThumbs([{ comicSlug: item.comicSlug, thumbnail: url }]);
                }}
                className="h-16 w-11 shrink-0"
              />

              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-bold text-white/95 md:text-base">
                  {resolvedTitles[item.comicSlug || ""] || displayTitle(item)}
                </p>
                <p className="mt-0.5 line-clamp-1 text-xs font-semibold text-[var(--accent-2)]">
                  {item.lastChapter ?? (item as { chapter?: string }).chapter ?? ""}
                </p>
              </div>

              <span className="ml-2 whitespace-nowrap text-[11px] font-medium text-white/50 sm:text-xs">
                {(item as { date?: string }).date ||
                  (item.updatedAt
                    ? new Date(item.updatedAt).toLocaleDateString("id-ID")
                    : "")}
              </span>
            </Link>
          ))}
        </div>

        {history.length === 0 && (
          <div className="rk-card-soft mt-8 rounded-xl px-5 py-10 text-center">
            <p className="text-sm font-semibold text-white/60">Belum ada riwayat baca komik.</p>
            <Link
              href="/terbaru"
              className="mt-4 inline-flex rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-black text-white transition hover:brightness-110"
            >
              Jelajahi Komik Terbaru
            </Link>
          </div>
        )}
      </div>

      {/* Modal Konfirmasi Hapus Semua (anti-kepencet) */}
      {confirmClear && (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            aria-label="Tutup modal"
            onClick={() => setConfirmClear(false)}
            className="absolute inset-0"
          />
          <div className="relative z-10 w-full max-w-sm rounded-xl border border-white/12 bg-[var(--surface-1)] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-rose-400/30 bg-rose-500/15 text-rose-300">
                  <Trash2 size={16} />
                </span>
                <div>
                  <h2 className="text-sm font-black text-white">Hapus semua riwayat baca?</h2>
                  <p className="mt-0.5 text-[11px] text-white/50">
                    Semua {history.length} riwayat komik akan dihapus permanen.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="grid h-7 w-7 place-items-center rounded-lg bg-white/5 text-white/60 hover:text-white"
                aria-label="Tutup"
              >
                <X size={14} />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-white/12 bg-white/[0.04] py-2.5 text-xs font-bold text-white/80 transition hover:bg-white/[0.09] hover:text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  clearHistory();
                  setConfirmClear(false);
                }}
                className="rounded-lg bg-rose-500 py-2.5 text-xs font-black text-white transition hover:bg-rose-400"
              >
                Ya, hapus semua
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
