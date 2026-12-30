"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FiArrowLeft,
  FiArrowUp,
  FiChevronLeft,
  FiChevronRight,
  FiMessageCircle,
  FiRefreshCw,
  FiSettings,
  FiX,
} from "react-icons/fi";
import { useHistoryStore } from "@/store/historyStore";
import { scheduleHistorySync } from "@/utils/historySync";
import { fetchSeriesThumbnail } from "@/utils/historyThumbnail";
import CommentsSupabase from "@/components/CommentsSupabase";

type ReaderSettings = {
  fontSize?: number;
  lineHeight?: number;
  scrollSpeed?: number;
  fontFamily?: "serif" | "sans";
};

type NovelChapterData = {
  success?: boolean;
  title?: string;
  contentHtml?: string;
  series?: string;
  source?: string;
  prev?: string | null;
  next?: string | null;
  [key: string]: unknown;
};

type NovelReaderClientProps = {
  data: NovelChapterData | null;
  slugStr: string;
};

function parseReaderSettings(value: string | null): ReaderSettings | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as ReaderSettings;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Bersihkan HTML chapter dari script/toolbar & ubah blok `<br><br>` (format web.mgnovel.id)
 * menjadi paragraf `<p>` yang rapi dan nyaman dibaca.
 */
function formatNovelHtml(html?: string): string {
  if (!html) return "";
  const sanitized = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<input[^>]*>/gi, "")
    .replace(/<div id="text-chapter-toolbar">[\s\S]*?<\/div>/gi, "")
    .trim();

  // Jika sudah memakai tag <p>, kembalikan langsung.
  if (/<p[\s>]/i.test(sanitized)) return sanitized;

  // Format mgnovel: paragraf dipisah dengan 1-2+ <br>.
  const paragraphs = sanitized
    .split(/(?:\s*<br\s*\/?>\s*){2,}/i)
    .map((block) => block.replace(/^(?:\s*<br\s*\/?>\s*)+|(?:\s*<br\s*\/?>\s*)+$/gi, "").trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return sanitized;
  return paragraphs.map((p) => `<p class="mb-5">${p}</p>`).join("");
}

