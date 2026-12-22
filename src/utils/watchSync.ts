"use client";

import { getSession } from "@/lib/auth/getSession";
import {
  getWatchBookmarkKey,
  useWatchBookmarkStore,
  type WatchBookmarkItem,
  type WatchBookmarkStatus,
  type WatchBookmarkType,
} from "@/store/watchBookmarkStore";
import {
  useWatchHistoryStore,
  type WatchHistoryItem,
  type WatchType,
} from "@/store/watchHistoryStore";

type WatchSyncResponse = {
  success?: boolean;
  bookmarks?: WatchBookmarkItem[];
  history?: WatchHistoryItem[];
  updatedAt?: string | null;
};

async function authHeaders() {
  const { data } = await getSession();
  const token = data.session?.access_token;
  return token
    ? { "content-type": "application/json", authorization: `Bearer ${token}` }
    : null;
}

/**
 * Push langsung state lokal Watchlist + Riwayat Tonton ke Postgres VPS.
 * Dipakai saat hapus/bersihkan item atau setelah debounce edit.
 */
export async function pushWatchSync(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const headers = await authHeaders();
    if (!headers) return false;
    const bookmarks = useWatchBookmarkStore.getState().bookmarks;
    const history = useWatchHistoryStore.getState().history;
    const res = await fetch("/api/watch/sync", {
      method: "POST",
      headers,
      body: JSON.stringify({ bookmarks, history }),
    });
    return res.ok;
  } catch (err) {
    console.error("[watchSync] gagal push:", err);
    return false;
  }
}

/**
 * Pull-then-merge-then-push: tarik data server, gabungkan dengan data perangkat
 * ini (updatedAt terbaru menang), lalu simpan hasil gabungan ke server.
 * Dipanggil otomatis sekali saat login / muat sesi, atau manual dari tombol Sinkronkan.
 */
