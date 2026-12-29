"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { FiSearch, FiStar } from "react-icons/fi";
import type { DracinCardItem } from "../terbaru/TerbaruClient";

const SUGGESTIONS = ["Serigala", "CEO", "Raja", "Reinkarnasi", "Dewi", "Kaisar", "Dendam"];

export default function DracinSearchClient() {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<DracinCardItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const runSearch = useCallback(async (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setQuery(clean);
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch(
        `https://apiv2.ryukomik.com/dracin/search?q=${encodeURIComponent(clean)}`,
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { data?: DracinCardItem[] };
      setItems(Array.isArray(json.data) ? json.data : []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const q = new URLSearchParams(window.location.search).get("q") || "";
    if (q.trim()) {
      setInput(q.trim());
      void runSearch(q.trim());
    }
  }, [runSearch]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(input);
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-5 text-white md:px-6 md:pt-7">
      <div className="max-w-2xl">
        <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#6ee7b7]">
          Pencarian Dracin
        </p>
        <h1 className="mt-1 text-xl font-black sm:text-2xl">Cari Drama Pendek China</h1>

        <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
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
              className="h-11 w-full rounded-xl border border-white/10 bg-[var(--surface-1)] pl-10 pr-4 text-sm text-white placeholder-white/40 outline-none transition focus:border-[#10b981]/60"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="h-11 shrink-0 rounded-xl bg-[#10b981] px-5 text-xs font-black text-black transition hover:brightness-110 active:scale-95 disabled:opacity-50"
          >
            {loading ? "Mencari..." : "Cari"}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-white/40">Populer:</span>
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setInput(s);
                void runSearch(s);
              }}
              className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-bold text-white/70 transition hover:border-[#10b981]/40 hover:text-[#6ee7b7]"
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
              className="animate-pulse rounded-xl border border-white/5 bg-white/[0.04]"
              style={{ aspectRatio: "2/3" }}
            />
          ))}
        </div>
      ) : searched ? (
        <div className="mt-6">
          <p className="mb-3 text-xs text-white/55">
            Menampilkan <strong className="text-white">{items.length}</strong> hasil untuk{" "}
            <strong className="text-[#6ee7b7]">&ldquo;{query}&rdquo;</strong>
          </p>
          {items.length === 0 ? (
            <div className="rk-card rounded-2xl p-8 text-center text-xs text-white/55">
              Tidak ditemukan Dracin dengan kata kunci tersebut. Coba kata kunci yang lebih singkat.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 lg:grid-cols-6">
              {items.map((item) => (
                <Link
                  key={item.id}
                  prefetch={false}
                  href={`/dracin/detail/${item.id}`}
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
                    <div className="absolute left-1.5 top-1.5 rounded-md bg-[#10b981] px-1.5 py-0.5 text-[8px] font-black text-black sm:left-2 sm:top-2 sm:text-[9px]">
                      {item.episode ? `${item.episode} EP` : "DRACIN"}
                    </div>
                    {item.rating && (
                      <div className="absolute right-1.5 top-1.5 flex items-center gap-0.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[8px] font-black text-amber-300 sm:right-2 sm:top-2 sm:text-[9px]">
                        <FiStar size={8} className="fill-amber-400 text-amber-400" />
                        {item.rating}
                      </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/88 to-transparent px-2 pb-2 pt-10">
                      <span
                        className={`block truncate text-[7.5px] font-extrabold uppercase tracking-wider ${
                          item.hasSubIndo ? "text-[#6ee7b7]" : "text-white/45"
                        }`}
                      >
                        {item.hasSubIndo ? "Sub Indo" : item.subDub || "Mandarin"}
                      </span>
                      <p className="mt-0.5 line-clamp-2 text-[10.5px] font-bold leading-snug text-white sm:text-xs">
                        {item.title}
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
