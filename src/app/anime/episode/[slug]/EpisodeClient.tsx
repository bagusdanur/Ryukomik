"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AnimePlayer from "@/components/anime/AnimePlayer";
import WatchHistoryTracker from "@/components/anime/WatchHistoryTracker";
import AnimeComments from "@/components/anime/AnimeComments";
import NobarButton from "@/components/anime/NobarButton";
import { isCleanPlayer, playerBaseName, playerDisplayName, playerQuality } from "@/lib/anime/playerName";

type AnimePlayerType = {
  name?: string;
  iframe?: string;
  streamUrl?: string;
  quality?: string;
  provider?: string;
};

type AnimeDownload = {
  name?: string;
  url?: string;
};

type AnimeEpisode = {
  title?: string;
  date?: {
    formatted?: string;
    raw?: string;
  };
  prev?: string;
  next?: string;
  allEpisode?: string;
  players?: AnimePlayerType[];
  downloads?: AnimeDownload[];
  thumbnail?: string;
};

type EpisodeClientProps = {
  data: AnimeEpisode | null;
  slug: string;
  thumbnail?: string | null;
  seriesSlug?: string | null;
  seriesTitle?: string | null;
};

const PREF_RES_KEY = "rk_anime_pref_res";

function parseResolutionValue(q: string): number {
  const m = q.match(/(\d{3,4})p/i);
  return m ? Number.parseInt(m[1], 10) : 0;
}

function normalizeResolutionKey(player: AnimePlayerType): string {
  const raw = player.quality || playerQuality(player);
  const m = String(raw || "").match(/(\d{3,4})\s*p/i);
  return m ? `${m[1]}p` : "AUTO";
}

