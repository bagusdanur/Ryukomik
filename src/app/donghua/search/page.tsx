import Link from "next/link";
import SearchBar from "./SearchBar";

const API_BASE = "https://apiv2.ryukomik.com";

type SearchParams = Promise<{
  q?: string | string[];
  page?: string | string[];
}>;

type DonghuaSearchItem = {
  title: string;
  episodeTitle?: string;
  slug: string;
  url?: string;
  thumbnail: string;
  type?: string;
  episode?: number | string | null;
  episodeLabel?: string;
  isEnd?: boolean;
  isMovie?: boolean;
  subDub?: string;
  status?: string;
};

type DonghuaSearchResult = {
  data?: DonghuaSearchItem[];
  totalPages?: number;
  totalResults?: number;
  hasNext?: boolean;
  hasPrev?: boolean;
  nextPage?: number | null;
  prevPage?: number | null;
};

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

async function searchDonghua(query: string, page = 1): Promise<DonghuaSearchResult | null> {
  if (!query || query.trim().length < 2) return null;

  const params = new URLSearchParams();
  params.append("q", query.trim());
  if (page > 1) params.append("page", String(page));

  const res = await fetch(`${API_BASE}/anichin/search?${params.toString()}`, {
    next: { revalidate: 300, tags: [`search-donghua-${query}-${page}`] },
  });

  if (!res.ok) return null;
  return (await res.json()) as DonghuaSearchResult;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const resolvedParams = await searchParams;
  const query = firstParam(resolvedParams?.q);
  const page = parseInt(firstParam(resolvedParams?.page), 10) || 1;

  const result = query ? await searchDonghua(query, page) : null;
  const donghuaList = result?.data || [];
  const hasResults = donghuaList.length > 0;

  return (
    <div className="min-h-screen bg-[var(--background)] pb-24 text-white">
      <div className="mx-auto w-full max-w-[1180px]">
        {/* ── HERO ── */}
        <div className="px-4 pb-2 pt-6 md:px-6 md:pt-8">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full bg-[#ff9f1c]" />
              <span className="text-[10px] font-bold uppercase tracking-[.2em] text-[#ffb547]">
                Pencarian Tontonan
              </span>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-0.5 text-[10px] font-black uppercase">
              <Link
                href={query ? `/anime/search?q=${encodeURIComponent(query)}` : "/anime/search"}
                className="rounded-md px-2.5 py-1 text-white/55 transition hover:text-white"
              >
                Anime
              </Link>
              <span className="rounded-md bg-[#ff9f1c]/20 px-2.5 py-1 text-[#ffb547]">
                Donghua
              </span>
            </div>
          </div>

          <h1 className="text-[28px] font-black leading-none tracking-tight sm:text-[34px]">
            Cari <span className="text-[#ff9f1c]">Donghua</span>
          </h1>

          {query && (
            <p className="mt-1.5 text-xs text-white/55">
              Hasil untuk &ldquo;{query}&rdquo;
            </p>
          )}
        </div>

        {/* ── SEARCH BAR ── */}
        <div className="mb-6 max-w-2xl px-4 md:px-6">
          <SearchBar initialQuery={query} />
        </div>

        {/* ── RESULTS ── */}
        {query && (
          <>
            <div className="mb-3.5 flex items-center justify-between px-4 md:px-6">
              <span className="text-xs font-black uppercase tracking-[.15em] sm:text-sm">
                {hasResults ? "Hasil Pencarian" : "Tidak Ditemukan"}
              </span>
              {hasResults && (
                <span className="text-xs font-medium text-white/55">
                  {result?.totalResults ?? donghuaList.length} donghua
                </span>
              )}
            </div>

            {hasResults ? (
              <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
                {donghuaList.map((donghua) => (
                  <Link
                    prefetch={false}
                    href={`/donghua/detail/${donghua.slug}`}
                    key={donghua.slug}
                    className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-[#ff9f1c]/45"
                  >
                    <div className="relative overflow-hidden" style={{ aspectRatio: "2/3" }}>
                      <img
                        src={donghua.thumbnail}
                        alt={donghua.title ?? "Donghua"}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        loading="lazy"
                      />

                      {donghua.episodeLabel && (
                        <div className="absolute left-1.5 top-1.5 sm:left-2 sm:top-2">
                          <div className="flex items-center gap-1 rounded-md px-1.5 py-0.5 shadow-sm sm:px-2" style={{ background: "#ff9f1c" }}>
                            <span className="text-[8px] font-black uppercase leading-none tracking-wide text-black sm:text-[9px]">
                              {donghua.episodeLabel}
                            </span>
                          </div>
                        </div>
                      )}

                      {donghua.status === "Completed" && (
                        <div className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2">
                          <div className="rounded-md border border-white/10 bg-black/65 px-1.5 py-0.5 backdrop-blur-sm">
                            <span className="text-[7px] font-bold leading-none tracking-wide text-white/75 sm:text-[8px]">
                              END
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/85 to-transparent px-2 pb-2 pt-9 sm:px-2.5 sm:pb-2.5 sm:pt-12">
                        <div className="mb-0.5 flex items-center gap-1">
                          <div
                            className="h-1 w-1 rounded-full sm:h-1.5 sm:w-1.5"
                            style={{ background: donghua.status === "Completed" ? "#888" : "#4ade80" }}
                          />
                          <span className="text-[7px] font-semibold uppercase tracking-widest text-white/50 sm:text-[8.5px]">
                            {donghua.subDub || "SUB"}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-[10px] font-bold leading-snug text-white sm:text-xs">
                          {donghua.title}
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

            {result && result.totalPages && result.totalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-3 px-4 md:px-6">
                {result.hasPrev && (
                  <Link
                    href={`/donghua/search?q=${encodeURIComponent(query)}&page=${page - 1}`}
                    className="rounded-xl border border-white/10 bg-[var(--surface-1)] px-4 py-2 text-xs font-bold text-white/70 transition hover:border-[#ff9f1c]/40 hover:text-white"
                  >
                    ← Prev
                  </Link>
                )}
                <span className="text-xs font-medium text-white/40">
                  {page} / {result.totalPages}
                </span>
                {result.hasNext && (
                  <Link
                    href={`/donghua/search?q=${encodeURIComponent(query)}&page=${page + 1}`}
                    className="rounded-xl border border-white/10 bg-[var(--surface-1)] px-4 py-2 text-xs font-bold text-white/70 transition hover:border-[#ff9f1c]/40 hover:text-white"
                  >
                    Next →
                  </Link>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
