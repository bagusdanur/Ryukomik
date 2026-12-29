"use client";
import { useState, useRef } from "react";
import Link from "next/link";
import { nekoImg } from "@/utils/neko";
import HentaiPlayer from "@/components/hentai/HentaiPlayer";
import WatchHistoryTracker from "@/components/anime/WatchHistoryTracker";

type HentaiPlayerType = {
  label?: string;
  src?: string;
  /** true = host menolak di-embed (mis. playmogo SAMEORIGIN) → buka tab baru. */
  external?: boolean;
};

type HentaiDownloadLink = {
  label?: string;
  href?: string;
};

type HentaiDownloadGroup = {
  quality?: string;
  links?: HentaiDownloadLink[];
};

type HentaiEpisode = {
  title?: string;
  duration?: string;
  size?: string;
  genres?: string[];
  prev?: string;
  next?: string;
  allEpisode?: string;
  players?: HentaiPlayerType[];
  downloads?: HentaiDownloadGroup[];
  thumbnail?: string;
};

type HentaiEpisodeClientProps = {
  data: HentaiEpisode | null;
  episodeSlug?: string;
};

export default function HentaiEpisodeClient({ data, episodeSlug }: HentaiEpisodeClientProps) {
  const cleanTitle = (data?.title || "")
    .replace(/^\[.*?\]\s*/, "")
    .replace(" Subtitle Indonesia", "")
    .trim();

  const activePlayers = (data?.players || []).filter((p) => p.src);

  // Backend sudah mengurutkan server yang bisa diputar lebih dulu; ambil yang
  // pertama dan bukan host "external" supaya player tidak terbuka kosong.
  const initialPlayerIndex = Math.max(0, activePlayers.findIndex((p) => !p.external));
  const [activePlayer, setActivePlayer] = useState(initialPlayerIndex);
  const [openQuality, setOpenQuality] = useState<number | null>(null);

  if (!data) return <div>Error</div>;

  const titleBadgeMatch = data.title?.match(/^\[([^\]]+)\]/);
  const epMatch = cleanTitle.match(/(?:episode|ep)\s*([\d.]+)/i)?.[1];
  const seriesTitle = cleanTitle.replace(/\s*(?:episode|ep)\s*[\d.]+.*$/i, "").trim() || cleanTitle;

  return (
    <div
      className="rk-page text-white pb-28"
    >
      {episodeSlug && (
        <WatchHistoryTracker
          type="hentai"
          seriesSlug={data.allEpisode || episodeSlug}
          title={seriesTitle}
          thumbnail={data.thumbnail ? nekoImg(data.thumbnail) : null}
          episodeSlug={episodeSlug}
          episodeLabel={epMatch ? `EP ${epMatch}` : null}
        />
      )}

      {/* ── PLAYER THEATER STAGE ── */}
      <div className="w-full border-b border-white/[0.06] bg-black">
        <div className="mx-auto w-full max-w-[1040px] md:px-6 md:py-4">
          <div className="relative overflow-hidden bg-[#0a0a0a] md:rounded-2xl md:border md:border-white/[0.08] md:shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
            {activePlayers[activePlayer]?.external ? (
              <div className="mx-auto flex aspect-video w-full flex-col items-center justify-center gap-3 px-6 text-center">
                <p className="text-xs font-bold text-white/80">Server ini tidak bisa diputar di dalam situs</p>
                <p className="max-w-sm text-[11px] leading-relaxed text-white/45">
                  Host-nya menolak ditampilkan di halaman lain (X-Frame-Options). Buka di tab baru — videonya tetap bisa diputar.
                </p>
                <a
                  href={activePlayers[activePlayer]?.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center rounded-lg bg-[#ff5078] px-4 text-xs font-bold text-white transition hover:brightness-110"
                >
                  Buka di tab baru
                </a>
              </div>
            ) : (
              <HentaiPlayer src={activePlayers[activePlayer]?.src} />
            )}
          </div>
        </div>
      </div>

      {/* ── 2-COLUMN DESKTOP WORKSPACE ── */}
      <div className="mx-auto mt-5 w-full max-w-[1180px] px-4 md:mt-6 md:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          {/* LEFT MAIN COLUMN */}
          <div className="min-w-0">
            {/* ── TITLE ── */}
            <div className="mb-4">
              {titleBadgeMatch && (
                <span
                  className="mb-2 inline-block rounded-md px-2 py-0.5 text-[8.5px] font-black uppercase tracking-widest"
                  style={{ background: "#ff5078", color: "#fff" }}
                >
                  {titleBadgeMatch[1] === "NEW Release" ? "NEW" : titleBadgeMatch[1]}
                </span>
              )}
              <h1 className="text-[15px] font-black uppercase leading-snug tracking-tight text-white sm:text-lg md:text-xl">
                {cleanTitle}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {data.duration && (
                  <span className="text-xs font-bold text-white/45">{data.duration}</span>
                )}
                {data.duration && data.size && <div className="h-1 w-1 rounded-full bg-white/15" />}
                <span className="rounded-md border border-[#ff5078]/25 bg-[#ff5078]/12 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#ff5078]">
                  Sub Indo
                </span>
              </div>
            </div>

            {/* ── GENRES ── */}
            {data.genres && data.genres.length > 0 && (
              <div className="mb-5 flex flex-wrap gap-1.5">
                {data.genres.map((g, i) => (
                  <span
                    key={i}
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[9.5px] font-bold tracking-wide text-white/55"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}

            {/* ── NAV ── */}
            <div className="mb-5 grid grid-cols-3 gap-2">
              {data.prev ? (
                <Link
                  prefetch={false}
                  href={`/hentai/episode/${data.prev}`}
                  className="rk-btn-ghost flex items-center justify-center gap-1.5 rounded-xl py-2.5 active:scale-95"
                >
                  <svg className="h-3.5 w-3.5 text-white/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                  <span className="text-[11px] font-black uppercase tracking-wider text-white/80">Prev</span>
                </Link>
              ) : (
                <div className="flex cursor-not-allowed items-center justify-center rounded-xl border border-white/5 bg-[var(--surface-1)]/40 py-2.5 opacity-35">
                  <span className="text-[11px] font-black uppercase tracking-wider text-white/45">Prev</span>
                </div>
              )}

              <Link
                prefetch={false}
                href={`/hentai/detail/${data.allEpisode}`}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#ff5078]/30 bg-[#ff5078]/10 py-2.5 transition-colors duration-200 hover:bg-[#ff5078]/18 active:scale-95"
              >
                <svg className="h-3.5 w-3.5 text-[#ff8fa3]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                <span className="text-[11px] font-black uppercase tracking-wider text-[#ff8fa3]">Semua</span>
              </Link>

              {data.next ? (
                <Link
                  prefetch={false}
                  href={`/hentai/episode/${data.next}`}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#ff5078] py-2.5 text-white transition hover:brightness-110 active:scale-95"
                >
                  <span className="text-[11px] font-black uppercase tracking-wider">Next</span>
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              ) : (
                <div className="flex cursor-not-allowed items-center justify-center rounded-xl border border-white/5 bg-[var(--surface-1)]/40 py-2.5 opacity-35">
                  <span className="text-[11px] font-black uppercase tracking-wider text-white/45">Next</span>
                </div>
              )}
            </div>

            {/* ── SERVER PANEL ── */}
            <div className="rounded-xl border border-white/[0.07] bg-[var(--surface-1)]/70 p-4 md:p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-[#ff5078]" />
                  <span className="text-[10px] font-black uppercase tracking-[.18em] text-[#ff5078]">
                    Pilih Server
                  </span>
                </div>
                <span className="text-[10.5px] font-semibold text-white/45">{activePlayers.length} server</span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {activePlayers.map((player, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActivePlayer(idx)}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors duration-200 active:scale-95 ${
                      activePlayer === idx
                        ? "border-[#ff5078]/55 bg-[#ff5078]/14"
                        : "border-white/[0.07] bg-[var(--surface-0)] hover:border-[#ff5078]/35 hover:bg-[#ff5078]/5"
                    }`}
                  >
                    <div
                      className={`h-2 w-2 flex-shrink-0 rounded-full border ${
                        activePlayer === idx
                          ? "border-[#ff5078] bg-[#ff5078]"
                          : "border-white/20 bg-transparent"
                      }`}
                    />
                    <span
                      className={`truncate text-[11px] font-black uppercase tracking-tight ${
                        activePlayer === idx ? "text-[#ffb3c6]" : "text-white/70"
                      }`}
                    >
                      {player.label}
                    </span>
                    {player.label?.toUpperCase() === "RYU-LOKAL" && (
                      <span className="ml-auto flex-shrink-0 rounded-md border border-[#ff5078]/30 bg-[#ff5078]/15 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider text-[#ffb3c6]">
                        ⚡ HD
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT SIDEBAR COLUMN */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            {/* THUMBNAIL CARD */}
            <div
              className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[var(--surface-1)]"
              style={{ aspectRatio: "16/9" }}
            >
              {data.thumbnail && (
                <img
                  src={nekoImg(data.thumbnail)}
                  alt={cleanTitle}
                  className="absolute inset-0 h-full w-full object-cover opacity-35"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-4 text-center">
                <span className="text-[9.5px] font-black uppercase tracking-[.18em] text-[#ffb3c6]/85">
                  Sedang Diputar
                </span>
                <span className="line-clamp-3 text-xs font-black uppercase leading-snug tracking-tight text-white">
                  {cleanTitle}
                </span>
              </div>
            </div>

            {/* DOWNLOAD PANEL */}
            {data.downloads && data.downloads.length > 0 && (
              <div className="rounded-xl border border-white/[0.07] bg-[var(--surface-1)]/70 p-4">
                <div className="mb-2.5 flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-[#ff5078]" />
                  <span className="text-[10px] font-black uppercase tracking-[.18em] text-[#ff5078]">
                    Download Episode
                  </span>
                </div>

                {data.size && (
                  <p className="mb-3 text-[10.5px] font-bold leading-relaxed text-white/55">
                    {data.size}
                  </p>
                )}

                <div className="flex flex-col gap-2.5">
                  {data.downloads.map((dl, idx) => (
                    <div key={idx}>
                      <button
                        onClick={() => setOpenQuality(openQuality === idx ? null : idx)}
                        className="flex w-full items-center justify-between rounded-xl border border-white/[0.07] bg-[var(--surface-0)] px-3 py-2.5 transition-colors duration-200 hover:border-[#ff5078]/35 active:scale-95"
                      >
                        <div className="flex items-center gap-2">
                          <svg className="h-3.5 w-3.5 flex-shrink-0 text-[#ff5078]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                          <span className="text-[11px] font-black uppercase tracking-tight text-white/70">
                            {dl.quality ?? "Download"}
                          </span>
                        </div>
                        <svg
                          className={`h-3.5 w-3.5 text-white/35 transition-transform ${openQuality === idx ? "rotate-180" : ""}`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2.5}
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>

                      {openQuality === idx && (
                        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                          {(dl.links ?? []).map((link, lidx) => (
                            <a
                              key={lidx}
                              href={link.href ?? "#"}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group flex items-center gap-2 rounded-xl border border-[#ff5078]/20 bg-[#ff5078]/8 px-3 py-2 transition-colors duration-200 hover:border-[#ff5078]/40 hover:bg-[#ff5078]/14 active:scale-95"
                            >
                              <svg className="h-3 w-3 flex-shrink-0 text-[#ff5078]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                              </svg>
                              <span className="truncate text-[10.5px] font-black uppercase tracking-tight text-white/75 transition-colors duration-200 group-hover:text-white">
                                {link.label}
                              </span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
