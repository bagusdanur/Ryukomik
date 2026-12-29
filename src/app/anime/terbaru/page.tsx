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
        <div className="px-4 pt-5 md:px-6 md:pt-7">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                Anime Terbaru
              </h2>
              <p className="mt-0.5 text-xs text-white/55">
                Anime Jepang sub indo · update harian
              </p>
            </div>
            <span className="text-xs text-white/45">{result.total ?? animeList.length} judul</span>
          </div>
        </div>

        {/* ── NOBAR AKTIF (di atas list anime) ── */}
        <NobarCard />

        {/* GRID */}
        <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
          {animeList.map((anime, i) => (
            <Link
              prefetch={false}
              href={`/anime/detail/${anime.slug}`}
              key={anime.slug || i}
              className="rk-cover-card group"
            >
              <div className="rk-cover-frame" style={{ aspectRatio: "2/3" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={anime.thumbnail}
                  alt={`${anime.title} Sub Indo`}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                />

                {anime.latestEpisode !== null && anime.latestEpisode !== undefined && (
                  <span className="rk-cover-badge absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold leading-none sm:left-2 sm:top-2 sm:text-[10px]">
                    EP {anime.latestEpisode}
                  </span>
                )}

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-2 pb-2 pt-8 sm:px-2.5 sm:pb-2.5">
                  <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-white sm:text-xs">
                    {anime.title}
                  </p>
                  <p className="mt-0.5 truncate text-[9.5px] text-white/55">Sub Indo</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
