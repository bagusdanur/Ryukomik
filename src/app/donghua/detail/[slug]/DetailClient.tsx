"use client";
import Link from "next/link";
import { useState, useMemo, useEffect } from "react";
import { useWatchHistoryStore } from "@/store/watchHistoryStore";
import Button from "@/components/Button";
import WatchBookmarkButton from "@/components/anime/WatchBookmarkButton";
import NobarCard from "@/components/anime/NobarCard";
import { encodeNobarSlug } from "@/lib/social/nobarShared";

type DonghuaInfo = {
  status?: string;
  studio?: string;
  type?: string;
  totalEpisodes?: string | number;
  released?: string;
  duration?: string;
  network?: string;
  country?: string;
};

type DonghuaGenre = {
  name?: string;
  slug?: string;
};

type DonghuaEpisode = {
  title?: string;
  slug?: string;
  num?: string | number;
  sub?: string;
  date?: string;
};

type NumberedDonghuaEpisode = DonghuaEpisode & {
  displayNum: number;
};

type DonghuaDetail = {
  title?: string;
  thumbnail?: string;
  rating?: string | number;
  info?: DonghuaInfo;
  totalEpisodesFound?: string | number;
  episodeList?: DonghuaEpisode[];
  episodeListAsc?: DonghuaEpisode[];
  latestEpisode?: DonghuaEpisode;
  genres?: DonghuaGenre[];
  synopsis?: string;
  alternativeTitle?: string;
};

type DetailClientProps = {
  data: DonghuaDetail | null;
  slug: string;
};

