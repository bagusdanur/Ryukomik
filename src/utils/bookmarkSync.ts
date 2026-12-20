"use client";

import { supabase } from "@/lib/supabaseClient";
import { getSession } from "@/lib/auth/getSession";

export type BookmarkStatus = "reading" | "plan" | "completed";

export const BOOKMARK_STATUS_ORDER: readonly BookmarkStatus[] = [
  "reading",
  "plan",
  "completed",
] as const;

export const BOOKMARK_STATUS_META: Record<
  BookmarkStatus,
  { label: string; short: string; badgeClass: string }
> = {
  reading: {
    label: "Sedang Dibaca",
    short: "Dibaca",
    badgeClass: "border-sky-500/35 bg-sky-500/12 text-sky-300",
  },
  plan: {
    label: "Rencana Baca",
    short: "Rencana",
    badgeClass: "border-amber-500/35 bg-amber-500/12 text-amber-300",
  },
  completed: {
    label: "Selesai",
    short: "Selesai",
    badgeClass: "border-emerald-500/35 bg-emerald-500/12 text-emerald-300",
  },
};

export function normalizeBookmarkStatus(value?: string | null): BookmarkStatus {
  if (value === "plan" || value === "completed" || value === "reading") return value;
  return "reading";
}

export function nextBookmarkStatus(current?: string | null): BookmarkStatus {
  const norm = normalizeBookmarkStatus(current);
  const idx = BOOKMARK_STATUS_ORDER.indexOf(norm);
  return BOOKMARK_STATUS_ORDER[(idx + 1) % BOOKMARK_STATUS_ORDER.length];
}

export type LocalBookmark = {
  slug: string;
  title?: string;
  image?: string;
  source?: string;
  status?: BookmarkStatus;
};

type ServerBookmark = {
  comic_slug: string;
  source: string;
  title: string | null;
  image?: string | null;
};

const BOOKMARKS_KEY = "bookmarks";
const TOMBSTONE_KEY = "bookmark_deleted";
const DELETED_ALL_KEY = "bookmark_deleted_all_at";
const STATUS_MAP_KEY = "bookmark_statuses_v1";

function readStatusMap(): Record<string, BookmarkStatus> {
  try {
    const raw = localStorage.getItem(STATUS_MAP_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Record<string, BookmarkStatus>) : {};
  } catch {
    return {};
  }
}

function writeStatusMap(map: Record<string, BookmarkStatus>): void {
  try {
    localStorage.setItem(STATUS_MAP_KEY, JSON.stringify(map));
  } catch {
    /* abaikan */
  }
}

function bookmarkKey(item: { slug: string; source?: string }): string {
  return `${item.source || "komiku"}|${item.slug}`;
}

function readLocalBookmarks(): LocalBookmark[] {
  try {
    const value = localStorage.getItem(BOOKMARKS_KEY);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalBookmarks(items: LocalBookmark[]): void {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event("bookmark-updated"));
  } catch {
    // localStorage penuh / tidak tersedia — data di memori tetap dipakai.
  }
}

