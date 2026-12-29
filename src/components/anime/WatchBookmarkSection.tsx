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

const TYPE_LABEL: Record<"anime" | "donghua", string> = {
  anime: "Anime",
  donghua: "Donghua",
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
          <h2 className="rk-section-title flex items-center gap-2 text-[15px] font-bold sm:text-base">
            <Bookmark size={15} className="text-white/70" />
            Watchlist Saya
            <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-white/65">
              {bookmarks.length}
            </span>
          </h2>
          <p className="mt-0.5 text-[11px] text-white/45">Anime &amp; donghua tersimpan di perangkat ini</p>
        </div>
        <Link
          prefetch={false}
          href="/bookmark-tonton"
          className="text-xs font-semibold text-white/60 transition hover:text-white"
        >
          Kelola →
        </Link>
      </div>

      {/* Filter cepat status */}
      <div className="mb-3 flex flex-wrap gap-1.5 px-4 md:px-6">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
            statusFilter === "all"
              ? "border-transparent bg-[var(--accent)] text-[var(--accent-fg)]"
              : "border-[var(--line-soft)] bg-[var(--surface-1)] text-white/60 hover:text-white"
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
              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
                active
                  ? "border-transparent bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[var(--line-soft)] bg-[var(--surface-1)] text-white/60 hover:text-white"
              }`}
            >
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

                  <span className="rk-cover-badge absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold leading-none sm:left-2 sm:top-2 sm:text-[10px]">
                    {TYPE_LABEL[item.type]}
                  </span>

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-2 pb-2 pt-8 sm:px-2.5 sm:pb-2.5">
                    <p className="line-clamp-2 text-[11px] font-semibold leading-snug text-white sm:text-xs">
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-[9.5px] text-white/55">
                      {meta.short}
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
