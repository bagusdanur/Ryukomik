"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import {
  getWatchDetailHref,
  useWatchBookmarkStore,
  WATCH_BOOKMARK_STATUS_META,
  WATCH_BOOKMARK_STATUS_ORDER,
  type WatchBookmarkStatus,
} from "@/store/watchBookmarkStore";

const TYPE_ACCENT: Record<"anime" | "donghua", string> = {
  anime: "#22d3ee",
  donghua: "#ff9f1c",
};

const TYPE_LABEL: Record<"anime" | "donghua", string> = {
  anime: "ANIME",
  donghua: "DONGHUA",
};

/**
 * Seksi "Watchlist Saya" di halaman /tonton.
 * Data murni dari localStorage (nol beban VPS), ukuran kartu seragam 3 kolom 2:3.
 */
export default function WatchBookmarkSection() {
  const bookmarks = useWatchBookmarkStore((state) => state.bookmarks);
  const [mounted, setMounted] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | WatchBookmarkStatus>("all");

  useEffect(() => {
    setMounted(true);
  }, []);

  const filtered = useMemo(() => {
    const list =
      statusFilter === "all"
        ? bookmarks
        : bookmarks.filter((entry) => entry.status === statusFilter);
    return list.slice(0, 12);
  }, [bookmarks, statusFilter]);

  if (!mounted || bookmarks.length === 0) return null;

  return (
    <section className="mt-7 scroll-mt-28 md:mt-9">
      <div className="mb-2.5 flex items-end justify-between gap-3 px-4 md:px-6">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-black sm:text-base md:text-lg">
            <Bookmark size={16} className="text-[var(--accent-2)]" />
            Watchlist Saya
            <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[9px] font-black text-white/65 sm:text-[10px]">
              {bookmarks.length}
            </span>
          </h2>
          <p className="mt-0.5 text-[10px] text-white/40 sm:text-xs">Anime &amp; donghua tersimpan di perangkat ini</p>
        </div>
        <Link
          prefetch={false}
          href="/bookmark-tonton"
          className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-white/60 transition hover:border-white/25 hover:bg-white/[0.07] hover:text-white sm:text-[11px]"
        >
          Kelola →
        </Link>
      </div>

      {/* Filter cepat status */}
      <div className="mb-3 flex flex-wrap gap-1.5 px-4 md:px-6">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-wider transition sm:px-3 sm:py-1.5 sm:text-[11px] ${
            statusFilter === "all"
              ? "border-[var(--accent)]/55 bg-[var(--accent)]/15 text-white"
              : "border-white/10 bg-white/[0.03] text-white/55 hover:text-white/85"
          }`}
        >
          Semua ({bookmarks.length})
        </button>
        {WATCH_BOOKMARK_STATUS_ORDER.map((status) => {
          const count = bookmarks.filter((b) => b.status === status).length;
          if (count === 0) return null;
          const meta = WATCH_BOOKMARK_STATUS_META[status];
          const active = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className="flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase tracking-wider transition sm:px-3 sm:py-1.5 sm:text-[11px]"
              style={
                active
                  ? { background: meta.bg, borderColor: meta.border, color: meta.text }
                  : {
                      background: "rgba(255,255,255,0.03)",
                      borderColor: "rgba(255,255,255,0.1)",
                      color: "rgba(255,255,255,0.55)",
                    }
              }
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.dot }} />
              {meta.short} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="mx-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-center text-xs text-white/45 md:mx-6">
          Belum ada judul pada status ini.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2.5 px-4 sm:grid-cols-4 sm:gap-3.5 md:grid-cols-5 md:px-6 lg:grid-cols-6">
          {filtered.map((item) => {
            const meta = WATCH_BOOKMARK_STATUS_META[item.status];
            return (
              <Link
                prefetch={false}
                key={item.key}
                href={getWatchDetailHref(item.type, item.slug)}
                className="rk-card-soft group block overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-white/25"
              >
                <div className="relative overflow-hidden" style={{ aspectRatio: "2/3" }}>
                  {item.thumbnail ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-white/5 text-[10px] font-black uppercase tracking-widest text-white/25">
                      No Image
                    </div>
                  )}

                  <div className="absolute left-1.5 top-1.5 sm:left-2 sm:top-2">
                    <div
                      className="rounded-md px-1.5 py-0.5 sm:px-2"
                      style={{ background: TYPE_ACCENT[item.type] }}
                    >
                      <span className="text-[8px] font-black leading-none tracking-wide text-black sm:text-[9px]">
                        {TYPE_LABEL[item.type]}
                      </span>
                    </div>
                  </div>

                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/85 to-transparent px-2 pb-2 pt-8 sm:px-2.5 sm:pb-2.5 sm:pt-12">
                    <div className="mb-0.5 flex items-center gap-1">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ background: meta.dot }}
                      />
                      <span
                        className="text-[7.5px] font-black uppercase tracking-wider sm:text-[8.5px]"
                        style={{ color: meta.text }}
                      >
                        {meta.short}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-[10px] font-bold leading-snug text-white sm:text-xs">
                      {item.title}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
