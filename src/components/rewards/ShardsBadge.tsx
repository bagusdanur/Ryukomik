"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import ShardIcon from "./ShardIcon";
import { announceShardGain, wasShardGainRecentlyAnnounced } from "./ShardsToastHost";
import {
  computeRewardsActionCount,
  fetchRewardsSummary,
  invalidateRewardsSummaryCache,
} from "@/utils/rewardsSummaryClient";

type CachedRewards = {
  userId: string;
  balance: number;
  hasAction: boolean;
  fetchedAt: number;
};

export type RewardsUpdatedDetail = {
  mutated?: boolean;
  balance?: number;
  hasAction?: boolean;
};

let cache: CachedRewards | null = null;
const CACHE_TTL_MS = 60_000;

export function notifyRewardsUpdated(
  nextBalance?: number,
  hasAction?: boolean,
  options?: { silentSync?: boolean },
) {
  const mutated = !options?.silentSync;
  if (mutated) {
    invalidateRewardsSummaryCache();
  }
  if (cache && typeof nextBalance === "number") {
    cache = {
      ...cache,
      balance: nextBalance,
      hasAction: typeof hasAction === "boolean" ? hasAction : cache.hasAction,
      fetchedAt: Date.now(),
    };
  } else if (mutated) {
    cache = null;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<RewardsUpdatedDetail>("rk-rewards-updated", {
        detail: { mutated, balance: nextBalance, hasAction },
      }),
    );
  }
}

export default function ShardsBadge({
  className = "",
  onClick,
}: {
  className?: string;
  onClick?: () => void;
}) {
  const { user } = useSupabaseUser();
  const userId = user?.id || null;
  const [balance, setBalance] = useState<number | null>(() =>
    userId && cache && cache.userId === userId ? cache.balance : null,
  );
  const [hasAction, setHasAction] = useState<boolean>(() =>
    userId && cache && cache.userId === userId ? cache.hasAction : false,
  );

  useEffect(() => {
    if (!userId) {
      setBalance(null);
      setHasAction(false);
      return;
    }

    let alive = true;
    const load = async (force = false) => {
      if (!force && cache && cache.userId === userId && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
        if (alive) {
          setBalance(cache.balance);
          setHasAction(cache.hasAction);
        }
        return;
      }
      try {
        const { data: json } = await fetchRewardsSummary(userId, { lite: true, force });
        if (!json || !alive) return;
        const bal = Number(json.wallet?.balance ?? 0);
        const action = computeRewardsActionCount(json) > 0;
        const prevBalance = cache && cache.userId === userId ? cache.balance : null;
        if (prevBalance !== null && bal > prevBalance && !wasShardGainRecentlyAnnounced()) {
          announceShardGain({
            shards: bal - prevBalance,
            kicker: "SHARDS DITERIMA",
            title: `Saldo sekarang ${bal.toLocaleString("id-ID")} Shards`,
          });
        }
        cache = { userId, balance: bal, hasAction: action, fetchedAt: Date.now() };
        setBalance(bal);
        setHasAction(action);
      } catch {
        /* non-fatal */
      }
    };

    void load(false);
    const onUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<RewardsUpdatedDetail>).detail;
      if (typeof detail?.balance === "number") {
        setBalance(detail.balance);
        if (typeof detail.hasAction === "boolean") setHasAction(detail.hasAction);
        cache = {
          userId,
          balance: detail.balance,
          hasAction: typeof detail.hasAction === "boolean" ? detail.hasAction : (cache?.hasAction ?? false),
          fetchedAt: Date.now(),
        };
        return;
      }
      if (cache && cache.userId === userId && detail?.mutated === false) {
        setBalance(cache.balance);
        setHasAction(cache.hasAction);
      } else {
        void load(true);
      }
    };
    window.addEventListener("rk-rewards-updated", onUpdate);
    return () => {
      alive = false;
      window.removeEventListener("rk-rewards-updated", onUpdate);
    };
  }, [userId]);

  if (!userId) return null;

  const baseCls = `relative inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 text-[12px] font-bold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)] ${className}`;
  const inner = (
    <>
      <ShardIcon size={13} className="text-amber-400" />
      <span className="tabular-nums">{balance === null ? "…" : balance.toLocaleString("id-ID")}</span>
      {hasAction && <span className="h-1.5 w-1.5 rounded-full bg-rose-400" aria-label="Ada hadiah bisa diklaim" />}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} title="Shards & Toko Komunitas" className={baseCls}>
        {inner}
      </button>
    );
  }

  return (
    <Link href="/komunitas?tab=shards" title="Shards & Toko Komunitas" className={baseCls}>
      {inner}
    </Link>
  );
}
