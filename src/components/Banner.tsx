"use client";

import dynamic from "next/dynamic";

type BannerItem = {
  image: string;
  title?: string;
  genre?: string;
  type?: string;
  status?: string;
  chapter?: string;
  slug: string;
};

const SwiperCarousel = dynamic(() => import("./SwiperCarousel"), {
  ssr: false,
  loading: () => (
    <div className="h-[272px] w-full animate-pulse bg-[var(--surface-1)] sm:h-[304px] md:h-[336px] md:rounded-2xl md:border md:border-[var(--line-soft)]" />
  ),
});

export default function Banner({ data }: { data?: BannerItem[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="rk-state mx-3 mt-16 flex h-56 items-center justify-center rounded-2xl text-sm">
        Tidak ada spotlight
      </div>
    );
  }

  return (
    <section className="w-full px-0 pt-14 md:pt-20">
      <SwiperCarousel data={data} />
    </section>
  );
}
