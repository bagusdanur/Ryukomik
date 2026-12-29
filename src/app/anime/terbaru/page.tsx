import type { Metadata } from "next";
import Link from "next/link";
import NobarCard from "@/components/anime/NobarCard";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "Anime Terbaru Sub Indo",

  description:
    "Nonton dan lihat update anime terbaru sub indo lengkap dengan episode terbaru kualitas HD di Ryukomik.",

  keywords: [
    "anime terbaru",
    "anime sub indo",
    "anime ongoing",
    "nonton anime",
    "anime indo",
    "ryukomik anime",
  ],

  alternates: {
    canonical: "https://ryukomik.com/anime/terbaru",
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  openGraph: {
    title: "Anime Terbaru Sub Indo",

    description:
      "Update anime terbaru sub indo dan ongoing setiap hari di Ryukomik.",

    url: "https://ryukomik.com/anime/terbaru",

    siteName: "Ryukomik",

    locale: "id_ID",

    type: "website",

    images: [
      {
        url: "https://ryukomik.com/og-anime.jpg",
        width: 1200,
        height: 630,
        alt: "Anime Terbaru Ryukomik",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",

    title: "Anime Terbaru Sub Indo",

    description:
      "Nonton dan update anime terbaru sub indo kualitas HD di Ryukomik.",

    images: ["https://ryukomik.com/og-anime.jpg"],
  },
};

type AnimeUpdateItem = {
  slug?: string;
  thumbnail?: string;
  title?: string;
  latestEpisode?: string | number | null;
};

type AnimeUpdateResponse = {
  data?: AnimeUpdateItem[];
  total?: number;
};

async function getData(): Promise<AnimeUpdateResponse> {
  try {
    const res = await fetch(
      "https://apiv2.ryukomik.com/animeid/terbaru",
      {
        next: { revalidate: 120 },
      }
    );

    if (!res.ok) return { data: [], total: 0 };

    return (await res.json()) as AnimeUpdateResponse;
  } catch (error) {
    return { data: [], total: 0 };
  }
}

export default async function TerbaruPage() {
  const result = await getData();

  const animeList = result.data ?? [];

  return (
    <div className="rk-page relative pb-28 text-white">
      <div className="relative z-10 mx-auto w-full max-w-[1180px]">
        {/* SEO H1 */}
        <h1 className="sr-only">Anime Terbaru Sub Indo</h1>

        {/* HERO */}
        <div className="relative overflow-hidden px-4 pt-6 md:px-6 md:pt-8">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />
            <span className="text-[10px] font-semibold uppercase tracking-[.18em] text-[var(--accent-2)]">
              Update Terbaru
            </span>
          </div>

          <h2 className="mb-1 text-[28px] font-black leading-none tracking-tight sm:text-[34px]">
            Episode <span className="text-[var(--accent-2)]">Terbaru</span>
          </h2>

          <p className="mb-5 text-xs font-light text-white/45">
            Anime Jepang sub indo · update harian kualitas HD
          </p>
        </div>

        {/* ── NOBAR AKTIF (di atas list anime) ── */}
        <NobarCard />

        {/* SECTION */}
        <div className="mb-3.5 flex items-center justify-between px-4 md:px-6">
          <span className="text-sm font-black tracking-widest sm:text-base">SEMUA UPDATE</span>
          <span className="text-xs text-white/40">{result.total ?? animeList.length} episode</span>
        </div>

        {/* GRID */}
        <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
          {animeList.map((anime, i) => (
            <Link
              prefetch={false}
              href={`/anime/detail/${anime.slug}`}
              key={anime.slug || i}
              className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-cyan-400/40"
            >
              <div className="relative overflow-hidden" style={{ aspectRatio: "2/3" }}>
                <img
                  src={anime.thumbnail}
                  alt={`${anime.title} Sub Indo`}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />

                {anime.latestEpisode !== null && anime.latestEpisode !== undefined && (
                  <div className="absolute left-1.5 top-1.5 sm:left-2 sm:top-2">
                    <div className="flex items-center gap-1 rounded-md bg-[#22d3ee] px-1.5 py-0.5 shadow-sm sm:px-2">
                      <span className="text-[8px] font-black leading-none tracking-wide text-black sm:text-[9px]">
                        EP {anime.latestEpisode}
                      </span>
                    </div>
                  </div>
                )}

                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/85 to-transparent px-2 pb-2 pt-9 sm:px-2.5 sm:pb-2.5 sm:pt-12">
                  <div className="mb-0.5 flex items-center gap-1">
                    <div className="h-1 w-1 rounded-full sm:h-1.5 sm:w-1.5" style={{ background: "var(--accent-2)" }} />
                    <span className="text-[7px] font-semibold uppercase tracking-widest text-white/50 sm:text-[8.5px]">
                      Terbaru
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
      </div>
    </div>
  );
}
