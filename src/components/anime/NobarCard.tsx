"use client";

/**
 * NobarCard — ruang nobar aktif, ditampilkan sebagai slide ke samping.
 *
 * Dipakai di dua tempat:
 *  - Halaman utama anime (`<NobarCard />`): semua ruang aktif dari anime mana
 *    pun, plus tombol "Lihat semua" menuju /anime/nobar.
 *  - Halaman detail anime (`<NobarCard animeSlug="..." />`): hanya ruang anime
 *    itu, tanpa tombol "Lihat semua".
 *
 * Poster anime asli berbentuk portrait (2:3), jadi ditampilkan utuh dalam
 * bingkai portrait — bukan dipaksa 16:9 yang membuatnya terpotong. Gambar
 * dialihkan lewat /api/anime/thumb supaya tetap tampil walau situs sumber
 * diblokir di jaringan pengguna.
 *
 * Refresh: polling 10 detik, DAN langsung menyegarkan begitu tab kembali aktif
 * (visibilitychange) — jadi ruang baru muncul tanpa perlu reload manual.
 */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Radio, ArrowRight, Users } from "lucide-react";
import { socialRead } from "@/lib/social/client";
import { thumbUrl } from "@/lib/anime/thumb";
import { parseNobarSlug } from "@/lib/social/nobarShared";

type Room = {
  id: string;
  episodeSlug: string;
  episodeTitle: string | null;
  animeSlug: string | null;
  animeTitle: string | null;
  thumbnail: string | null;
  hostName: string;
  playerLabel: string | null;
  isPlaying: boolean;
};

const stripSuffix = (s?: string | null) => s?.replace(/\s*Sub(?:title)?\s*Indo\s*$/i, "").trim() || "";

/** `animeSlug` = daftar ruang anime itu (halaman detail).
 *  Tanpa prop = semua ruang aktif (halaman utama anime). */
export default function NobarCard({
  animeSlug,
  className = "mb-6",
  noPadding = false,
}: {
  animeSlug?: string;
  className?: string;
  noPadding?: boolean;
}) {
  const router = useRouter();
  const [rooms, setRooms] = useState<{ room: Room; memberCount: number }[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    const endpoint = animeSlug
      ? `/api/social/nobar?anime=${encodeURIComponent(animeSlug)}`
      : "/api/social/nobar?all=1";

    const load = () =>
      socialRead<{ rooms: { room: Room; memberCount: number }[] }>(endpoint)
        .then((data) => {
          if (alive) setRooms(data.rooms || []);
        })
        .catch(() => {})
        .finally(() => alive && setReady(true));

    const start = () => {
      if (timer) return;
      void load();
      timer = setInterval(() => void load(), 10_000);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    // Begitu tab kembali aktif, tarik data terbaru SEKARANG (bukan menunggu
    // interval berikutnya) supaya ruang baru langsung kelihatan tanpa refresh.
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        stop();
        start();
      } else {
        stop();
      }
    };

    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      alive = false;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [animeSlug]);

  // Tidak ada ruang aktif: jangan tampilkan apa-apa.
  if (!ready || !rooms.length) return null;

  const showAll = !animeSlug;

  const padX = noPadding ? "" : "px-4 md:px-6";

  return (
    <div className={className}>
      {/* Header */}
      <div className={`mb-2.5 flex items-center justify-between ${padX}`}>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2 w-2 rounded-full bg-rose-500" />
          <span className="text-[10px] font-black uppercase tracking-[.18em] text-rose-200 sm:text-xs">Sedang nobar</span>
          <span className="rounded-full bg-white/5 px-1.5 py-0.5 text-[9px] font-bold text-white/45 sm:text-[10px]">
            {rooms.length}
          </span>
        </div>
        {showAll && (
          <Link
            href="/anime/nobar"
            className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-rose-200/80 transition hover:text-rose-100 active:opacity-60 sm:text-[11px]"
          >
            Lihat semua <ArrowRight size={12} />
          </Link>
        )}
      </div>

      {/* Slide ke samping — 3 kolom di mobile, lebar poster tetap yang rapi di tablet/desktop */}
      <div className={`flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 sm:gap-3.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${padX}`}>
        {rooms.map(({ room, memberCount }) => {
          const poster = thumbUrl(room.thumbnail);
          const isDonghua = parseNobarSlug(room.episodeSlug).mediaType === "donghua";
          return (
            <button
              key={room.id}
              onClick={() => router.push(`/anime/nobar/${room.id}`)}
              className={`group shrink-0 snap-start overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.03] text-left transition hover:border-rose-400/40 active:scale-[0.97] ${
                noPadding
                  ? "w-[116px] sm:w-[136px]"
                  : "w-[calc((100%-1.25rem)/3)] sm:w-[164px] md:w-[180px]"
              }`}
            >
              {/* Poster portrait 2:3 */}
              <span className="relative block aspect-[2/3] w-full overflow-hidden bg-white/[0.06]">
                {poster ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={poster}
                    alt={stripSuffix(room.animeTitle) || (isDonghua ? "Donghua" : "Anime")}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <span className="grid h-full w-full place-items-center text-white/20">
                    <Radio size={22} />
                  </span>
                )}
                <span className="absolute inset-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/25 to-transparent" />
                {/* LIVE */}
                <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-md bg-rose-500 px-1.5 py-0.5 sm:left-2 sm:top-2">
                  <span className="h-1 w-1 animate-pulse rounded-full bg-white" />
                  <span className="text-[8px] font-black leading-none tracking-wide text-white sm:text-[9px]">LIVE</span>
                </span>
                {/* Penonton */}
                <span className="absolute right-1.5 top-1.5 flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[8px] font-bold leading-none text-white/90 backdrop-blur sm:right-2 sm:top-2 sm:text-[9px]">
                  <Users size={9} />
                  {memberCount}
                </span>
                {/* Judul di gradient bawah */}
                <span className="absolute inset-x-0 bottom-0 px-2 pb-2 pt-8 sm:px-2.5 sm:pb-2.5">
                  <span className="mb-1 flex items-center gap-1">
                    <span
                      className={`h-1 w-1 rounded-full ${
                        isDonghua ? "bg-amber-400" : room.isPlaying ? "bg-rose-400" : "bg-white/40"
                      }`}
                    />
                    <span
                      className={`text-[7px] font-black uppercase tracking-widest sm:text-[8.5px] ${
                        isDonghua ? "text-amber-300" : "text-white/55"
                      }`}
                    >
                      {isDonghua ? "Donghua" : room.isPlaying ? "Diputar" : "Nobar"}
                    </span>
                  </span>
                  <span className="block line-clamp-2 text-[10px] font-bold leading-snug text-white sm:text-xs">
                    {stripSuffix(room.animeTitle) || stripSuffix(room.episodeTitle) || "Nobar"}
                  </span>
                </span>
              </span>
            </button>
          );
        })}

        {/* Kartu "lihat semua" di ujung slide */}
        {showAll && (
          <Link
            href="/anime/nobar"
            className="grid w-[calc((100%-1.25rem)/3)] shrink-0 snap-start place-items-center rounded-xl border border-dashed border-white/15 bg-white/[0.02] text-white/45 transition hover:border-white/30 hover:text-white/80 active:scale-[0.97] sm:w-[164px] md:w-[180px]"
          >
            <span className="flex flex-col items-center gap-1.5 px-2 text-center">
              <ArrowRight size={18} />
              <span className="text-[9px] font-black uppercase leading-tight tracking-wider sm:text-[10px]">Lihat semua</span>
            </span>
          </Link>
        )}
      </div>
    </div>
  );
}
