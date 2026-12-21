"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, Trash2, Check, X } from "lucide-react";
import {
  getWatchBookmarkKey,
  nextWatchBookmarkStatus,
  useWatchBookmarkStore,
  WATCH_BOOKMARK_STATUS_META,
  type WatchBookmarkType,
} from "@/store/watchBookmarkStore";

type WatchBookmarkButtonProps = {
  type: WatchBookmarkType;
  slug: string;
  title: string;
  thumbnail?: string | null;
  className?: string;
};

/**
 * Tombol Bookmark / Watchlist untuk halaman detail Anime & Donghua.
 * - Belum tersimpan: satu klik langsung simpan dengan status "Ditonton".
 * - Sudah tersimpan: bisa klik pil status untuk ganti (Ditonton -> Rencana -> Selesai),
 *   dan tombol hapus memakai konfirmasi 2 langkah agar tidak kepencet.
 */
export default function WatchBookmarkButton({
  type,
  slug,
  title,
  thumbnail,
  className = "",
}: WatchBookmarkButtonProps) {
  const key = getWatchBookmarkKey(type, slug);
  const saved = useWatchBookmarkStore((state) =>
    state.bookmarks.find((entry) => entry.key === key),
  );
  const saveBookmark = useWatchBookmarkStore((state) => state.saveBookmark);
  const setStatus = useWatchBookmarkStore((state) => state.setStatus);
  const removeBookmark = useWatchBookmarkStore((state) => state.removeBookmark);

  const [mounted, setMounted] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!saved) setConfirmRemove(false);
  }, [saved]);

  if (!mounted) {
    return (
      <div
        className={`h-[42px] w-full rounded-lg border border-white/10 bg-white/[0.03] ${className}`}
      />
    );
  }

  if (!saved) {
    return (
      <button
        type="button"
        onClick={() => saveBookmark({ type, slug, title, thumbnail, status: "watching" })}
        className={`flex w-full items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2.5 text-[11px] font-black uppercase tracking-wider text-white/85 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white active:scale-[0.98] ${className}`}
      >
        <Bookmark size={14} />
        <span>Simpan ke Watchlist</span>
      </button>
    );
  }

  const meta = WATCH_BOOKMARK_STATUS_META[saved.status];

  return (
    <div
      className={`flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.03] p-1.5 ${className}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 pl-1.5">
        <BookmarkCheck
          size={14}
          className="shrink-0"
          style={{ color: type === "donghua" ? "#ff9f1c" : "var(--accent-2)" }}
        />
        <span className="truncate text-[11px] font-black text-white/90">Tersimpan</span>
        <button
          type="button"
          onClick={() => setStatus(key, nextWatchBookmarkStatus(saved.status))}
          className="ml-auto flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-[10px] font-black uppercase tracking-wider transition hover:brightness-110 active:scale-95"
          style={{
            background: meta.bg,
            borderColor: meta.border,
            color: meta.text,
          }}
          title="Ketuk untuk ubah status tontonan"
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.dot }} />
          {meta.label}
        </button>
      </div>

      {confirmRemove ? (
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => {
              removeBookmark(key);
              setConfirmRemove(false);
            }}
            className="flex h-7 items-center gap-1 rounded-md bg-rose-500 px-2 text-[10px] font-black text-white transition hover:bg-rose-400"
            title="Konfirmasi hapus"
          >
            <Check size={11} />
            Hapus
          </button>
          <button
            type="button"
            onClick={() => setConfirmRemove(false)}
            className="grid h-7 w-7 place-items-center rounded-md border border-white/12 bg-white/[0.05] text-white/70 hover:text-white"
            aria-label="Batal hapus"
          >
            <X size={12} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmRemove(true)}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-white/10 bg-white/[0.04] text-white/55 transition hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-300"
          aria-label="Hapus dari watchlist"
          title="Hapus dari watchlist"
        >
          <Trash2 size={12} />
        </button>
      )}
    </div>
  );
}
