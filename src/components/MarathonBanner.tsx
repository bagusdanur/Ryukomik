"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FiClock } from "react-icons/fi";
import { RiFlashlightFill } from "react-icons/ri";

/**
 * Kartu event Marathon Reading untuk homepage — flat, ringkas, tanpa teks terpotong.
 */
function nextWeekEnd(now = new Date()): number {
  const WIB = 7 * 60 * 60 * 1000;
  const wib = new Date(now.getTime() + WIB);
  const day = wib.getUTCDay() || 7;
  return Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate() + (8 - day)) - WIB;
}

function useCountdown() {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, nextWeekEnd() - Date.now()));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);

  if (left === null) return null;
  const totalMinutes = Math.floor(left / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}h ${hours}j`;
  if (hours > 0) return `${hours}j ${minutes}m`;
  return `${minutes}m`;
}

export default function MarathonBanner() {
  const countdown = useCountdown();

  return (
    <Link
      href="/marathon"
      className="rk-card group flex h-full flex-col justify-between gap-2.5 rounded-xl p-3 transition-colors hover:border-[var(--line-strong)]"
    >
      <div>
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] text-amber-400">
              <RiFlashlightFill size={12} />
            </span>
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
              Marathon
            </span>
          </div>
          {countdown && (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-semibold tabular-nums text-[var(--muted-soft)]">
              <FiClock size={9} />
              {countdown}
            </span>
          )}
        </div>

        <p className="mt-2 text-[12.5px] font-extrabold leading-snug text-[var(--foreground)]">
          Juara 1–3 dapat VIP
        </p>
        <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--muted-soft)]">
          Hadiah 30h · 14h · 7h Premium.
        </p>
      </div>

      <span className="inline-flex min-h-[30px] items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-2.5 text-[11px] font-bold text-amber-400 transition-colors group-hover:border-[var(--line-strong)]">
        Ikuti →
      </span>
    </Link>
  );
}
