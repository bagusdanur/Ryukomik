"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Clock, Search, Trash2, X } from "lucide-react";
import WatchSyncBar from "@/components/anime/WatchSyncBar";
import {
  getWatchDetailHref,
  nextWatchBookmarkStatus,
  useWatchBookmarkStore,
  WATCH_BOOKMARK_STATUS_META,
  WATCH_BOOKMARK_STATUS_ORDER,
  type WatchBookmarkItem,
  type WatchBookmarkStatus,
  type WatchBookmarkType,
} from "@/store/watchBookmarkStore";

const TYPE_ACCENT: Record<WatchBookmarkType, string> = {
  anime: "#22d3ee",
  donghua: "#ff9f1c",
};

const TYPE_LABEL: Record<WatchBookmarkType, string> = {
  anime: "ANIME",
  donghua: "DONGHUA",
};

type PendingDelete =
  | { kind: "single"; item: WatchBookmarkItem }
  | { kind: "all" }
  | null;

export default function WatchBookmarkClient() {
  const bookmarks = useWatchBookmarkStore((state) => state.bookmarks);
  const setStatus = useWatchBookmarkStore((state) => state.setStatus);
  const removeBookmark = useWatchBookmarkStore((state) => state.removeBookmark);
  const clearBookmarks = useWatchBookmarkStore((state) => state.clearBookmarks);

  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | WatchBookmarkType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | WatchBookmarkStatus>("all");
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookmarks.filter((item) => {
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (q && !item.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [bookmarks, query, typeFilter, statusFilter]);

  const statusCounts = useMemo(() => {
    const base =
      typeFilter === "all"
        ? bookmarks
        : bookmarks.filter((entry) => entry.type === typeFilter);
    return {
      all: base.length,
      watching: base.filter((b) => b.status === "watching").length,
      plan: base.filter((b) => b.status === "plan").length,
      completed: base.filter((b) => b.status === "completed").length,
    };
  }, [bookmarks, typeFilter]);

  function confirmDeleteAction() {
    if (!pendingDelete) return;
    if (pendingDelete.kind === "all") {
      clearBookmarks();
    } else {
      removeBookmark(pendingDelete.item.key);
    }
    setPendingDelete(null);
  }

  return (
    <div className="rk-page px-4 pb-24 pt-20 text-white md:px-18">
      <div className="rk-shell">
        {/* Header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-black">
              <Bookmark size={20} className="text-[var(--accent-2)]" />
              Bookmark Tonton
            </h1>
            <p className="mt-1 text-xs text-white/50">
              Watchlist anime &amp; donghua tersimpan di perangkat ini. Ketuk status di kartu untuk mengganti tahap tontonan.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/riwayat-tonton"
              className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-bold text-white/80 transition hover:bg-white/[0.09] hover:text-white"
            >
              <Clock size={13} />
              Riwayat
            </Link>
            {mounted && bookmarks.length > 0 && (
              <button
                type="button"
                onClick={() => setPendingDelete({ kind: "all" })}
                className="rounded-lg bg-rose-500 px-3.5 py-2 text-xs font-black text-white transition hover:bg-rose-400"
              >
                Hapus semua
              </button>
            )}
          </div>
        </div>

        <div className="mb-4 h-px bg-white/10" />

        <WatchSyncBar />

        {/* Search + Filter */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari judul anime atau donghua..."
              className="w-full rounded-lg border border-white/12 bg-white/[0.04] py-2 pl-9 pr-8 text-xs text-white outline-none placeholder:text-white/40 focus:border-[var(--accent)]/60"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
                aria-label="Bersihkan pencarian"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", "Semua"],
                ["anime", "Anime"],
                ["donghua", "Donghua"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={`rounded-lg border px-3 py-1.5 text-[10.5px] font-black uppercase tracking-wider transition ${
                  typeFilter === key
                    ? "border-[var(--accent)]/55 bg-[var(--accent)]/15 text-white"
                    : "border-white/10 bg-white/[0.03] text-white/55 hover:text-white/85"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Status tabs */}
        <div className="mb-5 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`rounded-lg border px-3 py-1.5 text-[10.5px] font-black uppercase tracking-wider transition ${
              statusFilter === "all"
                ? "border-white/30 bg-white/12 text-white"
                : "border-white/10 bg-white/[0.03] text-white/55 hover:text-white/85"
            }`}
          >
            Semua ({mounted ? statusCounts.all : 0})
          </button>
          {WATCH_BOOKMARK_STATUS_ORDER.map((status) => {
            const meta = WATCH_BOOKMARK_STATUS_META[status];
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[10.5px] font-black uppercase tracking-wider transition"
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
                {meta.label} ({mounted ? statusCounts[status] : 0})
              </button>
            );
          })}
        </div>

        {/* Grid */}
        {!mounted ? null : filtered.length === 0 ? (
          <div className="rk-card-soft rounded-xl px-5 py-12 text-center">
            <p className="text-sm font-bold text-white/70">
              {bookmarks.length === 0
                ? "Belum ada anime atau donghua di watchlist kamu."
                : "Tidak ada judul yang cocok dengan filter."}
            </p>
            <p className="mt-1 text-xs text-white/45">
              Buka halaman detail anime atau donghua lalu tekan tombol Simpan ke Watchlist.
            </p>
            <Link
              href="/tonton"
              className="mt-4 inline-flex items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-black text-white transition hover:brightness-110"
            >
              Jelajahi Tontonan
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
            {filtered.map((item) => {
              const meta = WATCH_BOOKMARK_STATUS_META[item.status];
              return (
                <div key={item.key} className="group relative flex flex-col">
                  <Link
                    prefetch={false}
                    href={getWatchDetailHref(item.type, item.slug)}
                    className="rk-card-soft block overflow-hidden rounded-xl"
                  >
                    <div className="relative" style={{ aspectRatio: "2/3" }}>
                      {item.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-white/5 text-[10px] font-black uppercase tracking-widest text-white/20">
                          No Image
                        </div>
                      )}

                      <div className="absolute left-1.5 top-1.5">
                        <div
                          className="rounded-md px-1.5 py-0.5"
                          style={{ background: TYPE_ACCENT[item.type] }}
                        >
                          <span className="text-[8px] font-black leading-none tracking-wide text-black">
                            {TYPE_LABEL[item.type]}
                          </span>
                        </div>
                      </div>

                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[#090a12] via-[#090a12]/85 to-transparent px-2 pb-2 pt-8">
                        <p className="line-clamp-2 text-[10.5px] font-bold leading-snug text-white">
                          {item.title}
                        </p>
                      </div>
                    </div>
                  </Link>

                  {/* Tombol hapus (dengan modal konfirmasi) */}
                  <button
                    type="button"
                    onClick={() => setPendingDelete({ kind: "single", item })}
                    className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-md border border-white/15 bg-black/70 text-white/75 transition hover:border-rose-400/50 hover:bg-rose-500/80 hover:text-white"
                    aria-label={`Hapus ${item.title}`}
                    title="Hapus dari bookmark"
                  >
                    <Trash2 size={11} />
                  </button>

                  {/* Pil ganti status cepat */}
                  <button
                    type="button"
                    onClick={() => setStatus(item.key, nextWatchBookmarkStatus(item.status))}
                    className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[9.5px] font-black uppercase tracking-wider transition hover:brightness-110 active:scale-95"
                    style={{
                      background: meta.bg,
                      borderColor: meta.border,
                      color: meta.text,
                    }}
                    title="Ketuk untuk ganti status"
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.dot }} />
                    {meta.short}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Konfirmasi Hapus (anti-kepencet) */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-[100] grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="watch-bookmark-delete-title"
        >
          <button
            type="button"
            aria-label="Tutup modal"
            onClick={() => setPendingDelete(null)}
            className="absolute inset-0"
          />
          <div className="relative z-10 w-full max-w-sm rounded-xl border border-white/12 bg-[var(--surface-1)] p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-rose-400/30 bg-rose-500/15 text-rose-300">
                  <Trash2 size={16} />
                </span>
                <div>
                  <h2
                    id="watch-bookmark-delete-title"
                    className="text-sm font-black text-white"
                  >
                    {pendingDelete.kind === "all"
                      ? "Hapus semua bookmark?"
                      : "Hapus dari Watchlist?"}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-white/50">
                    Tindakan ini tidak dapat dibatalkan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="grid h-7 w-7 place-items-center rounded-lg bg-white/5 text-white/60 hover:text-white"
                aria-label="Tutup"
              >
                <X size={14} />
              </button>
            </div>

            <p className="mt-3 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-xs leading-relaxed text-white/75">
              {pendingDelete.kind === "all" ? (
                <>
                  Semua <span className="font-black text-white">{bookmarks.length}</span> judul
                  anime &amp; donghua di watchlist perangkat ini akan dihapus.
                </>
              ) : (
                <>
                  Hapus <span className="font-black text-white">{pendingDelete.item.title}</span>{" "}
                  dari daftar Bookmark Tonton kamu?
                </>
              )}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border border-white/12 bg-white/[0.04] py-2.5 text-xs font-bold text-white/80 transition hover:bg-white/[0.09] hover:text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmDeleteAction}
                className="rounded-lg bg-rose-500 py-2.5 text-xs font-black text-white transition hover:bg-rose-400"
              >
                Ya, hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
