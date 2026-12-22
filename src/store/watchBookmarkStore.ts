import { create } from "zustand";
import { persist } from "zustand/middleware";

export type WatchBookmarkType = "anime" | "donghua";
export type WatchBookmarkStatus = "watching" | "plan" | "completed";

export const WATCH_BOOKMARK_STATUS_ORDER: WatchBookmarkStatus[] = [
  "watching",
  "plan",
  "completed",
];

export const WATCH_BOOKMARK_STATUS_META: Record<
  WatchBookmarkStatus,
  {
    label: string;
    short: string;
    dot: string;
    bg: string;
    border: string;
    text: string;
  }
> = {
  watching: {
    label: "Ditonton",
    short: "Ditonton",
    dot: "#22d3ee",
    bg: "rgba(34, 211, 238, 0.14)",
    border: "rgba(34, 211, 238, 0.38)",
    text: "#67e8f9",
  },
  plan: {
    label: "Rencana",
    short: "Rencana",
    dot: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.14)",
    border: "rgba(245, 158, 11, 0.38)",
    text: "#fcd34d",
  },
  completed: {
    label: "Selesai",
    short: "Selesai",
    dot: "#34d399",
    bg: "rgba(52, 211, 153, 0.14)",
    border: "rgba(52, 211, 153, 0.38)",
    text: "#6ee7b7",
  },
};

export function nextWatchBookmarkStatus(current: WatchBookmarkStatus): WatchBookmarkStatus {
  const index = WATCH_BOOKMARK_STATUS_ORDER.indexOf(current);
  return WATCH_BOOKMARK_STATUS_ORDER[(index + 1) % WATCH_BOOKMARK_STATUS_ORDER.length];
}

export function getWatchBookmarkKey(type: WatchBookmarkType, slug: string): string {
  return `${type}:${slug}`;
}

export function getWatchDetailHref(type: WatchBookmarkType, slug: string): string {
  return type === "donghua" ? `/donghua/detail/${slug}` : `/anime/detail/${slug}`;
}

export type WatchBookmarkItem = {
  key: string;
  type: WatchBookmarkType;
  slug: string;
  title: string;
  thumbnail?: string | null;
  status: WatchBookmarkStatus;
  addedAt: number;
  updatedAt: number;
};

type AddWatchBookmarkInput = {
  type: WatchBookmarkType;
  slug: string;
  title: string;
  thumbnail?: string | null;
  status?: WatchBookmarkStatus;
};

interface WatchBookmarkState {
  bookmarks: WatchBookmarkItem[];
  saveBookmark: (item: AddWatchBookmarkInput) => void;
  toggleBookmark: (item: AddWatchBookmarkInput) => boolean;
  setStatus: (key: string, status: WatchBookmarkStatus) => void;
  removeBookmark: (key: string) => void;
  clearBookmarks: () => void;
  mergeBookmarks: (incoming: WatchBookmarkItem[]) => void;
}

const MAX_BOOKMARKS = 300;

function notifyWatchSync(immediate = false) {
  if (typeof window === "undefined") return;
  void import("@/utils/watchSync").then((mod) => {
    if (immediate) void mod.pushWatchSync();
    else mod.scheduleWatchSync();
  });
}

export const useWatchBookmarkStore = create<WatchBookmarkState>()(
  persist(
    (set, get) => ({
      bookmarks: [],
      saveBookmark: (item) => {
        set((state) => {
          const key = getWatchBookmarkKey(item.type, item.slug);
          const now = Date.now();
          const existing = state.bookmarks.find((b) => b.key === key);
          const rest = state.bookmarks.filter((b) => b.key !== key);
          const next: WatchBookmarkItem = {
            key,
            type: item.type,
            slug: item.slug,
            title: item.title,
            thumbnail: item.thumbnail ?? existing?.thumbnail ?? null,
            status: item.status ?? existing?.status ?? "watching",
            addedAt: existing?.addedAt ?? now,
            updatedAt: now,
          };
          return { bookmarks: [next, ...rest].slice(0, MAX_BOOKMARKS) };
        });
        notifyWatchSync(false);
      },
      toggleBookmark: (item) => {
        const key = getWatchBookmarkKey(item.type, item.slug);
        const exists = get().bookmarks.some((b) => b.key === key);
        if (exists) {
          get().removeBookmark(key);
          return false;
        }
        get().saveBookmark(item);
        return true;
      },
      setStatus: (key, status) => {
        set((state) => ({
          bookmarks: state.bookmarks.map((entry) =>
            entry.key === key ? { ...entry, status, updatedAt: Date.now() } : entry,
          ),
        }));
        notifyWatchSync(false);
      },
      removeBookmark: (key) => {
        set((state) => ({
          bookmarks: state.bookmarks.filter((entry) => entry.key !== key),
        }));
        notifyWatchSync(true);
      },
      clearBookmarks: () => {
        set({ bookmarks: [] });
        notifyWatchSync(true);
      },
      mergeBookmarks: (incoming) =>
        set((state) => {
          const byKey = new Map<string, WatchBookmarkItem>();
          for (const item of state.bookmarks) byKey.set(item.key, item);
          for (const item of incoming) {
            const existing = byKey.get(item.key);
            if (!existing || item.updatedAt > existing.updatedAt) {
              byKey.set(item.key, item);
            }
          }
          const merged = Array.from(byKey.values())
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .slice(0, MAX_BOOKMARKS);
          return { bookmarks: merged };
        }),
    }),
    { name: "rk_watch_bookmarks", version: 1 },
  ),
);
