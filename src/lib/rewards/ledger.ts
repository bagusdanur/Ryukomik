import "server-only";

import { socialQuery, socialTransaction } from "@/lib/social/db";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { bumpProfileSignal } from "@/lib/social/profileSignals";
import { createSocialNotification } from "@/lib/social/notifications";
import { invalidatePremiumAccess } from "@/lib/chapterAccess";
import { QUEST_DEFS, getQuestDef, periodKeyForQuest, wibDateString, wibWeekInfo, type QuestDef } from "./quests";
import type { CosmeticKind, CosmeticRarity } from "@/lib/cosmetics";

export const VIP_TRIAL_CONFIG = {
  costShards: 2000,
  days: 3,
  minLevel: 5,
  cooldownDays: 30,
} as const;

export const SCANLATOR_TIP_AMOUNTS = [10, 25, 50] as const;

export type ShopItemRow = {
  slug: string;
  kind: CosmeticKind;
  label: string;
  description: string | null;
  price: number;
  rarity: CosmeticRarity;
  payload: Record<string, unknown>;
  min_level: number;
  premium_only: boolean;
  is_active: boolean;
  sort_order: number;
};

export type OwnedCosmeticRow = {
  kind: CosmeticKind;
  item_slug: string;
  equipped: boolean;
  acquired_at: string;
};

export type QuestStatus = QuestDef & {
  periodKey: string;
  progress: number;
  claimed: boolean;
  claimable: boolean;
  effectiveShards: number;
};

export type CounterKey = "reads" | "comments" | "likes" | "posts";

/** Tambah counter aktivitas harian WIB untuk progres Quest (non-fatal bila gagal). */
export async function bumpDailyCounter(userId: string, key: CounterKey, delta = 1): Promise<void> {
  const n = Math.max(1, Math.floor(delta));
  if (!userId || !n) return;
  try {
    await socialQuery(
      `insert into reward_daily (user_id, day, counters)
       values ($1, wib_today(), jsonb_build_object($2::text, $3::int))
       on conflict (user_id, day) do update
         set counters = jsonb_set(
               coalesce(reward_daily.counters, '{}'::jsonb),
               array[$2::text],
               to_jsonb(coalesce((reward_daily.counters ->> $2::text)::int, 0) + $3::int),
               true
             ),
             updated_at = now()`,
      [userId, key, n],
    );
  } catch (error) {
    console.error("[rewards] bumpDailyCounter failed:", error instanceof Error ? error.message : error);
  }
}

export async function awardShards(input: {
  userId: string;
  amount: number;
  reason: string;
  capPerReason?: number | null;
  capDailyTotal?: number | null;
  refType?: string | null;
  refId?: string | null;
  idem?: string | null;
}) {
  const { rows } = await socialQuery<{ balance: number; awarded: number }>(
    "select * from reward_award($1, $2, $3, $4, $5, $6, $7, $8)",
    [
      input.userId,
      Math.max(1, Math.floor(input.amount)),
      input.reason,
      input.capPerReason ?? null,
      input.capDailyTotal ?? null,
      input.refType ?? null,
      input.refId ?? null,
      input.idem ?? null,
    ],
  );
  return rows[0] ?? { balance: 0, awarded: 0 };
}

export type ActivityRewardKind = "comment" | "read" | "like" | "post";

const ACTIVITY_REWARD_CONFIG: Record<
  ActivityRewardKind,
  { perUnit: number; dailyCap: number; reason: string }
> = {
  comment: { perUnit: 2, dailyCap: 4, reason: "comment" }, // maks 2 komentar/hari (VIP ×2)
  read: { perUnit: 1, dailyCap: 40, reason: "read" },      // maks 40 chapter unik/hari (VIP ×2)
  like: { perUnit: 1, dailyCap: 3, reason: "like" },       // maks 3 like/hari (VIP ×2)
  post: { perUnit: 3, dailyCap: 3, reason: "post" },       // maks 1 post/hari (VIP ×2)
};

/**
 * Berikan Shards langsung (berbatas keras harian WIB + idempoten) untuk aktivitas
 * komentar, baca chapter unik, like post orang lain, atau postingan baru.
 * Non-fatal bila gagal agar tidak mengganggu alur utama.
 */
