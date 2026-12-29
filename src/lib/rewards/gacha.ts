import "server-only";

import crypto from "crypto";
import { socialQuery, socialTransaction } from "@/lib/social/db";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { bumpProfileSignal } from "@/lib/social/profileSignals";
import type { CosmeticKind, CosmeticRarity } from "@/lib/cosmetics";

export const GACHA_CONFIG = {
  singleCost: 200,
  multiCost: 900,
  multiCount: 5,
  pityThreshold: 10, // Pull ke-10 dijamin Epic atau Prestige
  duplicateRefundRatio: 0.4,
  minDuplicateRefund: 60,
  rates: {
    uncommon: 54,
    rare: 31,
    epic: 10,
    prestige: 5,
  } as Record<CosmeticRarity, number>,
} as const;

export type GachaPoolItem = {
  slug: string;
  kind: CosmeticKind;
  label: string;
  description: string | null;
  price: number;
  rarity: CosmeticRarity;
  payload: Record<string, unknown>;
  owned: boolean;
};

export type GachaSpinResultItem = {
  slug: string;
  kind: CosmeticKind;
  label: string;
  description: string | null;
  price: number;
  rarity: CosmeticRarity;
  payload: Record<string, unknown>;
  isDuplicate: boolean;
  refundShards: number;
  wasPity: boolean;
};

export type GachaHistoryRow = {
  id: number;
  item_slug: string;
  item_label: string;
  item_kind: string;
  rarity: CosmeticRarity;
  cost_shards: number;
  is_duplicate: boolean;
  refund_shards: number;
  created_at: string;
};

function pickWeightedRarity(pityTriggered: boolean, availableRarities: Set<CosmeticRarity>): CosmeticRarity {
  const weights: Array<{ rarity: CosmeticRarity; weight: number }> = pityTriggered
    ? [
        { rarity: "epic", weight: 65 },
        { rarity: "prestige", weight: 35 },
      ]
    : [
        { rarity: "uncommon", weight: GACHA_CONFIG.rates.uncommon },
        { rarity: "rare", weight: GACHA_CONFIG.rates.rare },
        { rarity: "epic", weight: GACHA_CONFIG.rates.epic },
        { rarity: "prestige", weight: GACHA_CONFIG.rates.prestige },
      ];

  const valid = weights.filter((w) => availableRarities.has(w.rarity));
  if (!valid.length) {
    return Array.from(availableRarities)[0] || "uncommon";
  }

  const total = valid.reduce((sum, w) => sum + w.weight, 0);
  const roll = crypto.randomInt(0, total);
  let acc = 0;
  for (const w of valid) {
    acc += w.weight;
    if (roll < acc) return w.rarity;
  }
  return valid[valid.length - 1].rarity;
}

