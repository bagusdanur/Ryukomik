import type { Metadata } from "next";
import Link from "next/link";
import { nekoImg } from "@/utils/neko";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "Anime Dewasa Terbaru Sub Indo - Ryukomik",

  description:
    "Update anime dewasa terbaru sub indo kualitas HD dan episode terbaru lengkap di Ryukomik.",

  keywords: [
    "anime dewasa",
    "anime sub indo",
    "anime terbaru",
    "nekopoi",
    "ryukomik",
  ],

  alternates: {
    canonical: "https://ryukomik.com/hentai/terbaru",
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
    title: "Anime Dewasa Terbaru Sub Indo - Ryukomik",

    description:
      "Update anime dewasa terbaru sub indo kualitas HD di Ryukomik.",

    url: "https://ryukomik.com/hentai/terbaru",

    siteName: "Ryukomik",

    locale: "id_ID",

    type: "website",

    images: [
      {
        url: "https://ryukomik.com/og-hentai.jpg",
        width: 1200,
        height: 630,
        alt: "Anime Dewasa Ryukomik",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",

    title: "Anime Dewasa Terbaru Sub Indo - Ryukomik",

    description:
      "Update anime dewasa terbaru sub indo di Ryukomik.",

    images: ["https://ryukomik.com/og-hentai.jpg"],
  },
};

type HentaiUpdateItem = {
  slug?: string;
  thumbnail?: string;
  title?: string;
  tag?: string;
  latestEpisode?: string | number | null;
};

type HentaiPagination = {
  hasPrev?: boolean;
  prevPage?: number;
  hasNext?: boolean;
  nextPage?: number;
  currentPage?: number;
  totalPages?: number;
};

type HentaiUpdateResponse = {
  data?: HentaiUpdateItem[];
  total?: number;
  pagination?: HentaiPagination;
};

type HentaiTerbaruProps = {
  searchParams: Promise<{ page?: string }>;
};

async function getData(page = 1): Promise<HentaiUpdateResponse> {
  const res = await fetch(`https://apiv2.ryukomik.com/nekopoi/terbaru?page=${page}`, {
    next: { revalidate: 120 },
  });
  if (!res.ok) throw new Error("Gagal fetch data");
  return (await res.json()) as HentaiUpdateResponse;
}

export default async function NekoTerbaruPage({ searchParams }: HentaiTerbaruProps) {
  const { page: pageParam } = await searchParams;
  const page = parseInt(pageParam || "1", 10) || 1;
  const result = await getData(page);
  const list = result.data ?? [];
  const pagination = result.pagination ?? {};

  return (
    <div className="rk-page relative pb-28 text-white">
      <div className="relative z-10 mx-auto w-full max-w-[1180px]">
        {/* ── HERO ── */}
        <div className="relative overflow-hidden px-4 pt-6 md:px-6 md:pt-8">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-1.5 w-1.5 rounded-full bg-[#ff5078]" />
            <span className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#ffb3c6]">
              Update Terbaru · 18+
            </span>
          </div>
          <h1 className="mb-1 text-[28px] font-black leading-none tracking-tight sm:text-[34px]">
            Hentai <span className="text-[#ff5078]">Terbaru</span>
          </h1>
          <p className="mb-5 text-xs font-light text-white/45">Sub indo · update harian</p>
        </div>

        {/* ── LABEL ── */}
        <div className="mb-3.5 flex items-center justify-between px-4 md:px-6">
          <span className="text-sm font-black tracking-widest sm:text-base">SEMUA UPDATE</span>
          <span className="text-xs text-white/40">{result.total ?? list.length} episode</span>
        </div>

        {/* ── GRID ── */}
        <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
          {list.map((item, i) => (
            <Link
              prefetch={false}
              href={`/hentai/episode/${item.slug}`}
              key={item.slug || i}
              className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-[#ff5078]/45"
            >
              <div className="relative overflow-hidden" style={{ aspectRatio: "2/3" }}>
                <img
                  src={nekoImg(item.thumbnail)}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />

                {/* tag badge */}
                {item.tag && (
                  <div className="absolute left-1.5 top-1.5 sm:left-2 sm:top-2">
                    <div
                      className="flex items-center gap-1 rounded-md px-1.5 py-0.5 shadow-sm sm:px-2"
                      style={{
                        background:
                          item.tag === "UNCENSORED"
                            ? "#f59e0b"
                            : item.tag === "4K"
                              ? "#3b82f6"
                              : item.tag === "3D" || item.tag === "L2D"
                                ? "#8b5cf6"
                                : "#ff5078",
                      }}
                    >
                      <span className="text-[7px] font-black leading-none tracking-wide text-white sm:text-[8.5px]">
                        {item.tag === "NEW Release" ? "NEW" : item.tag}
                      </span>
                    </div>
                  </div>
                )}

                {/* ep badge */}
                {item.latestEpisode !== null && item.latestEpisode !== undefined && (
                  <div className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2">
                    <div className="rounded-md bg-black/65 px-1.5 py-0.5 backdrop-blur-sm">
                      <span className="text-[7px] font-black leading-none tracking-wide text-white/90 sm:text-[8.5px]">
                        EP {item.latestEpisode}
                      </span>
                    </div>
                  </div>
                )}

                {/* bottom info */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/85 to-transparent px-2 pb-2 pt-9 sm:px-2.5 sm:pb-2.5 sm:pt-12">
                  <div className="mb-0.5 flex items-center gap-1">
                    <div className="h-1 w-1 rounded-full sm:h-1.5 sm:w-1.5" style={{ background: "#ff5078" }} />
                    <span className="text-[7px] font-semibold uppercase tracking-widest text-white/50 sm:text-[8.5px]">
                      Terbaru
                    </span>
                  </div>
                  <p className="line-clamp-2 text-[10px] font-bold leading-snug text-white sm:text-xs">
                    {item.title}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* ── PAGINATION ── */}
        <div className="mt-8 flex items-center justify-center gap-3 px-4 md:px-6">
          {pagination.hasPrev ? (
            <Link
              href={`/hentai/terbaru?page=${pagination.prevPage}`}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[var(--surface-1)] px-4 py-2 text-xs font-bold text-white/75 transition hover:border-[#ff5078]/45 hover:text-white"
            >
              ← Prev
            </Link>
          ) : (
            <div className="cursor-not-allowed rounded-xl border border-white/5 px-4 py-2 text-xs font-bold text-white/20">
              ← Prev
            </div>
          )}

          <span className="text-xs text-white/40">
            {pagination.currentPage} / {pagination.totalPages}
          </span>

          {pagination.hasNext ? (
            <Link
              href={`/hentai/terbaru?page=${pagination.nextPage}`}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[var(--surface-1)] px-4 py-2 text-xs font-bold text-white/75 transition hover:border-[#ff5078]/45 hover:text-white"
            >
              Next →
            </Link>
          ) : (
            <div className="cursor-not-allowed rounded-xl border border-white/5 px-4 py-2 text-xs font-bold text-white/20">
              Next →
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
