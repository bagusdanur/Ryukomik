"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import type { SourceId } from "@/config/sources";
import type { NormalizedGenreOption } from "@/lib/genreBackend";

export type GenreSourceTab = {
  id: SourceId;
  label: string;
  group: string;
  isAdult: boolean;
};

type GenreIndexClientProps = {
  initialSource: SourceId;
  initialGenres: NormalizedGenreOption[];
  sources: GenreSourceTab[];
};

function sourceChipText(src: GenreSourceTab): string {
  if (src.id === "project") return "Project";
  return `Source ${src.label}`;
}

export default function GenreIndexClient({
  initialSource,
  initialGenres,
  sources,
}: GenreIndexClientProps) {
  const router = useRouter();
  const [activeSource, setActiveSource] = useState<SourceId>(initialSource);
  const [genres, setGenres] = useState<NormalizedGenreOption[]>(initialGenres);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const cacheRef = useRef<Map<SourceId, NormalizedGenreOption[]>>(
    new Map([[initialSource, initialGenres]]),
  );
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function selectSource(nextSource: SourceId) {
    if (nextSource === activeSource) return;
    setActiveSource(nextSource);
    setError("");
    router.replace(`/genre?source=${encodeURIComponent(nextSource)}`, { scroll: false });

    const cached = cacheRef.current.get(nextSource);
    if (cached) {
      setGenres(cached);
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const res = await fetch(`/api/genres?source=${encodeURIComponent(nextSource)}`, {
        signal: controller.signal,
      });
      const json = (await res.json()) as {
        success?: boolean;
        genres?: NormalizedGenreOption[];
        error?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Gagal memuat daftar genre.");
      }
      const list = Array.isArray(json.genres) ? json.genres : [];
      cacheRef.current.set(nextSource, list);
      setGenres(list);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Gagal memuat daftar genre.");
      setGenres([]);
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return genres;
    return genres.filter(
      (g) => g.label.toLowerCase().includes(q) || g.slug.includes(q),
    );
  }, [genres, query]);

  const activeCfg = sources.find((s) => s.id === activeSource);

  return (
    <div className="rk-page rk-app-surface px-4 pb-24 pt-20 text-white">
      <div className="rk-shell">
        {/* Header */}
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent-2)]/75">
              Browse Multi-Source
            </p>
            <h1 className="text-2xl font-black text-white">Daftar Genre</h1>
            <p className="mt-1 text-xs text-white/50">
              Pilih source komik untuk melihat genre yang tersedia pada source tersebut.
            </p>
          </div>
          {!loading && genres.length > 0 && (
            <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold text-white/70">
              {genres.length} genre · {activeCfg ? sourceChipText(activeCfg) : activeSource}
            </span>
          )}
        </div>

        {/* Source Switcher */}
        <div className="mb-4 flex flex-wrap gap-1.5">
          {sources.map((src) => {
            const active = src.id === activeSource;
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => void selectSource(src.id)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-black uppercase tracking-wider transition active:scale-95 ${
                  active
                    ? src.isAdult
                      ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
                      : src.id === "project"
                        ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                        : "border-[var(--accent)]/60 bg-[var(--accent)]/20 text-white"
                    : "border-white/10 bg-[var(--surface-1)] text-white/60 hover:border-white/25 hover:text-white"
                }`}
              >
                <span>{sourceChipText(src)}</span>
                {src.isAdult && (
                  <span className="rounded bg-rose-500/30 px-1 py-0.5 text-[8.5px] font-black text-rose-200">
                    18+
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search Genre */}
        <div className="relative mb-5 sm:max-w-sm">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Cari genre di ${activeCfg ? sourceChipText(activeCfg) : activeSource}...`}
            className="w-full rounded-lg border border-white/12 bg-[var(--surface-1)] py-2.5 pl-9 pr-8 text-xs text-white outline-none placeholder:text-white/40 focus:border-[var(--accent)]/60"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
              aria-label="Hapus pencarian"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Genre Grid */}
        {loading ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {Array.from({ length: 20 }).map((_, idx) => (
              <div
                key={idx}
                className="h-11 animate-pulse rounded-xl border border-white/[0.06] bg-white/[0.04]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rk-state rounded-xl px-4 py-8 text-center text-sm text-rose-300">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rk-state rounded-xl px-5 py-10 text-center">
            <p className="text-sm font-semibold text-white/65">
              {genres.length === 0
                ? "Daftar genre untuk source ini sementara tidak tersedia."
                : `Tidak ada genre yang cocok dengan "${query}".`}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filtered.map((g) => (
              <Link
                key={`${activeSource}-${g.slug}`}
                prefetch={false}
                href={`/genre/${encodeURIComponent(g.slug)}?source=${encodeURIComponent(activeSource)}`}
                className="rk-card-soft group flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] px-3.5 py-3 text-left transition hover:border-[var(--accent)]/40 hover:bg-white/[0.05]"
              >
                <span className="truncate text-xs font-bold text-white/85 group-hover:text-white">
                  {g.label}
                </span>
                {typeof g.count === "number" && g.count > 0 && (
                  <span className="shrink-0 rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white/50">
                    {g.count.toLocaleString("id-ID")}
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