export async function getGachaState(userId: string | null) {
  const [poolRes, walletRes, ownedRes, historyRes] = await Promise.all([
    socialQuery<{
      slug: string;
      kind: CosmeticKind;
      label: string;
      description: string | null;
      price: number;
      rarity: CosmeticRarity;
      payload: Record<string, unknown> | null;
    }>(
      `select slug, kind, label, description, price, rarity, payload
         from reward_shop_items
        where is_active = true
        order by
          case rarity
            when 'prestige' then 1
            when 'epic' then 2
            when 'rare' then 3
            else 4
          end,
          price desc,
          sort_order asc`,
    ),
    userId
      ? socialQuery<{ balance: number; gacha_pity: number }>(
          `select coalesce(balance, 0)::int as balance,
                  coalesce(gacha_pity, 0)::int as gacha_pity
             from reward_wallets
            where user_id = $1
            limit 1`,
          [userId],
        )
      : Promise.resolve({ rows: [] as Array<{ balance: number; gacha_pity: number }> }),
    userId
      ? socialQuery<{ item_slug: string }>(
          "select item_slug from user_cosmetics where user_id = $1",
          [userId],
        )
      : Promise.resolve({ rows: [] as Array<{ item_slug: string }> }),
    userId
      ? socialQuery<GachaHistoryRow>(
          `select id::int, item_slug, item_label, item_kind, rarity,
                  cost_shards, is_duplicate, refund_shards, created_at
             from reward_gacha_pulls
            where user_id = $1
            order by created_at desc, id desc
            limit 20`,
          [userId],
        )
      : Promise.resolve({ rows: [] as GachaHistoryRow[] }),
  ]);

  const ownedSet = new Set(ownedRes.rows.map((r) => r.item_slug));
  const pool: GachaPoolItem[] = poolRes.rows.map((item) => ({
    slug: item.slug,
    kind: item.kind,
    label: item.label,
    description: item.description,
    price: Number(item.price || 0),
    rarity: item.rarity,
    payload: item.payload || {},
    owned: ownedSet.has(item.slug),
  }));

  return {
    config: GACHA_CONFIG,
    authenticated: Boolean(userId),
    balance: Number(walletRes.rows[0]?.balance || 0),
    pity: Number(walletRes.rows[0]?.gacha_pity || 0),
    ownedCount: pool.filter((p) => p.owned).length,
    poolCount: pool.length,
    pool,
    history: historyRes.rows,
  };
}

