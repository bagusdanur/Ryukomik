import type { Metadata } from "next";
import Link from "next/link";
import AdultGate from "@/components/anime/AdultGate";
import ContinueWatching from "@/components/anime/ContinueWatching";
import NobarCard from "@/components/anime/NobarCard";
import WatchBookmarkSection from "@/components/anime/WatchBookmarkSection";
import { nekoImg } from "@/utils/neko";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "Tonton Anime, Donghua & Drama AI Sub Indo - Ryukomik",
  description:
    "Pusat tontonan Ryukomik: anime terbaru, donghua (animasi China), dan Drama AI (drama pendek sub indo) dalam satu halaman.",
  alternates: { canonical: "https://ryukomik.com/tonton" },
};

type WatchItem = {
  title?: string;
  thumbnail?: string;
  slug?: string;
  latestEpisode?: string | number | null;
  episode?: string | number | null;
  isMovie?: boolean;
  tag?: string | null;
  subDub?: string | null;
  status?: string | null;
};

type SectionConfig = {
  key: "anime" | "donghua" | "dracin" | "dewasa";
  label: string;
  caption: string;
  href: string;
  episodeBase: string;
  items: WatchItem[];
};

async function fetchLatest(url: string): Promise<WatchItem[]> {
  try {
    const res = await fetch(url, { next: { revalidate: 120 } });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: WatchItem[] };
    return Array.isArray(json.data) ? json.data.slice(0, 18) : [];
  } catch {
    return [];
  }
}

function episodeBadge(item: WatchItem): string {
  if (item.isMovie) return "MOVIE";
  const value = item.episode ?? item.latestEpisode;
  if (value !== null && value !== undefined && String(value).trim() !== "") return `EP ${value}`;
  return item.tag ? String(item.tag).slice(0, 14) : "BARU";
}

function CardGrid({ section }: { section: SectionConfig }) {
  if (section.items.length === 0) {
    return (
      <p className="mx-4 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] p-4 text-xs text-white/50 md:mx-6">
        Belum ada update. Coba lagi beberapa saat.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
      {section.items.map((item) => {
        const thumb = section.key === "dewasa" ? nekoImg(item.thumbnail) : item.thumbnail || "";
        return (
          <Link
            prefetch={false}
            href={`${section.episodeBase}/${item.slug}`}
            key={`${section.key}-${item.slug}`}
            className="rk-cover-card group"
          >
            <div className="rk-cover-frame" style={{ aspectRatio: "2/3" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={thumb}
                alt={item.title || section.label}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
              />

              <span className="rk-cover-badge absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold leading-none sm:left-2 sm:top-2 sm:text-[10px]">
                {episodeBadge(item)}
              </span>

              {item.status === "Completed" && (
                <span className="rk-cover-badge absolute right-1.5 top-1.5 rounded px-1.5 py-0.5 text-[8.5px] font-bold leading-none text-white/75 sm:right-2 sm:top-2">
                  END
                </span>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-2 pb-2 pt-8 sm:px-2.5 sm:pb-2.5">
                <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-white sm:text-xs">
                  {item.title}
                </p>
                <p className="mt-0.5 truncate text-[9.5px] text-white/55">
                  {item.subDub || "Sub Indo"}
                </p>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export default async function TontonPage() {
  const [anime, donghua, dracin] = await Promise.all([
    fetchLatest("https://apiv2.ryukomik.com/animeid/terbaru"),
    fetchLatest("https://apiv2.ryukomik.com/anichin/terbaru"),
    fetchLatest("https://apiv2.ryukomik.com/dracin/pinedrama/terbaru"),
  ]);

  const sections: SectionConfig[] = [
    {
      key: "anime",
      label: "Anime Terbaru",
      caption: "Anime Jepang sub indo terbaru",
      href: "/anime/terbaru",
      episodeBase: "/anime/detail",
      items: anime,
    },
    {
      key: "donghua",
      label: "Donghua Terbaru",
      caption: "Animasi China sub indo terbaru",
      href: "/donghua/terbaru",
      episodeBase: "/donghua/episode",
      items: donghua,
    },
    {
      key: "dracin",
      label: "Drama AI Terbaru",
      caption: "Drama pendek AI sub indo gratis di browser",
      href: "/dracin/terbaru",
      episodeBase: "/dracin/detail",
      items: dracin,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1180px] pb-28 text-white">
      {/* Clean Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-5 md:px-6 md:pt-7">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Tonton</h1>
          <p className="mt-0.5 text-xs text-white/55">
            Anime, donghua, dan Drama AI sub indo terbaru.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            prefetch={false}
            href="/anime/nobar"
            className="rk-btn-ghost hidden rounded-lg px-3 py-1.5 text-xs font-semibold sm:inline-flex"
          >
            Nobar
          </Link>
          <Link
            prefetch={false}
            href="/bookmark-tonton"
            className="rk-btn-ghost rounded-lg px-3 py-1.5 text-xs font-semibold"
          >
            Watchlist
          </Link>
          <Link
            prefetch={false}
            href="/riwayat-tonton"
            className="rk-btn-ghost rounded-lg px-3 py-1.5 text-xs font-semibold"
          >
            Riwayat
          </Link>
        </div>
      </div>

      <NobarCard className="mt-6" />

      <ContinueWatching />

      <WatchBookmarkSection />

      {sections.map((section) => {
        const block = (
          <section key={section.key} id={section.key} className="mt-8 scroll-mt-28">
            <div className="mb-3 flex items-end justify-between gap-3 px-4 md:px-6">
              <div>
                <h2 className="rk-section-title flex items-center gap-2 text-[15px] font-bold sm:text-base">
                  {section.label}
                  {section.key === "dewasa" && (
                    <span className="rounded border border-rose-500/30 px-1.5 py-0.5 text-[9px] font-bold text-rose-400">
                      18+
                    </span>
                  )}
                </h2>
                <p className="mt-0.5 text-[11px] text-white/45">{section.caption}</p>
              </div>
              <Link
                href={section.href}
                className="text-xs font-semibold text-white/60 transition hover:text-white"
              >
                Lihat semua →
              </Link>
            </div>

            <CardGrid section={section} />
          </section>
        );

        return section.key === "dewasa" ? <AdultGate key={section.key}>{block}</AdultGate> : block;
      })}
    </div>
  );
}