export async function awardActivityShards(
  userId: string,
  kind: ActivityRewardKind,
  refId: string,
  units = 1,
): Promise<{ awarded: number; balance: number }> {
  const cfg = ACTIVITY_REWARD_CONFIG[kind];
  const n = Math.max(1, Math.min(20, Math.floor(units)));
  if (!userId || !cfg) return { awarded: 0, balance: 0 };

  try {
    const prof = await socialQuery<{ is_premium: boolean; premium_until: string | null }>(
      "select coalesce(is_premium, false) as is_premium, premium_until from social_profiles where user_id = $1",
      [userId],
    );
    const row = prof.rows[0];
    const isVip = Boolean(
      row?.is_premium && (!row.premium_until || Date.parse(row.premium_until) > Date.now()),
    );
    const mult = isVip ? 2 : 1;
    const amount = cfg.perUnit * n * mult;
    const capPerReason = cfg.dailyCap * mult;
    const capDailyTotal = isVip ? 200 : 100;
    const idem = `act:${kind}:${userId}:${refId.slice(0, 120)}`;

    return await awardShards({
      userId,
      amount,
      reason: cfg.reason,
      capPerReason,
      capDailyTotal,
      refType: kind,
      refId: refId.slice(0, 120),
      idem,
    });
  } catch (error) {
    console.error("[rewards] awardActivityShards failed:", error instanceof Error ? error.message : error);
    return { awarded: 0, balance: 0 };
  }
}

export async function performDailyCheckin(userId: string) {
  await ensureSocialProfile(userId);
  const { rows } = await socialQuery<{
    already_checked_in: boolean;
    balance: number;
    shards_awarded: number;
    xp_awarded: number;
    streak_days: number;
    best_streak_days: number;
    streak_bonus: number;
    is_vip: boolean;
  }>("select * from reward_checkin($1)", [userId]);

  const row = rows[0];
  return row ?? {
    already_checked_in: false,
    balance: 0,
    shards_awarded: 0,
    xp_awarded: 0,
    streak_days: 0,
    best_streak_days: 0,
    streak_bonus: 0,
    is_vip: false,
  };
}

export async function buyShopItem(userId: string, itemSlug: string) {
  await ensureSocialProfile(userId);
  const { rows } = await socialQuery<{ balance: number; ok: boolean; message: string; kind: string | null }>(
    "select * from reward_buy_item($1, $2)",
    [userId, itemSlug],
  );
  return rows[0] ?? { balance: 0, ok: false, message: "Gagal membeli item.", kind: null };
}

export async function redeemVipTrial(userId: string) {
  await ensureSocialProfile(userId);
  const { rows } = await socialQuery<{
    ok: boolean;
    message: string;
    balance: number;
    premium_until: string | null;
    next_available_at: string | null;
  }>("select * from reward_redeem_vip_trial($1)", [userId]);

  const row = rows[0] ?? {
    ok: false,
    message: "Gagal menukar VIP Trial.",
    balance: 0,
    premium_until: null,
    next_available_at: null,
  };

  if (row.ok) {
    invalidatePremiumAccess(userId);
    await bumpProfileSignal(userId).catch(() => {});
    await createSocialNotification({
      userId,
      actorName: `VIP Trial ${VIP_TRIAL_CONFIG.days} Hari`,
      type: "vip_trial",
      slug: "/komunitas?tab=shards",
      targetId: "vip-trial",
    }).catch(() => {});
  }

  return row;
}

export async function tipScanlator(input: {
  senderUserId: string;
  handle: string;
  amount: number;
  message?: string | null;
}) {
  await ensureSocialProfile(input.senderUserId);
  const cleanHandle = input.handle.trim().toLowerCase();
  const cleanMessage = input.message ? input.message.trim().slice(0, 120) : null;

  const { rows } = await socialQuery<{
    ok: boolean;
    message: string;
    sender_balance: number;
    tip_id: string | null;
    recipient_user_id: string | null;
    team_name: string | null;
  }>("select ok, message, sender_balance, tip_id::text as tip_id, recipient_user_id, team_name from reward_tip_scanlator($1, $2, $3, $4)", [
    input.senderUserId,
    cleanHandle,
    Math.trunc(input.amount),
    cleanMessage,
  ]);

  const row = rows[0] ?? {
    ok: false,
    message: "Gagal mengirim dukungan Shards.",
    sender_balance: 0,
    tip_id: null,
    recipient_user_id: null,
    team_name: null,
  };

  if (row.ok && row.recipient_user_id) {
    const senderRes = await socialQuery<{ username: string | null }>(
      "select username from social_profiles where user_id = $1 limit 1",
      [input.senderUserId],
    ).catch(() => ({ rows: [] as Array<{ username: string | null }> }));
    const senderName = senderRes.rows[0]?.username || "Pembaca";
    await createSocialNotification({
      userId: row.recipient_user_id,
      actorId: input.senderUserId,
      actorName: senderName,
      type: "shards_tip",
      slug: "/scanlator",
      chapter: String(Math.trunc(input.amount)),
      targetId: row.tip_id,
    }).catch(() => {});
  }

  return row;
}