export async function executeGachaSpin(
  userId: string,
  count: 1 | 5,
): Promise<{
  ok: boolean;
  error?: string;
  balance: number;
  pity: number;
  cost: number;
  totalRefund: number;
  results: GachaSpinResultItem[];
}> {
  await ensureSocialProfile(userId);
  const cost = count === 5 ? GACHA_CONFIG.multiCost : GACHA_CONFIG.singleCost;
  const perPullCost = Math.round(cost / count);

  const txResult = await socialTransaction(async (client) => {
    // Pastikan wallet ada lalu kunci barisnya (anti race condition / double spend)
    await client.query(
      `insert into reward_wallets (user_id, balance, lifetime_earned, lifetime_spent, streak_days, best_streak_days, gacha_pity)
       values ($1, 0, 0, 0, 0, 0, 0)
       on conflict (user_id) do nothing`,
      [userId],
    );

    const walletLock = await client.query<{ balance: number; gacha_pity: number }>(
      "select balance::int, coalesce(gacha_pity, 0)::int as gacha_pity from reward_wallets where user_id = $1 for update",
      [userId],
    );
    const currentBalance = Number(walletLock.rows[0]?.balance || 0);
    let pity = Number(walletLock.rows[0]?.gacha_pity || 0);

    if (currentBalance < cost) {
      return {
        ok: false,
        error: `Shards tidak cukup. Butuh ${cost.toLocaleString("id-ID")} Shards (saldo kamu ${currentBalance.toLocaleString("id-ID")}).`,
        balance: currentBalance,
        pity,
        cost,
        totalRefund: 0,
        results: [] as GachaSpinResultItem[],
      };
    }

    const poolRows = await client.query<{
      slug: string;
      kind: CosmeticKind;
      label: string;
      description: string | null;
      price: number;
      rarity: CosmeticRarity;
      payload: Record<string, unknown> | null;
    }>(
      `select slug, kind, label, description, price, rarity, payload
         from reward_shop_items
        where is_active = true`,
    );

    if (poolRows.rows.length === 0) {
      return {
        ok: false,
        error: "Pool gacha sedang kosong.",
        balance: currentBalance,
        pity,
        cost,
        totalRefund: 0,
        results: [] as GachaSpinResultItem[],
      };
    }

    const byRarity = new Map<CosmeticRarity, typeof poolRows.rows>();
    const availableRarities = new Set<CosmeticRarity>();
    for (const row of poolRows.rows) {
      availableRarities.add(row.rarity);
      const bucket = byRarity.get(row.rarity) || [];
      bucket.push(row);
      byRarity.set(row.rarity, bucket);
    }

    const ownedRes = await client.query<{ item_slug: string }>(
      "select item_slug from user_cosmetics where user_id = $1",
      [userId],
    );
    const ownedSet = new Set(ownedRes.rows.map((r) => r.item_slug));

    // Potong biaya spin terlebih dahulu & catat di reward_ledger
    let balance = currentBalance - cost;
    const spinBatchId = crypto.randomUUID();
    await client.query(
      `update reward_wallets
          set balance = $2,
              lifetime_spent = lifetime_spent + $3,
              updated_at = now()
        where user_id = $1`,
      [userId, balance, cost],
    );

    await client.query(
      `insert into reward_ledger (user_id, delta, balance_after, reason, ref_type, ref_id, idempotency_key)
       values ($1, $2, $3, 'gacha_spin', 'gacha', $4, $5)`,
      [userId, -cost, balance, spinBatchId, `gacha:spin:${spinBatchId}`],
    );

    const results: GachaSpinResultItem[] = [];
    let totalRefund = 0;

    for (let i = 0; i < count; i++) {
      const pityBefore = pity;
      const pityTriggered = pityBefore + 1 >= GACHA_CONFIG.pityThreshold;
      const rolledRarity = pickWeightedRarity(pityTriggered, availableRarities);
      const bucket = byRarity.get(rolledRarity) || poolRows.rows;
      const picked = bucket[crypto.randomInt(0, bucket.length)];

      const isHighTier = picked.rarity === "epic" || picked.rarity === "prestige";
      pity = isHighTier ? 0 : pityBefore + 1;

      const isDuplicate = ownedSet.has(picked.slug);
      let refundShards = 0;

      if (isDuplicate) {
        refundShards = Math.max(
          GACHA_CONFIG.minDuplicateRefund,
          Math.round(Number(picked.price || 150) * GACHA_CONFIG.duplicateRefundRatio),
        );
        totalRefund += refundShards;
      } else {
        ownedSet.add(picked.slug);
        await client.query(
          `insert into user_cosmetics (user_id, kind, item_slug, equipped)
           values ($1, $2, $3, false)
           on conflict (user_id, item_slug) do nothing`,
          [userId, picked.kind, picked.slug],
        );
      }

      await client.query(
        `insert into reward_gacha_pulls
           (user_id, item_slug, item_label, item_kind, rarity, cost_shards, is_duplicate, refund_shards, pity_before)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          userId,
          picked.slug,
          picked.label,
          picked.kind,
          picked.rarity,
          perPullCost,
          isDuplicate,
          refundShards,
          pityBefore,
        ],
      );

      results.push({
        slug: picked.slug,
        kind: picked.kind,
        label: picked.label,
        description: picked.description,
        price: Number(picked.price || 0),
        rarity: picked.rarity,
        payload: picked.payload || {},
        isDuplicate,
        refundShards,
        wasPity: pityTriggered,
      });
    }

    if (totalRefund > 0) {
      balance += totalRefund;
      await client.query(
        `update reward_wallets
            set balance = $2,
                gacha_pity = $3,
                updated_at = now()
          where user_id = $1`,
        [userId, balance, pity],
      );
      await client.query(
        `insert into reward_ledger (user_id, delta, balance_after, reason, ref_type, ref_id, idempotency_key)
         values ($1, $2, $3, 'gacha_duplicate_refund', 'gacha', $4, $5)`,
        [userId, totalRefund, balance, spinBatchId, `gacha:refund:${spinBatchId}`],
      );
    } else {
      await client.query(
        `update reward_wallets
            set gacha_pity = $2,
                updated_at = now()
          where user_id = $1`,
        [userId, pity],
      );
    }

    return {
      ok: true,
      balance,
      pity,
      cost,
      totalRefund,
      results,
    };
  });

  if (txResult.ok) {
    await bumpProfileSignal(userId).catch(() => {});
  }

  return txResult;
}
