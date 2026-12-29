"use client";
import { useState, useRef } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import WatchHistoryTracker from "@/components/anime/WatchHistoryTracker";
import NobarButton from "@/components/anime/NobarButton";
import AnimeComments from "@/components/anime/AnimeComments";

type DonghuaPlayer = {
  label?: string;
  iframe?: string;
};

type DonghuaNavigation = {
  prev?: string;
  next?: string;
  allEpisode?: string;
};

type DonghuaDownloadLink = {
  label?: string;
  url?: string;
};

type DonghuaDownloadGroup = {
  quality?: string;
  links?: DonghuaDownloadLink[];
};

type DonghuaEpisode = {
  episodeTitle?: string;
  title?: string;
  releasedOn?: string;
  subDub?: string;
  type?: string;
  players?: DonghuaPlayer[];
  navigation?: DonghuaNavigation;
  downloads?: DonghuaDownloadGroup[];
  thumbnail?: string;
};

type DonghuaEpisodeClientProps = {
  data: DonghuaEpisode | null;
  episodeSlug?: string;
  seriesSlug?: string | null;
  seriesTitle?: string | null;
};

export default function DonghuaEpisodeClient({ data, episodeSlug, seriesSlug, seriesTitle }: DonghuaEpisodeClientProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Field anichin: episodeTitle, bukan title
  const cleanTitle = (data?.episodeTitle || data?.title || "").replace(" Subtitle Indonesia", "");

  // Saring server yang memblokir embed lintas-domain (frame-ancestors khusus anichin)
  // seperti player.nunadrama.sbs / anichin-player agar user tidak kena redirect / error.
  const BLOCKED_EMBED_HOSTS = ["nunadrama.sbs", "anichin.care", "anichin.moe", "anichin-player"];
  const isBlockedEmbed = (url?: string) => {
    if (!url) return true;
    const lower = url.toLowerCase();
    return BLOCKED_EMBED_HOSTS.some((h) => lower.includes(h));
  };
  const isAdEmbed = (label?: string, url?: string) => {
    const l = (label || "").toLowerCase();
    const u = (url || "").toLowerCase();
    return (
      l.includes("[ads]") ||
      u.includes("abyssplayer") ||
      u.includes("rubyvid") ||
      u.includes("my3cloud") ||
      u.includes("vidara")
    );
  };
  const serverPriority = (p: DonghuaPlayer): number => {
    const l = (p.label || "").toLowerCase();
    const u = (p.iframe || "").toLowerCase();
    if (l.includes("premium")) return 0;
    if (u.includes("ok.ru") && !l.includes("no op")) return 1;
    if (u.includes("ok.ru")) return 2;
    if (u.includes("play.d.tube")) return 3;
    if (u.includes("odysee.com")) return 4;
    if (u.includes("mega.nz")) return 5;
    if (u.includes("rumble.com")) return 6;
    if (!isAdEmbed(p.label, p.iframe)) return 7;
    return 10;
  };

  // Field anichin: players[].label & players[].iframe
  const activePlayers = (data?.players || [])
    .filter((p) => p.iframe && !isBlockedEmbed(p.iframe))
    .sort((a, b) => serverPriority(a) - serverPriority(b));

  const [activePlayer, setActivePlayer] = useState(0);

  if (!data) return <div>Error</div>;

  // Field anichin: navigation.prev / navigation.next / navigation.allEpisode
  const nav = data?.navigation || {};
  const prevLinkStyle = { "--hover-border": "rgba(255,159,28,0.25)" } as CSSProperties;

  return (
    <div className="rk-page text-white pb-28">
      {episodeSlug && (
        <WatchHistoryTracker
          type="donghua"
          seriesSlug={seriesSlug}
          title={
            seriesTitle ||
            (data?.title || data?.episodeTitle || "").replace(/\s*(?:episode|ep)\s*[\d.]+.*$/i, "").trim() ||
            data?.title ||
            null
          }
          thumbnail={data?.thumbnail || null}
          episodeSlug={episodeSlug}
          episodeLabel={data?.episodeTitle?.match(/(?:episode|ep)\s*([\d.]+)/i)?.[1] ? `EP ${data?.episodeTitle?.match(/(?:episode|ep)\s*([\d.]+)/i)?.[1]}` : null}
        />
      )}

      {/* ── PLAYER THEATER STAGE ── */}
      <div className="w-full border-b border-white/[0.06] bg-black">
        <div className="mx-auto w-full max-w-[1040px] md:px-6 md:py-4">
          <div className="relative overflow-hidden bg-[#0a0a0a] md:rounded-2xl md:border md:border-white/[0.08] md:shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
            {activePlayers[activePlayer]?.iframe ? (
              <div className="relative w-full" style={{ paddingTop: "56.25%" }}>
                <iframe
                  ref={iframeRef}
                  key={activePlayers[activePlayer].iframe}
                  src={activePlayers[activePlayer].iframe}
                  className="absolute inset-0 h-full w-full"
                  allowFullScreen
                  allow="autoplay; fullscreen"
                  referrerPolicy="no-referrer"
                  sandbox={
                    isAdEmbed(
                      activePlayers[activePlayer].label,
                      activePlayers[activePlayer].iframe,
                    )
                      ? "allow-scripts allow-same-origin allow-presentation allow-forms"
                      : undefined
                  }
                  frameBorder="0"
                />

                <button
                  type="button"
                  aria-label="Layar penuh"
                  onClick={async (event) => {
                    const wrapper = event.currentTarget.parentElement as HTMLElement | null;
                    if (!wrapper) return;
                    if (document.fullscreenElement) {
                      await document.exitFullscreen().catch(() => {});
                      return;
                    }
                    await wrapper.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
                    if (document.fullscreenElement) {
                      try {
                        await (
                          screen.orientation as unknown as {
                            lock?: (mode: string) => Promise<void>;
                          }
                        )?.lock?.("landscape");
                      } catch {
                        // iOS tidak mendukung lock orientasi
                      }
                    }
                  }}
                  className="absolute bottom-2 right-2 z-30 flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white/90 backdrop-blur transition hover:bg-black/80"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                    <path d="M16 3h3a2 2 0 0 1 2 2v3" />
                    <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
                    <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                  </svg>
                </button>
              </div>
            ) : (
              <div className="relative w-full" style={{ paddingTop: "56.25%" }}>
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-full"
                    style={{ background: "rgba(255,159,28,0.1)", border: "1px solid rgba(255,159,28,0.25)" }}
                  >
                    <svg className="ml-0.5 h-5 w-5" fill="currentColor" viewBox="0 0 24 24" style={{ color: "#ff9f1c" }}>
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                  <p className="text-[9px] font-black uppercase tracking-[.18em] text-white/25">Pilih server di bawah</p>
                </div>
              </div>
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
              <h1 className="text-[15px] font-black uppercase leading-snug tracking-tight text-white sm:text-lg md:text-xl">
                {cleanTitle}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {data.releasedOn && (
                  <span className="text-xs font-semibold text-white/55">{data.releasedOn}</span>
                )}
                <div className="h-1 w-1 rounded-full bg-white/20" />
                <span className="rounded-md border border-[var(--line-soft)] bg-[var(--surface-1)] px-2 py-0.5 text-[10px] font-semibold text-white/80">
                  {data.subDub || "Sub Indo"}
                </span>
                {data.type && (
                  <>
                    <div className="h-1 w-1 rounded-full bg-white/20" />
                    <span className="text-[10.5px] font-bold uppercase tracking-wider text-white/55">{data.type}</span>
                  </>
                )}
              </div>
            </div>

            {/* ── NAV ── */}
            <div className="mb-4 grid grid-cols-3 gap-2">
              {nav.prev ? (
                <Link
                  prefetch={false}
                  href={`/donghua/episode/${nav.prev}`}
                  className="rk-btn-ghost flex items-center justify-center gap-1.5 rounded-xl py-2.5 active:scale-95"
                  style={prevLinkStyle}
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

              {nav.allEpisode ? (
                <Link
                  prefetch={false}
                  href={`/donghua/detail/${nav.allEpisode}`}
                  className="rk-btn-ghost flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                  <span>Semua</span>
                </Link>
              ) : (
                <div className="flex cursor-not-allowed items-center justify-center rounded-lg border border-white/5 bg-[var(--surface-1)]/40 py-2.5 opacity-35">
                  <span className="text-xs font-semibold text-white/45">Semua</span>
                </div>
              )}

              {nav.next ? (
                <Link
                  prefetch={false}
                  href={`/donghua/episode/${nav.next}`}
                  className="rk-btn-primary flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold"
                >
                  <span>Next</span>
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              ) : (
                <div className="flex cursor-not-allowed items-center justify-center rounded-lg border border-white/5 bg-[var(--surface-1)]/40 py-2.5 opacity-35">
                  <span className="text-xs font-semibold text-white/45">Next</span>
                </div>
              )}
            </div>

            {/* ── NOBAR DONGHUA ── */}
            {episodeSlug && (
              <div className="mb-5">
                <NobarButton
                  mediaType="donghua"
                  slug={episodeSlug}
                  title={cleanTitle}
                  animeSlug={seriesSlug || nav.allEpisode}
                  animeTitle={
                    seriesTitle ||
                    (data?.title || data?.episodeTitle || "").replace(/\s*(?:episode|ep)\s*[\d.]+.*$/i, "").trim() ||
                    cleanTitle
                  }
                  thumbnail={data.thumbnail || undefined}
                  playerLabel={activePlayers[activePlayer]?.label}
                  playerUrl={activePlayers[activePlayer]?.iframe}
                />
              </div>
            )}

            {/* ── SERVER PANEL ── */}
            <div className="rk-card mb-6 rounded-xl p-4 md:p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-white/75">
                  Pilih Server
                </span>
                <span className="text-[11px] text-white/45">{activePlayers.length} server</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {activePlayers.map((player, idx) => {
                  const active = activePlayer === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActivePlayer(idx)}
                      className={`truncate rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                        active
                          ? "border-transparent bg-[var(--accent)] font-bold text-[var(--accent-fg)]"
                          : "border-[var(--line-soft)] bg-[var(--surface-0)] text-white/70 hover:border-[var(--line-strong)] hover:text-white"
                      }`}
                    >
                      {player.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── KOMENTAR EPISODE DONGHUA ── */}
            {episodeSlug && (
              <AnimeComments contextType="donghua" slug={episodeSlug} title={cleanTitle} />
            )}
          </div>

          {/* RIGHT SIDEBAR COLUMN */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            {/* THUMBNAIL CARD */}
            <div className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[var(--surface-1)]" style={{ aspectRatio: "16/9" }}>
              {data.thumbnail && (
                <img
                  referrerPolicy="no-referrer"
                  src={data.thumbnail}
                  alt={cleanTitle}
                  className="absolute inset-0 h-full w-full object-cover opacity-30"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-4 text-center">
                <span className="text-[9.5px] font-black uppercase tracking-[.18em] text-[#ffcf77]/85">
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
                <div className="mb-3 flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full" style={{ background: "#ff9f1c" }} />
                  <span className="text-[10px] font-black uppercase tracking-[.18em]" style={{ color: "#ff9f1c" }}>
                    Download Episode
                  </span>
                </div>
                <div className="flex flex-col gap-3">
                  {data.downloads.map((dl, idx) => (
                    <div key={idx}>
                      <span className="mb-1.5 block text-[10px] font-black uppercase tracking-widest text-white/55">
                        {dl.quality}
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {(dl.links ?? []).map((link, j) => (
                          <a
                            key={j}
                            href={link.url ?? "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group flex items-center gap-2 rounded-lg border border-white/10 bg-[var(--surface-0)] px-3 py-2 transition hover:border-[#ff9f1c]/45 active:scale-95"
                          >
                            <svg className="h-3.5 w-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} style={{ color: "#ff9f1c" }}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                            <span className="truncate text-[11px] font-black uppercase tracking-tight text-white/65 transition-colors duration-200 group-hover:text-white">
                              {link.label ?? "Download"}
                            </span>
                          </a>
                        ))}
                      </div>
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
