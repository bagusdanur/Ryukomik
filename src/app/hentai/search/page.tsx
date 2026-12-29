import Link from "next/link";
import { nekoImg } from "@/utils/neko";
import HentaiSearchBar from "./SearchBar";

type SearchParams = Promise<{
  q?: string | string[];
  page?: string | string[];
}>;

type HentaiSearchItem = {
  slug: string;
  title?: string;
  thumbnail?: string;
  tag?: string;
  latestEpisode?: string | number | null;
};

type HentaiSearchPagination = {
  currentPage?: number;
  totalPages?: number;
  hasPrev?: boolean;
  hasNext?: boolean;
  prevPage?: number;
  nextPage?: number;
};

type HentaiSearchResult = {
  data?: HentaiSearchItem[];
  total?: number;
  pagination?: HentaiSearchPagination;
};

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

async function searchHentai(query: string, page = 1): Promise<HentaiSearchResult | null> {
  if (!query || query.trim().length < 2) return null;

  const params = new URLSearchParams();
  params.append("q", query.trim());
  if (page > 1) params.append("page", String(page));

  const res = await fetch(
    `https://apiv2.ryukomik.com/nekopoi/search?${params.toString()}`,
    { next: { revalidate: 300 } },
  );
  if (!res.ok) return null;
  return (await res.json()) as HentaiSearchResult;
}

export default async function HentaiSearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const resolvedParams = await searchParams;
  const query = firstParam(resolvedParams?.q);
  const page = parseInt(firstParam(resolvedParams?.page), 10) || 1;

  const result = query ? await searchHentai(query, page) : null;
  const list = result?.data || [];
  const hasResults = list.length > 0;
  const pagination = result?.pagination ?? {};

  return (
    <div className="min-h-screen bg-[var(--background)] pb-24 text-white">
      <div className="mx-auto w-full max-w-[1180px]">
        {/* ── HERO ── */}
        <div className="px-4 pb-2 pt-6 md:px-6 md:pt-8">
          <div className="mb-1.5 flex items-center gap-2">
            <div className="h-1.5 w-1.5 rounded-full bg-[#ff5078]" />
            <span className="text-[10px] font-bold uppercase tracking-[.2em] text-[#ffb3c6]">
              Pencarian · 18+
            </span>
          </div>
          <h1 className="text-[28px] font-black leading-none tracking-tight sm:text-[34px]">
            Cari <span className="text-[#ff5078]">Hentai</span>
          </h1>
          {query && (
            <p className="mt-1.5 text-xs text-white/50">
              Hasil untuk &quot;{query}&quot;
            </p>
          )}
        </div>

        {/* ── SEARCH BAR ── */}
        <div className="mb-6 max-w-2xl px-4 md:px-6">
          <HentaiSearchBar initialQuery={query} />
        </div>

        {/* ── RESULTS ── */}
        {query && (
          <>
            <div className="mb-3.5 flex items-center justify-between px-4 md:px-6">
              <span className="text-xs font-black uppercase tracking-[.15em] sm:text-sm">
                {hasResults ? "Hasil Pencarian" : "Tidak Ditemukan"}
              </span>
              {hasResults && (
                <span className="text-xs font-medium text-white/45">
                  {result?.total ?? list.length} hasil
                </span>
              )}
            </div>

            {hasResults ? (
              <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
                {list.map((item) => (
                  <Link
                    prefetch={false}
                    href={`/hentai/episode/${item.slug}`}
                    key={item.slug}
                    className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-[#ff5078]/45"
                  >
                    <div className="relative overflow-hidden" style={{ aspectRatio: "2/3" }}>
                      <img
                        src={nekoImg(item.thumbnail)}
                        alt={item.title ?? "Hentai"}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        loading="lazy"
                      />

                      <div className="absolute left-1.5 right-1.5 top-1.5 flex items-center justify-between sm:left-2 sm:right-2 sm:top-2">
                        {item.tag ? (
                          <span
                            className="rounded px-1.5 py-0.5 text-[7px] font-black leading-none tracking-wide text-white sm:text-[8px]"
                            style={{
                              background:
                                item.tag === "UNCENSORED"
                                  ? "#f59e0b"
                                  : item.tag === "4K"
                                    ? "#3b82f6"
                                    : item.tag === "3D" || item.tag === "L2D"
                                      ? "#8b5cf6"
                                      : "#ff5078",
                            }}
                          >
                            {item.tag === "NEW Release" ? "NEW" : item.tag}
                          </span>
                        ) : (
                          <div />
                        )}

                        {item.latestEpisode !== null && item.latestEpisode !== undefined && (
                          <span className="rounded bg-black/65 px-1.5 py-0.5 text-[7px] font-black leading-none tracking-wide text-white/90 backdrop-blur-sm sm:text-[8px]">
                            EP {item.latestEpisode}
                          </span>
                        )}
                      </div>

                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/85 to-transparent px-2 pb-2 pt-9 sm:px-2.5 sm:pb-2.5 sm:pt-12">
                        <div className="mb-0.5 flex items-center gap-1">
                          <div className="h-1 w-1 rounded-full sm:h-1.5 sm:w-1.5" style={{ background: "#ff5078" }} />
                          <span className="text-[7px] font-semibold uppercase tracking-widest text-white/50 sm:text-[8.5px]">
                            Hentai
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
            ) : (
              <div className="px-4 py-16 text-center md:px-6">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-xl border border-white/5 bg-[var(--surface-1)]">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-white/25">
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.35-4.35" />
                  </svg>
                </div>
                <p className="mb-1 text-sm font-medium text-white/50">
                  &quot;{query}&quot; tidak ditemukan
                </p>
                <p className="text-xs text-white/30">Coba cari dengan kata kunci lain</p>
              </div>
            )}

            {/* ── PAGINATION ── */}
            {pagination.totalPages && pagination.totalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-3 px-4 md:px-6">
                {pagination.hasPrev ? (
                  <Link
                    href={`/hentai/search?q=${encodeURIComponent(query)}&page=${pagination.prevPage}`}
                    className="rounded-xl border border-white/10 bg-[var(--surface-1)] px-4 py-2 text-xs font-bold text-white/75 transition hover:border-[#ff5078]/40 hover:text-white"
                  >
                    ← Prev
                  </Link>
                ) : null}
                <span className="text-xs font-medium text-white/40">
                  {pagination.currentPage} / {pagination.totalPages}
                </span>
                {pagination.hasNext ? (
                  <Link
                    href={`/hentai/search?q=${encodeURIComponent(query)}&page=${pagination.nextPage}`}
                    className="rounded-xl border border-white/10 bg-[var(--surface-1)] px-4 py-2 text-xs font-bold text-white/75 transition hover:border-[#ff5078]/40 hover:text-white"
                  >
                    Next →
                  </Link>
                ) : null}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
