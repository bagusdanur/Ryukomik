"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { FiChevronLeft, FiChevronRight, FiSearch, FiStar } from "react-icons/fi";
import {
  dracinApiBase,
  dracinHref,
  DRACIN_SOURCE_TABS,
  type DracinSource,
} from "@/lib/dracinApi";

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

export default function DracinTerbaruClient({
  source = "default",
}: {
  source?: DracinSource;
}) {
  const [items, setItems] = useState<DracinCardItem[]>([]);
  const [genres, setGenres] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [selectedGenre, setSelectedGenre] = useState("");
  const [subOnly, setSubOnly] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadList = useCallback(async () => {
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
      if (Array.isArray(json.genres) && json.genres.length > 0) {
        setGenres(json.genres);
      }
    } catch {
      setError(true);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [page, selectedGenre, activeQuery, subOnly, source]);

  useEffect(() => {
    // ganti source -> mulai lagi dari halaman 1 tanpa filter genre dari source lain
    setPage(1);
    setSelectedGenre("");
    setGenres([]);
    setActiveQuery("");
  }, [source]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setActiveQuery(searchInput.trim());
  };

  const handleSelectGenre = (g: string) => {
    setPage(1);
    setSelectedGenre((prev) => (prev === g ? "" : g));
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] pb-28 text-white">
      {/* Header Banner */}
      <div className="px-4 pt-5 md:px-6 md:pt-7">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
              <span className="text-[10px] font-black uppercase tracking-[.18em] text-[#6ee7b7]">
                Drama Pendek China · Web Player
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight sm:text-2xl md:text-3xl">
              Katalog Dracin
            </h1>
            <p className="mt-1 text-[11.5px] text-white/50 sm:text-xs">
              {total > 0
                ? `${total.toLocaleString("id-ID")} judul drama pendek gratis langsung di browser tanpa APK.`
                : "Nonton drama pendek China (CEO, kerajaan, fantasi, balas dendam) gratis di browser."}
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
                placeholder="Cari judul dracin..."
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

        {/* Source tabs */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          {DRACIN_SOURCE_TABS.map((t) => {
            const active = t.key === source;
            return (
              <Link
                key={t.key}
                prefetch={false}
                href={t.key === "default" ? "/dracin/terbaru" : `/dracin/terbaru?source=${t.key}`}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                  active
                    ? "border-[#10b981] bg-[#10b981]/20 text-[#6ee7b7]"
                    : "border-white/10 bg-white/[0.03] text-white/60 hover:border-white/25 hover:text-white"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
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
            <p className="text-sm font-bold text-white/80">Gagal memuat katalog Dracin.</p>
            <p className="mt-1 text-xs text-white/45">Coba muat ulang beberapa saat lagi.</p>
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
                : "Tidak ada Dracin yang cocok dengan pencarianmu."}
            </p>
            <p className="mt-1 text-xs text-white/45">
              {subOnly
                ? "Coba pindah ke halaman berikutnya atau matikan filter Sub Indo Saja."
                : "Coba kata kunci atau genre lain."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 lg:grid-cols-6">
            {items.map((item) => (
              <Link
                key={item.id}
                prefetch={false}
                href={dracinHref(`/dracin/detail/${item.id}`, source)}
                className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-[#10b981]/45"
              >
                <div className="relative overflow-hidden bg-black/40" style={{ aspectRatio: "2/3" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                  />

                  {/* Top-left: Episode count */}
                  <div className="absolute left-1.5 top-1.5 sm:left-2 sm:top-2">
                    <div className="flex items-center gap-1 rounded-md bg-[#10b981] px-1.5 py-0.5 shadow-sm sm:px-2">
                      <span className="text-[8px] font-black leading-none tracking-wide text-black sm:text-[9px]">
                        {item.episode ? `${item.episode} EP` : "DRACIN"}
                      </span>
                    </div>
                  </div>

                  {/* Top-right: Rating or Sub Indo */}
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
