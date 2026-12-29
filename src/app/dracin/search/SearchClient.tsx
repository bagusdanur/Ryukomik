"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { FiSearch, FiStar } from "react-icons/fi";
import type { DracinCardItem } from "../terbaru/TerbaruClient";
import {
  DEFAULT_DRACIN_SOURCE,
  dracinApiBase,
  dracinHref,
  getVisibleDracinTabs,
  isAdultDracinSource,
  type DracinSource,
} from "@/lib/dracinApi";
import { ADULT_PREF_EVENT, isAdultHidden } from "@/utils/adultFilter";
import AgeGate from "@/components/anime/AgeGate";

const SUGGESTIONS = ["Serigala", "CEO", "Raja", "Reinkarnasi", "Dewi", "Kaisar", "Dendam"];

export default function DramaAiSearchClient({
  initialSource = DEFAULT_DRACIN_SOURCE,
}: {
  initialSource?: DracinSource;
}) {
  const [hideAdult, setHideAdult] = useState(false);
  const [source, setSource] = useState<DracinSource>(initialSource);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<DracinCardItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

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

  const visibleTabs = useMemo(() => getVisibleDracinTabs(hideAdult), [hideAdult]);
  const isAdultActive = isAdultDracinSource(source) && !hideAdult;

  const runSearch = useCallback(
    async (q: string, targetSource: DracinSource = source) => {
      const clean = q.trim();
      if (!clean) return;
      setQuery(clean);
      setLoading(true);
      setSearched(true);
      try {
        const res = await fetch(
          `${dracinApiBase(targetSource)}/search?q=${encodeURIComponent(clean)}`,
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as { data?: DracinCardItem[] };
        setItems(Array.isArray(json.data) ? json.data : []);
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
      }
    },
    [source],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("q") || "";
    if (q.trim()) {
      setInput(q.trim());
      void runSearch(q.trim(), source);
    }
  }, [runSearch, source]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(input, source);
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-5 text-white md:px-6 md:pt-7">
      {isAdultActive && (
        <AgeGate denyHref="/dracin/search" denyLabel="Tidak, Kembali ke Source 1" />
      )}

      <div className="max-w-2xl">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Cari Drama AI</h1>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {visibleTabs.map((tab) => {
            const active = tab.key === source;
            const isAdult = Boolean(tab.adult);
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setSource(tab.key);
                  if (query.trim()) void runSearch(query, tab.key);
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
                  active
                    ? "border-transparent bg-[var(--accent)] font-bold text-[var(--accent-fg)]"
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

        <form onSubmit={handleSubmit} className="mt-3.5 flex gap-2">
          <div className="relative flex-1">
            <FiSearch
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40"
            />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ketik judul, mis. Raja Serigala, CEO, Dewi..."
              className="rk-input h-10 w-full rounded-lg pl-10 pr-4 text-sm placeholder-white/40"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rk-btn-primary h-10 shrink-0 rounded-lg px-5 text-xs font-bold disabled:opacity-50"
          >
            {loading ? "Mencari..." : "Cari"}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-white/45">Populer:</span>
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setInput(s);
                void runSearch(s, source);
              }}
              className="rk-chip rounded-md px-2.5 py-1 text-[11px] font-medium"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mt-6 grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)]"
              style={{ aspectRatio: "2/3" }}
            />
          ))}
        </div>
      ) : searched ? (
        <div className="mt-6">
          <p className="mb-3 text-xs text-white/55">
            {items.length} hasil untuk &ldquo;{query}&rdquo;
          </p>
          {items.length === 0 ? (
            <div className="rk-card rounded-xl p-8 text-center text-xs text-white/55">
              Tidak ditemukan Drama AI dengan kata kunci tersebut. Coba kata kunci lain atau ganti Source.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 lg:grid-cols-6">
              {items.map((item) => (
                <Link
                  key={item.id}
                  prefetch={false}
                  href={dracinHref(`/dracin/detail/${item.id}`, source)}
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
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-2 pb-2 pt-8">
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
        </div>
      ) : null}
    </div>
  );
}