export async function pullAndMergeWatchSync(): Promise<{
  ok: boolean;
  signedIn: boolean;
  bookmarkCount: number;
  historyCount: number;
}> {
  if (typeof window === "undefined") {
    return { ok: false, signedIn: false, bookmarkCount: 0, historyCount: 0 };
  }
  try {
    const headers = await authHeaders();
    if (!headers) {
      return {
        ok: false,
        signedIn: false,
        bookmarkCount: useWatchBookmarkStore.getState().bookmarks.length,
        historyCount: useWatchHistoryStore.getState().history.length,
      };
    }

    const res = await fetch("/api/watch/sync", { headers, cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as WatchSyncResponse;
      if (Array.isArray(json.bookmarks) && json.bookmarks.length > 0) {
        useWatchBookmarkStore.getState().mergeBookmarks(json.bookmarks);
      }
      if (Array.isArray(json.history) && json.history.length > 0) {
        useWatchHistoryStore.getState().mergeWatchHistory(json.history);
      }
    }

    const pushed = await pushWatchSync();
    return {
      ok: pushed,
      signedIn: true,
      bookmarkCount: useWatchBookmarkStore.getState().bookmarks.length,
      historyCount: useWatchHistoryStore.getState().history.length,
    };
  } catch (err) {
    console.error("[watchSync] gagal pullAndMerge:", err);
    return {
      ok: false,
      signedIn: true,
      bookmarkCount: useWatchBookmarkStore.getState().bookmarks.length,
      historyCount: useWatchHistoryStore.getState().history.length,
    };
  }
}

const SYNC_DEBOUNCE_MS = 2500;
let pendingTimer: number | null = null;

/** Jadwalkan push sync dengan debounce 2,5 detik supaya edit beruntun jadi 1 request. */
export function scheduleWatchSync(): void {
  if (typeof window === "undefined") return;
  if (pendingTimer) window.clearTimeout(pendingTimer);
  pendingTimer = window.setTimeout(() => {
    pendingTimer = null;
    void pushWatchSync();
  }, SYNC_DEBOUNCE_MS);
}

/** Ekspor Watchlist + Riwayat Tonton ke file JSON (berfungsi juga tanpa login). */
export function exportWatchBackup(): { bookmarkCount: number; historyCount: number } {
  const bookmarks = useWatchBookmarkStore.getState().bookmarks;
  const history = useWatchHistoryStore.getState().history;
  const payload = {
    app: "ryukomik-watch-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    bookmarks,
    history,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);
  const link = document.createElement("a");
  link.href = url;
  link.download = `ryukomik-tonton-backup-${dateStr}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { bookmarkCount: bookmarks.length, historyCount: history.length };
}

const VALID_BM_TYPES = new Set<WatchBookmarkType>(["anime", "donghua"]);
const VALID_BM_STATUS = new Set<WatchBookmarkStatus>(["watching", "plan", "completed"]);
const VALID_HIST_TYPES = new Set<WatchType>(["anime", "donghua", "hentai"]);

/** Impor file backup JSON Watchlist + Riwayat Tonton, merge ke lokal & sync akun bila login. */
export async function importWatchBackup(
  file: File,
): Promise<{ importedBookmarks: number; importedHistory: number }> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("File bukan JSON yang valid.");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Format file backup tidak dikenali.");
  }

  const obj = parsed as { bookmarks?: unknown; history?: unknown };
  const rawBookmarks = Array.isArray(obj.bookmarks) ? obj.bookmarks : [];
  const rawHistory = Array.isArray(obj.history) ? obj.history : [];

  if (!rawBookmarks.length && !rawHistory.length) {
    throw new Error("File backup kosong atau tidak berisi data tontonan.");
  }

  const now = Date.now();
  const validBookmarks: WatchBookmarkItem[] = [];
  for (const entry of rawBookmarks) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const type = VALID_BM_TYPES.has(item.type as WatchBookmarkType)
      ? (item.type as WatchBookmarkType)
      : null;
    const slug = typeof item.slug === "string" ? item.slug.trim().slice(0, 200) : "";
    const title = typeof item.title === "string" ? item.title.trim().slice(0, 260) : "";
    if (!type || !slug || !title) continue;
    const status = VALID_BM_STATUS.has(item.status as WatchBookmarkStatus)
      ? (item.status as WatchBookmarkStatus)
      : "watching";
    const updatedAt = Number(item.updatedAt) > 0 ? Math.floor(Number(item.updatedAt)) : now;
    const addedAt = Number(item.addedAt) > 0 ? Math.floor(Number(item.addedAt)) : updatedAt;
    validBookmarks.push({
      key: getWatchBookmarkKey(type, slug),
      type,
      slug,
      title,
      thumbnail: typeof item.thumbnail === "string" ? item.thumbnail : null,
      status,
      addedAt,
      updatedAt,
    });
  }

  const validHistory: WatchHistoryItem[] = [];
  for (const entry of rawHistory) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const type = VALID_HIST_TYPES.has(item.type as WatchType)
      ? (item.type as WatchType)
      : "anime";
    const episodeSlug =
      typeof item.episodeSlug === "string" ? item.episodeSlug.trim().slice(0, 240) : "";
    const seriesSlug =
      typeof item.seriesSlug === "string" && item.seriesSlug.trim()
        ? item.seriesSlug.trim().slice(0, 240)
        : episodeSlug;
    const title = typeof item.title === "string" ? item.title.trim().slice(0, 260) : "";
    if (!episodeSlug || !title) continue;
    const updatedAt = Number(item.updatedAt) > 0 ? Math.floor(Number(item.updatedAt)) : now;
    validHistory.push({
      key: typeof item.key === "string" && item.key.trim() ? item.key.trim() : seriesSlug,
      seriesSlug,
      title,
      thumbnail: typeof item.thumbnail === "string" ? item.thumbnail : null,
      episodeSlug,
      episodeLabel: typeof item.episodeLabel === "string" ? item.episodeLabel : null,
      type,
      updatedAt,
    });
  }

  if (!validBookmarks.length && !validHistory.length) {
    throw new Error("Tidak ada data anime/donghua yang valid di file ini.");
  }

  if (validBookmarks.length) {
    useWatchBookmarkStore.getState().mergeBookmarks(validBookmarks);
  }
  if (validHistory.length) {
    useWatchHistoryStore.getState().mergeWatchHistory(validHistory);
  }

  void pushWatchSync();
  return {
    importedBookmarks: validBookmarks.length,
    importedHistory: validHistory.length,
  };
}