export async function getScanlatorTipStats(userId: string) {
  const [aggRes, recentRes] = await Promise.all([
    socialQuery<{ total_shards: number; tips_count: number }>(
      `select coalesce(sum(amount), 0)::int as total_shards, count(*)::int as tips_count
         from scanlator_tips
        where recipient_user_id = $1`,
      [userId],
    ).catch(() => ({ rows: [{ total_shards: 0, tips_count: 0 }] })),
    socialQuery<{
      id: string;
      amount: number;
      message: string | null;
      created_at: string;
      sender_username: string | null;
    }>(
      `select t.id::text as id, t.amount, t.message, t.created_at::text as created_at,
              p.username as sender_username
         from scanlator_tips t
         left join social_profiles p on p.user_id = t.sender_user_id
        where t.recipient_user_id = $1
        order by t.created_at desc
        limit 8`,
      [userId],
    ).catch(() => ({ rows: [] })),
  ]);

  return {
    tipsTotalShards: Number(aggRes.rows[0]?.total_shards || 0),
    tipsCount: Number(aggRes.rows[0]?.tips_count || 0),
    recentTips: recentRes.rows,
  };
}

export async function adminAdjustShards(userId: string, delta: number, adminId: string, note = "") {
  await ensureSocialProfile(userId);
  const { rows } = await socialQuery<{ balance: number; ok: boolean; message: string }>(
    "select * from reward_admin_adjust($1, $2, $3, $4)",
    [userId, Math.trunc(delta), adminId, note],
  );
  return rows[0] ?? { balance: 0, ok: false, message: "Gagal memperbarui saldo." };
}

/** Cek apakah user memiliki item tertentu di inventarisnya. */
export async function userOwnsCosmetic(userId: string, itemSlug: string): Promise<boolean> {
  const { rows } = await socialQuery<{ ok: boolean }>(
    "select true as ok from user_cosmetics where user_id = $1 and item_slug = $2 limit 1",
    [userId, itemSlug],
  );
  return Boolean(rows[0]?.ok);
}

/** Ambil daftar seluruh kosmetik yang dimiliki user. */
export async function listUserCosmetics(userId: string): Promise<OwnedCosmeticRow[]> {
  const { rows } = await socialQuery<OwnedCosmeticRow>(
    `select kind, item_slug, equipped, acquired_at::text as acquired_at
       from user_cosmetics
      where user_id = $1
      order by acquired_at desc`,
    [userId],
  );
  return rows;
}

