"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import SeriesCard from "@/components/SeriesCard";
import Button from "@/components/Button";
import { DEFAULT_SOURCE, type SourceId } from "@/config/sources";
import type { GenreListingResult } from "@/lib/genreBackend";
import type { GenreSourceTab } from "../GenreIndexClient";

interface GenreClientProps {
  initialData: GenreListingResult;
  slug: string;
  title: string;
  sources: GenreSourceTab[];
}

function typeBadge(type?: string) {
  const t = (type || "").toLowerCase();
  if (t.includes("manhwa")) return "KR";
  if (t.includes("manhua")) return "CN";
  if (t.includes("manga")) return "JP";
  return "";
}

function typeFlag(type?: string): { src: string; label: string } | null {
  const t = (type || "").toLowerCase();
  if (t.includes("manhwa")) return { src: "/flags/kr.svg", label: "Korea" };
  if (t.includes("manhua")) return { src: "/flags/cn.svg", label: "China" };
  if (t.includes("manga")) return { src: "/flags/jp.svg", label: "Jepang" };
  return null;
}

function sourceChipText(src: GenreSourceTab): string {
  if (src.id === "project") return "Project";
  return `Source ${src.label}`;
}

function SkeletonCard() {
  return (
    <div className="space-y-2 animate-pulse">
      <div className="rk-cover-frame bg-white/5" />
      <div className="h-4 w-3/4 rounded bg-white/10" />
      <div className="h-3 w-1/2 rounded bg-white/5" />
    </div>
  );
}

