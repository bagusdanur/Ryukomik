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
        <div className="relative overflow-hidden px-4 pt-6 md:px-6 md:pt-8">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-1.5 w-1.5 rounded-full" style={{ background: "#ff9f1c" }} />
            <span className="text-[10px] font-semibold uppercase tracking-[.18em] text-[#ffb347]">
              Update Terbaru
            </span>
          </div>

          <h1 className="mb-1 text-[28px] font-black leading-none tracking-tight sm:text-[34px]">
            Donghua <span style={{ color: "#ff9f1c" }}>Terbaru</span>
          </h1>
          <p className="mb-5 text-xs font-light text-white/45">Animasi China sub indo · update harian</p>
        </div>

        {/* ── SECTION LABEL ── */}
        <div className="mb-3.5 flex items-center justify-between px-4 md:px-6">
          <span className="text-sm font-black tracking-widest sm:text-base">SEMUA UPDATE</span>
          <span className="text-xs text-white/40">
            {loading ? "..." : `${list.length} episode`}
          </span>
        </div>

        {/* ── GRID ── */}
        {loading ? (
          <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
            {Array.from({ length: 18 }).map((_, i) => (
              <div
                key={i}
                className="animate-pulse overflow-hidden rounded-xl bg-white/5"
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
                className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-[#ff9f1c]/45"
              >
                <div className="relative overflow-hidden" style={{ aspectRatio: "2/3" }}>
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />

                  {/* ep badge */}
                  {item.episode !== null && item.episode !== undefined && (
                    <div className="absolute left-1.5 top-1.5 sm:left-2 sm:top-2">
                      <div
                        className="flex items-center gap-1 rounded-md px-1.5 py-0.5 shadow-sm sm:px-2"
                        style={{ background: "#ff9f1c" }}
                      >
                        <span className="text-[8px] font-black leading-none tracking-wide text-black sm:text-[9px]">
                          {item.isMovie ? "MOVIE" : `EP ${item.episode}`}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* status badge: Completed */}
                  {item.status === "Completed" && (
                    <div className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2">
                      <div className="rounded-md border border-white/10 bg-black/65 px-1.5 py-0.5 backdrop-blur-sm">
                        <span className="text-[7px] font-bold leading-none tracking-wide text-white/75 sm:text-[8px]">
                          END
                        </span>
                      </div>
                    </div>
                  )}

                  {/* bottom info */}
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
            ))}
          </div>
        )}

        {/* ── PAGINATION ── */}
        {!loading && (hasPrev || hasNext) && (
          <div className="mx-auto mt-8 flex max-w-md items-center justify-between px-4 md:px-6">
            {/* Prev */}
            <button
              onClick={() => hasPrev && goToPage(currentPage - 1)}
              disabled={!hasPrev}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold tracking-widest uppercase"
              style={{
                background: hasPrev ? "rgba(255,159,28,0.12)" : "rgba(255,255,255,0.04)",
                color: hasPrev ? "#ff9f1c" : "rgba(255,255,255,0.2)",
                border: hasPrev ? "1px solid rgba(255,159,28,0.25)" : "1px solid rgba(255,255,255,0.06)",
                cursor: hasPrev ? "pointer" : "not-allowed",
              }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M7.5 2L3.5 6L7.5 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Prev
            </button>

            {/* Page numbers */}
            <div className="flex items-center gap-1.5">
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
                    onClick={() => goToPage(page)}
                    className=""
                    style={{
                      width: isActive ? 28 : 22,
                      height: isActive ? 28 : 22,
                      borderRadius: isActive ? 8 : "50%",
                      background: isActive ? "#ff9f1c" : "rgba(255,255,255,0.06)",
                      border: isActive ? "none" : "1px solid rgba(255,255,255,0.08)",
                      color: isActive ? "#000" : "rgba(255,255,255,0.35)",
                      fontSize: 9,
                      fontWeight: 800,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                    }}
                  >
                    {page}
                  </button>
                );
              })}
            </div>

            {/* Next */}
            <button
              onClick={() => hasNext && goToPage(currentPage + 1)}
              disabled={!hasNext}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold tracking-widest uppercase"
              style={{
                background: hasNext ? "rgba(255,159,28,0.12)" : "rgba(255,255,255,0.04)",
                color: hasNext ? "#ff9f1c" : "rgba(255,255,255,0.2)",
                border: hasNext ? "1px solid rgba(255,159,28,0.25)" : "1px solid rgba(255,255,255,0.06)",
                cursor: hasNext ? "pointer" : "not-allowed",
              }}
            >
              Next
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M4.5 2L8.5 6L4.5 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>
        )}

        {/* Page info */}
        {!loading && total > 1 && (
          <p className="text-center text-[10px] text-white/20 mt-3 mb-2 tracking-widest">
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
