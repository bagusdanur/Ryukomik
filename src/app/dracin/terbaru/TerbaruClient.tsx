"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { FiChevronLeft, FiChevronRight, FiSearch, FiStar } from "react-icons/fi";
import {
  DEFAULT_DRACIN_SOURCE,
  dracinApiBase,
  dracinHref,
  getDracinSourceMeta,
  getVisibleDracinTabs,
  isAdultDracinSource,
  saveDramaCatalogReturnUrl,
  type DracinSource,
} from "@/lib/dracinApi";
import { ADULT_PREF_EVENT, isAdultHidden } from "@/utils/adultFilter";
import AgeGate from "@/components/anime/AgeGate";

export type DracinCardItem = {
  id: string;
  slug: string;
  title: string;
  thumbnail: string;
  episode?: number | null;
  rating?: string | null;
  subDub?: string;
  subtitleLabel?: string;
  hasSubIndo?: boolean;
  synopsis?: string;
  region?: string;
};

type DracinListResponse = {
  success?: boolean;
  page?: number;
  totalPages?: number;
  total?: number;
  genres?: string[];
  data?: DracinCardItem[];
};

function buildCatalogUrl(opts: {
  source: DracinSource;
  page: number;
  genre: string;
  q: string;
  subOnly: boolean;
}): string {
  const params = new URLSearchParams();
  if (opts.source !== DEFAULT_DRACIN_SOURCE) params.set("source", opts.source);
  if (opts.page > 1) params.set("page", String(opts.page));
  if (opts.genre) params.set("genre", opts.genre);
  if (opts.q) params.set("q", opts.q);
  if (opts.subOnly) params.set("subOnly", "1");
  const qs = params.toString();
  return qs ? `/dracin/terbaru?${qs}` : "/dracin/terbaru";
}

