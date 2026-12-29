"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { getWatchEpisodeHref, useWatchHistoryStore } from "@/store/watchHistoryStore";
import { ADULT_PREF_EVENT, isAdultHidden } from "@/utils/adultFilter";
import AdultCoverGuard from "@/components/adult/AdultCoverGuard";

function timeAgo(timestamp: number) {
  const diff = Math.max(0, Date.now() - timestamp) / 1000;
  if (diff < 60) return "baru saja";
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} hari lalu`;
  return new Date(timestamp).toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
}

const LABEL: Record<string, string> = { anime: "Anime", donghua: "Donghua", hentai: "18+" };

/**
 * "Lanjut Tonton" — riwayat anime/donghua/dewasa dari localStorage, nol query server.
 * Kartunya sengaja memakai grid 3 kolom + rasio 2:3 yang sama dengan kartu
 * Anime/Donghua di halaman /tonton supaya ukurannya konsisten.
 */
export default function ContinueWatching() {
  const history = useWatchHistoryStore((state) => state.history);
  const remove = useWatchHistoryStore((state) => state.removeWatchHistory);
  const [mounted, setMounted] = useState(false);
  const [adultHidden, setAdultHidden] = useState(true);

  useEffect(() => {
    setMounted(true);
    setAdultHidden(isAdultHidden());
    const onPref = () => setAdultHidden(isAdultHidden());
    window.addEventListener(ADULT_PREF_EVENT, onPref);
    return () => window.removeEventListener(ADULT_PREF_EVENT, onPref);
  }, []);

  const visible = adultHidden ? history.filter((item) => item.type !== "hentai") : history;
  if (!mounted || visible.length === 0) return null;

  const items = visible.slice(0, 12);

  return (
    <section className="mt-7 scroll-mt-28 md:mt-9">
      <div className="mb-3 flex items-end justify-between gap-3 px-4 md:px-6">
        <div>
          <h2 className="rk-section-title text-[15px] font-bold sm:text-base">
            Lanjut Tonton
          </h2>
          <p className="mt-0.5 text-[11px] text-white/45">Riwayat tonton perangkat ini</p>
        </div>
        <Link
          prefetch={false}
          href="/riwayat-tonton"
          className="text-xs font-semibold text-white/60 transition hover:text-white"
        >
          Lihat semua →
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
        {items.map((item) => (
          <Link
            prefetch={false}
            key={item.key}
            href={getWatchEpisodeHref(item.type, item.episodeSlug)}
            className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-white/25"
          >
            <div className="relative overflow-hidden" style={{ aspectRatio: "2/3" }}>
              <AdultCoverGuard adult={item.type === "hentai"} revealKey="watch-hentai">
                {item.thumbnail ? (
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-white/5 text-white/20">
                    <span className="text-[10px] font-black uppercase tracking-widest">No Image</span>
                  </div>
                )}
              </AdultCoverGuard>

              <span
                className={`rk-cover-badge absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold leading-none sm:left-2 sm:top-2 sm:text-[10px] ${
                  item.type === "hentai" ? "text-rose-400" : "text-white"
                }`}
              >
                {LABEL[item.type] || "Anime"}
              </span>

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-2 pb-2 pt-8 sm:px-2.5 sm:pb-2.5">
                <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-white sm:text-xs">
                  {item.title}
                </p>
                <p className="mt-0.5 truncate text-[9.5px] text-white/55">
                  {item.episodeLabel ? `${item.episodeLabel} · ` : ""}
                  {timeAgo(item.updatedAt)}
                </p>
              </div>

              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  remove(item.key);
                }}
                className="absolute right-1.5 top-1.5 rounded-md border border-white/10 bg-black/65 p-1 text-white/60 opacity-0 transition-colors hover:text-rose-300 group-hover:opacity-100 sm:right-2 sm:top-2"
                aria-label={`Hapus riwayat ${item.title}`}
              >
                <Trash2 size={11} />
              </button>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