/** Pasang atau lepas item kosmetik milik user, lalu sinkronkan kolom display di social_profiles. */
export async function setCosmeticEquipped(userId: string, itemSlug: string, equip: boolean) {
  await ensureSocialProfile(userId);
  return socialTransaction(async (client) => {
    const ownedRes = await client.query<{ kind: CosmeticKind; payload: Record<string, unknown> }>(
      `select uc.kind, i.payload
         from user_cosmetics uc
         join reward_shop_items i on i.slug = uc.item_slug
        where uc.user_id = $1 and uc.item_slug = $2
        limit 1`,
      [userId, itemSlug],
    );
    const owned = ownedRes.rows[0];
    if (!owned) {
      return { ok: false, message: "Kamu belum memiliki item ini." };
    }

    // Lepas semua item terpasang di kind yang sama terlebih dahulu (unique partial index).
    await client.query(
      "update user_cosmetics set equipped = false where user_id = $1 and kind = $2 and equipped = true",
      [userId, owned.kind],
    );

    if (equip) {
      await client.query(
        "update user_cosmetics set equipped = true where user_id = $1 and kind = $2 and item_slug = $3",
        [userId, owned.kind, itemSlug],
      );
    }

    // Sinkronkan kolom cepat di social_profiles supaya semua permukaan (komentar, timeline, profil) langsung ikut berubah.
    const payload = owned.payload || {};
    if (owned.kind === "border") {
      const borderId = equip ? String(payload.borderId || itemSlug.replace(/^border:/, "")) : null;
      await client.query("update social_profiles set avatar_border = $2, updated_at = now() where user_id = $1", [userId, borderId]);
    } else if (owned.kind === "name_color") {
      const colorId = equip ? String(payload.colorId || itemSlug.replace(/^name:/, "")) : null;
      await client.query("update social_profiles set name_color = $2, updated_at = now() where user_id = $1", [userId, colorId]);
    } else if (owned.kind === "comment_bubble") {
      const bubbleId = equip ? String(payload.bubbleId || itemSlug.replace(/^bubble:/, "")) : null;
      await client.query("update social_profiles set comment_bubble = $2, updated_at = now() where user_id = $1", [userId, bubbleId]);
    } else if (owned.kind === "banner") {
      if (itemSlug !== "banner:custom-upload") {
        const bannerId = equip ? String(payload.bannerId || itemSlug.replace(/^banner:/, "")) : null;
        await client.query("update social_profiles set banner_preset = $2, updated_at = now() where user_id = $1", [userId, bannerId]);
      }
    } else if (owned.kind === "title") {
      const titleId = equip ? String(payload.titleId || itemSlug.replace(/^title:/, "")) : null;
      await client.query("update social_profiles set profile_title = $2, updated_at = now() where user_id = $1", [userId, titleId]);
    }

    return { ok: true, kind: owned.kind, equipped: equip, itemSlug };
  });
}

async function computeMetrics(userId: string) {
  const today = wibDateString();
  const { weekStart } = wibWeekInfo();

  const [coreRes, weeklyRes, commentsCountRes] = await Promise.all([
    socialQuery<{
      username: string;
      avatar_url: string | null;
      avatar_border: string | null;
      banner_url: string | null;
      banner_preset: string | null;
      name_color: string | null;
      comment_bubble: string | null;
      profile_title: string | null;
      level: number;
      xp: number;
      total_reads: number;
      is_premium: boolean;
      premium_until: string | null;
      role: string | null;
      balance: number;
      lifetime_earned: number;
      lifetime_spent: number;
      streak_days: number;
      best_streak_days: number;
      last_checkin_day: string | null;
      earned_today: number;
      daily_counters: Record<string, number> | null;
    }>(
      `select sp.username, sp.avatar_url, sp.avatar_border, sp.banner_url, sp.banner_preset,
              sp.name_color, sp.comment_bubble, sp.profile_title,
              coalesce(sp.level, 1) as level, coalesce(sp.xp, 0) as xp,
              coalesce(sp.total_reads, 0) as total_reads,
              coalesce(sp.is_premium, false) as is_premium, sp.premium_until, sp.role,
              coalesce(w.balance, 0) as balance,
              coalesce(w.lifetime_earned, 0) as lifetime_earned,
              coalesce(w.lifetime_spent, 0) as lifetime_spent,
              coalesce(w.streak_days, 0) as streak_days,
              coalesce(w.best_streak_days, 0) as best_streak_days,
              w.last_checkin_day::text as last_checkin_day,
              coalesce(d.earned_total, 0) as earned_today,
              d.counters as daily_counters
         from social_profiles sp
         left join reward_wallets w on w.user_id = sp.user_id
         left join reward_daily d on d.user_id = sp.user_id and d.day = $2::date
        where sp.user_id = $1`,
      [userId, today],
    ),
    socialQuery<{ reads_weekly: number; checkins_weekly: number }>(
      `select
         coalesce(sum(coalesce((counters ->> 'reads')::int, 0)), 0)::int as reads_weekly,
         coalesce(sum(case when coalesce((counters ->> 'checkin')::int, 0) > 0 then 1 else 0 end), 0)::int as checkins_weekly
         from reward_daily
        where user_id = $1 and day >= $2::date and day <= $3::date`,
      [userId, weekStart, today],
    ),
    socialQuery<{ c: number }>(
      "select count(*)::int as c from comments where user_id = $1 and deleted_at is null",
      [userId],
    ),
  ]);

  const prof = coreRes.rows[0];
  const wallet = {
    balance: Number(prof?.balance ?? 0),
    lifetime_earned: Number(prof?.lifetime_earned ?? 0),
    lifetime_spent: Number(prof?.lifetime_spent ?? 0),
    streak_days: Number(prof?.streak_days ?? 0),
    best_streak_days: Number(prof?.best_streak_days ?? 0),
    last_checkin_day: prof?.last_checkin_day ?? null,
  };
  const dailyCounters = prof?.daily_counters || {};
  const weekly = weeklyRes.rows[0] ?? { reads_weekly: 0, checkins_weekly: 0 };

  const isVip = Boolean(
    prof?.is_premium && (!prof.premium_until || Date.parse(prof.premium_until) > Date.now()),
  );

  // Jika hari terakhir check-in lebih lama dari kemarin, tampilan streak aktif = 0 (best tetap tersimpan).
  const yesterday = wibDateString(new Date(Date.now() - 86400_000));
  const activeStreak =
    wallet.last_checkin_day === today || wallet.last_checkin_day === yesterday ? wallet.streak_days : 0;

  const metrics: Record<QuestDef["metric"], number> = {
    reads_daily: Number(dailyCounters.reads || 0),
    comments_daily: Number(dailyCounters.comments || 0),
    likes_daily: Number(dailyCounters.likes || 0),
    posts_daily: Number(dailyCounters.posts || 0),
    reads_weekly: Number(weekly.reads_weekly || 0),
    checkins_weekly: Number(weekly.checkins_weekly || 0),
    total_reads: Number(prof?.total_reads || 0),
    total_comments: Number(commentsCountRes.rows[0]?.c || 0),
    best_streak: Number(wallet.best_streak_days || 0),
  };

  return {
    today,
    prof,
    wallet: {
      ...wallet,
      active_streak: activeStreak,
      checked_in_today: wallet.last_checkin_day === today,
    },
    earnedToday: Number(prof?.earned_today || 0),
    isVip,
    metrics,
  };
}

