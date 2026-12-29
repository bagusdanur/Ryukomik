import type { Metadata } from "next";
import Link from "next/link";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Anime Ongoing Sub Indo",
  description:
    "Daftar anime ongoing sub indo yang sedang tayang, lengkap dengan episode terbaru dan jadwal update di Ryukomik.",
  alternates: { canonical: "/anime/ongoing" },
  openGraph: {
    title: "Anime Ongoing Sub Indo",
    description: "Anime yang sedang tayang, update episode terbaru setiap hari.",
    type: "website",
  },
};


type OngoingAnime = {
  slug?: string;
  thumbnail?: string;
  title?: string;
  rarity?: number;
  isHot?: boolean;
  currentEpisode?: string | number;
  totalEpisode?: string | number;
};

type OngoingResult = {
  data: OngoingAnime[];
  total: number;
};

const EMPTY_RESULT = {
  data: [],
  total: 0,
} satisfies OngoingResult;

async function getData(): Promise<OngoingResult> {
  try {
    const res = await fetch("https://apiv2.ryukomik.com/animeid/ongoing", {
      next: { revalidate: 3600 },
    });

    if (!res.ok) return EMPTY_RESULT;

    return (await res.json()) as OngoingResult;
  } catch (error) {
    console.error("Failed to fetch anime ongoing:", error);
    return EMPTY_RESULT;
  }
}

export default async function OngoingPage() {
  const result = await getData();
  const animeList = Array.isArray(result.data) ? result.data : [];
  const total = result.total || animeList.length;

  return (
    <div className="rk-page relative pb-28 text-white">
      <div className="relative z-10 mx-auto w-full max-w-[1180px]">
        <div className="relative overflow-hidden px-4 pt-6 md:px-6 md:pt-8">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />
            <span className="text-[10px] font-semibold uppercase tracking-[.18em] text-[var(--accent-2)]">
              Sedang Tayang
            </span>
          </div>

          <h1 className="mb-1 text-[28px] font-black leading-none tracking-tight sm:text-[34px]">
            Anime <span className="text-[var(--accent-2)]">Ongoing</span>
          </h1>
          <p className="mb-5 text-xs font-light text-white/40">
            Update terbaru setiap minggu
          </p>
        </div>

        <div className="mb-3.5 flex items-center justify-between px-4 md:px-6">
          <span className="text-sm font-black tracking-widest sm:text-base">SEMUA SERIES</span>
          <span className="text-xs text-white/40">{total} tayang</span>
        </div>

        {animeList.length > 0 ? (
          <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
            {animeList.map((anime, i) => (
              <Link
                href={`/anime/detail/${anime.slug}`}
                key={anime.slug || i}
                prefetch={false}
                className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-cyan-400/40"
              >
                <div className="relative overflow-hidden" style={{ aspectRatio: "2/3" }}>
                  <img
                    src={anime.thumbnail}
                    alt={anime.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />

                  <div className="absolute left-1.5 right-1.5 top-1.5 flex items-start justify-between sm:left-2 sm:right-2 sm:top-2">
                    <div className="flex gap-0.5">
                      {[...Array(anime.rarity || 0)].map((_, j) => (
                        <div key={j} className="h-1 w-1 rounded-full bg-yellow-400 sm:h-1.5 sm:w-1.5" />
                      ))}
                    </div>
                    {anime.isHot && (
                      <div
                        className="rounded px-1.5 py-0.5 text-[7px] font-bold text-white sm:text-[8px]"
                        style={{ background: "#ff4444" }}
                      >
                        HOT
                      </div>
                    )}
                  </div>

                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/85 to-transparent px-2 pb-2 pt-9 sm:px-2.5 sm:pb-2.5 sm:pt-12">
                    <div className="mb-0.5 flex items-baseline gap-1">
                      <span className="text-[12px] font-black leading-none text-[var(--accent-2)] sm:text-[13px]">
                        EP {anime.currentEpisode}
                      </span>
                      <span className="text-[8px] text-white/35 sm:text-[9px]">
                        {anime.totalEpisode ? `/ ${anime.totalEpisode}` : "∞"}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-[10px] font-bold leading-snug text-white sm:text-xs">
                      {anime.title}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mx-4 rounded-xl border border-white/10 bg-white/[.04] px-4 py-8 text-center md:mx-6">
            <p className="text-sm font-semibold text-white/70">
              Data anime ongoing belum bisa dimuat.
            </p>
            <p className="mt-1 text-xs text-white/35">Coba refresh lagi nanti.</p>
          </div>
        )}
      </div>
    </div>
  );
}