export default function GenreClient({
  initialData,
  slug,
  title,
  sources,
}: GenreClientProps) {
  const searchParams = useSearchParams();
  const router = useRouter();

  const urlSource = (searchParams.get("source") as SourceId | null) || initialData.source;
  const activeSource: SourceId = sources.some((s) => s.id === urlSource)
    ? urlSource
    : initialData.source;
  const currentPage = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);

  const [data, setData] = useState<GenreListingResult>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const initialKeyRef = useRef(`${initialData.source}:${initialData.page}`);
  const firstMountRef = useRef(true);

  useEffect(() => {
    const key = `${activeSource}:${currentPage}`;
    if (firstMountRef.current) {
      firstMountRef.current = false;
      if (key === initialKeyRef.current) {
        setData(initialData);
        setLoading(false);
        setError(false);
        return;
      }
    }

    const controller = new AbortController();
    setLoading(true);
    setError(false);

    fetch(
      `/api/genres/${encodeURIComponent(slug)}?source=${encodeURIComponent(activeSource)}&page=${currentPage}`,
      { signal: controller.signal },
    )
      .then((res) => {
        if (!res.ok) throw new Error("Gagal memuat data genre");
        return res.json() as Promise<GenreListingResult>;
      })
      .then((json) => {
        setData(json);
        setLoading(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        console.error("Genre client fetch error:", err);
        setError(true);
        setLoading(false);
      });

    return () => controller.abort();
  }, [activeSource, currentPage, slug, initialData]);

  const navigate = useCallback(
    (nextSource: SourceId, nextPage: number) => {
      const qs = new URLSearchParams();
      if (nextSource !== DEFAULT_SOURCE) qs.set("source", nextSource);
      if (nextPage > 1) qs.set("page", String(nextPage));
      const query = qs.toString();
      router.push(`/genre/${encodeURIComponent(slug)}${query ? `?${query}` : ""}`);
    },
    [router, slug],
  );

  const results = data?.results || [];
  const hasNextPage = Boolean(data?.hasMore);
  const isEndOfPages = !loading && !error && results.length === 0 && currentPage > 1;
  const activeCfg = sources.find((s) => s.id === activeSource);
  const displayTitle = data?.genre?.label || title;

  return (
    <div className="rk-page rk-app-surface px-4 pb-24 pt-20 text-white">
      <div className="rk-shell">
        {/* Header */}
        <div className="mb-4">
          <Link
            href={`/genre?source=${encodeURIComponent(activeSource)}`}
            className="mb-2 inline-flex items-center gap-1 text-[11px] font-bold text-white/50 transition hover:text-[var(--accent-2)]"
          >
            <ChevronLeft size={13} />
            Semua Genre
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent-2)]/75">
                Genre · {activeCfg ? sourceChipText(activeCfg) : activeSource}
              </p>
              <h1 className="text-2xl font-black text-white">
                {displayTitle}
              </h1>
            </div>
            <span className="text-xs font-semibold text-white/50">
              Halaman {currentPage}
            </span>
          </div>
        </div>

        {/* Multi-Source Switcher */}
        <div className="mb-6 flex flex-wrap gap-1.5">
          {sources.map((src) => {
            const active = src.id === activeSource;
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => {
                  if (src.id !== activeSource) navigate(src.id, 1);
                }}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-black uppercase tracking-wider transition active:scale-95 ${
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
                  <span className="rounded bg-rose-500/30 px-1 py-0.5 text-[8px] font-black text-rose-200">
                    18+
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : error ? (
          <div className="rk-state rounded-xl px-4 py-8 text-center text-sm text-rose-300">
            Terjadi kesalahan saat memuat data dari {activeCfg ? sourceChipText(activeCfg) : activeSource}. Coba pilih source lain di atas atau muat ulang.
          </div>
        ) : isEndOfPages ? (
          <div className="rk-state rounded-xl px-5 py-8 text-center">
            <p className="text-sm leading-6 text-white/65">
              Tidak ada komik lagi di halaman {currentPage}.
            </p>
            <Button
              onClick={() => navigate(activeSource, currentPage - 1)}
              className="mt-4 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              ← Kembali ke Halaman {currentPage - 1}
            </Button>
          </div>
        ) : results.length === 0 ? (
          <div className="rk-state rounded-xl px-5 py-10 text-center">
            <p className="text-sm font-bold text-white/80">
              {data?.notSupportedInSource
                ? `Genre "${displayTitle}" belum tersedia di ${activeCfg ? sourceChipText(activeCfg) : activeSource}.`
                : `Belum ada komik ditemukan untuk genre "${displayTitle}" di ${activeCfg ? sourceChipText(activeCfg) : activeSource}.`}
            </p>
            <p className="mt-1.5 text-xs text-white/50">
              Coba pindah ke source lain di tombol atas, atau lihat daftar genre lengkap source ini.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <Link
                href={`/genre?source=${encodeURIComponent(activeSource)}`}
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-black text-white transition hover:brightness-110"
              >
                Lihat Genre {activeCfg ? sourceChipText(activeCfg) : activeSource}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
              {results.map((item, idx) => {
                const flag = typeFlag(item.type || item.typeGenre);
                return (
                  <SeriesCard
                    key={`${item.source}-${item.slug}-${idx}`}
                    href={item.href}
                    title={item.title}
                    image={item.image}
                    isAdult={item.isAdult === true}
                    badge={typeBadge(item.type || item.typeGenre)}
                    eyebrow={item.chapterLast}
                    meta={item.info}
                    corner={
                      flag ? (
                        <span className="absolute left-2 top-2 flex h-4 w-6 items-center justify-center overflow-hidden rounded-sm bg-transparent">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={flag.src}
                            alt={flag.label}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        </span>
                      ) : null
                    }
                  />
                );
              })}
            </div>

            {/* Pagination Controls */}
            <div className="mt-8 flex items-center justify-between border-t border-white/5 pt-6">
              {currentPage > 1 ? (
                <button
                  type="button"
                  onClick={() => navigate(activeSource, currentPage - 1)}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white/80 transition hover:bg-white/10"
                >
                  ← Prev
                </button>
              ) : (
                <span className="flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-white/5 bg-white/[0.02] px-4 py-2 text-xs font-bold uppercase tracking-widest text-white/25">
                  ← Prev
                </span>
              )}

              <span className="flex items-center gap-2 text-xs font-bold text-white/50">
                <span className="flex h-7 min-w-[2rem] items-center justify-center rounded-lg bg-[var(--accent)] px-2.5 text-xs font-extrabold text-white">
                  {currentPage}
                </span>
              </span>

              {hasNextPage ? (
                <button
                  type="button"
                  onClick={() => navigate(activeSource, currentPage + 1)}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white/80 transition hover:bg-white/10"
                >
                  Next →
                </button>
              ) : (
                <span className="flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-white/5 bg-white/[0.02] px-4 py-2 text-xs font-bold uppercase tracking-widest text-white/25">
                  Next →
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