export default function NovelReaderClient({ data, slugStr }: NovelReaderClientProps) {
  const router = useRouter();
  const [fontSize, setFontSize] = useState(18);
  const [lineHeight, setLineHeight] = useState(1.85);
  const [fontFamily, setFontFamily] = useState<"serif" | "sans">("serif");
  const [showSettings, setShowSettings] = useState(false);
  const [isAutoScrolling, setIsAutoScrolling] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(1);
  const [showUI, setShowUI] = useState(true);
  const [showComment, setShowComment] = useState(false);
  const [readProgress, setReadProgress] = useState(0);

  const scrollInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const addHistory = useHistoryStore((state) => state.addHistory);
  const updateHistoryThumbs = useHistoryStore((state) => state.updateHistoryThumbs);

  const seriesSlug = useMemo(
    () => (data?.series || slugStr.split("/")[0] || "").trim(),
    [data?.series, slugStr],
  );

  // Load settings
  useEffect(() => {
    const p = parseReaderSettings(localStorage.getItem("readerSettings"));
    if (p) {
      requestAnimationFrame(() => {
        if (p.fontSize) setFontSize(p.fontSize);
        if (p.lineHeight) setLineHeight(p.lineHeight);
        if (p.scrollSpeed) setScrollSpeed(p.scrollSpeed);
        if (p.fontFamily === "sans" || p.fontFamily === "serif") setFontFamily(p.fontFamily);
      });
    }
  }, []);

  // Save settings
  useEffect(() => {
    localStorage.setItem(
      "readerSettings",
      JSON.stringify({ fontSize, lineHeight, scrollSpeed, fontFamily }),
    );
  }, [fontSize, lineHeight, scrollSpeed, fontFamily]);

  // Auto scroll
  useEffect(() => {
    if (isAutoScrolling) {
      scrollInterval.current = setInterval(() => window.scrollBy(0, scrollSpeed), 30);
    } else if (scrollInterval.current) {
      clearInterval(scrollInterval.current);
    }
    return () => {
      if (scrollInterval.current) clearInterval(scrollInterval.current);
    };
  }, [isAutoScrolling, scrollSpeed]);

  // Progress bar saat scroll
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setReadProgress(100);
        return;
      }
      setReadProgress(Math.min(100, Math.max(0, Math.round((window.scrollY / total) * 100))));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Save history (judul seri bersih + nomor chapter bersih + backfill cover novel)
  useEffect(() => {
    if (!data || !seriesSlug) return;
    const rawTitle = String(data.title || "").trim();
    const cleanedSeriesTitle = rawTitle
      .replace(/\s+(?:chapter|ch\.?|bab)\s*\d+(?:\.\d+)?(?:\s+bahasa\s+indonesia)?\s*$/i, "")
      .replace(/\s+bahasa\s+indonesia\s*$/i, "")
      .trim();
    const fallbackTitle = seriesSlug
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const chMatch =
      rawTitle.match(/(?:chapter|ch\.?|bab)\s*(\d+(?:\.\d+)?)/i) ||
      slugStr.match(/\/(?:chapter[-/]?)?(\d+(?:\.\d+)?)$/i);
    const chapterLabel = chMatch ? `Chapter ${chMatch[1]}` : rawTitle || "Chapter 1";

    const existing = useHistoryStore
      .getState()
      .history.find((h) => h.comicSlug === seriesSlug && (h.source || "meionovels") === "meionovels");

    addHistory({
      comicSlug: seriesSlug,
      lastChapterSlug: slugStr,
      lastChapter: chapterLabel,
      title: cleanedSeriesTitle || fallbackTitle,
      source: data.source || "meionovels",
      thumbnail: existing?.thumbnail,
      updatedAt: Date.now(),
    });
    scheduleHistorySync();

    if (!existing?.thumbnail) {
      let alive = true;
      void fetchSeriesThumbnail("meionovels", seriesSlug).then((thumb) => {
        if (alive && thumb) {
          updateHistoryThumbs([{ comicSlug: seriesSlug, thumbnail: thumb }]);
        }
      });
      return () => {
        alive = false;
      };
    }
  }, [data, seriesSlug, slugStr, addHistory, updateHistoryThumbs]);

  const renderedHtml = useMemo(() => formatNovelHtml(data?.contentHtml), [data?.contentHtml]);

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4 text-white">
        <div className="w-full max-w-sm rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-6 text-center">
          <p className="text-base font-black text-white">Chapter Tidak Ditemukan</p>
          <p className="mt-2 text-xs leading-relaxed text-white/55">
            Isi chapter gagal diambil dari sumber atau tautan chapter tidak valid.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => router.refresh()}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[var(--surface-0)] py-2.5 text-xs font-bold text-white/85 transition hover:border-white/30"
            >
              <FiRefreshCw size={13} /> Coba Lagi
            </button>
            <Link
              href={seriesSlug ? `/novel/${encodeURIComponent(seriesSlug)}` : "/terbaru"}
              className="rk-btn-primary inline-flex items-center justify-center rounded-lg py-2.5 text-xs font-bold"
            >
              Detail Novel
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[var(--background)] text-zinc-200 transition-colors"
      onClick={() => {
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        setShowUI((v) => !v);
      }}
    >
      {/* Progress bar tipis di paling atas */}
      <div className="fixed left-0 right-0 top-0 z-[55] h-[2px] bg-white/[0.06]">
        <div
          className="h-full bg-white/60 transition-[width] duration-150"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      {/* 1. TOP NAVBAR */}
      <nav
        onClick={(e) => e.stopPropagation()}
        className={`fixed left-0 right-0 top-0 z-50 flex h-14 items-center justify-between gap-2 border-b border-white/[0.08] bg-[color:color-mix(in_srgb,var(--surface-0)_92%,transparent)] px-3 backdrop-blur-md transition-transform duration-300 sm:px-4 ${
          showUI ? "translate-y-0" : "-translate-y-full"
        }`}
      >
        <Link
          href={seriesSlug ? `/novel/${encodeURIComponent(seriesSlug)}` : "/"}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-[var(--surface-1)] px-2.5 text-xs font-bold text-white/85 transition hover:border-white/25 hover:text-white"
        >
          <FiArrowLeft size={14} />
          <span>Detail</span>
        </Link>

        <div className="min-w-0 flex-1 px-2 text-center">
          <h1 className="truncate text-xs font-bold text-white/75">{data.title}</h1>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label="Komentar"
            onClick={(e) => {
              e.stopPropagation();
              setShowSettings(false);
              setShowComment(true);
            }}
            className={`grid h-9 w-9 place-items-center rounded-lg border transition ${
              showComment
                ? "border-white bg-white text-black"
                : "border-white/12 bg-[var(--surface-1)] text-white/75 hover:border-white/25 hover:text-white"
            }`}
          >
            <FiMessageCircle size={16} />
          </button>

          <button
            type="button"
            aria-label="Pengaturan baca"
            onClick={(e) => {
              e.stopPropagation();
              setShowSettings((v) => !v);
            }}
            className={`grid h-9 w-9 place-items-center rounded-lg border transition ${
              showSettings
                ? "border-white bg-white text-black"
                : "border-white/12 bg-[var(--surface-1)] text-white/75 hover:border-white/25 hover:text-white"
            }`}
          >
            <FiSettings size={16} />
          </button>
        </div>
      </nav>

      {/* 2. READER SETTINGS PANEL */}
      {showSettings && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed right-3 top-16 z-[60] w-72 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-4 shadow-2xl sm:right-4"
        >
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/40">
                Ukuran Teks ({fontSize}px)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFontSize((f) => Math.max(13, f - 1))}
                  className="rounded-lg border border-white/10 bg-[var(--surface-0)] py-2 text-sm font-bold text-white/85 transition hover:border-white/25"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize((f) => Math.min(28, f + 1))}
                  className="rounded-lg border border-white/10 bg-[var(--surface-0)] py-2 text-sm font-bold text-white/85 transition hover:border-white/25"
                >
                  A+
                </button>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/40">
                Jenis Huruf
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { key: "serif", label: "Serif" },
                    { key: "sans", label: "Sans" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setFontFamily(item.key)}
                    className={`rounded-lg border py-1.5 text-xs font-bold transition ${
                      fontFamily === item.key
                        ? "border-white bg-white text-black"
                        : "border-white/10 bg-[var(--surface-0)] text-white/65 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/40">
                Jarak Baris
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { value: 1.55, label: "Rapat" },
                  { value: 1.85, label: "Normal" },
                  { value: 2.2, label: "Lebar" },
                ].map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setLineHeight(item.value)}
                    className={`rounded-lg border py-1.5 text-xs font-bold transition ${
                      lineHeight === item.value
                        ? "border-white bg-white text-black"
                        : "border-white/10 bg-[var(--surface-0)] text-white/65 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/40">
                Auto Scroll ({scrollSpeed}x)
              </p>
              <div className="flex items-center gap-2.5">
                <input
                  type="range"
                  min="1"
                  max="8"
                  value={scrollSpeed}
                  onChange={(e) => setScrollSpeed(Number(e.target.value))}
                  className="flex-1 accent-white"
                />
                <button
                  type="button"
                  onClick={() => setIsAutoScrolling((v) => !v)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    isAutoScrolling ? "bg-rose-500 text-white" : "rk-btn-primary"
                  }`}
                >
                  {isAutoScrolling ? "Stop" : "Mulai"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. MAIN CONTENT */}
      <main
        className="mx-auto min-h-screen max-w-2xl px-5 pb-32 pt-20 sm:px-6"
        style={{ fontSize: `${fontSize}px`, lineHeight }}
      >
        <header className="mb-10 border-b border-white/[0.08] pb-6 text-center">
          <h2 className="font-serif text-xl font-black leading-snug text-white sm:text-2xl">
            {data.title}
          </h2>
        </header>

        <article
          className={`novel-content break-words text-zinc-200/90 antialiased ${
            fontFamily === "serif" ? "font-serif" : "font-sans"
          }`}
          dangerouslySetInnerHTML={{ __html: renderedHtml }}
        />

        {/* End-of-chapter inline navigation */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-12 grid grid-cols-2 gap-2.5 border-t border-white/[0.08] pt-6"
        >
          {data.prev ? (
            <Link
              href={`/novel/chapter/${data.prev}`}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[var(--surface-1)] text-xs font-bold text-white/90 transition hover:border-white/30 hover:bg-[var(--surface-2)]"
            >
              <FiChevronLeft size={16} /> Chapter Sebelumnya
            </Link>
          ) : (
            <span className="flex h-11 items-center justify-center rounded-xl border border-white/[0.06] bg-[var(--surface-1)]/40 text-xs font-semibold text-white/25">
              Chapter Pertama
            </span>
          )}

          {data.next ? (
            <Link
              href={`/novel/chapter/${data.next}`}
              className="rk-btn-primary flex h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-bold"
            >
              Chapter Berikutnya <FiChevronRight size={16} />
            </Link>
          ) : (
            <span className="flex h-11 items-center justify-center rounded-xl border border-white/[0.06] bg-[var(--surface-1)]/40 text-xs font-semibold text-white/25">
              Chapter Terakhir
            </span>
          )}
        </div>
      </main>

      {/* 4. FLOATING BOTTOM BAR */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-[var(--line-strong)] bg-[color:color-mix(in_srgb,var(--surface-1)_94%,transparent)] p-1.5 shadow-2xl backdrop-blur-xl transition-all duration-300 ${
          showUI ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-20 opacity-0"
        }`}
      >
        <button
          type="button"
          disabled={!data.prev}
          onClick={() => data.prev && router.push(`/novel/chapter/${data.prev}`)}
          className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/12 bg-[var(--surface-0)] px-3.5 text-xs font-bold text-white/90 transition hover:border-white/30 disabled:opacity-30"
        >
          <FiChevronLeft size={15} />
          <span>Prev</span>
        </button>

        <button
          type="button"
          aria-label="Ke atas"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-bold text-white/70 transition hover:bg-white/[0.06] hover:text-white"
        >
          <FiArrowUp size={14} />
          <span>Top</span>
        </button>

        <button
          type="button"
          disabled={!data.next}
          onClick={() => data.next && router.push(`/novel/chapter/${data.next}`)}
          className="rk-btn-primary inline-flex h-9 items-center gap-1 rounded-lg px-3.5 text-xs font-bold disabled:opacity-30"
        >
          <span>Next</span>
          <FiChevronRight size={15} />
        </button>
      </div>

      {/* 5. COMMENT DRAWER */}
      {showComment && (
        <div
          onClick={() => setShowComment(false)}
          className="fixed inset-0 z-[70] flex items-end bg-black/80 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full flex-col rounded-t-2xl border-t border-[var(--line-strong)] bg-[var(--surface-1)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
              <span className="text-sm font-black text-white">Komentar Chapter</span>
              <button
                type="button"
                aria-label="Tutup komentar"
                onClick={() => setShowComment(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <FiX size={18} />
              </button>
            </div>
            <div className="custom-scrollbar flex-1 overflow-y-auto p-4">
              <CommentsSupabase
                type="chapter"
                slug={`${data.source || "meionovels"}-${slugStr}`}
                chapter={undefined}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
