"use client";

import { useEffect, useMemo, useState } from "react";
import { FiTrash2 } from "react-icons/fi";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import HistoryThumb from "@/components/history/HistoryThumb";
import PushOptInBanner from "@/components/PushOptInBanner";
import {
  BOOKMARK_STATUS_META,
  BOOKMARK_STATUS_ORDER,
  clearBookmarksLocal,
  nextBookmarkStatus,
  normalizeBookmarkStatus,
  pullAndMergeBookmarks,
  removeBookmarkLocal,
  scheduleBookmarkSync,
  setBookmarkStatusLocal,
  type BookmarkStatus,
  type LocalBookmark,
} from "@/utils/bookmarkSync";

type StatusFilter = "all" | BookmarkStatus;

function readBookmarks(): LocalBookmark[] {
  try {
    const saved = localStorage.getItem("bookmarks");
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function BookmarkPage() {
  const [bookmarks, setBookmarks] = useState<LocalBookmark[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [confirmTarget, setConfirmTarget] = useState<
    { kind: "one"; item: LocalBookmark } | { kind: "all" } | null
  >(null);
  const { user } = useSupabaseUser();

  const syncToServer = () => {
    if (user) scheduleBookmarkSync(user.id);
  };

  useEffect(() => {
    const saved = readBookmarks();
    setBookmarks(saved);
    if (user) {
      void pullAndMergeBookmarks(user.id).then((ok) => {
        if (ok) setBookmarks(readBookmarks());
      });
    }
  }, [user?.id]);

  const counts = useMemo(() => {
    const c = { all: bookmarks.length, reading: 0, plan: 0, completed: 0 };
    for (const item of bookmarks) {
      c[normalizeBookmarkStatus(item.status)] += 1;
    }
    return c;
  }, [bookmarks]);

  const visible = useMemo(() => {
    if (statusFilter === "all") return bookmarks;
    return bookmarks.filter((item) => normalizeBookmarkStatus(item.status) === statusFilter);
  }, [bookmarks, statusFilter]);

  const confirmDelete = () => {
    if (!confirmTarget) return;
    if (confirmTarget.kind === "all") {
      clearBookmarksLocal();
      setBookmarks([]);
    } else {
      const updated = removeBookmarkLocal(confirmTarget.item.slug, confirmTarget.item.source);
      setBookmarks(updated);
    }
    syncToServer();
    setConfirmTarget(null);
  };

  const handleCycleStatus = (item: LocalBookmark) => {
    const next = nextBookmarkStatus(item.status);
    const updated = setBookmarkStatusLocal(item.slug, item.source, next);
    setBookmarks(updated);
  };

  const handleHealedThumb = (slug: string, source: string | undefined, url: string) => {
    const src = source || "komiku";
    setBookmarks((prev) => {
      const next = prev.map((b) =>
        b.slug === slug && (b.source || "komiku") === src ? { ...b, image: url } : b,
      );
      try {
        localStorage.setItem("bookmarks", JSON.stringify(next));
      } catch {
        /* abaikan */
      }
      return next;
    });
  };

  return (
    <div className="rk-page px-4 pb-24 pt-20 text-white md:px-18">
      <div className="rk-shell">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-black">Bookmarks</h1>

          {bookmarks.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmTarget({ kind: "all" })}
              className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/25"
            >
              Hapus Semua
            </button>
          )}
        </div>

        <div className="my-4 h-px bg-white/10" />

        {/* Ajakan 1-klik aktifkan Web Push Notification untuk update chapter bookmark */}
        {bookmarks.length > 0 && <PushOptInBanner className="mb-4" />}

        {/* Filter Status Baca */}
        {bookmarks.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "all" as const, label: "Semua", count: counts.all },
                ...BOOKMARK_STATUS_ORDER.map((st) => ({
                  key: st,
                  label: BOOKMARK_STATUS_META[st].short,
                  count: counts[st],
                })),
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-bold transition ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-white"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="tabular-nums text-[10px] opacity-75">{tab.count}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
          {visible.map((item) => {
            const st = normalizeBookmarkStatus(item.status);
            const meta = BOOKMARK_STATUS_META[st];
            return (
              <div key={`${item.source || "komiku"}:${item.slug}`} className="group relative flex flex-col">
                <button
                  type="button"
                  onClick={() => setConfirmTarget({ kind: "one", item })}
                  aria-label={`Hapus ${item.title || "bookmark"}`}
                  title="Hapus bookmark"
                  className="absolute left-1.5 top-1.5 z-10 grid h-7 w-7 place-items-center rounded-md border border-rose-500/40 bg-black/75 text-rose-300 transition hover:bg-rose-500 hover:text-white"
                >
                  <FiTrash2 size={12} />
                </button>

                <a href={`/komik/${item.source || "komiku"}/${item.slug}`}>
                  <HistoryThumb
                    thumbnail={item.image}
                    title={item.title}
                    source={item.source || "komiku"}
                    slug={item.slug}
                    onResolvedThumb={(url) => handleHealedThumb(item.slug, item.source, url)}
                    className="aspect-[3/4] w-full rounded-xl"
                  />
                  <p className="mt-2 line-clamp-2 text-[12.5px] font-bold leading-snug text-white/90 transition-colors duration-200 group-hover:text-[var(--accent-2)]">
                    {item.title}
                  </p>
                </a>

                <button
                  type="button"
                  onClick={() => handleCycleStatus(item)}
                  title="Ketuk untuk ganti status baca"
                  className={`mt-1.5 inline-flex w-fit items-center rounded-md border px-1.5 py-0.5 text-[9.5px] font-bold transition hover:opacity-85 ${meta.badgeClass}`}
                >
                  {meta.short}
                </button>
              </div>
            );
          })}
        </div>

        {bookmarks.length === 0 ? (
          <p className="rk-card-soft mt-10 rounded-xl py-10 text-center text-white/70">
            Belum ada bookmark...
          </p>
        ) : visible.length === 0 ? (
          <p className="rk-card-soft mt-6 rounded-xl py-10 text-center text-sm text-white/60">
            Tidak ada komik di status ini.
          </p>
        ) : null}
      </div>

      {/* Modal Konfirmasi Hapus */}
      {confirmTarget && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmTarget(null)}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-4 shadow-2xl"
          >
            <h2 className="text-[15px] font-black text-white">
              {confirmTarget.kind === "all" ? "Hapus semua bookmark?" : "Hapus bookmark?"}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
              {confirmTarget.kind === "all"
                ? `Semua ${bookmarks.length} komik di daftar bookmark akan dihapus.`
                : `"${confirmTarget.item.title || confirmTarget.item.slug}" akan dihapus dari daftar bookmark kamu.`}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="min-h-[36px] rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-xs font-bold text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-white"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="min-h-[36px] rounded-lg bg-rose-500 text-xs font-bold text-white hover:bg-rose-400"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
