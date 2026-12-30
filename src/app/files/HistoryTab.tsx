"use client";

import { useCallback, useEffect, useState } from "react";
import { FiTrash2 } from "react-icons/fi";
import { useHistoryStore } from "@/store/historyStore";
import { resolveProjectTitles } from "@/utils/projectTitles";
import type { ReadHistoryItem } from "@/types/user";
import Button from "@/components/Button";
import HistoryThumb from "@/components/history/HistoryThumb";
import useHistoryThumbBackfill from "@/hooks/useHistoryThumbBackfill";


type HistoryTabProps = {
  search?: string;
};

function timeAgo(timestamp?: number) {
  const now = new Date();
  const past = new Date(Number(timestamp));
  const diff = Math.floor((now.getTime() - past.getTime()) / 1000);

  if (diff < 60) return `${diff} detik lalu`;
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} hari lalu`;

  return past.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function HistoryTab({ search = "" }: HistoryTabProps) {
  const historyStore = useHistoryStore((state) => state.history);
  const removeHistory = useHistoryStore((state) => state.removeHistory);
  const updateThumbs = useHistoryStore((state) => state.updateHistoryThumbs);
  const [data, setData] = useState<ReadHistoryItem[]>([]);
  const [resolvedTitles, setResolvedTitles] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<ReadHistoryItem | null>(null); // item yang mau dihapus


  const formatTitleFromSlug = useCallback((slug?: string) => {
  if (!slug) return "Unknown";

  return slug
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}, []);

const extractChapter = useCallback((text?: string, slug?: string) => {
  let raw = "";

  // 1. Ambil dari text dulu jika mengandung kata "Chapter" atau "Ch"
  if (text) {
    const match = text.match(/(?:chapter|ch)\s*(\d+(\.\d+)?)/i);
    if (match) {
      raw = match[1];
    } else {
      // Jika text hanya mengandung angka di akhir (biasanya "Judul 01")
      const endMatch = text.match(/(\d+(\.\d+)?)$/);
      if (endMatch) {
        raw = endMatch[1];
      }
    }
  }

  // 2. Fallback dari slug
  if (!raw && slug) {
    // Cari pola "chapter-X" atau "ch-X"
    const match = slug.match(/(?:chapter|ch)[-/](\d+(\.\d+)?)/i);
    if (match) {
      raw = match[1];
    } else {
      // Fallback: ambil angka terakhir di slug jika ada
      const lastNumMatch = slug.match(/(\d+)(?!.*\d)/);
      if (lastNumMatch) {
        raw = lastNumMatch[1];
      }
    }
  }

  // 🔥 POTONG ANGKA SETELAH TITIK
  if (raw.includes(".")) {
    raw = raw.split(".")[0];
  }

  // Hapus leading zero (misal "01" -> "1")
  if (raw) {
    const num = parseInt(raw, 10);
    if (!isNaN(num)) {
      return `Ch. ${num}`;
    }
  }

  return raw ? `Ch. ${raw}` : "Ch. 1";
}, []);

const cleanTitle = useCallback((title?: string) => {
  if (!title) return "Unknown";

  return title
    .replace(/^(kiryuu|komikid|komiku|meionovels)\//i, "")
    .replace(/\s+(?:chapter|ch\.?|bab)\s*\d+(?:\.\d+)?(?:\s+bahasa\s+indonesia)?\s*$/i, "")
    .replace(/\s+bahasa\s+indonesia\s*$/i, "")
    .split("/")[0]
    .trim() || "Unknown";
}, []);

  const normalizeHistory = useCallback((item: ReadHistoryItem): ReadHistoryItem => {
  return {
    ...item,
    source: item.source || "komiku",

    // Data lama bisa menyimpan "Chapter 4" sebagai judul (bug riwayat project);
    // perlakukan judul berbau chapter sebagai kosong -> pakai judul dari slug.
    title: cleanTitle(
      (item.title && !/^(chapter|ch\.?)\s*[\d.]/i.test(item.title.trim()) ? item.title : "") ||
        formatTitleFromSlug(item.comicSlug)
    ),

    updatedAt: Number(item.updatedAt || (item as any).date) || Date.now(),

    lastChapterSlug: item.lastChapterSlug || "",

    lastChapter: extractChapter(
      item.lastChapter,
      item.lastChapterSlug
    ), // ✅ FIX CHAPTER
  };
}, [cleanTitle, extractChapter, formatTitleFromSlug]);

 useEffect(() => {
  try {
    const normalized = historyStore.map(normalizeHistory)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    const id = requestAnimationFrame(() => setData(normalized));
    return () => cancelAnimationFrame(id);
  } catch {
    const id = requestAnimationFrame(() => setData([]));
    return () => cancelAnimationFrame(id);
  }
}, [normalizeHistory, historyStore]);

  useHistoryThumbBackfill(data);

  useEffect(() => {
    const slugs = data
      .filter((item) => item.source === "project" && !resolvedTitles[item.comicSlug])
      .map((item) => item.comicSlug)
      .filter(Boolean)
      .slice(0, 20);
    if (!slugs.length) return;
    let alive = true;
    void resolveProjectTitles(slugs).then((titles) => {
      if (alive && Object.keys(titles).length) setResolvedTitles((prev) => ({ ...prev, ...titles }));
    });
    return () => { alive = false; };
  }, [data, resolvedTitles]);

  const deleteItem = () => {
    if (!confirm) return;
    removeHistory(confirm.comicSlug);
    setConfirm(null);
  };

  const filtered = data.filter((item) =>
    `${item.title} ${item.lastChapter}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  if (filtered.length === 0) {
    return <p className="rk-card-soft rounded-xl py-10 text-center text-white/60">Belum ada history</p>;
  }

  return (
    <>
      {/* LIST */}
      <div className="flex flex-col gap-3">
        {filtered.map((item, i) => {
          const isNovel = item.source === "meionovels";
          const href = isNovel
            ? item.lastChapterSlug
              ? `/novel/chapter/${item.lastChapterSlug}`
              : `/novel/${item.comicSlug}`
            : `/chapter/${item.source}/${item.lastChapterSlug}`;
          return (
          <a
            key={`${item.source || "komiku"}-${item.comicSlug || i}`}
            href={href}
            className="rk-card-soft group flex items-center justify-between rounded-xl p-3 transition-colors duration-200 hover:border-white/20"
          >
            {/* LEFT */}
            <div className="flex min-w-0 items-center gap-3">
            <HistoryThumb
              thumbnail={item.thumbnail}
              title={resolvedTitles[item.comicSlug] || item.title}
              source={item.source || "komiku"}
              slug={item.comicSlug}
              onResolvedThumb={(url) => {
                if (item.comicSlug) updateThumbs([{ comicSlug: item.comicSlug, thumbnail: url }]);
              }}
              className="h-14 w-10"
            />
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-sm font-medium line-clamp-2">
                {resolvedTitles[item.comicSlug] || item.title}
              </span>
              <div className="flex items-center gap-1.5">
                {isNovel && (
                  <span className="rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white/70">
                    Novel
                  </span>
                )}
                <span className="text-xs font-semibold text-white/65 line-clamp-1">
                  {item.lastChapter}
                </span>
              </div>
            </div>
            </div>

            {/* RIGHT */}
            <div className="flex items-center gap-3 ml-3">
              <span className="text-xs text-white/50 whitespace-nowrap">
                {timeAgo(item.updatedAt)}
              </span>

              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setConfirm(item);
                }}
                className="opacity-60 transition-all duration-200 hover:text-rose-300 hover:opacity-100"
                title="Hapus history"
              >
                <FiTrash2 size={16} />
              </button>
            </div>
          </a>
          );
        })}
      </div>

      {/* POPUP KONFIRMASI */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="rk-card w-full max-w-sm rounded-xl p-5 text-white">
            <h3 className="font-semibold text-lg mb-2">Hapus history?</h3>
            <p className="text-sm text-white/70 mb-4 line-clamp-2">
              ini akan menghapus permanen history {confirm.title}
            </p>

            <div className="flex gap-3">
              <Button
                variant="ghost"
                onClick={() => setConfirm(null)}
                className="flex-1 rounded-xl py-2"
              >
                Batal
              </Button>
              <button
                onClick={deleteItem}
                className="flex-1 rounded-xl bg-rose-500 py-2 font-bold transition-colors duration-200 hover:bg-rose-400"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
