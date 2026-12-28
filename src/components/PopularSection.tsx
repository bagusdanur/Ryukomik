"use client";

import { useEffect, useState } from "react";
import SeriesCard from "@/components/SeriesCard";

const SOURCE_API_BASE_URL = "https://api.ryukomik.com";

type PopularItem = {
  link: string;
  slug?: string;
  source?: string;
  image?: string;
  title?: string;
  type?: string;
  genre?: string;
  chapter_terbaru?: string;
};

type PopularData = {
  manga: PopularItem[];
  manhwa: PopularItem[];
  manhua: PopularItem[];
};

type PopularResponse = {
  data?: {
    populer_manga?: PopularItem[];
    populer_manhwa?: PopularItem[];
    populer_manhua?: PopularItem[];
  };
};

const getSlugFromLink = (url: string) => {
  const parts = url.split("/").filter(Boolean);
  return parts[parts.length - 1] || "";
};

const typeBadge = (type?: string) => {
  if (type === "Manhwa") return "KR";
  if (type === "Manhua") return "CN";
  if (type === "Manga") return "JP";
  return type?.slice(0, 3).toUpperCase();
};

export default function PopularSection({
  data: initialData,
}: {
  data?: Partial<PopularData>;
}) {
  const [data, setData] = useState<PopularData>({
    manga: initialData?.manga || [],
    manhwa: initialData?.manhwa || [],
    manhua: initialData?.manhua || [],
  });
  const hasInitialData = Boolean(initialData?.manga?.length || initialData?.manhwa?.length || initialData?.manhua?.length);
  const [loading, setLoading] = useState(!hasInitialData);

  useEffect(() => {
    async function fetchPopular() {
      if (hasInitialData) return;

      try {
        const fetchType = async (tipe: "manga" | "manhwa" | "manhua"): Promise<PopularItem[]> => {
          const res = await fetch(`${SOURCE_API_BASE_URL}/kiryuu/pustaka-filter?tipe=${tipe}&page=1`, { cache: "no-store" });
          if (!res.ok) return [];
          const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
          const label = tipe === "manhwa" ? "Manhwa" : tipe === "manhua" ? "Manhua" : "Manga";
          return (json?.data || []).slice(0, 10).map((row) => {
            const slug = String(row.slug ?? "").trim();
            return {
              link: `/manga/${slug}/`,
              slug,
              source: "kiryuu",
              title: typeof row.title === "string" ? row.title : undefined,
              image: typeof row.image === "string" ? row.image : undefined,
              type: label,
              chapter_terbaru: typeof row.chapter_terbaru === "string" ? row.chapter_terbaru : undefined,
              genre: typeof row.info === "string" ? row.info : label,
            };
          }).filter((item) => Boolean(item.slug));
        };
        const [manga, manhwa, manhua] = await Promise.all([
          fetchType("manga"),
          fetchType("manhwa"),
          fetchType("manhua"),
        ]);
        setData({ manga, manhwa, manhua });
      } catch (e) {
        console.error("Popular fetch error:", e);
      } finally {
        setLoading(false);
      }
    }
    fetchPopular();
  }, [hasInitialData]);

  if (loading) {
    return (
      <div className="mx-3 sm:mx-6 mt-7 grid grid-cols-3 gap-3 sm:grid-cols-5">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="space-y-2">
            <div className="rk-cover-frame animate-pulse" />
            <div className="h-3 rounded bg-white/10" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <>
      {Object.entries(data).map(([type, list]) => (
        <section key={type} className="mt-7 px-3 sm:px-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted-soft)]">
                Popular Picks
              </p>
              <h2 className="rk-section-title text-xl font-black capitalize">{type}</h2>
            </div>
          </div>

          {list.length === 0 ? (
            <div className="rk-state rounded-xl px-4 py-8 text-center text-sm">
              Belum ada data populer.
            </div>
          ) : (
            <div className="overflow-x-auto pb-3 no-scrollbar">
              <div className="grid auto-cols-[118px] grid-flow-col gap-3 sm:auto-cols-[138px] md:auto-cols-[150px]">
                {list.map((item, idx) => {
                  const slug = item.slug || getSlugFromLink(item.link);
                  const src = item.source || "kiryuu";

                  return (
                    <SeriesCard
                      key={`${src}-${slug}-${idx}`}
                      href={`/komik/${src}/${slug}`}
                      source={src}
                      title={item.title}
                      image={item.image}
                      badge={typeBadge(item.type)}
                      eyebrow={item.chapter_terbaru}
                      meta={item.genre}
                      corner={
                        <span className="rk-cover-badge absolute right-1.5 top-1.5 rounded-[4px] px-1.5 py-0.5 text-[9.5px] font-black text-[var(--accent)]">
                          HOT
                        </span>
                      }
                    />
                  );
                })}
              </div>
            </div>
          )}
        </section>
      ))}
    </>
  );
}
