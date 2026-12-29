"use client";

import { getSession } from "@/lib/auth/getSession";

export type RewardsSummaryData = {
  profile?: { is_vip?: boolean; [key: string]: unknown };
  wallet?: {
    balance?: number;
    lifetime_earned?: number;
    streak_days?: number;
    checked_in_today?: boolean;
    checkin_reward_shards?: number;
    checkin_reward_xp?: number;
    next_milestone?: { day: number; bonus: number };
    [key: string]: unknown;
  };
  quests?: Array<{ claimable?: boolean; [key: string]: unknown }>;
  achievements?: Array<{ claimable?: boolean; [key: string]: unknown }>;
  claimableCount?: number;
  [key: string]: unknown;
};

type CacheEntry = {
  userId: string;
  data: RewardsSummaryData;
  fetchedAt: number;
  isFull: boolean;
};

const CACHE_TTL_MS = 60_000;
const STORAGE_PREFIX = "rk_rewards_summary_v1:";

let memEntry: CacheEntry | null = null;
const inflightFull = new Map<string, Promise<RewardsSummaryData | null>>();
const inflightLite = new Map<string, Promise<RewardsSummaryData | null>>();

function readSessionCache(userId: string, requireFull: boolean): CacheEntry | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CacheEntry>;
    if (
      parsed.userId !== userId ||
      !parsed.data ||
      typeof parsed.fetchedAt !== "number" ||
      Date.now() - parsed.fetchedAt >= CACHE_TTL_MS
    ) {
      return null;
    }
    if (requireFull && !parsed.isFull) return null;
    return {
      userId,
      data: parsed.data,
      fetchedAt: parsed.fetchedAt,
      isFull: Boolean(parsed.isFull),
    };
  } catch {
    return null;
  }
}

function writeSessionCache(entry: CacheEntry) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(`${STORAGE_PREFIX}${entry.userId}`, JSON.stringify(entry));
  } catch {
    /* abaikan jika storage penuh/diblokir */
  }
}

export function getCachedRewardsSummary(
  userId: string,
  options: { lite?: boolean } = {},
): RewardsSummaryData | null {
  const requireFull = !options.lite;
  if (
    memEntry &&
    memEntry.userId === userId &&
    Date.now() - memEntry.fetchedAt < CACHE_TTL_MS &&
    (!requireFull || memEntry.isFull)
  ) {
    return memEntry.data;
  }
  const fromStore = readSessionCache(userId, requireFull);
  if (fromStore) {
    memEntry = fromStore;
    return fromStore.data;
  }
  return null;
}

export function invalidateRewardsSummaryCache(userId?: string) {
  if (!userId || memEntry?.userId === userId) {
    memEntry = null;
  }
  if (typeof window !== "undefined") {
    try {
      if (userId) {
        sessionStorage.removeItem(`${STORAGE_PREFIX}${userId}`);
      } else {
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
          const k = sessionStorage.key(i);
          if (k && k.startsWith(STORAGE_PREFIX)) sessionStorage.removeItem(k);
        }
      }
    } catch {
      /* abaikan */
    }
  }
}

export function computeRewardsActionCount(data: RewardsSummaryData | null | undefined): number {
  if (!data) return 0;
  const checkinNeeded = data.wallet?.checked_in_today === false ? 1 : 0;
  const claimable =
    typeof data.claimableCount === "number"
      ? data.claimableCount
      : (data.quests?.filter((q) => q.claimable).length ?? 0) +
        (data.achievements?.filter((a) => a.claimable).length ?? 0);
  return checkinNeeded + claimable;
}

export type FetchRewardsResult = {
  data: RewardsSummaryData | null;
  unauthorized?: boolean;
};

/**
 * Mengambil `/api/rewards/summary` (full atau `?lite=1`) dengan cache 60 detik
 * dan deduplikasi in-flight antar komponen (ShardsBadge, ShardsHomeBanner,
 * QuestWindowPanel, ShardsPanel, YukiChatEmbed).
 *
 * Jika data full sudah fresh atau sedang diambil, pemanggil `lite: true`
 * langsung memakai hasil tersebut tanpa membuat request kedua.
 */
export async function fetchRewardsSummary(
  userId: string,
  options: { lite?: boolean; force?: boolean; token?: string } = {},
): Promise<FetchRewardsResult> {
  const isLite = Boolean(options.lite);
  const force = Boolean(options.force);

  if (!force) {
    const cached = getCachedRewardsSummary(userId, { lite: isLite });
    if (cached) return { data: cached };
  }

  // Jika request full sedang berjalan, semua pemanggil (full maupun lite) ikut menunggu.
  const existingFull = inflightFull.get(userId);
  if (existingFull) {
    const data = await existingFull;
    return { data };
  }

  if (isLite) {
    const existingLite = inflightLite.get(userId);
    if (existingLite) {
      const data = await existingLite;
      return { data };
    }
  }

  let unauthorized = false;
  const url = isLite ? "/api/rewards/summary?lite=1" : "/api/rewards/summary";
  const bucket = isLite ? inflightLite : inflightFull;

  const task = (async (): Promise<RewardsSummaryData | null> => {
    try {
      let token = options.token;
      if (!token) {
        const { data } = await getSession();
        token = data.session?.access_token;
      }
      if (!token) {
        unauthorized = true;
        return null;
      }

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.status === 401) {
        unauthorized = true;
        return null;
      }
      if (!res.ok) return null;

      const json = (await res.json()) as RewardsSummaryData;
      const entry: CacheEntry = {
        userId,
        data: json,
        fetchedAt: Date.now(),
        isFull: !isLite,
      };
      // Jangan timpa cache full yang masih fresh dengan payload lite.
      if (
        !isLite ||
        !memEntry ||
        memEntry.userId !== userId ||
        !memEntry.isFull ||
        Date.now() - memEntry.fetchedAt >= CACHE_TTL_MS
      ) {
        memEntry = entry;
        writeSessionCache(entry);
      }
      return json;
    } catch {
      return null;
    } finally {
      bucket.delete(userId);
    }
  })();

  bucket.set(userId, task);
  const data = await task;
  return { data, unauthorized };
}
