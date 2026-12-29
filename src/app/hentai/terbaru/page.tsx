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
        <div className="mb-4 flex items-end justify-between gap-3 px-4 pt-5 md:px-6 md:pt-7">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-white sm:text-2xl">
              Dewasa Terbaru
              <span className="rounded border border-rose-500/30 px-1.5 py-0.5 text-[10px] font-bold text-rose-400">
                18+
              </span>
            </h1>
            <p className="mt-0.5 text-xs text-white/55">Sub indo · update harian</p>
          </div>
          <span className="text-xs text-white/45">{result.total ?? list.length} episode</span>
        </div>

        {/* ── GRID ── */}
        <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
          {list.map((item, i) => (
            <Link
              prefetch={false}
              href={`/hentai/episode/${item.slug}`}
              key={item.slug || i}
              className="rk-cover-card group"
            >
              <div className="rk-cover-frame" style={{ aspectRatio: "2/3" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={nekoImg(item.thumbnail)}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                />

                {item.tag && (
                  <span className="rk-cover-badge absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[8.5px] font-bold leading-none sm:left-2 sm:top-2 sm:text-[9.5px]">
                    {item.tag === "NEW Release" ? "NEW" : item.tag}
                  </span>
                )}

                {item.latestEpisode !== null && item.latestEpisode !== undefined && (
                  <span className="rk-cover-badge absolute right-1.5 top-1.5 rounded px-1.5 py-0.5 text-[8.5px] font-bold leading-none sm:right-2 sm:top-2 sm:text-[9.5px]">
                    EP {item.latestEpisode}
                  </span>
                )}

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-2 pb-2 pt-8 sm:px-2.5 sm:pb-2.5">
                  <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-white sm:text-xs">
                    {item.title}
                  </p>
                  <p className="mt-0.5 truncate text-[9.5px] text-white/55">Sub Indo</p>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* ── PAGINATION ── */}
        <div className="mt-7 flex items-center justify-center gap-2 px-4 md:px-6">
          {pagination.hasPrev ? (
            <Link
              href={`/hentai/terbaru?page=${pagination.prevPage}`}
              className="rk-btn-ghost inline-flex h-9 items-center rounded-lg px-3.5 text-xs font-semibold"
            >
              ← Sebelumnya
            </Link>
          ) : (
            <span className="inline-flex h-9 cursor-not-allowed items-center rounded-lg border border-white/5 px-3.5 text-xs font-semibold text-white/25">
              ← Sebelumnya
            </span>
          )}

          <span className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-3.5 py-2 text-xs font-bold tabular-nums text-white/80">
            {pagination.currentPage} / {pagination.totalPages}
          </span>

          {pagination.hasNext ? (
            <Link
              href={`/hentai/terbaru?page=${pagination.nextPage}`}
              className="rk-btn-ghost inline-flex h-9 items-center rounded-lg px-3.5 text-xs font-semibold"
            >
              Berikutnya →
            </Link>
          ) : (
            <span className="inline-flex h-9 cursor-not-allowed items-center rounded-lg border border-white/5 px-3.5 text-xs font-semibold text-white/25">
              Berikutnya →
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