/** Ringkasan ringan khusus beranda (ShardsHomeBanner) — melewati query inventaris, ledger, & redemptions. */
export async function getRewardsLiteSummary(userId: string) {
  await ensureSocialProfile(userId);
  const { today, wallet, isVip, metrics } = await computeMetrics(userId);
  const { weekKey } = wibWeekInfo();

  const claimsRes = await socialQuery<{ quest_slug: string; period_key: string }>(
    `select quest_slug, period_key
       from reward_quest_claims
      where user_id = $1 and period_key in ($2, $3, 'once')`,
    [userId, today, weekKey],
  );
  const claimedSet = new Set(claimsRes.rows.map((r) => `${r.quest_slug}@${r.period_key}`));

  let claimableCount = 0;
  for (const q of QUEST_DEFS) {
    const periodKey = periodKeyForQuest(q.period);
    if (!claimedSet.has(`${q.slug}@${periodKey}`) && (metrics[q.metric] ?? 0) >= q.target) {
      claimableCount += 1;
    }
  }

  const nextMilestone =
    wallet.active_streak < 7
      ? { day: 7, bonus: isVip ? 100 : 50 }
      : wallet.active_streak < 14
        ? { day: 14, bonus: isVip ? 150 : 75 }
        : { day: Math.ceil((wallet.active_streak + 1) / 30) * 30, bonus: isVip ? 300 : 150 };

  return {
    today,
    profile: { is_vip: isVip },
    wallet: {
      balance: wallet.balance,
      streak_days: wallet.active_streak,
      checked_in_today: wallet.checked_in_today,
      checkin_reward_shards: isVip ? 10 : 5,
      checkin_reward_xp: isVip ? 15 : 10,
      next_milestone: nextMilestone,
    },
    claimableCount,
  };
}

