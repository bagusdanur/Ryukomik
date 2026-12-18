"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SeriesCard from "@/components/SeriesCard";
import { setPendingSource } from "@/store/pendingSource";

type UpdateListItem = {
  link: string;
  slug?: string;
  source?: string;
  image?: string;
  title?: string;
  type?: string;
  up?: string;
  chapter_terbaru?: string;
  waktu?: string;
};

const getSlugFromLink = (url: string) => {
  const parts = url.split("/");
  return parts[parts.length - 2];
};

const typeBadge = (type?: string) => {
  if (type === "Manhwa") return "KR";
  if (type === "Manhua") return "CN";
  if (type === "Manga") return "JP";
  return type?.slice(0, 3).toUpperCase();
};

export default function UpdateList({
  list = [],
  source = "komiku",
}: {
  list?: UpdateListItem[];
  source?: string;
}) {
  const router = useRouter();
  const [retryItems, setRetryItems] = useState<UpdateListItem[]>([]);

  useEffect(() => {
    if (list.length) return;

    let cancelled = false;
    void fetch(`/api/source/${source}/terbaru`, { cache: "no-store" })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`)))
      .then((payload: { data?: UpdateListItem[] }) => {
        if (!cancelled && Array.isArray(payload.data) && payload.data.length) setRetryItems(payload.data);
      })
      .catch((error) => console.error("Latest update retry failed:", error));

    return () => { cancelled = true; };
  }, [list, source]);

  const items = list.length ? list : retryItems;

  return (
    <section className="mt-6 px-3 sm:px-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted-soft)]">
            Fresh Chapter
          </p>
          <h3 className="rk-section-title text-xl font-black">Update</h3>
        </div>
        <button
          type="button"
          onClick={() => {
            setPendingSource(source as never);
            router.push("/terbaru");
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-1.5 text-[11.5px] font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
        >
          Lihat Semua <span aria-hidden>→</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rk-state rounded-xl px-4 py-8 text-center text-sm">
          Belum ada update.
        </div>
      ) : (
        <div className="overflow-x-auto pb-3 no-scrollbar">
          <div className="grid auto-cols-[118px] grid-flow-col gap-3 sm:auto-cols-[138px] md:auto-cols-[150px]">
            {items.map((item, idx) => {
              const slug = item.slug || getSlugFromLink(item.link);
              const itemSource = item.source || source;

              return (
                <SeriesCard
                  key={`${slug}-${idx}`}
                  href={`/komik/${itemSource}/${slug}`}
                  title={item.title}
                  image={item.image}
                  badge={typeBadge(item.type)}
                  eyebrow={item.chapter_terbaru}
                  meta={item.waktu}
                  corner={
                    item.up ? (
                      <span className="rk-cover-badge absolute right-1.5 top-1.5 rounded-[4px] px-1.5 py-0.5 text-[9.5px] font-extrabold text-[var(--accent-2)]">
                        {item.up}
                      </span>
                    ) : null
                  }
                />
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