/** Penanda hapus per bookmark: "source|slug" -> waktu hapus. */
function readTombstones(): Record<string, number> {
  try {
    const value = localStorage.getItem(TOMBSTONE_KEY);
    const parsed = value ? JSON.parse(value) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeTombstones(value: Record<string, number>): void {
  try {
    localStorage.setItem(TOMBSTONE_KEY, JSON.stringify(value));
  } catch {
    // abaikan
  }
}

function readDeletedAllAt(): number {
  try {
    return Number(localStorage.getItem(DELETED_ALL_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

function writeDeletedAllAt(value: number): void {
  try {
    if (value) localStorage.setItem(DELETED_ALL_KEY, String(value));
    else localStorage.removeItem(DELETED_ALL_KEY);
  } catch {
    // abaikan
  }
}

function fromServerBookmarks(rows: ServerBookmark[]): LocalBookmark[] {
  return rows
    .filter((row) => row && typeof row.comic_slug === "string" && row.comic_slug)
    .map((row) => ({
      slug: row.comic_slug,
      title: row.title || undefined,
      image: row.image || undefined,
      source: row.source || "komiku",
    }));
}

/**
 * Tarik bookmark dari server lalu gabung dengan lokal (union per source+slug).
 * Item yang ada di tombstone dihapus, jadi hapus bookmark tidak "balik" dari
 * server. Dipakai saat login / masuk halaman bookmark.
 */
export async function pullAndMergeBookmarks(userId: string): Promise<boolean> {
  try {
    const { data } = await getSession();
    const token = data.session?.access_token;
    if (!token) return false;

    const res = await fetch("/api/bookmarks/sync", {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { bookmarks?: ServerBookmark[] };
    const serverItems = fromServerBookmarks(json.bookmarks || []);

    const tombstones = readTombstones();
    const deletedAllAt = readDeletedAllAt();
    const serverFiltered = serverItems.filter((item) => {
      const key = bookmarkKey(item);
      if (tombstones[key]) return false;
      if (deletedAllAt) {
        // Server tidak punya timestamp per item; deletedAllAt menandai "hapus
        // semua" — item server diabaikan sampai ada penambahan lokal baru.
        return false;
      }
      return true;
    });

    const statusMap = readStatusMap();
    const map = new Map<string, LocalBookmark>();
    // Item lokal menang (karena source judul/gambar/status terbaru di perangkat ini).
    for (const item of readLocalBookmarks()) {
      const key = bookmarkKey(item);
      const status = item.status || statusMap[key];
      map.set(key, status ? { ...item, status: normalizeBookmarkStatus(status) } : item);
    }
    for (const item of serverFiltered) {
      const key = bookmarkKey(item);
      if (!map.has(key)) {
        const savedStatus = statusMap[key];
        map.set(key, savedStatus ? { ...item, status: normalizeBookmarkStatus(savedStatus) } : item);
      }
    }

    const merged = [...map.values()];
    writeLocalBookmarks(merged);

    // Pull menghapus kebutuhan tombstone "hapus semua" lama.
    if (deletedAllAt) writeDeletedAllAt(0);
    return true;
  } catch {
    return false;
  }
}

function toServerRows(items: LocalBookmark[]) {
  return items.map((bm) => {
    const parts = bm.slug.split("/");
    const source = parts.length > 1 ? parts[0] : bm.source || "komiku";
    const comicSlug = parts.length > 1 ? parts.slice(1).join("/") : bm.slug;
    return {
      comic_slug: comicSlug,
      source,
      title: bm.title || null,
      image: bm.image || null,
    };
  });
}

/**
 * Push bookmark lokal ke server (full-replace di server). Panggil
 * pullAndMergeBookmarks dulu supaya item device lain tidak tertimpa.
 */
export async function syncBookmarks(userId: string): Promise<boolean> {
  try {
    // Pull dulu supaya item device lain ada di lokal sebelum push — kalau
    // tidak, full-replace akan menimpa server dengan daftar tidak lengkap.
    await pullAndMergeBookmarks(userId);
    const bookmarks = readLocalBookmarks();
    const rows = toServerRows(bookmarks);

    const { data } = await getSession();
    const token = data.session?.access_token;
    if (!token) return false;

    const res = await fetch("/api/bookmarks/sync", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ bookmarks: rows }),
    });

    if (!res.ok) {
      console.error("Gagal sync bookmark:", await res.text().catch(() => res.status));
      return false;
    }
    return true;
  } catch (err) {
    console.error("Gagal sync bookmarks:", err);
    return false;
  }
}

/** Ubah status baca satu bookmark (Sedang Dibaca / Rencana Baca / Selesai). */
export function setBookmarkStatusLocal(
  slug: string,
  source: string | undefined,
  status: BookmarkStatus,
): LocalBookmark[] {
  const key = `${source || "komiku"}|${slug}`;
  const statusMap = readStatusMap();
  statusMap[key] = status;
  writeStatusMap(statusMap);

  const updated = readLocalBookmarks().map((item) =>
    bookmarkKey(item) === key ? { ...item, status } : item,
  );
  writeLocalBookmarks(updated);
  return updated;
}

/** Hapus satu bookmark: catat tombstone (supaya tidak balik dari server). */
export function removeBookmarkLocal(slug: string, source?: string): LocalBookmark[] {
  const key = `${source || "komiku"}|${slug}`;
  const tombstones = readTombstones();
  tombstones[key] = Date.now();
  writeTombstones(tombstones);
  writeDeletedAllAt(0);

  const statusMap = readStatusMap();
  if (key in statusMap) {
    delete statusMap[key];
    writeStatusMap(statusMap);
  }

  const remaining = readLocalBookmarks().filter((item) => bookmarkKey(item) !== key);
  writeLocalBookmarks(remaining);
  return remaining;
}

/** Hapus semua bookmark: tombstone "hapus semua". */
export function clearBookmarksLocal(): void {
  writeDeletedAllAt(Date.now());
  writeTombstones({});
  writeStatusMap({});
  writeLocalBookmarks([]);
}

/** Pull-then-push: aman dipanggil berkala (login, focus). */
export async function syncBookmarksSafe(userId: string): Promise<boolean> {
  const pulled = await pullAndMergeBookmarks(userId);
  return syncBookmarks(userId) || pulled;
}

// Coalesce bursts of triggers (mount + "bookmark-updated" + restore) into one
// full-replace sync. syncBookmarks is a delete+upsert of the whole set, so
// running it several times within a second wastes two Supabase writes per call
// with identical results. The debounce collapses a burst to a single run.
const SYNC_DEBOUNCE_MS = 2000;
const pendingSyncs = new Map<string, number>();

export function scheduleBookmarkSync(userId: string): void {
  const existing = pendingSyncs.get(userId);
  if (existing) window.clearTimeout(existing);
  const handle = window.setTimeout(() => {
    pendingSyncs.delete(userId);
    syncBookmarks(userId).catch(console.error);
  }, SYNC_DEBOUNCE_MS);
  pendingSyncs.set(userId, handle);
}
