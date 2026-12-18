"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import SeriesCard from "@/components/SeriesCard";
import { setPendingSource } from "@/store/pendingSource";
import { isAdultHidden, ADULT_PREF_EVENT } from "@/utils/adultFilter";
import type { UpdateItem } from "@/types/content";

const typeBadge = (typeGenre?: string) => {
  const type = typeGenre?.split(",")[0]?.trim().toLowerCase();
  if (type === "manhwa") return "KR";
  if (type === "manhua") return "CN";
  if (type === "manga") return "JP";
  if (type === "18+" || type === "adult") return "18+";
  return type?.slice(0, 3).toUpperCase();
};

export default function ProjectUpdateList({
  list = [],
}: {
  list?: UpdateItem[];
}) {
  const router = useRouter();
  const [hideAdult, setHideAdult] = useState(false);
  const visibleList = hideAdult ? list.filter((item) => item.is_adult !== true) : list;

  useEffect(() => {
    const sync = () => setHideAdult(isAdultHidden());
    sync();
    window.addEventListener(ADULT_PREF_EVENT, sync);
    return () => window.removeEventListener(ADULT_PREF_EVENT, sync);
  }, []);

  return (
    <section className="mt-6 px-3 sm:px-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted-soft)]">
            Official Project
          </p>
          <h2 className="rk-section-title text-xl font-black">Project Update</h2>
        </div>
        <button
          type="button"
          onClick={() => {
            setPendingSource("project");
            router.push("/terbaru");
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-1.5 text-[11.5px] font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
        >
          Lihat Semua <span aria-hidden>→</span>
        </button>
      </div>

      {visibleList.length === 0 ? (
        <div className="rk-state rounded-xl px-4 py-8 text-center text-sm">
          Belum ada project update.
        </div>
      ) : (
        <div className="overflow-x-auto pb-3 no-scrollbar">
          <div className="grid auto-cols-[118px] grid-flow-col gap-3 sm:auto-cols-[138px] md:auto-cols-[150px]">
            {visibleList.map((item) => (
              <SeriesCard
                key={item.slug}
                href={`/komik/project/${item.slug}`}
                source="project"
                title={item.title}
                image={item.image}
                badge={typeBadge(item.type_genre)}
                isAdult={item.is_adult === true}
                eyebrow={item.chapter_terbaru?.replace("Chapter", "Ch.")}
                meta={item.info}
                corner={
                  <>
                  {item.status?.toLowerCase() === "cancelled" ? (
                    <span className="absolute right-1.5 top-1.5 rounded-[4px] border border-red-300/35 bg-red-600/90 px-1.5 py-0.5 text-[9px] font-black tracking-wide text-white">
                      CANCELLED
                    </span>
                  ) : null}
                  </>
                }
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
