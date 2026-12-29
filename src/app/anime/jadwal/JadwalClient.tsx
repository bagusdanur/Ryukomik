"use client";

import Link from "next/link";
import { useState, useEffect } from "react";

const HARI = ["senin", "selasa", "rabu", "kamis", "jumat", "sabtu", "minggu"] as const;
type Hari = (typeof HARI)[number];

const HARI_SHORT = {
  senin: "Sen", selasa: "Sel", rabu: "Rab",
  kamis: "Kam", jumat: "Jum", sabtu: "Sab", minggu: "Min",
} satisfies Record<Hari, string>;

type JadwalAnime = {
  slug?: string;
  thumbnail?: string;
  title?: string;
  status?: string;
  rating?: string;
  episodes?: string | number;
  type?: string;
  releaseTime?: string;
};

type JadwalData = Partial<Record<Hari, JadwalAnime[]>>;

type JadwalResponse = {
  success?: boolean;
  data?: JadwalData;
};

function getTodayHari(): Hari {
  const days = ["minggu", "senin", "selasa", "rabu", "kamis", "jumat", "sabtu"];
  return days[new Date().getDay()] as Hari;
}

export default function JadwalPage({ initialData = null }: { initialData?: JadwalData | null }) {
  const [data, setData] = useState<JadwalData | null>(initialData);
  const [activeHari, setActiveHari] = useState<Hari>(getTodayHari());

  useEffect(() => {
    // Data awal sudah dirender server; fetch hanya bila server tidak memberi data.
    if (initialData) return;
    fetch("https://apiv2.ryukomik.com/animeid/jadwal")
      .then((r) => r.json())
      .then((res: JadwalResponse) => { if (res.success) setData(res.data ?? {}); });
  }, [initialData]);

  const animeList = data?.[activeHari] ?? [];
  const isLoading = !data;

  return (
    <div className="rk-page pb-28 text-white">
      <div className="relative z-10 mx-auto w-full max-w-[1180px]">
        {/* ── HERO ── */}
        <div className="relative overflow-hidden px-4 pt-6 md:px-6 md:pt-8">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />
            <span className="text-[10px] font-semibold uppercase tracking-[.18em] text-[var(--accent-2)]">
              Jadwal Tayang
            </span>
          </div>
          <h1 className="mb-1 text-[28px] font-black leading-none tracking-tight sm:text-[34px]">
            Jadwal <span className="text-[var(--accent-2)]">Anime</span>
          </h1>
          <p className="mb-5 text-xs font-light text-white/45">Waktu tayang WIB · Sub indo</p>
        </div>

        {/* ── TAB HARI ── */}
        <div
          className="mb-5 flex gap-2 overflow-x-auto px-4 sm:grid sm:grid-cols-7 md:px-6"
          style={{ scrollbarWidth: "none" }}
        >
          {HARI.map((hari) => {
            const isActive = hari === activeHari;
            const isToday = hari === getTodayHari();
            return (
              <button
                key={hari}
                onClick={() => setActiveHari(hari)}
                className={`relative flex flex-shrink-0 flex-col items-center justify-center rounded-xl px-3.5 py-2.5 transition active:scale-95 ${
                  isActive
                    ? "border border-cyan-400/50 bg-cyan-400/20 text-white"
                    : "rk-card-soft text-white/55 hover:border-white/25 hover:text-white"
                }`}
              >
                {isToday && !isActive && (
                  <div className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />
                )}
                <span className="text-xs font-black capitalize tracking-wide sm:hidden">
                  {HARI_SHORT[hari]}
                </span>
                <span className="hidden text-xs font-black capitalize tracking-wide sm:inline">
                  {hari}
                </span>
                {data && (
                  <span className={`mt-0.5 text-[10px] font-semibold ${isActive ? "text-cyan-200" : "text-white/30"}`}>
                    {data[hari]?.length ?? 0} anime
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ── INFO HARI ── */}
        <div className="mb-3.5 flex items-center justify-between px-4 md:px-6">
          <span className="text-sm font-black capitalize tracking-widest sm:text-base">
            {activeHari}
          </span>
          <span className="text-xs text-white/40">
            {isLoading ? "..." : `${animeList.length} anime`}
          </span>
        </div>

        {/* ── LOADING SKELETON ── */}
        {isLoading && (
          <div className="grid grid-cols-1 gap-3 px-4 md:grid-cols-2 md:px-6 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="rk-card-soft flex items-center gap-3 rounded-xl p-3">
                <div className="h-20 w-14 flex-shrink-0 rounded-lg bg-white/5" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-3/4 rounded bg-white/5" />
                  <div className="h-2.5 w-1/2 rounded bg-white/5" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── LIST ANIME ── */}
        {!isLoading && (
          <div className="px-4 md:px-6">
            {animeList.length === 0 ? (
              <p className="rk-card-soft rounded-xl py-12 text-center text-sm text-white/35">
                Tidak ada jadwal hari ini
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                {animeList.map((anime, i) => {
                  const isDelayed = anime.status === "delayed";
                  return (
                    <Link
                      href={`/anime/detail/${anime.slug}`}
                      key={anime.slug || i}
                      className="rk-card-soft group flex items-center gap-3.5 rounded-xl p-3 transition duration-200 hover:border-cyan-400/40 hover:bg-white/[0.04]"
                    >
                      {/* thumbnail */}
                      <div className="relative h-20 w-14 flex-shrink-0 overflow-hidden rounded-lg border border-white/10">
                        <img
                          src={anime.thumbnail}
                          alt={anime.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                        {isDelayed && (
                          <div
                            className="absolute inset-0 flex items-center justify-center"
                            style={{ background: "rgba(0,0,0,0.65)" }}
                          >
                            <span className="text-[8px] font-black text-amber-400">LIBUR</span>
                          </div>
                        )}
                      </div>

                      {/* info */}
                      <div className="min-w-0 flex-1">
                        <p className="mb-1.5 line-clamp-2 text-xs font-bold leading-snug text-white/90 group-hover:text-white sm:text-[13px]">
                          {anime.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {anime.rating && anime.rating !== "-" && (
                            <span className="text-[10px] font-bold text-yellow-400">
                              ★ {anime.rating}
                            </span>
                          )}
                          <span className="text-[10px] font-semibold text-white/40">
                            EP {anime.episodes}
                          </span>
                          {anime.type && (
                            <span className="rounded bg-cyan-400/15 px-1.5 py-0.5 text-[9px] font-bold text-[var(--accent-2)]">
                              {anime.type}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* jam tayang / delay */}
                      <div className="flex-shrink-0 text-right">
                        {isDelayed ? (
                          <span className="block max-w-[78px] text-right text-[10px] font-semibold leading-tight text-amber-400">
                            {anime.releaseTime}
                          </span>
                        ) : (
                          <span className="text-xs font-black text-[var(--accent-2)] sm:text-sm">
                            {anime.releaseTime?.replace(" WIB", "")}
                          </span>
                        )}
                        {!isDelayed && (
                          <span className="block text-[9px] text-white/30">WIB</span>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