export async function getRewardsSummary(userId: string) {
  await ensureSocialProfile(userId);
  const { today, prof, wallet, earnedToday, isVip, metrics } = await computeMetrics(userId);
  const { weekKey } = wibWeekInfo();

  const [claimsRes, ownedRes, ledgerRes, lastRedeemRes] = await Promise.all([
    socialQuery<{ quest_slug: string; period_key: string }>(
      `select quest_slug, period_key
         from reward_quest_claims
        where user_id = $1 and period_key in ($2, $3, 'once')`,
      [userId, today, weekKey],
    ),
    listUserCosmetics(userId),
    socialQuery<{ id: string; delta: number; reason: string; ref_id: string | null; created_at: string }>(
      `select id::text as id, delta, reason, ref_id, created_at::text as created_at
         from reward_ledger
        where user_id = $1
        order by created_at desc
        limit 20`,
      [userId],
    ),
    socialQuery<{ created_at: string }>(
      `select created_at::text as created_at
         from reward_redemptions
        where user_id = $1 and kind = 'vip_trial_3d'
        order by created_at desc
        limit 1`,
      [userId],
    ).catch(() => ({ rows: [] as Array<{ created_at: string }> })),
  ]);

  const claimedSet = new Set(claimsRes.rows.map((r) => `${r.quest_slug}@${r.period_key}`));

  const quests: QuestStatus[] = QUEST_DEFS.map((q) => {
    const periodKey = periodKeyForQuest(q.period);
    const progress = Math.min(q.target, metrics[q.metric] ?? 0);
    const claimed = claimedSet.has(`${q.slug}@${periodKey}`);
    const effectiveShards = q.vipDouble && isVip ? q.shards * 2 : q.shards;
    return {
      ...q,
      periodKey,
      progress,
      claimed,
      claimable: !claimed && progress >= q.target,
      effectiveShards,
    };
  });

  const nextMilestone =
    wallet.active_streak < 7
      ? { day: 7, bonus: isVip ? 100 : 50 }
      : wallet.active_streak < 14
        ? { day: 14, bonus: isVip ? 150 : 75 }
        : { day: Math.ceil((wallet.active_streak + 1) / 30) * 30, bonus: isVip ? 300 : 150 };

  const xp = Number(prof?.xp || 0);
  const level = Number(prof?.level || Math.floor(xp / 100) + 1);
  const xpInLevel = xp % 100;
  const isAdmin = prof?.role === "admin";

  const lastRedeemedAt = lastRedeemRes.rows[0]?.created_at ?? null;
  const nextAvailableMs = lastRedeemedAt
    ? Date.parse(lastRedeemedAt) + VIP_TRIAL_CONFIG.cooldownDays * 86400_000
    : 0;
  const inCooldown = nextAvailableMs > Date.now();
  const vipRemainingMs = prof?.premium_until ? Date.parse(prof.premium_until) - Date.now() : Infinity;
  const blockedByVip = isVip && vipRemainingMs > 24 * 3600_000;
  const blockedByLevel = level < VIP_TRIAL_CONFIG.minLevel;
  const canRedeemVipTrial =
    !inCooldown && !blockedByVip && !blockedByLevel && wallet.balance >= VIP_TRIAL_CONFIG.costShards;

  return {
    today,
    profile: {
      username: prof?.username || "Member",
      avatar_url: prof?.avatar_url ?? null,
      avatar_border: prof?.avatar_border ?? null,
      banner_url: prof?.banner_url ?? null,
      banner_preset: prof?.banner_preset ?? null,
      name_color: prof?.name_color ?? null,
      comment_bubble: prof?.comment_bubble ?? null,
      profile_title: prof?.profile_title ?? null,
      level,
      xp,
      xpInLevel,
      xpNextLevel: 100,
      is_vip: isVip,
      is_admin: isAdmin,
    },
    vipTrial: {
      costShards: VIP_TRIAL_CONFIG.costShards,
      days: VIP_TRIAL_CONFIG.days,
      minLevel: VIP_TRIAL_CONFIG.minLevel,
      cooldownDays: VIP_TRIAL_CONFIG.cooldownDays,
      lastRedeemedAt,
      nextAvailableAt: nextAvailableMs > 0 ? new Date(nextAvailableMs).toISOString() : null,
      inCooldown,
      blockedByVip,
      blockedByLevel,
      canRedeem: canRedeemVipTrial,
    },
    wallet: {
      balance: wallet.balance,
      lifetime_earned: wallet.lifetime_earned,
      lifetime_spent: wallet.lifetime_spent,
      earned_today: earnedToday,
      streak_days: wallet.active_streak,
      best_streak_days: wallet.best_streak_days,
      checked_in_today: wallet.checked_in_today,
      checkin_reward_shards: isVip ? 10 : 5,
      checkin_reward_xp: isVip ? 15 : 10,
      next_milestone: nextMilestone,
    },
    quests: quests.filter((q) => q.period !== "once"),
    achievements: quests.filter((q) => q.period === "once"),
    ownedCount: ownedRes.length,
    recentLedger: ledgerRes.rows,
  };
}

