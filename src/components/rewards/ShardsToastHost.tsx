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
 * Memunculkan notifikasi slide-in bergaya game dari sisi kanan layar.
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

const DISPLAY_MS = 4200;
const EXIT_MS = 280;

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
      className="pointer-events-none fixed right-3 top-16 z-[75] flex w-[min(19rem,calc(100vw-1.5rem))] flex-col gap-2 sm:right-5 sm:top-20"
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() =>
            setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, leaving: true } : it)))
          }
          className={`pointer-events-auto relative overflow-hidden rounded-xl border border-[var(--line-strong)] border-l-[3px] border-l-amber-400 bg-[var(--surface-1)] text-left shadow-2xl ${
            item.leaving ? "rk-shard-toast-out" : "rk-shard-toast-in"
          }`}
        >
          <div className="flex items-center gap-3 px-3.5 py-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-amber-400">
              <ShardIcon size={18} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[9.5px] font-black uppercase tracking-[0.14em] text-amber-500">
                {item.kicker || "SHARDS DITERIMA"}
              </p>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5">
                <span className="text-[15px] font-black leading-none tabular-nums text-[var(--foreground)]">
                  +{item.shards.toLocaleString("id-ID")} Shards
                </span>
                {item.xp && item.xp > 0 ? (
                  <span className="text-[11.5px] font-bold tabular-nums text-[var(--accent-2)]">
                    +{item.xp} XP
                  </span>
                ) : null}
              </div>
              {(item.title || item.subtitle) && (
                <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--muted)]">
                  {item.title}
                  {item.title && item.subtitle ? " · " : ""}
                  {item.subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="h-[2px] w-full bg-[var(--surface-3)]">
            <div className="rk-shard-toast-bar h-full bg-amber-400" />
          </div>
        </button>
      ))}
    </div>
  );
}
