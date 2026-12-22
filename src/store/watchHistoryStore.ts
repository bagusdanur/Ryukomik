import { create } from "zustand";
import { persist } from "zustand/middleware";

export type WatchType = "anime" | "donghua" | "hentai";

export function getWatchEpisodeHref(type: WatchType, episodeSlug: string): string {
  if (type === "donghua") return `/donghua/episode/${episodeSlug}`;
  if (type === "hentai") return `/hentai/episode/${episodeSlug}`;
  return `/anime/episode/${episodeSlug}`;
}

export type WatchHistoryItem = {
  /** Kunci unik: seriesSlug kalau ada, kalau tidak episodeSlug. */
  key: string;
  seriesSlug: string;
  title: string;
  thumbnail?: string | null;
  episodeSlug: string;
  episodeLabel?: string | null;
  type: WatchType;
  updatedAt: number;
};

interface WatchHistoryState {
  history: WatchHistoryItem[];
  addWatchHistory: (item: Omit<WatchHistoryItem, "key" | "updatedAt">) => void;
  removeWatchHistory: (key: string) => void;
  clearWatchHistory: () => void;
  mergeWatchHistory: (incoming: WatchHistoryItem[]) => void;
}

const MAX_ITEMS = 200;

function notifyWatchSync(immediate = false) {
  if (typeof window === "undefined") return;
  void import("@/utils/watchSync").then((mod) => {
    if (immediate) void mod.pushWatchSync();
    else mod.scheduleWatchSync();
  });
}

export const useWatchHistoryStore = create<WatchHistoryState>()(
  persist(
    (set) => ({
      history: [],
      addWatchHistory: (item) => {
        set((state) => {
          const key = item.seriesSlug || item.episodeSlug;
          // Episode terbaru menimpa entri seri yang sama supaya daftar tetap
          // satu baris per seri, bukan satu baris per episode.
          const rest = state.history.filter((entry) => entry.key !== key);
          return {
            history: [{ ...item, key, updatedAt: Date.now() }, ...rest].slice(0, MAX_ITEMS),
          };
        });
        notifyWatchSync(false);
      },
      removeWatchHistory: (key) => {
        set((state) => ({ history: state.history.filter((entry) => entry.key !== key) }));
        notifyWatchSync(true);
      },
      clearWatchHistory: () => {
        set({ history: [] });
        notifyWatchSync(true);
      },
      mergeWatchHistory: (incoming) =>
        set((state) => {
          const byKey = new Map<string, WatchHistoryItem>();
          for (const item of state.history) byKey.set(item.key, item);
          for (const item of incoming) {
            const existing = byKey.get(item.key);
            if (!existing || item.updatedAt > existing.updatedAt) {
              byKey.set(item.key, item);
            }
          }
          const merged = Array.from(byKey.values())
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .slice(0, MAX_ITEMS);
          return { history: merged };
        }),
    }),
    { name: "rk_watch_history", version: 1 },
  ),
);
