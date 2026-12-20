"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import type { BannerItem } from "./SwiperCarousel";

function shortChapter(chapter?: string) {
  if (!chapter) return "";
  return chapter.replace(/^Chapter\s+/i, "Ch. ").trim();
}

/**
 * SSR-First Hero Shell: langsung merender poster tengah (LCP) + 2 poster samping
 * di HTML awal tanpa menunggu chunk Swiper selesai diunduh/di-hydrate.
 * Dimensi identik dengan SwiperCarousel sehingga CLS = 0 saat swap ke slider interaktif.
 */
function HeroStaticShell({ data }: { data: BannerItem[] }) {
  const center = data[0];
  const prev = data[data.length - 1];
  const next = data[1] || data[0];
  if (!center) return null;

  const centerCh = shortChapter(center.chapter);

  return (
    <div className="relative flex h-[284px] w-full items-center justify-center overflow-hidden bg-[var(--background)] sm:h-[316px] md:h-[352px]">
      {center.image && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={center.image}
            alt=""
            width={194}
            height={291}
            referrerPolicy="no-referrer"
            loading="lazy"
            fetchPriority="low"
            decoding="async"
            className="h-full w-full scale-125 object-cover opacity-55 blur-[32px]"
          />
          <div className="absolute inset-0 bg-black/35" />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(to bottom, var(--background) 0%, transparent 24%, transparent 60%, color-mix(in srgb, var(--background) 80%, transparent) 84%, var(--background) 100%)",
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(to right, var(--background) 0%, color-mix(in srgb, var(--background) 65%, transparent) 10%, transparent 24%, transparent 76%, color-mix(in srgb, var(--background) 65%, transparent) 90%, var(--background) 100%)",
            }}
          />
        </div>
      )}

      <div className="relative z-10 flex items-center justify-center gap-3">
        {prev && prev.slug !== center.slug && (
          <div
            aria-hidden="true"
            className="relative aspect-[2/3] w-[126px] -translate-x-2.5 overflow-hidden rounded-[10px] bg-[var(--surface-1)] opacity-70 ring-1 ring-white/10 sm:w-[140px] md:w-[155px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={prev.image}
              alt=""
              width={155}
              height={232}
              referrerPolicy="no-referrer"
              loading="lazy"
              fetchPriority="low"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <Link
          prefetch={false}
          href={`/komik/project/${center.slug}`}
          aria-label={center.title || "Baca komik spotlight"}
          className="relative z-20 block aspect-[2/3] w-[161px] overflow-hidden rounded-xl bg-[var(--surface-1)] shadow-[0_16px_36px_rgba(0,0,0,0.65)] ring-1 ring-white/15 sm:w-[178px] md:w-[194px]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={center.image}
            alt={center.title || "Spotlight"}
            width={194}
            height={291}
            referrerPolicy="no-referrer"
            loading="eager"
            fetchPriority="high"
            decoding="sync"
            className="h-full w-full object-cover"
          />
          {center.type?.trim() && (
            <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-md bg-black/68 px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide text-white/90">
              {center.type.trim()}
            </span>
          )}
          {centerCh && (
            <span className="pointer-events-none absolute right-1.5 top-1.5 rounded-md bg-[var(--accent)] px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-tight text-white">
              {centerCh}
            </span>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/92 via-black/55 to-transparent px-2.5 pb-2.5 pt-9">
            <p className="truncate text-center text-[12px] font-bold leading-tight text-white sm:text-[12.5px]">
              {center.title}
            </p>
          </div>
        </Link>

        {next && next.slug !== center.slug && (
          <div
            aria-hidden="true"
            className="relative aspect-[2/3] w-[126px] translate-x-2.5 overflow-hidden rounded-[10px] bg-[var(--surface-1)] opacity-70 ring-1 ring-white/10 sm:w-[140px] md:w-[155px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={next.image}
              alt=""
              width={155}
              height={232}
              referrerPolicy="no-referrer"
              loading="lazy"
              fetchPriority="low"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </div>
        )}
      </div>
    </div>
  );
}

const SwiperCarousel = dynamic(() => import("./SwiperCarousel"), {
  ssr: false,
});

export default function Banner({ data }: { data?: BannerItem[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="rk-state mx-3 mt-16 flex h-56 items-center justify-center rounded-xl text-sm">
        Tidak ada spotlight
      </div>
    );
  }

  return (
    <section className="relative w-full px-0 pt-14 md:pt-20">
      <div className="relative h-[284px] w-full sm:h-[316px] md:h-[352px]">
        {/* SSR-first LCP poster selalu hadir di HTML awal; SwiperCarousel menimpa mulus setelah hydrate */}
        <HeroStaticShell data={data} />
        <div className="absolute inset-0 z-20">
          <SwiperCarousel data={data} />
        </div>
      </div>
    </section>
  );
}
