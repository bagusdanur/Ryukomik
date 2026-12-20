"use client";


import { useEffect, useState } from "react";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import HistoryThumb from "@/components/history/HistoryThumb";
import { scheduleBookmarkSync, pullAndMergeBookmarks, removeBookmarkLocal, clearBookmarksLocal } from "@/utils/bookmarkSync";

type BookmarkItem = {
  slug: string;
  source?: string;
  image?: string;
  title?: string;
};

function readBookmarks(): BookmarkItem[] {
  try {
    const saved = localStorage.getItem("bookmarks");
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function BookmarkPage() {
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const { user } = useSupabaseUser();

  // Cron push notification membaca tabel bookmark_sync (Postgres lokal); tanpa
  // sinkronisasi, perubahan di halaman ini hanya hidup di localStorage dan
  // notifikasi tidak pernah tahu bookmark-mu berubah. Hanya jalan saat login.
  const syncToServer = () => {
    if (user) scheduleBookmarkSync(user.id);
  };

  // Load bookmarks safely + tarik dari server saat login (device baru /
  // localStorage kosong) supaya tidak kosong dan tidak menimpa server.
  useEffect(() => {
    const saved = readBookmarks();
    setBookmarks(saved);
    if (user) void pullAndMergeBookmarks(user.id).then((ok) => {
      if (ok) setBookmarks(readBookmarks());
    });
  }, [user?.id]);

  const handleRemove = (slug: string, source?: string) => {
    const updated = removeBookmarkLocal(slug, source);
    setBookmarks(updated);
    syncToServer();
  };

  const handleClear = () => {
    clearBookmarksLocal();
    setBookmarks([]);
    syncToServer();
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
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-black">Bookmarks</h1>

        {bookmarks.length > 0 && (
          <button
            onClick={handleClear}
            className="rounded-xl bg-rose-500 px-4 py-2 text-sm font-bold transition-colors duration-200 hover:bg-rose-400"
          >
            Hapus Semua
          </button>
        )}
      </div>

      <div className="my-4 h-px bg-white/10" />

      <div className="rk-card-soft mb-6 rounded-xl p-3 text-sm text-white/70">
        Anda dapat menyimpan daftar judul komik di sini hingga 200. Daftar manga
        disimpan di browser yang dapat Anda gunakan saat ini.
      </div>

      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
        {bookmarks.map((item) => (
          <div key={`${item.source || "komiku"}:${item.slug}`} className="relative group">
            <button
              onClick={() => handleRemove(item.slug, item.source)}
              className="absolute left-2 top-2 z-10 rounded-full bg-rose-500/90 px-2 py-1 text-xs font-bold opacity-90 transition-opacity duration-200 group-hover:opacity-100"
            >
              hapus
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
            </a>

            <p className="mt-2 text-sm font-bold leading-snug text-white/90 line-clamp-2 transition-colors duration-200 group-hover:text-cyan-100">
              {item.title}
            </p>
          </div>
        ))}
      </div>

      {bookmarks.length === 0 && (
        <p className="rk-card-soft mt-10 rounded-xl py-10 text-center text-white/70">Belum ada bookmark...</p>
      )}
      </div>
    </div>
  );
}
