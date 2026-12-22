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

  // Field anichin: players[].label & players[].iframe
  const activePlayers = (data?.players || []).filter((p) => p.iframe);
  const defaultPlayer = activePlayers.findIndex((p) =>
    p.label?.toLowerCase().includes("premium")
  );
  const [activePlayer, setActivePlayer] = useState(
    defaultPlayer !== -1 ? defaultPlayer : 0
  );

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

      {/* ── PLAYER ── */}
      <div className="w-full bg-[#0a0a0a] relative">
        {activePlayers[activePlayer]?.iframe ? (
          <div className="relative w-full" style={{ paddingTop: "56.25%" }}>
            <iframe
              ref={iframeRef}
              key={activePlayers[activePlayer].iframe}
              src={activePlayers[activePlayer].iframe}
              className="absolute inset-0 w-full h-full"
              allowFullScreen
              allow="autoplay; fullscreen"
              referrerPolicy="no-referrer"
              frameBorder="0"
            />

            {/* Fullscreen embed + kunci landscape (tombol milik embed sering
                tidak memutar layar di HP). */}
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
              <div className="w-12 h-12 rounded-full flex items-center justify-center"
                style={{ background: "rgba(255,159,28,0.1)", border: "1px solid rgba(255,159,28,0.25)" }}>
                <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24" style={{ color: "#ff9f1c" }}>
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
              <p className="text-[9px] font-black text-white/20 tracking-[.18em] uppercase">Pilih server di bawah</p>
            </div>
          </div>
        )}
      </div>

      <div className="max-w-2xl mx-auto px-4">

        {/* ── TITLE ── */}
        <div className="mt-5 mb-4">
          <h1 className="text-[14px] font-black text-white uppercase tracking-tight leading-snug">{cleanTitle}</h1>
          <div className="flex items-center gap-2 mt-1.5">
            <span className="text-[11px] font-semibold text-white/55">{data.releasedOn}</span>
            <div className="w-1 h-1 rounded-full bg-white/20" />
            <span
              className="text-[9.5px] font-black rounded-md px-1.5 py-0.5 uppercase tracking-wider"
              style={{ color: "#ff9f1c", background: "rgba(255,159,28,0.1)", border: "1px solid rgba(255,159,28,0.2)" }}
            >
              {data.subDub || "Sub Indo"}
            </span>
            {data.type && (
              <>
                <div className="w-1 h-1 rounded-full bg-white/20" />
                <span className="text-[10px] font-bold text-white/55 uppercase tracking-wider">{data.type}</span>
              </>
            )}
          </div>
        </div>

        {/* ── NAV ── */}
        <div className="grid grid-cols-3 gap-2 mb-5">
          {nav.prev ? (
            <Link prefetch={false} href={`/donghua/episode/${nav.prev}`}
              className="rk-btn-ghost flex items-center justify-center gap-1.5 py-2.5 rounded-lg active:scale-95"
              style={prevLinkStyle}
            >
              <svg className="w-3.5 h-3.5 text-white/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
              <span className="text-[11px] font-black uppercase tracking-wider text-white/75">Prev</span>
            </Link>
          ) : (
            <div className="flex items-center justify-center py-2.5 bg-[var(--surface-1)]/40 border border-white/5 rounded-lg opacity-35 cursor-not-allowed">
              <span className="text-[11px] font-black uppercase tracking-wider text-white/45">Prev</span>
            </div>
          )}

          {nav.allEpisode ? (
            <Link prefetch={false} href={`/donghua/detail/${nav.allEpisode}`}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg border active:scale-95"
              style={{ background: "rgba(255,159,28,0.08)", borderColor: "rgba(255,159,28,0.25)" }}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} style={{ color: "#ff9f1c" }}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              <span className="text-[11px] font-black uppercase tracking-wider" style={{ color: "#ff9f1c" }}>Semua</span>
            </Link>
          ) : (
            <div className="flex items-center justify-center py-2.5 bg-[var(--surface-1)]/40 border border-white/5 rounded-lg opacity-35 cursor-not-allowed">
              <span className="text-[11px] font-black uppercase tracking-wider text-white/45">Semua</span>
            </div>
          )}

          {nav.next ? (
            <Link prefetch={false} href={`/donghua/episode/${nav.next}`}
              className="rk-btn-primary flex items-center justify-center gap-1.5 py-2.5 rounded-lg active:scale-95"
            >
              <span className="text-[11px] font-black uppercase tracking-wider text-black">Next</span>
              <svg className="w-3.5 h-3.5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          ) : (
            <div className="flex items-center justify-center py-2.5 bg-[var(--surface-1)]/40 border border-white/5 rounded-lg opacity-35 cursor-not-allowed">
              <span className="text-[11px] font-black uppercase tracking-wider text-white/45">Next</span>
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

        {/* ── DIVIDER ── */}
        <div className="h-px bg-white/[0.04] mb-5" />

        {/* ── SERVER ── */}
        <div className="flex items-center gap-2 mb-3">
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: "#ff9f1c" }} />
          <span className="text-[9px] font-black uppercase tracking-[.18em]" style={{ color: "#ff9f1c" }}>Pilih Server</span>
        </div>
        <div className="grid grid-cols-2 gap-2 mb-5">
          {activePlayers.map((player, idx) => (
            <button key={idx} onClick={() => setActivePlayer(idx)}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left active:scale-95"
              style={
                activePlayer === idx
                  ? { background: "rgba(255,159,28,0.12)", borderColor: "rgba(255,159,28,0.5)" }
                  : { background: "var(--surface-1)", borderColor: "rgba(255,255,255,0.05)" }
              }
            >
              <div
                className="w-2 h-2 rounded-full flex-shrink-0 border"
                style={
                  activePlayer === idx
                    ? { background: "#ff9f1c", borderColor: "#ff9f1c" }
                    : { background: "transparent", borderColor: "rgba(255,255,255,0.15)" }
                }
              />
              <span
                className="text-[11px] font-black uppercase tracking-tight truncate"
                style={{ color: activePlayer === idx ? "#ff9f1c" : "rgba(255,255,255,0.65)" }}
              >
                {player.label}
              </span>
            </button>
          ))}
        </div>

        {/* ── DOWNLOAD ── */}
        {data.downloads?.length > 0 && (
          <>
            <div className="h-px bg-white/[0.04] mb-5" />
            <div className="flex items-center gap-2 mb-3">
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: "#ff9f1c" }} />
              <span className="text-[9px] font-black uppercase tracking-[.18em]" style={{ color: "#ff9f1c" }}>Download</span>
            </div>
            <div className="flex flex-col gap-3 mb-5">
              {data.downloads.map((dl, idx) => (
                <div key={idx}>
                  {/* quality label */}
                  <span className="text-[10px] font-black text-white/55 uppercase tracking-widest mb-1.5 block">
                    {dl.quality}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(dl.links ?? []).map((link, j) => (
                      <a key={j} href={link.url ?? "#"} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-white/8 active:scale-95 group"
                        style={{ background: "var(--surface-1)" }}
                      >
                        <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} style={{ color: "#ff9f1c" }}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        <span className="text-[11px] font-black uppercase tracking-tight text-white/65 transition-colors duration-200 group-hover:text-white truncate">
                          {link.label ?? "Download"}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── THUMBNAIL ── */}
        <div className="h-px bg-white/[0.04] mb-5" />
        <div className="relative rounded-xl overflow-hidden border border-white/[0.08]" style={{ aspectRatio: "16/9" }}>
          {data.thumbnail && (
            <img referrerPolicy="no-referrer" src={data.thumbnail} alt={cleanTitle}
              className="absolute inset-0 w-full h-full object-cover opacity-25" />
          )}
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-4 text-center">
            <span className="text-[9.5px] font-black uppercase tracking-[.18em] text-white/55">Thumbnail</span>
            <span className="text-[12px] font-black uppercase tracking-tight text-white leading-snug">{cleanTitle}</span>
          </div>
        </div>

        {/* ── KOMENTAR EPISODE DONGHUA ── */}
        {episodeSlug && (
          <div className="mt-6">
            <AnimeComments contextType="donghua" slug={episodeSlug} title={cleanTitle} />
          </div>
        )}

      </div>
    </div>
  );
}