export default function EpisodeClient({ data, slug, thumbnail, seriesSlug, seriesTitle }: EpisodeClientProps) {
  const cleanTitle = data?.title?.replace(" Sub Indo", "") || "";

  // Normalisasi semua server: pisahkan resolusi (1080p, 720p, 480p, 360p, AUTO),
  // urutkan server "Ryu-lokal" (tanpa iklan) di paling depan tiap resolusi.
  const activePlayers = useMemo(() => {
    const list = data?.players?.filter((p) => p.iframe) || [];
    const seen = new Set<string>();
    const deduped = list.filter((p) => {
      const key = `${normalizeResolutionKey(p)}|${p.iframe}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return deduped
      .map((p, order) => ({
        p,
        order,
        clean: isCleanPlayer(p),
        resKey: normalizeResolutionKey(p),
        resNum: parseResolutionValue(normalizeResolutionKey(p)),
      }))
      .sort(
        (a, b) =>
          b.resNum - a.resNum ||
          Number(b.clean) - Number(a.clean) ||
          a.order - b.order,
      )
      .map(({ p, clean, resKey, resNum }) => {
        const quality = resKey === "AUTO" ? "" : resKey.toUpperCase();
        const label = clean ? "Ryu-lokal" : playerBaseName(p);
        const providerHint = clean ? (p.provider || (p.name || "").replace(/\d{3,4}\s*p/i, "").trim()) : "";
        return {
          p,
          clean,
          resKey,
          resNum,
          quality,
          label,
          providerHint,
          display: playerDisplayName(p),
        };
      });
  }, [data]);

  // Kelompokkan resolusi yang tersedia (urut dari tertinggi: 1080p → 720p → 480p → 360p → AUTO)
  const resolutionGroups = useMemo(() => {
    const map = new Map<string, { key: string; num: number; hasClean: boolean; indices: number[] }>();
    activePlayers.forEach((item, idx) => {
      const existing = map.get(item.resKey);
      if (existing) {
        existing.indices.push(idx);
        if (item.clean) existing.hasClean = true;
      } else {
        map.set(item.resKey, {
          key: item.resKey,
          num: item.resNum,
          hasClean: item.clean,
          indices: [idx],
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.num - a.num);
  }, [activePlayers]);

  const [activePlayer, setActivePlayer] = useState(0);

  // Pilih otomatis resolusi favorit user (default: resolusi tertinggi yg punya Ryu-lokal, mis. 720p/1080p)
  useEffect(() => {
    if (activePlayers.length === 0) return;
    let pref = "";
    try {
      pref = localStorage.getItem(PREF_RES_KEY) || "";
    } catch {
      /* ignore */
    }

    if (pref) {
      const matchGroup = resolutionGroups.find((g) => g.key.toLowerCase() === pref.toLowerCase());
      if (matchGroup && matchGroup.indices.length > 0) {
        setActivePlayer(matchGroup.indices[0]);
        return;
      }
    }

    // Default: pilih resolusi tertinggi yang punya server bersih (Ryu-lokal), atau server #0
    const bestCleanGroup = resolutionGroups.find((g) => g.hasClean);
    if (bestCleanGroup && bestCleanGroup.indices.length > 0) {
      setActivePlayer(bestCleanGroup.indices[0]);
    } else {
      setActivePlayer(0);
    }
  }, [slug, activePlayers.length, resolutionGroups]);

  const currentItem = activePlayers[activePlayer] || activePlayers[0];
  const currentResKey = currentItem?.resKey || resolutionGroups[0]?.key || "AUTO";
  const serversInCurrentRes = useMemo(() => {
    const group = resolutionGroups.find((g) => g.key === currentResKey);
    return group ? group.indices : activePlayers.map((_, idx) => idx);
  }, [resolutionGroups, currentResKey, activePlayers]);

  const selectResolution = (resKey: string) => {
    const group = resolutionGroups.find((g) => g.key === resKey);
    if (!group || group.indices.length === 0) return;
    setActivePlayer(group.indices[0]);
    try {
      localStorage.setItem(PREF_RES_KEY, resKey);
    } catch {
      /* ignore */
    }
  };

  if (!data) return <div>Error</div>;

  return (
    <div className="rk-page text-white pb-28">
      <WatchHistoryTracker
        type="anime"
        seriesSlug={seriesSlug}
        title={seriesTitle || cleanTitle.replace(/\s*(?:episode|ep)\s*[\d.]+.*$/i, "").trim() || cleanTitle}
        thumbnail={thumbnail}
        episodeSlug={slug}
        episodeLabel={cleanTitle.match(/(?:episode|ep)\s*([\d.]+)/i)?.[1] ? `EP ${cleanTitle.match(/(?:episode|ep)\s*([\d.]+)/i)?.[1]}` : null}
      />

      {/* ── PLAYER ── */}
      <div className="w-full bg-black relative">
        <AnimePlayer
          key={currentItem?.p.iframe || "none"}
          src={currentItem?.p.iframe}
        />
      </div>

      <div className="max-w-2xl mx-auto px-4">

        {/* ── TITLE ── */}
        <div className="mt-5 mb-4">
          <h1 className="text-[14px] font-black text-white uppercase tracking-tight leading-snug">{cleanTitle}</h1>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            <span className="text-[11px] font-semibold text-white/55">
              {data.date?.formatted || data.date?.raw || ""}
            </span>
            <div className="w-1 h-1 rounded-full bg-white/20" />
            <span className="text-[9.5px] font-black text-[var(--accent-2)] bg-[var(--accent)]/12 border border-[var(--accent)]/30 rounded-md px-1.5 py-0.5 uppercase tracking-wider">
              Sub Indo
            </span>
            {currentItem?.quality && (
              <span className="text-[9.5px] font-black text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 rounded-md px-1.5 py-0.5 uppercase tracking-wider">
                {currentItem.clean ? "⚡ " : ""}{currentItem.quality}
              </span>
            )}
          </div>
        </div>

        {/* ── NAV ── */}
        <div className="grid grid-cols-3 gap-2 mb-5">
          {data.prev ? (
            <Link prefetch={false} href={`/anime/episode/${data.prev}`}
              className="rk-btn-ghost flex items-center justify-center gap-1.5 rounded-lg py-2.5 active:scale-95">
              <svg className="w-3.5 h-3.5 text-white/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
              <span className="text-[11px] font-black uppercase tracking-wider text-white/75">Prev</span>
            </Link>
          ) : (
            <div className="flex items-center justify-center py-2.5 bg-[var(--surface-1)]/40 border border-white/5 rounded-lg opacity-35 cursor-not-allowed">
              <span className="text-[11px] font-black uppercase tracking-wider text-white/45">Prev</span>
            </div>
          )}

          <Link prefetch={false} href={`/anime/detail/${data.allEpisode}`}
            className="flex items-center justify-center gap-1.5 py-2.5 bg-[var(--accent)]/12 hover:bg-[var(--accent)]/20 border border-[var(--accent)]/30 rounded-lg active:scale-95 transition-colors duration-200">
            <svg className="w-3.5 h-3.5 text-[var(--accent-2)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" /></svg>
            <span className="text-[11px] font-black uppercase tracking-wider text-[var(--accent-2)]">Semua</span>
          </Link>

          {data.next ? (
            <Link prefetch={false} href={`/anime/episode/${data.next}`}
              className="rk-btn-primary flex items-center justify-center gap-1.5 py-2.5 rounded-lg active:scale-95">
              <span className="text-[11px] font-black uppercase tracking-wider text-white">Next</span>
              <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
            </Link>
          ) : (
            <div className="flex items-center justify-center py-2.5 bg-[var(--surface-1)]/40 border border-white/5 rounded-lg opacity-35 cursor-not-allowed">
              <span className="text-[11px] font-black uppercase tracking-wider text-white/45">Next</span>
            </div>
          )}
        </div>

        {/* ── NOBAR ── */}
        <div className="mb-5">
          <NobarButton
            slug={slug}
            title={cleanTitle}
            animeSlug={data.allEpisode}
            animeTitle={cleanTitle}
            thumbnail={thumbnail || undefined}
            playerLabel={currentItem?.display}
            playerUrl={currentItem?.p.iframe}
          />
        </div>

        <div className="h-px bg-white/[0.04] mb-5" />

        {/* ── PILIH RESOLUSI LENGKAP (1080p / 720p / 480p / 360p) ── */}
        {resolutionGroups.length > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-2)]" />
                <span className="text-[9.5px] font-black text-[var(--accent-2)] uppercase tracking-[.18em]">
                  Pilih Resolusi
                </span>
              </div>
              <span className="text-[10px] font-semibold text-white/45">
                {resolutionGroups.length} kualitas · {activePlayers.length} server
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {resolutionGroups.map((group) => {
                const isSelected = group.key === currentResKey;
                const isHd = group.num >= 720;
                return (
                  <button
                    key={group.key}
                    type="button"
                    onClick={() => selectResolution(group.key)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-black uppercase tracking-wide transition active:scale-95 ${
                      isSelected
                        ? "border-[var(--accent)] bg-[var(--accent)]/20 text-white shadow-[0_0_16px_rgba(var(--accent-rgb,225,29,72),0.22)]"
                        : "border-[var(--line-soft)] bg-[var(--surface-1)] text-white/65 hover:border-[var(--accent)]/40 hover:text-white"
                    }`}
                  >
                    <span>{group.key.toUpperCase()}</span>
                    {isHd && (
                      <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[8.5px] font-black text-emerald-300">
                        HD
                      </span>
                    )}
                    {group.hasClean && (
                      <span title="Tersedia server Ryu-lokal tanpa iklan" className="text-[10px] text-amber-300">
                        ⚡
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-white/40 tabular-nums">
                      ({group.indices.length})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── SERVER DI RESOLUSI TERPILIH ── */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-white/40" />
            <span className="text-[9px] font-black text-white/60 uppercase tracking-[.18em]">
              Server {currentResKey.toUpperCase()}
            </span>
          </div>
          <span className="text-[10px] text-white/40">⚡ = tanpa iklan (Ryu-lokal)</span>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-5">
          {serversInCurrentRes.map((idx, localOrder) => {
            const item = activePlayers[idx];
            if (!item) return null;
            const isClean = item.clean;
            const isActive = activePlayer === idx;
            const displayServerName =
              item.clean && item.providerHint
                ? `Ryu-lokal · ${item.providerHint}`
                : item.clean
                  ? `Ryu-lokal #${localOrder + 1}`
                  : item.label;

            return (
              <button
                key={idx}
                type="button"
                onClick={() => setActivePlayer(idx)}
                className={`flex items-center gap-2 px-2.5 py-2.5 rounded-xl border text-left active:scale-95 transition-colors duration-200 ${
                  isActive
                    ? "bg-[var(--accent)]/15 border-[var(--accent)]/55"
                    : "bg-[var(--surface-1)] border-[var(--line-soft)] hover:border-[var(--accent)]/30 hover:bg-[var(--accent)]/5"
                }`}
              >
                <div
                  className={`w-2 h-2 rounded-full flex-shrink-0 border ${
                    isActive ? "bg-[var(--accent-2)] border-[var(--accent-2)]" : "bg-transparent border-white/20"
                  }`}
                />
                <span
                  className={`min-w-0 flex-1 text-[11px] font-black uppercase tracking-tight truncate ${
                    isActive ? "text-white" : "text-white/65"
                  }`}
                >
                  {displayServerName}
                </span>
                {item.quality && (
                  <span
                    className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-black tracking-wider ${
                      isClean
                        ? "text-[var(--accent-2)] bg-[var(--accent)]/15 border-[var(--accent)]/35"
                        : "text-white/50 bg-white/[0.06] border-white/10"
                    }`}
                    title={isClean ? "Diputar tanpa iklan (ryu-lokal)" : "Kualitas server"}
                  >
                    {isClean && "⚡"}{item.quality}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ── DOWNLOAD ── */}
        {data.downloads && data.downloads.length > 0 && (
          <>
            <div className="h-px bg-white/[0.04] mb-5" />
            <div className="flex items-center gap-2 mb-3">
              <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-2)]" />
              <span className="text-[9px] font-black text-[var(--accent-2)] uppercase tracking-[.18em]">Download</span>
            </div>
            <div className="grid grid-cols-2 gap-2 mb-5">
              {data.downloads.map((dl, idx) => (
                <a key={idx} href={dl.url ?? "#"} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-2 px-3 py-2.5 bg-[var(--surface-1)] hover:bg-[var(--accent)]/10 border border-[var(--line-soft)] hover:border-[var(--accent)]/35 rounded-xl active:scale-95 group transition-colors duration-200">
                  <svg className="w-3.5 h-3.5 text-[var(--accent-2)] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  <span className="text-[11px] font-black uppercase tracking-tight text-white/55 group-hover:text-white truncate transition-colors duration-200">{dl.name ?? "Download"}</span>
                </a>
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

        {/* ── KOMENTAR ANIME ── */}
        <AnimeComments slug={slug} />

      </div>
    </div>
  );
}
