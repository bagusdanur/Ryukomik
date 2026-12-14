"use client";

import { useEffect, useState } from "react";
import ShardIcon from "./ShardIcon";

export type ShardGainPayload = {
  shards: number;
  xp?: number;
  kicker?: string;
  title?: string;
  subtitle?: string;
};

type ToastItem = ShardGainPayload & {
  id: number;
  leaving: boolean;
};

const EVENT_NAME = "rk-shard-gain";
let lastDirectAnnounceAt = 0;

/**
 * Panggil dari mana saja di client saat user menerima Shards.
 * Memunculkan pill ringkas dari pojok kanan bawah agar tidak menutupi bacaan / komentar.
 */
export function announceShardGain(payload: ShardGainPayload) {
  if (typeof window === "undefined") return;
  if (!payload.shards || payload.shards <= 0) return;
  lastDirectAnnounceAt = Date.now();
  window.dispatchEvent(new CustomEvent<ShardGainPayload>(EVENT_NAME, { detail: payload }));
}

/** Cek apakah baru saja ada notifikasi langsung (mencegah dobel dari sync saldo). */
export function wasShardGainRecentlyAnnounced(withinMs = 3000): boolean {
  return Date.now() - lastDirectAnnounceAt < withinMs;
}

const DISPLAY_MS = 2800;
const EXIT_MS = 240;

export default function ShardsToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    let seq = 1;
    const timers = new Map<number, ReturnType<typeof setTimeout>[]>();

    const dismiss = (id: number) => {
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, leaving: true } : it)));
      const t = setTimeout(() => {
        setItems((prev) => prev.filter((it) => it.id !== id));
        timers.delete(id);
      }, EXIT_MS);
      timers.set(id, [...(timers.get(id) || []), t]);
    };

    const onGain = (event: Event) => {
      const detail = (event as CustomEvent<ShardGainPayload>).detail;
      if (!detail || !detail.shards || detail.shards <= 0) return;
      const id = seq++;
      setItems((prev) => [...prev.slice(-2), { ...detail, id, leaving: false }]);

      const tLeave = setTimeout(() => dismiss(id), DISPLAY_MS);
      timers.set(id, [tLeave]);
    };

    window.addEventListener(EVENT_NAME, onGain);
    return () => {
      window.removeEventListener(EVENT_NAME, onGain);
      timers.forEach((list) => list.forEach(clearTimeout));
      timers.clear();
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 right-3 z-[75] flex flex-col items-end gap-1.5 sm:bottom-5 sm:right-5"
    >
      {items.map((item) => {
        const shortLabel = item.title || item.subtitle || "";
        return (
          <button
            key={item.id}
            type="button"
            onClick={() =>
              setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, leaving: true } : it)))
            }
            className={`pointer-events-auto relative max-w-[230px] overflow-hidden rounded-lg border border-[var(--line-strong)] border-l-2 border-l-amber-400 bg-[var(--surface-1)] text-left shadow-lg ${
              item.leaving ? "rk-shard-toast-out" : "rk-shard-toast-in"
            }`}
          >
            <div className="flex items-center gap-2 px-2.5 py-1.5">
              <ShardIcon size={13} className="shrink-0 text-amber-400" />
              <span className="shrink-0 text-[12px] font-black tabular-nums text-[var(--foreground)]">
                +{item.shards.toLocaleString("id-ID")} Shards
              </span>
              {item.xp && item.xp > 0 ? (
                <span className="shrink-0 text-[10.5px] font-bold tabular-nums text-[var(--accent-2)]">
                  +{item.xp} XP
                </span>
              ) : shortLabel ? (
                <span className="truncate text-[10.5px] font-medium text-[var(--muted-soft)]">
                  · {shortLabel}
                </span>
              ) : null}
            </div>
            <div className="h-[1.5px] w-full bg-[var(--surface-3)]">
              <div className="rk-shard-toast-bar h-full bg-amber-400" />
            </div>
          </button>
        );
      })}
    </div>
  );
}
