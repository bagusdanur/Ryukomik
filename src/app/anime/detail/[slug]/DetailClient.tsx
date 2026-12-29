"use client";
import Link from "next/link";
import { useState, useMemo, useEffect } from "react";
import { useWatchHistoryStore } from "@/store/watchHistoryStore";
import NobarCard from "@/components/anime/NobarCard";
import WatchBookmarkButton from "@/components/anime/WatchBookmarkButton";

type AnimeGenre = {
  name?: string;
  slug?: string;
};

type AnimeEpisode = {
  title?: string;
  label?: string;
  slug?: string;
  date?: string;
};

type NumberedAnimeEpisode = AnimeEpisode & {
  title: string;
  num: number;
};

type AnimeDetail = {
  title?: string;
  thumbnail?: string;
  status?: string;
  score?: string | number;
  type?: string;
  totalEpisode?: string | number;
  studio?: string;
  genres?: AnimeGenre[];
  firstEpisode?: AnimeEpisode;
  lastEpisode?: AnimeEpisode;
  synopsis?: string;
  episodeList?: AnimeEpisode[];
};

type DetailClientProps = {
  data: AnimeDetail | null;
  slug: string;
};

function getEpisodeNumber(ep: AnimeEpisode | undefined, fallback: number): number {
  const text = `${ep?.title ?? ""} ${ep?.slug ?? ""}`;
  const match = text.match(/episode[-\s]*(\d+(?:\.\d+)?)/i);
  return match ? Number(match[1]) : fallback;
}