export default function DetailClient({ data, slug }: DetailClientProps) {
  const [synopsisOpen, setSynopsisOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sortAsc, setSortAsc] = useState(false);
  const [historyReady, setHistoryReady] = useState(false);
  const watched = useWatchHistoryStore((state) =>
    state.history.find((entry) => entry.seriesSlug === slug),
  );

  useEffect(() => setHistoryReady(true), []);

  const filteredEpisodes = useMemo(() => {
    if (!data?.episodeList) return [];

    let list: NumberedDonghuaEpisode[] = data.episodeList.map((ep, idx) => ({
      ...ep,
      displayNum: data.episodeList.length - idx,
    }));

    const keyword = search.trim().toLowerCase();
    if (search)
      list = list.filter(
        (ep) =>
          (ep.title ?? "").toLowerCase().includes(keyword) ||
          String(ep.displayNum).includes(keyword),
      );

    if (sortAsc) list = [...list].reverse();

    return list;
  }, [data, search, sortAsc]);

  if (!data)
    return (
      <div className="rk-page flex flex-col items-center justify-center gap-3 text-white">
        <div className="text-4xl">😵</div>
        <p className="font-black uppercase tracking-widest text-sm">
          Donghua tidak ditemukan
        </p>
        <Link
          prefetch={false}
          href="/donghua/terbaru"
          className="text-xs underline underline-offset-4"
          style={{ color: "#ff9f1c" }}
        >
          Kembali
        </Link>
      </div>
    );

  const cleanTitle = (data.title ?? slug)
    ?.replace("Nonton ", "")
    .replace(" Sub Indo", "");

  // Field mapping dari API anichin
  const status = data.info?.status;
  const studio = data.info?.studio;
  const type = data.info?.type;
  const totalEpisodes = data.info?.totalEpisodes;
  const foundEpisodes = data.totalEpisodesFound;
  const firstEpisodeSlug = data.episodeListAsc?.[0]?.slug;
  const latestEpisodeSlug = data.latestEpisode?.slug;

  return (
    <div
      className="rk-page text-white pb-28 relative"
    >
      <div className="relative z-10 mx-auto w-full max-w-[1180px] px-4 md:px-6">
        {/* ── BACK NAV ── */}
        <div className="mb-4 pt-5 md:mb-5 md:pt-7">
          <Link
            prefetch={false}
            href="/donghua/terbaru"
            className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[.15em] text-white/50 transition-colors duration-200 hover:text-[#ffbf5e]"
          >
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Kembali ke Donghua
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
              <div className="h-1.5 w-1.5 rounded-full" style={{ background: "#ff9f1c" }} />
              <span className="text-[10px] font-semibold uppercase tracking-[.18em]" style={{ color: "#ffbf5e" }}>
                {status || "Donghua"}
              </span>
            </div>

            <div className="flex flex-row gap-4 sm:gap-5 md:gap-7">
              {/* Poster */}
              <div className="group relative shrink-0 self-start">
                <div className="aspect-[2/3] w-[112px] overflow-hidden rounded-xl border border-white/15 shadow-xl sm:w-[150px] md:w-[196px]">
                  <img src={data.thumbnail} alt={cleanTitle} className="h-full w-full object-cover" />
                </div>
                {data.rating && (
                  <div
                    className="absolute -bottom-2 -right-2 flex items-center gap-1 rounded-md border border-white/10 px-2 py-0.5 text-[10px] font-black shadow-lg sm:text-xs"
                    style={{ background: "#ff9f1c", color: "#1a0900" }}
                  >
                    <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                    {data.rating}
                  </div>
                )}
              </div>

              {/* Meta info */}
              <div className="flex min-w-0 flex-1 flex-col justify-between pt-0.5">
                <div>
                  <h1 className="mb-2.5 text-lg font-black leading-tight tracking-tight sm:text-2xl md:text-3xl">
                    {cleanTitle}
                  </h1>

                  <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5">
                    {type && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-widest text-white/45">Type</span>
                        <span className="text-xs font-bold text-white/90">{type}</span>
                      </div>
                    )}
                    {(foundEpisodes || totalEpisodes) && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-widest text-white/45">Ep</span>
                        <span className="text-xs font-bold text-white/90">
                          {foundEpisodes ?? "?"}/{totalEpisodes ?? "?"}
                        </span>
                      </div>
                    )}
                    {studio && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-widest text-white/45">Studio</span>
                        <span className="text-xs font-bold" style={{ color: "#ffbf5e" }}>
                          {studio}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {data.genres?.map((genre, idx) => (
                      <span
                        key={genre.slug ?? `${genre.name}-${idx}`}
                        className="rounded-md px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider sm:px-2.5 sm:py-1 sm:text-[10px]"
                        style={{
                          border: "1px solid rgba(255,159,28,0.25)",
                          background: "rgba(255,159,28,0.1)",
                          color: "rgba(255,255,255,0.8)",
                        }}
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
                    href={`/donghua/episode/${firstEpisodeSlug}?s=${encodeURIComponent(slug)}`}
                    className="rk-btn-ghost group inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 active:scale-95"
                  >
                    <div className="h-2 w-2 rounded-full bg-white/40 transition-colors duration-200 group-hover:bg-white/80" />
                    <span className="text-xs font-black uppercase tracking-wider">Episode 1</span>
                  </Link>
                  <Link
                    prefetch={false}
                    href={`/donghua/episode/${latestEpisodeSlug}?s=${encodeURIComponent(slug)}`}
                    className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 transition hover:brightness-110 active:scale-95"
                    style={{ background: "#ff9f1c", color: "#1a0900" }}
                  >
                    <span className="text-xs font-black uppercase tracking-wider">Tonton Terbaru</span>
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  </Link>
                  <div className="min-w-[200px]">
                    <WatchBookmarkButton
                      type="donghua"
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
              href={`/donghua/episode/${firstEpisodeSlug}?s=${encodeURIComponent(slug)}`}
              className="rk-btn-ghost group flex items-center justify-center gap-2 rounded-lg py-3 active:scale-95"
            >
              <div className="h-2 w-2 rounded-full bg-white/35 transition-colors duration-200 group-hover:bg-white/70" />
              <span className="text-[11px] font-black uppercase tracking-wider">Episode 1</span>
            </Link>
            <Link
              prefetch={false}
              href={`/donghua/episode/${latestEpisodeSlug}?s=${encodeURIComponent(slug)}`}
              className="flex items-center justify-center gap-2 rounded-lg py-3 active:scale-95"
              style={{ background: "#ff9f1c", color: "#1a0900" }}
            >
              <span className="text-[11px] font-black uppercase tracking-wider">Terbaru</span>
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </Link>
          </div>

          <WatchBookmarkButton
            type="donghua"
            slug={slug}
            title={cleanTitle}
            thumbnail={data.thumbnail}
          />
        </div>

        {/* ── 2-COLUMN DESKTOP WORKSPACE ── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
          {/* LEFT COLUMN */}
          <div className="space-y-5 lg:sticky lg:top-24">
            {historyReady && watched && (
              <Link
                prefetch={false}
                href={`/donghua/episode/${watched.episodeSlug}?s=${encodeURIComponent(slug)}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#ff9f1c]/35 bg-[#ff9f1c]/12 px-4 py-3 transition-colors hover:border-[#ff9f1c]/60"
              >
                <div className="min-w-0">
                  <p className="text-[9.5px] font-bold uppercase tracking-widest text-[#ff9f1c]/90">
                    Kamu sudah menonton
                  </p>
                  <p className="truncate text-sm font-black text-white">
                    {watched.episodeLabel || "Episode terakhir"}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-[#ff9f1c] px-3 py-1.5 text-[10px] font-black uppercase tracking-wide text-[#1a0900]">
                  Lanjut
                </span>
              </Link>
            )}

            <NobarCard animeSlug={encodeNobarSlug(slug, "donghua")} noPadding className="mb-0" />

            {/* Synopsis */}
            <div className="rounded-xl border border-white/[0.07] bg-[var(--surface-1)]/80 p-4 md:p-5">
              <div className="mb-2.5 flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full" style={{ background: "#ff9f1c" }} />
                <span className="text-[10px] font-semibold uppercase tracking-[.18em]" style={{ color: "#ffbf5e" }}>
                  Sinopsis
                </span>
              </div>
              <p className={`text-xs leading-relaxed text-white/65 sm:text-[13px] ${synopsisOpen ? "" : "line-clamp-4 lg:line-clamp-none"}`}>
                {data.synopsis || "Belum ada sinopsis."}
              </p>
              {data.synopsis && (
                <button
                  onClick={() => setSynopsisOpen((v) => !v)}
                  className="mt-2 text-[10px] font-bold uppercase tracking-widest transition-opacity duration-200 hover:opacity-70 lg:hidden"
                  style={{ color: "#ff9f1c" }}
                >
                  {synopsisOpen ? "Tutup ↑" : "Selengkapnya ↓"}
                </button>
              )}
            </div>

            {/* Info Grid */}
            <div className="rounded-xl border border-white/[0.07] bg-[var(--surface-1)]/80 p-4 md:p-5">
              <div className="mb-3 flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full" style={{ background: "#ff9f1c" }} />
                <span className="text-[10px] font-semibold uppercase tracking-[.18em]" style={{ color: "#ffbf5e" }}>
                  Info Detail
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Rilis", value: data.info?.released },
                  { label: "Durasi", value: data.info?.duration },
                  { label: "Network", value: data.info?.network },
                  { label: "Negara", value: data.info?.country },
                ]
                  .filter((x) => x.value)
                  .map(({ label, value }) => (
                    <div key={label} className="rounded-lg border border-white/[0.06] bg-[var(--surface-0)]/70 px-3 py-2">
                      <p className="mb-0.5 text-[9.5px] uppercase tracking-widest text-white/45">{label}</p>
                      <p className="text-xs font-bold text-white/85">{value}</p>
                    </div>
                  ))}
                {data.alternativeTitle && (
                  <div className="col-span-2 rounded-lg border border-white/[0.06] bg-[var(--surface-0)]/70 px-3 py-2">
                    <p className="mb-0.5 text-[9.5px] uppercase tracking-widest text-white/45">Judul Alternatif</p>
                    <p className="text-xs font-bold text-white/85">{data.alternativeTitle}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: EPISODE LIST */}
          <div className="rounded-xl border border-white/[0.07] bg-[var(--surface-1)]/60 p-4 md:p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <span className="text-sm font-black tracking-widest sm:text-base">LIST EPISODE</span>
              <span className="text-xs font-semibold text-white/55">
                {data.episodeList?.length ?? 0} eps
              </span>
            </div>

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
                  className="rk-input w-full rounded-lg py-2.5 pl-9 pr-3 text-xs font-semibold placeholder-white/45"
                  onFocus={(e) => (e.target.style.borderColor = "rgba(255,159,28,0.5)")}
                  onBlur={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.1)")}
                />
              </div>
              <Button
                variant="ghost"
                onClick={() => setSortAsc((p) => !p)}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-[10.5px] font-black"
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
              </Button>
            </div>

            <div
              className="max-h-[420px] overflow-y-auto pr-1 lg:max-h-[680px]"
              style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(255,159,28,0.3) transparent" }}
            >
              {filteredEpisodes.length === 0 ? (
                <p className="py-8 text-center text-xs font-bold uppercase tracking-wider text-white/55">
                  Tidak ditemukan
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {filteredEpisodes.map((ep) => (
                    <Link
                      prefetch={false}
                      key={ep.slug ?? `${ep.num}-${ep.displayNum}`}
                      href={`/donghua/episode/${ep.slug ?? ""}?s=${encodeURIComponent(slug)}`}
                      className={`group flex items-center gap-3 rounded-lg border bg-[var(--surface-0)]/80 p-2.5 transition-colors duration-150 hover:bg-[#ff9f1c]/8 ${
                        historyReady && watched?.episodeSlug === ep.slug
                          ? "border-[#ff9f1c]/55"
                          : "border-[var(--line-soft)] hover:border-[#ff9f1c]/40"
                      }`}
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white/[0.06] transition-colors duration-150 group-hover:bg-[#ff9f1c]">
                        <span className="text-xs font-black text-white/80 transition-colors duration-150 group-hover:text-[#1a0900]">
                          {ep.displayNum}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold uppercase tracking-tight text-white/90 transition-colors duration-150 group-hover:text-white">
                          Episode {ep.num}
                          {ep.sub && (
                            <span
                              className="ml-1.5 rounded px-1.5 py-0.5 text-[8.5px] font-bold"
                              style={{ background: "rgba(255,159,28,0.15)", color: "#ff9f1c" }}
                            >
                              {ep.sub}
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-[10.5px] font-medium text-white/50">{ep.date}</p>
                      </div>

                      {historyReady && watched?.episodeSlug === ep.slug && (
                        <span className="shrink-0 rounded-md bg-[#ff9f1c]/20 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-[#ff9f1c]">
                          Terakhir
                        </span>
                      )}

                      <div className="shrink-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full" style={{ background: "#ff9f1c" }}>
                          <svg className="ml-0.5 h-3 w-3" fill="#1a0900" viewBox="0 0 24 24">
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
