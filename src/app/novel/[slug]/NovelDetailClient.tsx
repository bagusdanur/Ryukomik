"use client";

import CommentsSupabase from "@/components/CommentsSupabase";
import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiArrowLeft, FiBookOpen, FiChevronDown, FiRefreshCw, FiSearch } from "react-icons/fi";
import { useHistoryStore } from "@/store/historyStore";
import type { ReadHistoryItem } from "@/types/user";

type NovelChapter = {
  title?: string;
  url?: string;
  slug?: string;
  date?: string;
};

type NovelDetail = {
  title?: string;
  image?: string;
  alternative?: string;
  author?: string[];
  artist?: string[];
  status?: string;
  type?: string;
  synopsis?: string;
  genres?: string[];
  chapters?: NovelChapter[];
  source?: string;
};

type NovelDetailClientProps = {
  data: NovelDetail | null;
  slug: string;
};

const VISIBLE_STEP = 100;

/**
 * Ekstrak slug chapter yang aman untuk URL lama (`meionovels.com/novel/<series>/<ch>/`)
 * maupun sumber baru (`web.mgnovel.id/<series>/<ch>/`) atau slug langsung.
 */
function extractNovelChapterSlug(ch: NovelChapter, fallbackSeriesSlug: string): string {
  const direct = (ch.slug || "").trim().replace(/^\/+|\/+$/g, "");
  if (direct) {
    return direct.includes("/") ? direct : `${fallbackSeriesSlug}/${direct}`;
  }

  const rawUrl = (ch.url || "").trim();
  if (!rawUrl) return "";

  try {
    const parsed = new URL(rawUrl, "https://web.mgnovel.id");
    let path = parsed.pathname.replace(/^\/+|\/+$/g, "");
    if (path.startsWith("novel/")) {
      path = path.slice("novel/".length);
    }
    return path;
  } catch {
    const fallback = rawUrl
      .replace(/^https?:\/\/[^/]+/i, "")
      .replace(/^\/+novel\//i, "")
      .replace(/^\/+|\/+$/g, "");
    return fallback;
  }
}

export default function NovelDetailClient({ data, slug }: NovelDetailClientProps) {
  const router = useRouter();
  const [keyword, setKeyword] = useState("");
  const [reverse, setReverse] = useState(false);
  const [expand, setExpand] = useState(false);
  const [visibleCount, setVisibleCount] = useState(VISIBLE_STEP);
  const historyStore = useHistoryStore((state) => state.history);

  const extractChapter = useCallback((text?: string, chSlug?: string) => {
    let raw = "";
    if (text) {
      const match = text.match(/(?:chapter|ch|bab)\s*(\d+(?:\.\d+)?)/i);
      if (match) {
        raw = match[1];
      } else {
        const endMatch = text.match(/(\d+(?:\.\d+)?)$/);
        if (endMatch) raw = endMatch[1];
      }
    }
    if (!raw && chSlug) {
      const match = chSlug.match(/(?:chapter|ch|bab)[-/](\d+(?:\.\d+)?)/i);
      if (match) {
        raw = match[1];
      } else {
        const lastNumMatch = chSlug.match(/(\d+)(?!.*\d)/);
        if (lastNumMatch) raw = lastNumMatch[1];
      }
    }
    if (raw.includes(".")) raw = raw.split(".")[0];
    if (raw) {
      const num = parseInt(raw, 10);
      if (!Number.isNaN(num)) return `Ch. ${num}`;
    }
    return raw ? `Ch. ${raw}` : "Ch. 1";
  }, []);

  const lastRead = useMemo<(ReadHistoryItem & { displayChapter?: string }) | null>(() => {
    try {
      const historyItem = historyStore.find((h: ReadHistoryItem) => h.comicSlug === slug);
      if (historyItem) {
        return {
          ...historyItem,
          displayChapter: extractChapter(historyItem.lastChapter, historyItem.lastChapterSlug),
        };
      }
    } catch {
      // ignore
    }
    return null;
  }, [slug, extractChapter, historyStore]);

  const normalizedChapters = useMemo(() => {
    const chapters = data?.chapters ?? [];
    return chapters
      .map((ch) => ({
        ...ch,
        resolvedSlug: extractNovelChapterSlug(ch, slug),
      }))
      .filter((ch) => Boolean(ch.resolvedSlug));
  }, [data?.chapters, slug]);

  const filteredChapters = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    const list = q
      ? normalizedChapters.filter(
          (c) =>
            (c.title ?? "").toLowerCase().includes(q) ||
            c.resolvedSlug.toLowerCase().includes(q),
        )
      : normalizedChapters;
    return reverse ? [...list].reverse() : list;
  }, [normalizedChapters, keyword, reverse]);

  const visibleChapters = useMemo(() => {
    if (keyword.trim()) return filteredChapters.slice(0, 200);
    return filteredChapters.slice(0, visibleCount);
  }, [filteredChapters, keyword, visibleCount]);

  const firstChapter = normalizedChapters[0] ?? null;

  if (!data || !data.title) {
    return (
      <div className="rk-page flex min-h-screen items-center justify-center px-4 pt-16 text-white">
        <div className="w-full max-w-sm rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-6 text-center">
          <p className="text-sm font-black text-white">Novel Tidak Ditemukan</p>
          <p className="mt-2 text-xs leading-relaxed text-white/55">
            Data novel sedang tidak tersedia atau gagal dimuat dari sumber. Coba muat ulang beberapa saat lagi.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => router.refresh()}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[var(--surface-0)] py-2.5 text-xs font-bold text-white/85 transition hover:border-white/30"
            >
              <FiRefreshCw size={13} /> Coba Lagi
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="rk-btn-primary rounded-lg py-2.5 text-xs font-bold"
            >
              Beranda
            </button>
          </div>
        </div>
      </div>
    );
  }

  const authors = (data.author ?? []).filter(Boolean);
  const artists = (data.artist ?? []).filter(Boolean);
  const genres = (data.genres ?? []).filter(Boolean);
  const remainingCount = Math.max(0, filteredChapters.length - visibleChapters.length);

  return (
    <div className="rk-page min-h-screen pb-24 pt-14 text-white sm:pt-16">
      <div className="mx-auto max-w-4xl">
        {/* HERO */}
        <div className="relative h-52 overflow-hidden border-b border-white/[0.08] bg-[var(--surface-1)] sm:h-64 sm:rounded-b-2xl sm:border-x">
          {data.image ? (
            <img
              src={data.image}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover opacity-35 blur-md scale-105"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--background)] via-[var(--background)]/70 to-black/30" />
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Kembali"
            className="absolute left-3 top-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-black/65 px-3 text-xs font-bold text-white/90 backdrop-blur-md transition hover:bg-black/85 sm:left-4 sm:top-4"
          >
            <FiArrowLeft size={14} /> Kembali
          </button>
        </div>

        {/* INFO */}
        <div className="relative z-10 -mt-20 px-4">
          <div className="flex items-end gap-4">
            <div className="h-40 w-28 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[var(--surface-2)] shadow-xl sm:h-48 sm:w-32">
              {data.image ? (
                <img
                  src={data.image}
                  alt={data.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="grid h-full w-full place-items-center text-white/25">
                  <FiBookOpen size={24} />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 pb-1">
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                <span className="rounded-md border border-white/15 bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/80">
                  {data.type || "Web Novel"}
                </span>
                {data.status && (
                  <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-white/60">
                    {data.status}
                  </span>
                )}
              </div>
              <h1 className="text-lg font-black leading-snug tracking-tight text-white sm:text-2xl">
                {data.title}
              </h1>
              {data.alternative && (
                <p className="mt-1 line-clamp-1 text-xs text-white/45">{data.alternative}</p>
              )}
              {(authors.length > 0 || artists.length > 0) && (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-white/55">
                  {authors.length > 0 && (
                    <span>
                      Author: <strong className="font-semibold text-white/80">{authors.join(", ")}</strong>
                    </span>
                  )}
                  {artists.length > 0 && (
                    <span>
                      Artist: <strong className="font-semibold text-white/80">{artists.join(", ")}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* CTA BACA */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {lastRead?.lastChapterSlug ? (
              <Link
                href={`/novel/chapter/${lastRead.lastChapterSlug}`}
                className="rk-btn-primary inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-xs font-bold sm:flex-none"
              >
                <FiBookOpen size={14} />
                Lanjut Baca ({lastRead.displayChapter})
              </Link>
            ) : firstChapter ? (
              <Link
                href={`/novel/chapter/${firstChapter.resolvedSlug}`}
                className="rk-btn-primary inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-xs font-bold sm:flex-none"
              >
                <FiBookOpen size={14} />
                Mulai Baca ({firstChapter.title || "Chapter 1"})
              </Link>
            ) : null}

            {lastRead?.lastChapterSlug && firstChapter && (
              <Link
                href={`/novel/chapter/${firstChapter.resolvedSlug}`}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-white/15 bg-[var(--surface-1)] px-4 text-xs font-bold text-white/85 transition hover:border-white/30 hover:text-white"
              >
                Dari Awal
              </Link>
            )}
          </div>
        </div>

        {/* SINOPSIS */}
        {data.synopsis && (
          <div className="mt-5 px-4">
            <div className="rounded-xl border border-white/[0.08] bg-[var(--surface-1)] p-4">
              <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-widest text-white/40">
                Sinopsis
              </p>
              <p
                className={`whitespace-pre-line text-[13.5px] leading-relaxed text-white/75 ${
                  !expand ? "line-clamp-4" : ""
                }`}
              >
                {data.synopsis}
              </p>
              {data.synopsis.length > 220 && (
                <button
                  type="button"
                  onClick={() => setExpand((v) => !v)}
                  className="mt-2 text-xs font-bold text-white/80 underline decoration-white/30 underline-offset-4 hover:text-white"
                >
                  {expand ? "Tutup sinopsis" : "Lihat selengkapnya"}
                </button>
              )}
            </div>
          </div>
        )}

        {/* GENRE */}
        {genres.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5 px-4">
            {genres.map((g, i) => (
              <span
                key={`${g}-${i}`}
                className="rounded-md border border-white/[0.08] bg-[var(--surface-1)] px-2.5 py-1 text-[11px] font-medium text-white/70"
              >
                {g}
              </span>
            ))}
          </div>
        )}

        {/* CHAPTER LIST */}
        <section className="mt-6 px-4">
          <div className="mb-3 flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[var(--surface-1)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black tracking-tight text-white">Daftar Chapter</h2>
              <span className="rounded-md border border-white/15 bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-white/80">
                {normalizedChapters.length.toLocaleString("id-ID")}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <FiSearch
                  size={13}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35"
                />
                <input
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Cari nomor chapter..."
                  className="w-full rounded-lg border border-white/10 bg-[var(--surface-0)] py-2 pl-8 pr-3 text-xs text-white placeholder:text-white/30 outline-none focus:border-white/30"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setReverse((v) => !v);
                  setVisibleCount(VISIBLE_STEP);
                }}
                className="h-[34px] shrink-0 rounded-lg border border-white/12 bg-[var(--surface-0)] px-3 text-[11px] font-bold text-white/80 transition hover:border-white/30 hover:text-white"
              >
                {reverse ? "Terbaru ↓" : "Terlama ↑"}
              </button>
            </div>
          </div>

          {visibleChapters.length === 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-[var(--surface-1)] py-10 text-center text-xs text-white/45">
              {normalizedChapters.length === 0
                ? "Belum ada chapter tersedia."
                : "Chapter tidak ditemukan."}
            </div>
          ) : (
            <>
              <div className="custom-scrollbar max-h-[560px] space-y-1.5 overflow-y-auto pr-1">
                {visibleChapters.map((ch) => {
                  const isLastRead = ch.resolvedSlug === lastRead?.lastChapterSlug;
                  return (
                    <Link
                      key={ch.resolvedSlug}
                      href={`/novel/chapter/${ch.resolvedSlug}`}
                      prefetch={false}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-3 transition ${
                        isLastRead
                          ? "border-white/35 bg-white/[0.08] text-white"
                          : "border-white/[0.07] bg-[var(--surface-1)] text-white/85 hover:border-white/20 hover:bg-[var(--surface-2)]"
                      }`}
                    >
                      <span className="min-w-0 truncate text-[13px] font-semibold">
                        {(ch.title ?? "").replace(/^Chapter\s+/i, "Ch. ")}
                      </span>
                      <div className="flex shrink-0 items-center gap-2">
                        {isLastRead && (
                          <span className="rounded border border-white/25 bg-white/10 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white">
                            Terakhir
                          </span>
                        )}
                        {ch.date && <span className="text-[11px] text-white/40">{ch.date}</span>}
                      </div>
                    </Link>
                  );
                })}
              </div>

              {remainingCount > 0 && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + VISIBLE_STEP)}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[var(--surface-1)] py-2.5 text-xs font-bold text-white/80 transition hover:border-white/25 hover:bg-[var(--surface-2)] hover:text-white"
                >
                  <FiChevronDown size={14} />
                  Tampilkan {Math.min(VISIBLE_STEP, remainingCount)} chapter lagi (sisa{" "}
                  {remainingCount.toLocaleString("id-ID")})
                </button>
              )}
            </>
          )}
        </section>

        {/* COMMENT */}
        <div className="mt-10 border-t border-white/[0.08] px-4 pt-8">
          <CommentsSupabase type="komik" slug={`${data.source || "meionovels"}-${slug}`} chapter={undefined} />
        </div>
      </div>
    </div>
  );
}
