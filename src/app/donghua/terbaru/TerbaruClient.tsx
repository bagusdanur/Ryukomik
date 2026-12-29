"use client";

import Link from "next/link";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

type DonghuaUpdateItem = {
  slug?: string;
  thumbnail?: string;
  title?: string;
  episode?: string | number | null;
  isMovie?: boolean;
  status?: string;
  type?: string;
  subDub?: string;
};

type DonghuaUpdateResponse = {
  data?: DonghuaUpdateItem[];
  hasNext?: boolean;
  hasPrev?: boolean;
  total?: number;
};

async function getData(page: number): Promise<DonghuaUpdateResponse> {
  const res = await fetch(`https://apiv2.ryukomik.com/anichin/terbaru?page=${page}`, {
    next: { revalidate: 120 },
  });
  if (!res.ok) throw new Error("Gagal fetch data");
  return (await res.json()) as DonghuaUpdateResponse;
}

function LoadingSkeleton() {
  return (
    <div className="rk-page pb-28 text-white">
      <div className="relative z-10 mx-auto w-full max-w-[1180px] px-4 pt-7 md:px-6">
        <div className="mt-20 grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 lg:grid-cols-6">
          {Array.from({ length: 18 }).map((_, i) => (
            <div key={i} className="animate-pulse overflow-hidden rounded-xl bg-white/5" style={{ aspectRatio: "2/3" }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function DonghuaTerbaruContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const currentPage = Number(searchParams.get("page") ?? "1");

  const [result, setResult] = useState<DonghuaUpdateResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const id = requestAnimationFrame(() => setLoading(true));
    getData(currentPage)
      .then((data) => {
        setResult(data);
        setLoading(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      })
      .catch(() => setLoading(false));
    return () => cancelAnimationFrame(id);
  }, [currentPage]);

  const list = result?.data ?? [];
  const hasNext = result?.hasNext ?? false;
  const hasPrev = result?.hasPrev ?? false;
  const total = result?.total ?? 0;

  const goToPage = (page: number) => {
    router.push(`?page=${page}`);
  };

  return (
    <div className="rk-page relative pb-28 text-white">
      <div className="relative z-10 mx-auto w-full max-w-[1180px]">
        {/* ── HERO ── */}
        <div className="mb-4 flex items-end justify-between gap-3 px-4 pt-5 md:px-6 md:pt-7">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              Donghua Terbaru
            </h1>
            <p className="mt-0.5 text-xs text-white/55">
              Animasi China sub indo · update harian
            </p>
          </div>
          <span className="text-xs text-white/45">
            {loading ? "..." : `${list.length} episode`}
          </span>
        </div>

        {/* ── GRID ── */}
        {loading ? (
          <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
            {Array.from({ length: 18 }).map((_, i) => (
              <div
                key={i}
                className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)]"
                style={{ aspectRatio: "2/3" }}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
            {list.map((item, i) => (
              <Link
                prefetch={false}
                href={`/donghua/episode/${item.slug}`}
                key={item.slug || i}
                className="rk-cover-card group"
              >
                <div className="rk-cover-frame" style={{ aspectRatio: "2/3" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />

                  {item.episode !== null && item.episode !== undefined && (
                    <span className="rk-cover-badge absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold leading-none sm:left-2 sm:top-2 sm:text-[10px]">
                      {item.isMovie ? "MOVIE" : `EP ${item.episode}`}
                    </span>
                  )}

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
            ))}
          </div>
        )}

        {/* ── PAGINATION ── */}
        {!loading && (hasPrev || hasNext) && (
          <div className="mt-7 flex items-center justify-center gap-2 px-4 md:px-6">
            <button
              type="button"
              onClick={() => hasPrev && goToPage(currentPage - 1)}
              disabled={!hasPrev}
              className="rk-btn-ghost inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold disabled:opacity-35"
            >
              ← Sebelumnya
            </button>

            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(total, 5) }).map((_, idx) => {
                const totalPages = total;
                let pages: number[] = [];
                if (totalPages <= 5) {
                  pages = Array.from({ length: totalPages }, (_, i) => i + 1);
                } else if (currentPage <= 3) {
                  pages = [1, 2, 3, 4, 5];
                } else if (currentPage >= totalPages - 2) {
                  pages = [totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
                } else {
                  pages = [currentPage - 2, currentPage - 1, currentPage, currentPage + 1, currentPage + 2];
                }

                const page = pages[idx];
                const isActive = page === currentPage;

                return (
                  <button
                    key={page}
                    type="button"
                    onClick={() => goToPage(page)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold tabular-nums transition ${
                      isActive
                        ? "border-transparent bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "border-[var(--line-soft)] bg-[var(--surface-1)] text-white/60 hover:text-white"
                    }`}
                  >
                    {page}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => hasNext && goToPage(currentPage + 1)}
              disabled={!hasNext}
              className="rk-btn-ghost inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold disabled:opacity-35"
            >
              Berikutnya →
            </button>
          </div>
        )}

        {!loading && total > 1 && (
          <p className="mt-2.5 text-center text-[11px] text-white/40">
            Halaman {currentPage} dari {total}
          </p>
        )}

      </div>
    </div>
  );
}

export default function DonghuaTerbaruPage() {
  return (
    <Suspense fallback={<LoadingSkeleton />}>
      <DonghuaTerbaruContent />
    </Suspense>
  );
}