export async function claimQuestReward(userId: string, questSlug: string) {
  const def = getQuestDef(questSlug);
  if (!def) return { ok: false, message: "Quest tidak ditemukan.", balance: 0, awarded: 0 };

  await ensureSocialProfile(userId);
  const { isVip, metrics } = await computeMetrics(userId);
  const progress = metrics[def.metric] ?? 0;
  if (progress < def.target) {
    return {
      ok: false,
      message: `Progres belum cukup (${progress}/${def.target}).`,
      balance: 0,
      awarded: 0,
    };
  }

  const periodKey = periodKeyForQuest(def.period);
  const rewardAmount = def.vipDouble && isVip ? def.shards * 2 : def.shards;
  const reason = def.period === "once" ? "achievement" : "quest";
  const idem = `${reason}:${userId}:${def.slug}:${periodKey}`;

  return socialTransaction(async (client) => {
    const ins = await client.query(
      `insert into reward_quest_claims (user_id, quest_slug, period_key, shards_awarded)
       values ($1, $2, $3, $4)
       on conflict (user_id, quest_slug, period_key) do nothing
       returning quest_slug`,
      [userId, def.slug, periodKey, rewardAmount],
    );
    if (!ins.rowCount) {
      const bal = await client.query<{ balance: number }>("select balance from reward_wallets where user_id = $1", [userId]);
      return { ok: false, message: "Hadiah ini sudah diklaim.", balance: bal.rows[0]?.balance ?? 0, awarded: 0 };
    }

    const awarded = await client.query<{ balance: number; awarded: number }>(
      "select * from reward_award($1, $2, $3, $4, $5, $6, $7, $8)",
      [userId, rewardAmount, reason, null, null, reason, `${def.slug}:${periodKey}`, idem],
    );
    const row = awarded.rows[0] ?? { balance: 0, awarded: 0 };
    return {
      ok: true,
      message: `+${row.awarded} Shards berhasil diklaim!`,
      balance: row.balance,
      awarded: row.awarded,
    };
  });
}

export async function listShopCatalog(userId: string | null) {
  const itemsRes = await socialQuery<ShopItemRow>(
    `select slug, kind, label, description, price, rarity, payload, min_level, premium_only, is_active, sort_order
       from reward_shop_items
      where is_active = true
      order by sort_order asc, price asc`,
  );

  const ownedMap = new Map<string, OwnedCosmeticRow>();
  let balance = 0;
  let level = 1;
  let isVip = false;
  let isAdmin = false;

  if (userId) {
    const [owned, wRes, pRes] = await Promise.all([
      listUserCosmetics(userId),
      socialQuery<{ balance: number }>("select balance from reward_wallets where user_id = $1", [userId]),
      socialQuery<{ level: number; is_premium: boolean; premium_until: string | null; role: string | null }>(
        "select coalesce(level, 1) as level, coalesce(is_premium, false) as is_premium, premium_until, role from social_profiles where user_id = $1",
        [userId],
      ),
    ]);
    for (const row of owned) ownedMap.set(row.item_slug, row);
    balance = wRes.rows[0]?.balance ?? 0;
    const p = pRes.rows[0];
    level = p?.level ?? 1;
    isVip = Boolean(p?.is_premium && (!p.premium_until || Date.parse(p.premium_until) > Date.now()));
    isAdmin = p?.role === "admin";
  }

  return {
    balance,
    level,
    isVip,
    isAdmin,
    items: itemsRes.rows.map((item) => {
      const owned = ownedMap.get(item.slug);
      return {
        ...item,
        owned: Boolean(owned),
        equipped: Boolean(owned?.equipped),
        acquired_at: owned?.acquired_at ?? null,
      };
    }),
  };
}
