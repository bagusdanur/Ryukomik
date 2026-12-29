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
  badgeBg: string;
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
      <p className="mx-4 rounded-xl border border-white/10 bg-white/[.03] p-4 text-xs text-white/40 md:mx-6">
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
            className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-white/25"
          >
            <div className="relative overflow-hidden" style={{ aspectRatio: "2/3" }}>
              <img
                src={thumb}
                alt={item.title || section.label}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />

              <div className="absolute left-1.5 top-1.5 sm:left-2 sm:top-2">
                <div
                  className="flex items-center gap-1 rounded-md px-1.5 py-0.5 shadow-sm sm:px-2"
                  style={{ background: section.badgeBg }}
                >
                  <span className="text-[8px] font-black leading-none tracking-wide text-black sm:text-[9px]">
                    {episodeBadge(item)}
                  </span>
                </div>
              </div>

              {item.status === "Completed" ? (
                <div className="absolute right-1.5 top-1.5 rounded-md border border-white/10 bg-black/65 px-1.5 py-0.5 backdrop-blur-sm sm:right-2 sm:top-2">
                  <span className="text-[7px] font-bold leading-none tracking-wide text-white/75 sm:text-[8px]">
                    END
                  </span>
                </div>
              ) : null}

              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/85 to-transparent px-2 pb-2 pt-9 sm:px-2.5 sm:pb-2.5 sm:pt-12">
                <div className="mb-0.5 flex items-center gap-1">
                  <div
                    className="h-1 w-1 rounded-full sm:h-1.5 sm:w-1.5"
                    style={{ background: item.status === "Completed" ? "#888" : "#4ade80" }}
                  />
                  <span className="text-[7px] font-semibold uppercase tracking-widest text-white/45 sm:text-[8.5px]">
                    {item.subDub || "Sub Indo"}
                  </span>
                </div>
                <p className="line-clamp-2 text-[10px] font-bold leading-snug text-white sm:text-xs">
                  {item.title}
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
      // animeid/terbaru mengembalikan slug SERI (bukan episode).
      episodeBase: "/anime/detail",
      badgeBg: "#22d3ee",
      items: anime,
    },
    {
      key: "donghua",
      label: "Donghua Terbaru",
      caption: "Animasi China sub indo terbaru",
      href: "/donghua/terbaru",
      episodeBase: "/donghua/episode",
      badgeBg: "#ff9f1c",
      items: donghua,
    },
    {
      key: "dracin",
      label: "Drama AI Terbaru",
      caption: "Drama pendek AI sub indo gratis langsung di browser",
      href: "/dracin/terbaru",
      episodeBase: "/dracin/detail",
      badgeBg: "#10b981",
      items: dracin,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1180px] pb-28 text-white">
      {/* Hero Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-5 md:px-6 md:pt-8">
        <div>
          <div className="mb-1.5 hidden items-center gap-2 md:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
            <span className="text-[10px] font-bold uppercase tracking-[.2em] text-violet-300">
              Pusat Streaming Ryukomik
            </span>
          </div>
          <h1 className="text-xl font-black tracking-tight sm:text-2xl md:text-3xl">Tonton</h1>
          <p className="mt-1 text-[11px] text-white/45 sm:text-xs">
            Anime, donghua, dan Drama AI sub indo — update terbaru dalam satu tempat.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            prefetch={false}
            href="/anime/nobar"
            className="hidden items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-rose-200 transition hover:bg-rose-500/25 sm:inline-flex"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
            Nobar Live
          </Link>
          <Link
            prefetch={false}
            href="/bookmark-tonton"
            className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-[10px] font-black uppercase tracking-wider text-white/80 transition hover:bg-white/[0.09] hover:text-white sm:text-[11px]"
          >
            Watchlist
          </Link>
          <Link
            prefetch={false}
            href="/riwayat-tonton"
            className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-white/60 transition hover:bg-white/[0.08] hover:text-white sm:text-[11px]"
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
          <section key={section.key} id={section.key} className="mt-8 scroll-mt-28 md:mt-10">
            <div className="mb-3.5 flex items-end justify-between gap-3 px-4 md:px-6">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-black sm:text-base md:text-lg">
                  <span
                    className="h-4 w-1 rounded-full"
                    style={{ background: section.badgeBg }}
                  />
                  {section.label}
                  {section.key === "dewasa" ? (
                    <span className="rounded-md bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-black text-rose-300">
                      18+
                    </span>
                  ) : null}
                </h2>
                <p className="mt-0.5 text-[10px] text-white/40 sm:text-xs">{section.caption}</p>
              </div>
              <Link
                href={section.href}
                className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-white/60 transition hover:border-white/25 hover:bg-white/[0.07] hover:text-white sm:text-[11px]"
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
