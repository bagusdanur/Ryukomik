"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay } from "swiper/modules";
import type { Swiper as SwiperInstance } from "swiper";

import "swiper/css";

export type BannerItem = {
  image: string;
  title?: string;
  genre?: string;
  type?: string;
  status?: string;
  chapter?: string;
  slug: string;
};

function shortChapter(chapter?: string) {
  if (!chapter) return "";
  return chapter.replace(/^Chapter\s+/i, "Ch. ").trim();
}

export default function SwiperCarousel({ data }: { data: BannerItem[] }) {
  const swiperRef = useRef<SwiperInstance | null>(null);
  const [activeRealIndex, setActiveRealIndex] = useState(0);

  // Pastikan jumlah slide cukup untuk loop mulus dengan 5–7 poster terlihat di desktop.
  const slides = useMemo(() => {
    if (!data.length) return [];
    if (data.length === 1) return data;
    const expanded = [...data];
    while (expanded.length < 10) {
      expanded.push(...data);
    }
    return expanded;
  }, [data]);

  const activeItem = data[activeRealIndex % Math.max(data.length, 1)] || data[0];
  const canLoop = slides.length >= 5;

  return (
    <div className="group/hero relative flex h-[284px] w-full items-center overflow-hidden bg-[var(--background)] sm:h-[316px] md:h-[352px]">
      {/* Dynamic Ambient Blurred Backdrop menyatu halus ke var(--background) di semua sisi */}
      {activeItem?.image && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeItem.image}
            alt=""
            width={194}
            height={291}
            referrerPolicy="no-referrer"
            loading="lazy"
            fetchPriority="low"
            decoding="async"
            className="h-full w-full scale-125 object-cover opacity-55 blur-[32px] transition-opacity duration-500"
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

      {/* Multi-Poster Coverflow Track */}
      <div className="relative z-10 w-full">
        <Swiper
          className="rk-hero-swiper w-full"
          modules={[Autoplay]}
          slidesPerView="auto"
          centeredSlides
          spaceBetween={12}
          loop={canLoop}
          speed={420}
          grabCursor
          watchSlidesProgress
          autoplay={
            canLoop
              ? {
                  delay: 4800,
                  disableOnInteraction: false,
                  pauseOnMouseEnter: true,
                }
              : false
          }
          onSwiper={(swiper) => {
            swiperRef.current = swiper;
            setActiveRealIndex(swiper.realIndex % Math.max(data.length, 1));
          }}
          onRealIndexChange={(swiper) => {
            setActiveRealIndex(swiper.realIndex % Math.max(data.length, 1));
          }}
        >
          {slides.map((item, idx) => {
            const ch = shortChapter(item.chapter);
            const rawType = item.type?.trim();

            return (
              <SwiperSlide key={`${item.slug}-${idx}`}>
                <Link
                  prefetch={false}
                  href={`/komik/project/${item.slug}`}
                  onClick={(e) => {
                    const slideEl = e.currentTarget.closest(".swiper-slide");
                    if (!slideEl || slideEl.classList.contains("swiper-slide-active")) {
                      return;
                    }
                    e.preventDefault();
                    const sw = swiperRef.current;
                    if (!sw) return;
                    if (slideEl.classList.contains("swiper-slide-prev")) {
                      sw.slidePrev();
                    } else if (slideEl.classList.contains("swiper-slide-next")) {
                      sw.slideNext();
                    } else {
                      sw.slideToLoop(idx);
                    }
                  }}
                  aria-label={item.title || "Baca komik spotlight"}
                  className="rk-hero-card relative block aspect-[2/3] w-full overflow-hidden bg-[var(--surface-1)] ring-1 ring-white/12 select-none"
                >
                  <Image
                    src={item.image}
                    alt={item.title || "Spotlight"}
                    referrerPolicy="no-referrer"
                    priority={idx === 0}
                    fetchPriority={idx === 0 ? "high" : "low"}
                    loading={idx === 0 ? "eager" : "lazy"}
                    unoptimized
                    fill
                    sizes="(max-width: 640px) 168px, (max-width: 768px) 185px, 210px"
                    className="object-cover"
                  />

                  {/* Top-left: Tipe ringkas */}
                  {rawType && (
                    <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-md bg-black/68 px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide text-white/90">
                      {rawType}
                    </span>
                  )}

                  {/* Top-right: Chapter terbaru */}
                  {ch && (
                    <span className="rk-hero-ch-badge pointer-events-none absolute right-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-tight">
                      {ch}
                    </span>
                  )}

                  {/* Bottom: Judul 1 baris hanya tampil di poster tengah aktif */}
                  <div className="rk-hero-title pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/92 via-black/55 to-transparent px-2.5 pb-2.5 pt-9">
                    <p className="truncate text-center text-[12px] font-bold leading-tight text-white sm:text-[12.5px]">
                      {item.title}
                    </p>
                  </div>
                </Link>
              </SwiperSlide>
            );
          })}
        </Swiper>
      </div>

      {/* Navigasi kiri/kanan halus khusus desktop saat hover */}
      {canLoop && (
        <>
          <button
            type="button"
            aria-label="Slide sebelumnya"
            onClick={() => swiperRef.current?.slidePrev()}
            className="absolute left-3 top-1/2 z-30 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white/85 opacity-0 transition hover:bg-black/85 hover:text-white group-hover/hero:opacity-100 md:flex"
          >
            <FiChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Slide berikutnya"
            onClick={() => swiperRef.current?.slideNext()}
            className="absolute right-3 top-1/2 z-30 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white/85 opacity-0 transition hover:bg-black/85 hover:text-white group-hover/hero:opacity-100 md:flex"
          >
            <FiChevronRight size={18} />
          </button>
        </>
      )}
    </div>
  );
}