export default function DetailClient({ data, slug }: DetailClientProps) {
  const [synopsisOpen, setSynopsisOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sortAsc, setSortAsc] = useState(false);
  const [loadingEpisode, setLoadingEpisode] = useState("");
  const [historyReady, setHistoryReady] = useState(false);
  const watched = useWatchHistoryStore((state) =>
    state.history.find((entry) => entry.seriesSlug === slug),
  );

  useEffect(() => setHistoryReady(true), []);

  const filteredEpisodes = useMemo(() => {
    const episodes = Array.isArray(data?.episodeList) ? data.episodeList : [];
    const fallbackEpisodes = [data?.lastEpisode, data?.firstEpisode].filter(
      (ep, idx, arr) =>
        ep?.slug && arr.findIndex((item) => item?.slug === ep.slug) === idx
    );

    let list: NumberedAnimeEpisode[] =
      (episodes.length ? episodes : fallbackEpisodes).map((ep, idx, arr) => ({
        ...ep,
        title:
          ep.title || ep.label || `Episode ${getEpisodeNumber(ep, arr.length - idx)}`,
        num: getEpisodeNumber(ep, arr.length - idx),
      })) ?? [];

    const keyword = search.trim().toLowerCase();
    if (keyword)
      list = list.filter(
        (ep) =>
          ep.title.toLowerCase().includes(keyword) ||
          ep.slug?.toLowerCase().includes(keyword) ||
          String(ep.num).includes(keyword),
      );

    list = [...list].sort((a, b) => (sortAsc ? a.num - b.num : b.num - a.num));

    return list;
  }, [data, search, sortAsc]);

  // error state ditangani di server
  if (!data)
    return (
      <div className="rk-page flex flex-col items-center justify-center gap-3 text-white">
        <div className="text-4xl">😵</div>
        <p className="font-black uppercase tracking-widest text-sm">
          Anime tidak ditemukan
        </p>
        <Link
          prefetch={false}
          href="/anime/terbaru"
          className="text-xs text-[var(--accent-2)] underline underline-offset-4"
        >
          Kembali
        </Link>
      </div>
    );

  const cleanTitle = (data.title ?? slug).replace("Nonton ", "").replace(" Sub Indo", "");

  return (
    <div
      className="rk-page text-white pb-28 relative"
    >
      {loadingEpisode && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[var(--surface-1)] px-6 text-center">
          <div className="relative h-14 w-14">
            <div className="absolute inset-0 rounded-full border-4 border-white/10" />
            <div className="absolute inset-0 rounded-full border-4 border-[var(--accent-2)] border-t-transparent animate-spin" />
            <div className="absolute inset-3 rounded-full bg-[var(--accent)]/20" />
          </div>
          <div>
            <p
              className="text-[12px] font-black uppercase tracking-[.18em] text-white"
            >
              Memuat Episode
            </p>
            <p className="mt-1 text-[10px] font-semibold text-white/35">
              {loadingEpisode}
            </p>
          </div>
        </div>
      )}
    

      <div className="relative z-10 mx-auto w-full max-w-[1180px] px-4 md:px-6">
        {/* ── BACK NAV ── */}
        <div className="mb-4 pt-5 md:mb-5 md:pt-7">
          <Link
            prefetch={false}
            href="/anime/terbaru"
            className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[.15em] text-white/50 transition-colors duration-200 hover:text-[var(--accent-2)]"
          >
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Kembali ke Anime
          </Link>
        </div>

        {/* ── HERO SECTION ── */}
        <div className="relative mb-6 overflow-hidden md:rounded-2xl md:border md:border-white/[0.08] md:bg-[var(--surface-1)]/80 md:p-6 lg:p-7">
          {data.thumbnail && (
            <img
              src={data.thumbnail}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden h-full w-full scale-110 object-cover opacity-15 blur-2xl md:block"
            />
          )}
          <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-[#0b0c12]/95 via-[#0b0c12]/80 to-[#0b0c12]/70 md:block" />

          <div className="relative z-10">
            <div className="mb-3 flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />
              <span className="text-[10px] font-semibold uppercase tracking-[.18em] text-[var(--accent-2)]">
                {data.status || "Anime"}
              </span>
            </div>

            <div className="flex flex-row gap-4 sm:gap-5 md:gap-7">
              {/* Poster */}
              <div className="group relative shrink-0 self-start">
                <div className="aspect-[2/3] w-[112px] overflow-hidden rounded-xl border border-white/15 shadow-xl sm:w-[150px] md:w-[196px]">
                  <img src={data.thumbnail} alt={cleanTitle} className="h-full w-full object-cover" />
                </div>
                {data.score && (
                  <div className="absolute -bottom-2 -right-2 flex items-center gap-1 rounded-md border border-white/15 bg-cyan-400 px-2 py-0.5 text-[10px] font-black text-black shadow-lg sm:text-xs">
                    <svg className="h-3 w-3 text-black" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                    {data.score}
                  </div>
                )}
              </div>

              {/* Meta info */}
              <div className="flex min-w-0 flex-1 flex-col justify-between pt-0.5">
                <div>
                  <h1 className="mb-2.5 text-lg font-black leading-tight tracking-tight sm:text-2xl md:text-3xl">
                    {cleanTitle}
                  </h1>

                  {/* Stats row */}
                  <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5">
                    {data.type && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-widest text-white/45">Type</span>
                        <span className="text-xs font-bold text-white/90">{data.type}</span>
                      </div>
                    )}
                    {data.totalEpisode && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-widest text-white/45">Ep</span>
                        <span className="text-xs font-bold text-white/90">{data.totalEpisode}</span>
                      </div>
                    )}
                    {data.studio && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-widest text-white/45">Studio</span>
                        <span className="text-xs font-bold text-[var(--accent-2)]">{data.studio}</span>
                      </div>
                    )}
                  </div>

                  {/* Genres */}
                  <div className="flex flex-wrap gap-1.5">
                    {data.genres?.map((genre, idx) => (
                      <span
                        key={genre.slug ?? `${genre.name}-${idx}`}
                        className="rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white/75 sm:px-2.5 sm:py-1 sm:text-[10px]"
                      >
                        {genre.name}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Desktop inline actions */}
                <div className="mt-5 hidden flex-wrap items-center gap-2.5 md:flex">
                  <Link
                    prefetch={false}
                    href={`/anime/episode/${data.firstEpisode?.slug ?? ""}?s=${encodeURIComponent(slug)}&t=${encodeURIComponent(data?.title ?? "")}`}
                    onClick={() => setLoadingEpisode(data.firstEpisode?.title || "Episode 1")}
                    className="rk-btn-ghost group inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 active:scale-95"
                  >
                    <div className="h-2 w-2 rounded-full bg-white/40 transition-colors duration-200 group-hover:bg-white/80" />
                    <span className="text-xs font-black uppercase tracking-wider">Episode 1</span>
                  </Link>
                  <Link
                    prefetch={false}
                    href={`/anime/episode/${data.lastEpisode?.slug ?? ""}?s=${encodeURIComponent(slug)}&t=${encodeURIComponent(data?.title ?? "")}`}
                    onClick={() => setLoadingEpisode(data.lastEpisode?.title || "Episode terbaru")}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-black transition hover:brightness-110 active:scale-95"
                  >
                    <span className="text-xs font-black uppercase tracking-wider">Tonton Terbaru</span>
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  </Link>
                  <div className="min-w-[200px]">
                    <WatchBookmarkButton
                      type="anime"
                      slug={slug}
                      title={cleanTitle}
                      thumbnail={data.thumbnail}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── MOBILE ACTION BUTTONS + WATCHLIST ── */}
        <div className="mb-6 space-y-2.5 md:hidden">
          <div className="grid grid-cols-2 gap-2">
            <Link
              prefetch={false}
              href={`/anime/episode/${data.firstEpisode?.slug ?? ""}?s=${encodeURIComponent(slug)}&t=${encodeURIComponent(data?.title ?? "")}`}
              onClick={() => setLoadingEpisode(data.firstEpisode?.title || "Episode 1")}
              className="rk-btn-ghost group flex items-center justify-center gap-2 rounded-lg py-3 active:scale-95"
            >
              <div className="h-2 w-2 rounded-full bg-white/35 transition-colors duration-200 group-hover:bg-white/70" />
              <span className="text-[11px] font-black uppercase tracking-wider">Episode 1</span>
            </Link>
            <Link
              prefetch={false}
              href={`/anime/episode/${data.lastEpisode?.slug ?? ""}?s=${encodeURIComponent(slug)}&t=${encodeURIComponent(data?.title ?? "")}`}
              onClick={() => setLoadingEpisode(data.lastEpisode?.title || "Episode terbaru")}
              className="flex items-center justify-center gap-2 rounded-lg bg-cyan-400 py-3 text-black transition hover:brightness-110 active:scale-95"
            >
              <span className="text-[11px] font-black uppercase tracking-wider">Terbaru</span>
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </Link>
          </div>

          <WatchBookmarkButton
            type="anime"
            slug={slug}
            title={cleanTitle}
            thumbnail={data.thumbnail}
          />
        </div>

        {/* ── 2-COLUMN DESKTOP WORKSPACE ── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
          {/* LEFT COLUMN: Continue + Nobar + Synopsis */}
          <div className="space-y-5 lg:sticky lg:top-24">
            {historyReady && watched && (
              <Link
                prefetch={false}
                href={`/anime/episode/${watched.episodeSlug}?s=${encodeURIComponent(slug)}&t=${encodeURIComponent(data?.title ?? "")}`}
                onClick={() => setLoadingEpisode(watched.episodeLabel || "Lanjut menonton")}
                className="flex items-center justify-between gap-3 rounded-xl border border-cyan-400/35 bg-cyan-400/12 px-4 py-3 transition-colors hover:border-cyan-400/60"
              >
                <div className="min-w-0">
                  <p className="text-[9.5px] font-bold uppercase tracking-widest text-[var(--accent-2)]">
                    Kamu sudah menonton
                  </p>
                  <p className="truncate text-sm font-black text-white">
                    {watched.episodeLabel || "Episode terakhir"}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-cyan-400 px-3 py-1.5 text-[10px] font-black uppercase tracking-wide text-black">
                  Lanjut
                </span>
              </Link>
            )}

            <NobarCard animeSlug={slug} noPadding className="mb-0" />

            <div className="rounded-xl border border-white/[0.07] bg-[var(--surface-1)]/80 p-4 md:p-5">
              <div className="mb-2.5 flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />
                <span className="text-[10px] font-semibold uppercase tracking-[.18em] text-[var(--accent-2)]">
                  Sinopsis
                </span>
              </div>
              <p
                className={`text-xs font-normal leading-relaxed text-white/65 sm:text-[13px] ${
                  synopsisOpen ? "" : "line-clamp-4 lg:line-clamp-none"
                }`}
              >
                {data.synopsis || "Belum ada sinopsis."}
              </p>
              {data.synopsis && (
                <button
                  onClick={() => setSynopsisOpen((v) => !v)}
                  className="mt-2 text-[10px] font-bold uppercase tracking-widest text-[var(--accent-2)] transition-colors duration-200 hover:brightness-110 lg:hidden"
                >
                  {synopsisOpen ? "Tutup ↑" : "Selengkapnya ↓"}
                </button>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: EPISODE LIST */}
          <div className="rounded-xl border border-white/[0.07] bg-[var(--surface-1)]/60 p-4 md:p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <span className="text-sm font-black tracking-widest sm:text-base">LIST EPISODE</span>
              <span className="text-xs font-semibold text-white/55">
                {filteredEpisodes.length} eps
              </span>
            </div>

            {/* Controls: Search + Sort */}
            <div className="mb-3.5 flex items-center gap-2">
              <div className="relative flex-1">
                <svg
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/50"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
                <input
                  type="text"
                  placeholder="Cari episode..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] py-2.5 pl-9 pr-3 text-xs font-semibold text-white placeholder-white/45 outline-none focus:border-cyan-400/60"
                />
              </div>
              <button
                onClick={() => setSortAsc((p) => !p)}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3.5 py-2.5 text-[10.5px] font-black text-white/75 transition-colors duration-200 hover:border-cyan-400/50 hover:text-white"
              >
                {sortAsc ? "TERLAMA" : "TERBARU"}
                <svg
                  className={`h-3 w-3 ${sortAsc ? "rotate-180" : ""}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path d="M12 5v14M5 12l7 7 7-7" />
                </svg>
              </button>
            </div>

            {/* Scroll Box — 2 columns on sm+/desktop */}
            <div className="scrollbar-thin scrollbar-thumb-[var(--accent)]/30 scrollbar-track-transparent max-h-[420px] overflow-y-auto pr-1 lg:max-h-[680px]">
              {filteredEpisodes.length === 0 ? (
                <p className="py-8 text-center text-xs font-bold uppercase tracking-wider text-white/55">
                  Tidak ditemukan
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {filteredEpisodes.map((ep) => (
                    <Link
                      prefetch={false}
                      key={ep.slug ?? `${ep.title}-${ep.num}`}
                      href={`/anime/episode/${ep.slug ?? ""}?s=${encodeURIComponent(slug)}&t=${encodeURIComponent(data?.title ?? "")}`}
                      onClick={() => setLoadingEpisode(ep.title)}
                      className={`group flex items-center gap-3 rounded-lg border bg-[var(--surface-0)]/80 p-2.5 transition-colors duration-150 hover:bg-cyan-400/8 ${
                        historyReady && watched?.episodeSlug === ep.slug
                          ? "border-cyan-400/55"
                          : "border-[var(--line-soft)] hover:border-cyan-400/40"
                      }`}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white/[0.06] transition-colors duration-150 group-hover:bg-cyan-400">
                        <span className="text-xs font-black text-white/80 transition-colors duration-150 group-hover:text-black">
                          {ep.num}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold uppercase tracking-tight text-white/90 transition-colors duration-150 group-hover:text-white">
                          {ep.title}
                        </p>
                        <p className="mt-0.5 text-[10.5px] font-medium text-white/50">
                          {ep.date}
                        </p>
                      </div>
                      {historyReady && watched?.episodeSlug === ep.slug && (
                        <span className="shrink-0 rounded-md bg-cyan-400/20 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-cyan-200">
                          Terakhir
                        </span>
                      )}
                      <div className="shrink-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-400">
                          <svg className="ml-0.5 h-3 w-3 text-black" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
