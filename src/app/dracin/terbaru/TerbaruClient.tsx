"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { FiChevronLeft, FiChevronRight, FiLayers, FiSearch, FiStar } from "react-icons/fi";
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

  // Sinkronkan preferensi filter 18+ (sama seperti Hentai di TontonHeader)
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

  // Pastikan jika user navigasi via browser back/forward dengan ?page=3&source=... tetap tersinkron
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

  // Simpan posisi halaman & filter di URL + sessionStorage agar pas buka Detail lalu balik TIDAK reset ke halaman 1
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

      {/* Header Banner */}
      <div className="px-4 pt-5 md:px-6 md:pt-7">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: isAdultActive ? "#ff5078" : "#10b981" }}
              />
              <span
                className="text-[10px] font-black uppercase tracking-[.18em]"
                style={{ color: isAdultActive ? "#fda4af" : "#6ee7b7" }}
              >
                {activeMeta.label} · {activeMeta.hint}
                {isAdultActive ? " (18+)" : ""}
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight sm:text-2xl md:text-3xl">
              Katalog Drama AI
            </h1>
            <p className="mt-1 text-[11.5px] text-white/50 sm:text-xs">
              {total > 0
                ? `${total.toLocaleString("id-ID")} judul Drama AI gratis langsung di browser tanpa APK.`
                : "Nonton Drama AI pendek Sub Indo gratis langsung di browser tanpa APK."}
            </p>
          </div>

          {/* Search & Sub Indo Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64 sm:flex-none">
              <FiSearch
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari judul Drama AI..."
                className="h-9 w-full rounded-xl border border-white/10 bg-[var(--surface-1)] pl-9 pr-3 text-xs text-white placeholder-white/40 outline-none transition focus:border-[#10b981]/60"
              />
            </form>

            <button
              type="button"
              onClick={() => {
                setPage(1);
                setSubOnly((v) => !v);
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition active:scale-95 ${
                subOnly
                  ? "border-[#10b981] bg-[#10b981]/20 text-[#6ee7b7]"
                  : "border-white/10 bg-[var(--surface-1)] text-white/70 hover:border-white/25 hover:text-white"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${subOnly ? "bg-[#10b981]" : "bg-white/25"}`}
              />
              Sub Indo Saja
            </button>
          </div>
        </div>

        {/* Source Picker — rapi bergaya pemilih source Ryukomik */}
        <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[var(--surface-1)]/80 p-2.5 sm:p-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[.16em] text-white/45">
              <FiLayers size={11} className="text-[#10b981]" />
              Pilih Source Drama AI
            </span>
            <span className="text-[10px] font-semibold text-white/35">
              {visibleTabs.length} server aktif
            </span>
          </div>

          <div
            className={`grid gap-2 ${
              visibleTabs.length >= 4
                ? "grid-cols-2 sm:grid-cols-4"
                : visibleTabs.length === 3
                  ? "grid-cols-3"
                  : "grid-cols-2"
            }`}
          >
            {visibleTabs.map((tab) => {
              const active = tab.key === source;
              const isAdult = Boolean(tab.adult);
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleSelectSource(tab.key)}
                  className={`group flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition active:scale-[0.98] ${
                    active
                      ? isAdult
                        ? "border-[#ff5078]/70 bg-[#ff5078]/15 shadow-[0_0_20px_rgba(255,80,120,0.14)]"
                        : "border-[#10b981]/70 bg-[#10b981]/15 shadow-[0_0_20px_rgba(16,185,129,0.12)]"
                      : "border-white/[0.08] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-black tabular-nums ${
                      active
                        ? isAdult
                          ? "bg-[#ff5078] text-white"
                          : "bg-[#10b981] text-black"
                        : isAdult
                          ? "bg-[#ff5078]/15 text-[#ff8aa5]"
                          : "bg-white/[0.07] text-white/65 group-hover:text-white"
                    }`}
                  >
                    {tab.num}
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`truncate text-xs font-black ${
                          active
                            ? isAdult
                              ? "text-[#ffb3c6]"
                              : "text-[#6ee7b7]"
                            : "text-white/85"
                        }`}
                      >
                        {tab.label}
                      </span>
                      {isAdult && (
                        <span className="shrink-0 rounded bg-[#ff5078]/25 px-1 py-0.5 text-[8.5px] font-black leading-none text-[#ff8aa5]">
                          18+
                        </span>
                      )}
                    </div>
                    <span className="block truncate text-[10px] font-semibold text-white/40">
                      {tab.hint}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Genre chips */}
        {genres.length > 0 && (
          <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => {
                setPage(1);
                setSelectedGenre("");
              }}
              className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                selectedGenre === ""
                  ? "border-[#10b981] bg-[#10b981]/20 text-[#6ee7b7]"
                  : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25 hover:text-white"
              }`}
            >
              Semua Genre
            </button>
            {genres.map((g) => {
              const active = selectedGenre === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleSelectGenre(g)}
                  className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                    active
                      ? "border-[#10b981] bg-[#10b981]/20 text-[#6ee7b7]"
                      : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {g}
                </button>
              );
            })}
          </div>
        )}

        {(activeQuery || selectedGenre || subOnly) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-white/55">
            <span>Filter aktif:</span>
            {activeQuery && (
              <span className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 font-bold text-white">
                &ldquo;{activeQuery}&rdquo;
              </span>
            )}
            {selectedGenre && (
              <span className="rounded-md border border-[#10b981]/35 bg-[#10b981]/10 px-2 py-0.5 font-bold text-[#6ee7b7]">
                {selectedGenre}
              </span>
            )}
            {subOnly && (
              <span className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-300">
                Subtitle Indonesia
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setActiveQuery("");
                setSelectedGenre("");
                setSubOnly(false);
                setPage(1);
              }}
              className="text-[#6ee7b7] underline underline-offset-2 hover:text-white"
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
                className="animate-pulse rounded-xl border border-white/5 bg-white/[0.04]"
                style={{ aspectRatio: "2/3" }}
              />
            ))}
          </div>
        ) : error ? (
          <div className="rk-card rounded-2xl p-8 text-center">
            <p className="text-sm font-bold text-white/80">Gagal memuat katalog Drama AI.</p>
            <p className="mt-1 text-xs text-white/45">
              Coba muat ulang atau pindah ke Source lain di atas.
            </p>
            <button
              type="button"
              onClick={() => void loadList()}
              className="mt-4 rounded-xl bg-[#10b981] px-4 py-2 text-xs font-black text-black"
            >
              Coba Lagi
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rk-card rounded-2xl p-8 text-center">
            <p className="text-sm font-bold text-white/80">
              {subOnly
                ? "Tidak ada judul berlabel Subtitle Indonesia di halaman ini."
                : "Tidak ada Drama AI yang cocok dengan pencarianmu."}
            </p>
            <p className="mt-1 text-xs text-white/45">
              {subOnly
                ? "Coba pindah ke halaman berikutnya atau matikan filter Sub Indo Saja."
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
                className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-[#10b981]/45"
              >
                <div className="relative overflow-hidden bg-black/40" style={{ aspectRatio: "2/3" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />

                  {/* Top-left: Episode count */}
                  <div className="absolute left-1.5 top-1.5 sm:left-2 sm:top-2">
                    <div
                      className="flex items-center gap-1 rounded-md px-1.5 py-0.5 shadow-sm sm:px-2"
                      style={{ background: isAdultActive ? "#ff5078" : "#10b981" }}
                    >
                      <span
                        className={`text-[8px] font-black leading-none tracking-wide sm:text-[9px] ${
                          isAdultActive ? "text-white" : "text-black"
                        }`}
                      >
                        {item.episode ? `${item.episode} EP` : "DRAMA AI"}
                      </span>
                    </div>
                  </div>

                  {/* Top-right: Rating */}
                  {item.rating ? (
                    <div className="absolute right-1.5 top-1.5 flex items-center gap-0.5 rounded-md border border-white/10 bg-black/70 px-1.5 py-0.5 backdrop-blur-sm sm:right-2 sm:top-2">
                      <FiStar size={8} className="fill-amber-400 text-amber-400" />
                      <span className="text-[8px] font-black leading-none text-amber-300 sm:text-[9px]">
                        {item.rating}
                      </span>
                    </div>
                  ) : null}

                  {/* Bottom gradient info */}
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/88 to-transparent px-2 pb-2 pt-10 sm:px-2.5 sm:pb-2.5 sm:pt-12">
                    <div className="mb-1 flex items-center gap-1">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          item.hasSubIndo ? "bg-[#10b981]" : "bg-white/35"
                        }`}
                      />
                      <span
                        className={`truncate text-[7.5px] font-extrabold uppercase tracking-wider sm:text-[8.5px] ${
                          item.hasSubIndo ? "text-[#6ee7b7]" : "text-white/50"
                        }`}
                      >
                        {item.hasSubIndo ? "Sub Indo" : item.subDub || "Mandarin"}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-[10.5px] font-bold leading-snug text-white sm:text-xs">
                      {item.title}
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
              className="rk-btn-ghost inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-bold disabled:opacity-35"
            >
              <FiChevronLeft size={14} /> Sebelumnya
            </button>
            <span className="rounded-xl border border-white/10 bg-[var(--surface-1)] px-3.5 py-2 text-xs font-black tabular-nums text-white/80">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="rk-btn-ghost inline-flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-bold disabled:opacity-35"
            >
              Berikutnya <FiChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