export default function DramaAiTerbaruClient({
  initialSource = DEFAULT_DRACIN_SOURCE,
  initialPage = 1,
  initialGenre = "",
  initialQuery = "",
  initialSubOnly = false,
}: {
  initialSource?: DracinSource;
  initialPage?: number;
  initialGenre?: string;
  initialQuery?: string;
  initialSubOnly?: boolean;
}) {
  const [hideAdult, setHideAdult] = useState(false);
  const [source, setSource] = useState<DracinSource>(initialSource);
  const [items, setItems] = useState<DracinCardItem[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [page, setPage] = useState<number>(Math.max(1, initialPage));
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedGenre, setSelectedGenre] = useState(initialGenre);
  const [subOnly, setSubOnly] = useState(initialSubOnly);
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const syncAdult = () => {
      const hidden = isAdultHidden();
      setHideAdult(hidden);
      if (hidden) {
        setSource((prev) => (isAdultDracinSource(prev) ? DEFAULT_DRACIN_SOURCE : prev));
      }
    };
    syncAdult();
    window.addEventListener(ADULT_PREF_EVENT, syncAdult);
    return () => window.removeEventListener(ADULT_PREF_EVENT, syncAdult);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      const sp = new URLSearchParams(window.location.search);
      const nextPage = Math.max(1, parseInt(sp.get("page") || "1", 10) || 1);
      const nextGenre = (sp.get("genre") || "").trim();
      const nextQ = (sp.get("q") || "").trim();
      const nextSubOnly = sp.get("subOnly") === "1";
      setPage(nextPage);
      setSelectedGenre(nextGenre);
      setActiveQuery(nextQ);
      setSearchInput(nextQ);
      setSubOnly(nextSubOnly);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const visibleTabs = useMemo(() => getVisibleDracinTabs(hideAdult), [hideAdult]);
  const activeMeta = useMemo(() => getDracinSourceMeta(source), [source]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const nextUrl = buildCatalogUrl({
      source,
      page,
      genre: selectedGenre,
      q: activeQuery,
      subOnly,
    });
    saveDramaCatalogReturnUrl(source, nextUrl);
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [source, page, selectedGenre, activeQuery, subOnly]);

  const loadList = useCallback(async () => {
    if (hideAdult && isAdultDracinSource(source)) return;
    setLoading(true);
    setError(false);
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (selectedGenre) params.set("genre", selectedGenre);
      if (activeQuery) params.set("q", activeQuery);
      if (subOnly) params.set("subOnly", "1");

      const res = await fetch(`${dracinApiBase(source)}/terbaru?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as DracinListResponse;
      setItems(Array.isArray(json.data) ? json.data : []);
      setTotalPages(Math.max(1, Number(json.totalPages || 1)));
      setTotal(Number(json.total || 0));
      setGenres(Array.isArray(json.genres) ? json.genres : []);
    } catch {
      setError(true);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [page, selectedGenre, activeQuery, subOnly, source, hideAdult]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const handleSelectSource = (nextSource: DracinSource) => {
    if (nextSource === source) return;
    setSource(nextSource);
    setPage(1);
    setSelectedGenre("");
    setGenres([]);
    setActiveQuery("");
    setSearchInput("");
    setSubOnly(false);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setActiveQuery(searchInput.trim());
  };

  const handleSelectGenre = (g: string) => {
    setPage(1);
    setSelectedGenre((prev) => (prev === g ? "" : g));
  };

  const isAdultActive = isAdultDracinSource(source) && !hideAdult;

  return (
    <div className="mx-auto w-full max-w-[1180px] pb-28 text-white">
      {isAdultActive && (
        <AgeGate denyHref="/dracin/terbaru" denyLabel="Tidak, Kembali ke Source 1" />
      )}

      {/* Header + Controls */}
      <div className="px-4 pt-5 md:px-6 md:pt-7">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              Drama AI
            </h1>
            <p className="mt-0.5 text-xs text-white/55">
              {activeMeta.label} ({activeMeta.hint})
              {total > 0 ? ` · ${total.toLocaleString("id-ID")} judul` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-60 sm:flex-none">
              <FiSearch
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari judul Drama AI..."
                className="rk-input h-9 w-full rounded-lg pl-9 pr-3 text-xs placeholder-white/40"
              />
            </form>

            <button
              type="button"
              onClick={() => {
                setPage(1);
                setSubOnly((v) => !v);
              }}
              className={`h-9 rounded-lg border px-3 text-xs font-semibold transition ${
                subOnly
                  ? "border-transparent bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[var(--line-soft)] bg-[var(--surface-1)] text-white/70 hover:border-[var(--line-strong)] hover:text-white"
              }`}
            >
              Sub Indo
            </button>
          </div>
        </div>

        {/* Clean Flat Segmented Source Picker (Source 1 - 4) */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {visibleTabs.map((tab) => {
            const active = tab.key === source;
            const isAdult = Boolean(tab.adult);
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleSelectSource(tab.key)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
                  active
                    ? "border-transparent bg-[var(--accent)] text-[var(--accent-fg)] font-bold"
                    : "border-[var(--line-soft)] bg-[var(--surface-1)] text-white/65 hover:border-[var(--line-strong)] hover:text-white"
                }`}
              >
                <span>{tab.label}</span>
                {isAdult && (
                  <span
                    className={`text-[10px] font-bold ${
                      active ? "text-rose-600" : "text-rose-400"
                    }`}
                  >
                    18+
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Genre chips */}
        {genres.length > 0 && (
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => {
                setPage(1);
                setSelectedGenre("");
              }}
              className={`shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                selectedGenre === ""
                  ? "border-white/25 bg-white/[0.12] text-white"
                  : "border-[var(--line-soft)] bg-transparent text-white/55 hover:text-white"
              }`}
            >
              Semua
            </button>
            {genres.map((g) => {
              const active = selectedGenre === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleSelectGenre(g)}
                  className={`shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "border-white/25 bg-white/[0.12] text-white"
                      : "border-[var(--line-soft)] bg-transparent text-white/55 hover:text-white"
                  }`}
                >
                  {g}
                </button>
              );
            })}
          </div>
        )}

        {(activeQuery || selectedGenre || subOnly) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-white/55">
            {activeQuery && <span>Cari: &ldquo;{activeQuery}&rdquo;</span>}
            {selectedGenre && <span>Genre: {selectedGenre}</span>}
            {subOnly && <span>Filter: Sub Indo</span>}
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setActiveQuery("");
                setSelectedGenre("");
                setSubOnly(false);
                setPage(1);
              }}
              className="font-semibold text-white underline underline-offset-2"
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {/* Grid */}
      <div className="mt-5 px-4 md:px-6">
        {loading ? (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 lg:grid-cols-6">
            {Array.from({ length: 18 }).map((_, i) => (
              <div
                key={i}
                className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)]"
                style={{ aspectRatio: "2/3" }}
              />
            ))}
          </div>
        ) : error ? (
          <div className="rk-card rounded-xl p-8 text-center">
            <p className="text-sm font-semibold text-white/85">Gagal memuat katalog Drama AI.</p>
            <p className="mt-1 text-xs text-white/50">
              Coba muat ulang atau pilih Source lain di atas.
            </p>
            <button
              type="button"
              onClick={() => void loadList()}
              className="rk-btn-primary mt-4 rounded-lg px-4 py-2 text-xs font-bold"
            >
              Coba Lagi
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rk-card rounded-xl p-8 text-center">
            <p className="text-sm font-semibold text-white/85">
              {subOnly
                ? "Tidak ada judul Sub Indo di halaman ini."
                : "Tidak ada Drama AI yang cocok."}
            </p>
            <p className="mt-1 text-xs text-white/50">
              {subOnly
                ? "Coba pindah halaman atau matikan filter Sub Indo."
                : "Coba kata kunci, genre, atau Source lain."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 lg:grid-cols-6">
            {items.map((item) => (
              <Link
                key={item.id}
                prefetch={false}
                href={dracinHref(`/dracin/detail/${item.id}`, source)}
                onClick={() => {
                  saveDramaCatalogReturnUrl(
                    source,
                    buildCatalogUrl({
                      source,
                      page,
                      genre: selectedGenre,
                      q: activeQuery,
                      subOnly,
                    }),
                  );
                }}
                className="rk-cover-card group"
              >
                <div className="rk-cover-frame" style={{ aspectRatio: "2/3" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />

                  <span className="rk-cover-badge absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold leading-none sm:left-2 sm:top-2 sm:text-[10px]">
                    {item.episode ? `${item.episode} EP` : "Drama AI"}
                  </span>

                  {item.rating && (
                    <span className="rk-cover-badge absolute right-1.5 top-1.5 flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold leading-none text-amber-300 sm:right-2 sm:top-2">
                      <FiStar size={8} className="fill-amber-400 text-amber-400" />
                      {item.rating}
                    </span>
                  )}

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-2 pb-2 pt-8 sm:px-2.5 sm:pb-2.5">
                    <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-white sm:text-xs">
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-[9.5px] text-white/55">
                      {item.hasSubIndo ? "Sub Indo" : item.subDub || "Mandarin"}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-7 flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="rk-btn-ghost inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold disabled:opacity-35"
            >
              <FiChevronLeft size={14} /> Sebelumnya
            </button>
            <span className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-3.5 py-2 text-xs font-bold tabular-nums text-white/80">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="rk-btn-ghost inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold disabled:opacity-35"
            >
              Berikutnya <FiChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
