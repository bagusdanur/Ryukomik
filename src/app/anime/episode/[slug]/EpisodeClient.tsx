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

      {/* ── PLAYER THEATER STAGE ── */}
      <div className="w-full border-b border-white/[0.06] bg-black">
        <div className="mx-auto w-full max-w-[1040px] md:px-6 md:py-4">
          <div className="relative overflow-hidden bg-black md:rounded-2xl md:border md:border-white/[0.08] md:shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
            <AnimePlayer
              key={currentItem?.p.iframe || "none"}
              src={currentItem?.p.iframe}
            />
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
                <span className="text-xs font-semibold text-white/55">
                  {data.date?.formatted || data.date?.raw || ""}
                </span>
                <div className="h-1 w-1 rounded-full bg-white/20" />
                <span className="rounded-md border border-cyan-400/30 bg-cyan-400/12 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[var(--accent-2)]">
                  Sub Indo
                </span>
                {currentItem?.quality && (
                  <span className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-300">
                    {currentItem.clean ? "⚡ " : ""}
                    {currentItem.quality}
                  </span>
                )}
              </div>
            </div>

            {/* ── NAV ── */}
            <div className="mb-4 grid grid-cols-3 gap-2">
              {data.prev ? (
                <Link
                  prefetch={false}
                  href={`/anime/episode/${data.prev}`}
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
                href={`/anime/detail/${data.allEpisode}`}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-400/12 py-2.5 transition-colors duration-200 hover:bg-cyan-400/20 active:scale-95"
              >
                <svg className="h-3.5 w-3.5 text-[var(--accent-2)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                <span className="text-[11px] font-black uppercase tracking-wider text-[var(--accent-2)]">Semua</span>
              </Link>

              {data.next ? (
                <Link
                  prefetch={false}
                  href={`/anime/episode/${data.next}`}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-cyan-400 py-2.5 text-black transition hover:brightness-110 active:scale-95"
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

            {/* ── RESOLUSI & SERVER PANEL ── */}
            <div className="mb-6 rounded-xl border border-white/[0.07] bg-[var(--surface-1)]/70 p-4 md:p-5">
              {/* PILIH RESOLUSI LENGKAP */}
              {resolutionGroups.length > 0 && (
                <div className="mb-4">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />
                      <span className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--accent-2)]">
                        Pilih Resolusi
                      </span>
                    </div>
                    <span className="text-[10.5px] font-semibold text-white/45">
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
                              ? "border-cyan-400/70 bg-cyan-400/18 text-white shadow-[0_0_16px_rgba(34,211,238,0.18)]"
                              : "border-[var(--line-soft)] bg-[var(--surface-0)] text-white/65 hover:border-cyan-400/40 hover:text-white"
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
                          <span className="text-[10px] font-bold tabular-nums text-white/40">
                            ({group.indices.length})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SERVER DI RESOLUSI TERPILIH */}
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-1.5 rounded-full bg-white/40" />
                  <span className="text-[10px] font-black uppercase tracking-[.18em] text-white/65">
                    Server {currentResKey.toUpperCase()}
                  </span>
                </div>
                <span className="text-[10px] text-white/40">⚡ = tanpa iklan (Ryu-lokal)</span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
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
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors duration-200 active:scale-95 ${
                        isActive
                          ? "border-cyan-400/60 bg-cyan-400/15"
                          : "border-[var(--line-soft)] bg-[var(--surface-0)] hover:border-cyan-400/35 hover:bg-cyan-400/5"
                      }`}
                    >
                      <div
                        className={`h-2 w-2 flex-shrink-0 rounded-full border ${
                          isActive ? "border-[var(--accent-2)] bg-[var(--accent-2)]" : "border-white/25 bg-transparent"
                        }`}
                      />
                      <span
                        className={`min-w-0 flex-1 truncate text-[11px] font-black uppercase tracking-tight ${
                          isActive ? "text-white" : "text-white/70"
                        }`}
                      >
                        {displayServerName}
                      </span>
                      {item.quality && (
                        <span
                          className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-black tracking-wider ${
                            isClean
                              ? "border-cyan-400/35 bg-cyan-400/15 text-[var(--accent-2)]"
                              : "border-white/10 bg-white/[0.06] text-white/50"
                          }`}
                          title={isClean ? "Diputar tanpa iklan (ryu-lokal)" : "Kualitas server"}
                        >
                          {isClean && "⚡"}
                          {item.quality}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── KOMENTAR ANIME ── */}
            <AnimeComments slug={slug} />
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
                <span className="text-[9.5px] font-black uppercase tracking-[.18em] text-cyan-300/80">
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
                  <div className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />
                  <span className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--accent-2)]">
                    Download Episode
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {data.downloads.map((dl, idx) => (
                    <a
                      key={idx}
                      href={dl.url ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5 transition-colors duration-200 hover:border-cyan-400/40 hover:bg-cyan-400/10 active:scale-95"
                    >
                      <svg className="h-3.5 w-3.5 flex-shrink-0 text-[var(--accent-2)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      <span className="truncate text-[11px] font-black uppercase tracking-tight text-white/65 transition-colors duration-200 group-hover:text-white">
                        {dl.name ?? "Download"}
                      </span>
                    </a>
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
