"use client";
import Link from "next/link";
import { useState, useMemo } from "react";
import { nekoImg } from "@/utils/neko";
import Button from "@/components/Button";

type HentaiGenre = {
  name?: string;
  slug?: string;
};

type HentaiEpisode = {
  title?: string;
  label?: string;
  slug?: string;
  date?: string;
};

type NumberedHentaiEpisode = HentaiEpisode & {
  num: number;
};

type HentaiDetail = {
  title?: string;
  thumbnail?: string;
  status?: string;
  score?: string | number;
  type?: string;
  totalEpisodes?: string | number;
  duration?: string;
  aired?: string;
  genres?: HentaiGenre[];
  firstEpisode?: HentaiEpisode;
  lastEpisode?: HentaiEpisode;
  synopsis?: string;
  episodeList?: HentaiEpisode[];
};

type HentaiDetailClientProps = {
  data: HentaiDetail | null;
  slug: string;
};

export default function HentaiDetailClient({ data, slug }: HentaiDetailClientProps) {
  const [synopsisOpen, setSynopsisOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [sortAsc, setSortAsc] = useState(false);

  const filteredEpisodes = useMemo(() => {
    let list: NumberedHentaiEpisode[] =
      data?.episodeList?.map((ep, idx) => ({
        ...ep,
        num: idx + 1,
      })) ?? [];

    const keyword = search.trim().toLowerCase();
    if (search)
      list = list.filter(
        (ep) => {
          const episodeText = `${ep.title ?? ""} ${ep.label ?? ""}`.toLowerCase();
          return episodeText.includes(keyword) || String(ep.num).includes(keyword);
        }
      );

    if (!sortAsc) list = [...list].reverse();

    return list;
  }, [data?.episodeList, search, sortAsc]);

  if (!data)
    return (
      <div className="rk-page flex flex-col items-center justify-center gap-3 text-white">
        <div className="text-4xl">😵</div>
        <p className="font-black uppercase tracking-widest text-sm">
          Tidak ditemukan
        </p>
        <Link
          prefetch={false}
          href="/hentai/terbaru"
          className="text-xs text-[#ff5078] underline underline-offset-4"
        >
          Kembali
        </Link>
      </div>
    );

  const cleanTitle = (data.title ?? slug)
    .replace(/^\[.*?\]\s*/, "")
    .replace(" Subtitle Indonesia", "")
    .trim();

  return (
    <div
      className="rk-page text-white pb-28 relative"
    >
      <div className="relative z-10 mx-auto w-full max-w-[1180px] px-4 md:px-6">
        {/* ── BACK NAV ── */}
        <div className="mb-4 pt-5 md:mb-5 md:pt-7">
          <Link
            prefetch={false}
            href="/hentai/terbaru"
            className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[.14em] text-white/60 transition-colors duration-200 hover:text-[#ff8fa3]"
          >
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Kembali ke Hentai
          </Link>
        </div>

        {/* ── HERO ── */}
        <div className="relative mb-6 overflow-hidden md:rounded-2xl md:border md:border-white/[0.08] md:bg-[var(--surface-1)]/80 md:p-6 lg:p-7">
          {data.thumbnail && (
            <img
              src={nekoImg(data.thumbnail)}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden h-full w-full scale-110 object-cover opacity-15 blur-2xl md:block"
            />
          )}
          <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-[#0b0c12]/95 via-[#0b0c12]/80 to-[#0b0c12]/70 md:block" />

          <div className="relative z-10">
            <div className="mb-3 flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full bg-[#ff5078]" />
              <span className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#ffb3c6]">
                {data.status || "18+"}
              </span>
            </div>

            <div className="flex flex-row gap-4 sm:gap-5 md:gap-7">
              {/* Poster */}
              <div className="group relative shrink-0 self-start">
                <div className="aspect-[2/3] w-[112px] overflow-hidden rounded-xl border border-white/15 shadow-xl sm:w-[150px] md:w-[196px]">
                  <img src={nekoImg(data.thumbnail)} alt={cleanTitle} className="h-full w-full object-cover" />
                </div>
                {data.score && (
                  <div className="absolute -bottom-2 -right-2 flex items-center gap-1 rounded-md border border-white/10 bg-[#ff5078] px-2 py-0.5 text-[10px] font-black text-white shadow-lg sm:text-xs">
                    <svg className="h-3 w-3 text-yellow-300" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                    {data.score}
                  </div>
                )}
              </div>

              {/* Meta */}
              <div className="flex min-w-0 flex-1 flex-col justify-between pt-0.5">
                <div>
                  <h1 className="mb-2.5 text-lg font-black leading-tight tracking-tight sm:text-2xl md:text-3xl">
                    {cleanTitle}
                  </h1>

                  <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1.5">
                    {data.type && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-widest text-white/45">Type</span>
                        <span className="text-xs font-bold text-white/90">{data.type}</span>
                      </div>
                    )}
                    {data.totalEpisodes && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-widest text-white/45">Ep</span>
                        <span className="text-xs font-bold text-white/90">{data.totalEpisodes}</span>
                      </div>
                    )}
                    {data.duration && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-widest text-white/45">Dur</span>
                        <span className="text-xs font-bold text-white/90">{data.duration}</span>
                      </div>
                    )}
                    {data.aired && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-widest text-white/45">Aired</span>
                        <span className="text-xs font-bold text-white/90">{data.aired}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {data.genres?.map((g, idx) => (
                      <span
                        key={g.slug ?? `${g.name}-${idx}`}
                        className="rounded-md border border-[#ff5078]/25 bg-[#ff5078]/10 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#ffb3c6]/90 sm:px-2.5 sm:py-1 sm:text-[10px]"
                      >
                        {g.name}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Desktop actions */}
                <div className="mt-5 hidden flex-wrap items-center gap-2.5 md:flex">
                  <Link
                    prefetch={false}
                    href={`/hentai/episode/${data.lastEpisode?.slug ?? ""}`}
                    className="rk-btn-ghost group inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 active:scale-95"
                  >
                    <div className="h-2 w-2 rounded-full bg-white/40 transition-colors duration-200 group-hover:bg-white/80" />
                    <span className="text-xs font-black uppercase tracking-wider">Episode 1</span>
                  </Link>
                  <Link
                    prefetch={false}
                    href={`/hentai/episode/${data.firstEpisode?.slug ?? ""}`}
                    className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-white transition hover:brightness-110 active:scale-95"
                    style={{ background: "#ff5078" }}
                  >
                    <span className="text-xs font-black uppercase tracking-wider">Tonton Terbaru</span>
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── MOBILE ACTION BUTTONS ── */}
        <div className="mb-6 grid grid-cols-2 gap-2 md:hidden">
          <Link
            prefetch={false}
            href={`/hentai/episode/${data.lastEpisode?.slug ?? ""}`}
            className="rk-btn-ghost group flex items-center justify-center gap-2 rounded-lg py-3 active:scale-95"
          >
            <div className="h-2 w-2 rounded-full bg-white/35 transition-colors duration-200 group-hover:bg-white/70" />
            <span className="text-[11px] font-black uppercase tracking-wider">Episode 1</span>
          </Link>
          <Link
            prefetch={false}
            href={`/hentai/episode/${data.firstEpisode?.slug ?? ""}`}
            className="flex items-center justify-center gap-2 rounded-lg py-3 text-white active:scale-95"
            style={{ background: "#ff5078" }}
          >
            <span className="text-[11px] font-black uppercase tracking-wider">Terbaru</span>
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </Link>
        </div>

        {/* ── 2-COLUMN DESKTOP WORKSPACE ── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
          {/* LEFT: Synopsis */}
          {data.synopsis ? (
            <div className="rounded-xl border border-white/[0.07] bg-[var(--surface-1)]/80 p-4 md:p-5 lg:sticky lg:top-24">
              <div className="mb-2.5 flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-[#ff5078]" />
                <span className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#ffb3c6]">
                  Sinopsis
                </span>
              </div>
              <p className={`text-xs leading-relaxed text-white/65 sm:text-[13px] ${synopsisOpen ? "" : "line-clamp-4 lg:line-clamp-none"}`}>
                {data.synopsis}
              </p>
              <button
                onClick={() => setSynopsisOpen((v) => !v)}
                className="mt-2 text-[10px] font-bold uppercase tracking-widest text-[#ff5078] transition-colors duration-200 hover:text-[#ffb3c6] lg:hidden"
              >
                {synopsisOpen ? "Tutup ↑" : "Selengkapnya ↓"}
              </button>
            </div>
          ) : null}

          {/* RIGHT: Episode List */}
          <div className={`rounded-xl border border-white/[0.07] bg-[var(--surface-1)]/60 p-4 md:p-5 ${!data.synopsis ? "lg:col-span-2" : ""}`}>
            <div className="mb-3.5 flex items-center justify-between">
              <span className="text-sm font-black tracking-widest sm:text-base">LIST EPISODE</span>
              <span className="text-xs font-semibold text-white/55">{data.episodeList?.length ?? 0} eps</span>
            </div>

            <div className="mb-3.5 flex items-center gap-2">
              <div className="relative flex-1">
                <svg className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
                <input
                  type="text"
                  placeholder="Cari episode..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="rk-input w-full rounded-lg py-2.5 pl-9 pr-3 text-xs font-semibold placeholder-white/45"
                />
              </div>
              <Button
                variant="ghost"
                onClick={() => setSortAsc((p) => !p)}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-[10.5px] font-black"
              >
                {sortAsc ? "TERLAMA" : "TERBARU"}
                <svg className={`h-3 w-3 ${sortAsc ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M12 5v14M5 12l7 7 7-7" />
                </svg>
              </Button>
            </div>

            <div className="scrollbar-thin scrollbar-thumb-[#ff5078]/30 scrollbar-track-transparent max-h-[420px] overflow-y-auto pr-1 lg:max-h-[680px]">
              {filteredEpisodes.length === 0 ? (
                <p className="py-8 text-center text-xs font-bold uppercase tracking-wider text-white/55">
                  Tidak ditemukan
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {filteredEpisodes.map((ep) => (
                    <Link
                      prefetch={false}
                      key={ep.slug ?? `${ep.label}-${ep.num}`}
                      href={`/hentai/episode/${ep.slug ?? ""}`}
                      className="group flex items-center gap-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]/80 p-2.5 transition-colors duration-150 hover:border-[#ff5078]/45 hover:bg-[#ff5078]/8"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white/[0.06] transition-colors duration-150 group-hover:bg-[#ff5078]">
                        <span className="text-xs font-black text-white/80 transition-colors duration-150 group-hover:text-white">
                          {ep.num}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold uppercase tracking-tight text-white/90 transition-colors duration-150 group-hover:text-white">
                          {ep.label}
                        </p>
                        <p className="mt-0.5 text-[10.5px] font-medium text-white/50">{ep.date}</p>
                      </div>
                      <div className="shrink-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ff5078]">
                          <svg className="ml-0.5 h-3 w-3 text-white" fill="currentColor" viewBox="0 0 24 24">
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
