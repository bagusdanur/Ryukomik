import Link from "next/link";
import SearchBar from "./SearchBar";

const API_BASE = "https://apiv2.ryukomik.com";

type SearchParams = Promise<{
  q?: string | string[];
  page?: string | string[];
}>;

type AnimeSearchItem = {
  slug: string;
  title?: string;
  thumbnail?: string;
  rating?: string | number;
  type?: string;
  season?: string;
};

type AnimeSearchResult = {
  data?: AnimeSearchItem[];
  totalResults?: number;
  totalPages?: number;
  hasPrev?: boolean;
  hasNext?: boolean;
};

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

async function searchAnime(query: string, page = 1): Promise<AnimeSearchResult | null> {
  if (!query || query.trim().length < 2) return null;

  const params = new URLSearchParams();
  params.append("q", query.trim());
  if (page > 1) params.append("page", String(page));

  const res = await fetch(`${API_BASE}/animeid/search?${params.toString()}`, {
    next: { revalidate: 300, tags: [`search-${query}-${page}`] },
  });

  if (!res.ok) return null;
  return (await res.json()) as AnimeSearchResult;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const resolvedParams = await searchParams;
  const query = firstParam(resolvedParams?.q);
  const page = parseInt(firstParam(resolvedParams?.page), 10) || 1;

  const result = query ? await searchAnime(query, page) : null;
  const animeList = result?.data || [];
  const hasResults = animeList.length > 0;

  return (
    <div className="min-h-screen bg-[var(--background)] pb-24 text-white">
      <div className="mx-auto w-full max-w-[1180px]">
        {/* ── HERO ── */}
        <div className="px-4 pb-2 pt-6 md:px-6 md:pt-8">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />
              <span className="text-[10px] font-bold uppercase tracking-[.2em] text-[var(--accent-2)]">
                Pencarian Tontonan
              </span>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-0.5 text-[10px] font-black uppercase">
              <span className="rounded-md bg-cyan-400/20 px-2.5 py-1 text-[var(--accent-2)]">
                Anime
              </span>
              <Link
                href={query ? `/donghua/search?q=${encodeURIComponent(query)}` : "/donghua/search"}
                className="rounded-md px-2.5 py-1 text-white/55 transition hover:text-white"
              >
                Donghua
              </Link>
            </div>
          </div>

          <h1 className="text-[28px] font-black leading-none tracking-tight sm:text-[34px]">
            Cari <span className="text-[var(--accent-2)]">Anime</span>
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
            {/* Section label */}
            <div className="mb-3.5 flex items-center justify-between px-4 md:px-6">
              <span className="text-xs font-black uppercase tracking-[.15em] sm:text-sm">
                {hasResults ? "Hasil Pencarian" : "Tidak Ditemukan"}
              </span>
              {hasResults && (
                <span className="text-xs font-medium text-white/55">
                  {result?.totalResults ?? animeList.length} anime
                </span>
              )}
            </div>

            {hasResults ? (
              <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
                {animeList.map((anime) => (
                  <Link
                    prefetch={false}
                    href={`/anime/detail/${anime.slug}`}
                    key={anime.slug}
                    className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-cyan-400/40"
                  >
                    <div className="relative overflow-hidden" style={{ aspectRatio: "2/3" }}>
                      <img
                        src={anime.thumbnail}
                        alt={anime.title ?? "Anime"}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        loading="lazy"
                      />

                      {/* Rating badge */}
                      {anime.rating && (
                        <div className="absolute left-1.5 top-1.5 rounded-md bg-black/65 px-1.5 py-0.5 backdrop-blur-sm sm:left-2 sm:top-2">
                          <div className="flex items-center gap-1">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="#fbbf24" className="flex-shrink-0">
                              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                            </svg>
                            <span className="text-[10px] font-black leading-none tracking-wide text-yellow-400">
                              {anime.rating}
                            </span>
                          </div>
                        </div>
                      )}
                      {/* Type badge */}
                      {anime.type && (
                        <div className="absolute right-1.5 top-1.5 rounded-md bg-black/65 px-1.5 py-0.5 backdrop-blur-sm sm:right-2 sm:top-2">
                          <span className="text-[8.5px] font-black uppercase leading-none tracking-wider text-white/90">
                            {anime.type}
                          </span>
                        </div>
                      )}

                      {/* Bottom info */}
                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/85 to-transparent px-2 pb-2 pt-9 sm:px-2.5 sm:pb-2.5 sm:pt-12">
                        <div className="mb-0.5 flex items-center gap-1">
                          <div className="h-1 w-1 rounded-full sm:h-1.5 sm:w-1.5" style={{ background: "#4ade80" }} />
                          <span className="text-[7px] font-semibold uppercase tracking-widest text-white/50 sm:text-[8.5px]">
                            {anime.season && anime.season !== "NO SEASON" ? anime.season : "TBA"}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-[10px] font-bold leading-snug text-white sm:text-xs">
                          {anime.title}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              /* Empty State */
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

            {/* Pagination */}
            {result && result.totalPages && result.totalPages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-3 px-4 md:px-6">
                {result.hasPrev && (
                  <Link
                    href={`/anime/search?q=${encodeURIComponent(query)}&page=${page - 1}`}
                    className="rounded-xl border border-white/10 bg-[var(--surface-1)] px-4 py-2 text-xs font-bold text-white/70 transition hover:border-cyan-400/40 hover:text-white"
                  >
                    ← Prev
                  </Link>
                )}
                <span className="text-xs font-medium text-white/40">
                  {page} / {result.totalPages}
                </span>
                {result.hasNext && (
                  <Link
                    href={`/anime/search?q=${encodeURIComponent(query)}&page=${page + 1}`}
                    className="rounded-xl border border-white/10 bg-[var(--surface-1)] px-4 py-2 text-xs font-bold text-white/70 transition hover:border-cyan-400/40 hover:text-white"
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
