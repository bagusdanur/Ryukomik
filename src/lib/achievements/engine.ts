import "server-only";

import { revalidateTag } from "next/cache";
import { socialQuery, socialTransaction } from "@/lib/social/db";
import { bumpProfileSignal } from "@/lib/social/profileSignals";
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_MAP,
  ACHIEVEMENT_TIER_META,
  MAX_EQUIPPED_EMBLEMS,
  sanitizeEquippedEmblems,
  type AchievementDef,
  type AchievementMetric,
} from "./catalog";

export type AchievementMetricsSnapshot = Record<AchievementMetric, number>;

export type UserAchievementState = AchievementDef & {
  progress: number;
  unlocked: boolean;
  unlockedAt: string | null;
  equipped: boolean;
};

export type UserAchievementsPayload = {
  maxSlots: number;
  unlockedCount: number;
  totalCount: number;
  equipped: string[];
  newlyUnlocked: string[];
  items: UserAchievementState[];
};

const EMPTY_METRICS: AchievementMetricsSnapshot = {
  total_reads: 0,
  unique_series: 0,
  best_streak: 0,
  total_comments: 0,
  total_posts: 0,
  likes_received: 0,
  followers: 0,
  night_reads: 0,
  morning_reads: 0,
  max_daily_reads: 0,
  weekend_reads: 0,
  bookmarks_count: 0,
  public_collections: 0,
  watch_episodes: 0,
  nobar_hosted: 0,
  marathon_joined: 0,
  marathon_top3: 0,
  lifetime_shards: 0,
  scanlator_tips: 0,
  pioneer_2026: 0,
  referrals_completed: 0,
};

/**
 * Hitung seluruh 20 metrik pencapaian user dalam satu round-trip Postgres yang ringan.
 */
export async function computeAchievementMetrics(
  userId: string,
): Promise<AchievementMetricsSnapshot> {
  const { rows } = await socialQuery<Record<string, unknown>>(
    `with read_stats as (
       select
         count(*)::int as reads_cnt,
         count(distinct regexp_replace(chapter_slug, '[-/]chapter[-_].*$', '', 'i'))::int as unique_series,
         count(*) filter (
           where extract(hour from (created_at at time zone 'Asia/Jakarta')) >= 0
             and extract(hour from (created_at at time zone 'Asia/Jakarta')) < 5
         )::int as night_reads,
         count(*) filter (
           where extract(hour from (created_at at time zone 'Asia/Jakarta')) >= 5
             and extract(hour from (created_at at time zone 'Asia/Jakarta')) < 8
         )::int as morning_reads,
         count(*) filter (
           where extract(isodow from (created_at at time zone 'Asia/Jakarta')) in (6, 7)
         )::int as weekend_reads
       from user_reads
       where user_id = $1
     ),
     daily_read_peak as (
       select coalesce(max(cnt), 0)::int as peak
       from (
         select count(*) as cnt
         from user_reads
         where user_id = $1
         group by (created_at at time zone 'Asia/Jakarta')::date
       ) t
     ),
     reward_daily_peak as (
       select coalesce(max(coalesce((counters ->> 'reads')::int, 0)), 0)::int as peak
       from reward_daily
       where user_id = $1
     ),
     post_stats as (
       select
         count(*) filter (where parent_id is null)::int as total_posts,
         coalesce(sum(likes_count), 0)::int as likes_received
       from social_posts
       where author_id = $1
     )
     select
       greatest(coalesce(p.total_reads, 0), coalesce(rs.reads_cnt, 0))::int as total_reads,
       coalesce(rs.unique_series, 0)::int as unique_series,
       greatest(coalesce(w.best_streak_days, 0), coalesce(w.streak_days, 0))::int as best_streak,
       (select count(*)::int from comments c where c.user_id = $1 and c.deleted_at is null) as total_comments,
       coalesce(ps.total_posts, 0)::int as total_posts,
       coalesce(ps.likes_received, 0)::int as likes_received,
       (select count(*)::int from social_follows sf where sf.following_id = $1) as followers,
       coalesce(rs.night_reads, 0)::int as night_reads,
       coalesce(rs.morning_reads, 0)::int as morning_reads,
       greatest(coalesce(drp.peak, 0), coalesce(rdp.peak, 0))::int as max_daily_reads,
       coalesce(rs.weekend_reads, 0)::int as weekend_reads,
       (select count(*)::int from bookmark_sync bs where bs.user_id = $1) as bookmarks_count,
       (select count(*)::int from social_collections sc where sc.user_id = $1 and sc.visibility = 'public') as public_collections,
       coalesce((select jsonb_array_length(ws.history)::int from watch_user_sync ws where ws.user_id = $1 limit 1), 0) as watch_episodes,
       (select count(*)::int from nobar_rooms nr where nr.host_id = $1) as nobar_hosted,
       (select count(*)::int from marathon_scores ms where ms.user_id = $1 and ms.chapters > 0) as marathon_joined,
       (select count(*)::int from marathon_winners mw where mw.user_id = $1 and mw.rank <= 3) as marathon_top3,
       coalesce(w.lifetime_earned, 0)::int as lifetime_shards,
       (select count(*)::int from scanlator_tips st where st.sender_user_id = $1) as scanlator_tips,
       case
         when p.created_at is not null
          and extract(year from (p.created_at at time zone 'Asia/Jakarta')) <= 2026
         then 1 else 0
       end as pioneer_2026,
       (
         select count(*)::int
           from social_profiles ref_p
          where ref_p.referred_by = $1
            and ref_p.referred_by <> ref_p.user_id
            and ref_p.referral_rewarded_at is not null
       ) as referrals_completed
     from social_profiles p
     left join reward_wallets w on w.user_id = p.user_id
     cross join read_stats rs
     cross join daily_read_peak drp
     cross join reward_daily_peak rdp
     cross join post_stats ps
     where p.user_id = $1
     limit 1`,
    [userId],
  );

  const row = rows[0];
  if (!row) return { ...EMPTY_METRICS };

  return {
    total_reads: Number(row.total_reads || 0),
    unique_series: Number(row.unique_series || 0),
    best_streak: Number(row.best_streak || 0),
    total_comments: Number(row.total_comments || 0),
    total_posts: Number(row.total_posts || 0),
    likes_received: Number(row.likes_received || 0),
    followers: Number(row.followers || 0),
    night_reads: Number(row.night_reads || 0),
    morning_reads: Number(row.morning_reads || 0),
    max_daily_reads: Number(row.max_daily_reads || 0),
    weekend_reads: Number(row.weekend_reads || 0),
    bookmarks_count: Number(row.bookmarks_count || 0),
    public_collections: Number(row.public_collections || 0),
    watch_episodes: Number(row.watch_episodes || 0),
    nobar_hosted: Number(row.nobar_hosted || 0),
    marathon_joined: Number(row.marathon_joined || 0),
    marathon_top3: Number(row.marathon_top3 || 0),
    lifetime_shards: Number(row.lifetime_shards || 0),
    scanlator_tips: Number(row.scanlator_tips || 0),
    pioneer_2026: Number(row.pioneer_2026 || 0),
    referrals_completed: Number(row.referrals_completed || 0),
  };
}

/**
 * Evaluasi seluruh 40 pencapaian user, buka pencapaian baru secara otomatis,
 * dan otomatis pasangkan ke `equipped_emblems` jika slot (< 5) masih tersedia.
 */
export async function evaluateAndSyncAchievements(
  userId: string,
): Promise<UserAchievementsPayload> {
  const [metrics, unlockedRes, profileRes] = await Promise.all([
    computeAchievementMetrics(userId),
    socialQuery<{ achievement_id: string; unlocked_at: string }>(
      "select achievement_id, unlocked_at from user_achievements where user_id = $1",
      [userId],
    ),
    socialQuery<{ equipped_emblems: string[] | null }>(
      "select equipped_emblems from social_profiles where user_id = $1 limit 1",
      [userId],
    ),
  ]);

  const unlockedMap = new Map<string, string>();
  for (const row of unlockedRes.rows) {
    unlockedMap.set(row.achievement_id, row.unlocked_at);
  }

  const newlyEligible: AchievementDef[] = [];
  for (const def of ACHIEVEMENTS) {
    if (unlockedMap.has(def.id)) continue;
    const val = metrics[def.metric] ?? 0;
    if (val >= def.target) {
      newlyEligible.push(def);
    }
  }

  let equipped = sanitizeEquippedEmblems(profileRes.rows[0]?.equipped_emblems);
  const newlyUnlockedIds: string[] = [];

  if (newlyEligible.length > 0) {
    // Urutkan yang baru terbuka dari tier tertinggi -> target tertinggi
    // agar auto-equip memprioritaskan lencana paling bergengsi.
    const sortedNew = [...newlyEligible].sort((a, b) => {
      const tierDiff =
        ACHIEVEMENT_TIER_META[b.tier].rankWeight - ACHIEVEMENT_TIER_META[a.tier].rankWeight;
      if (tierDiff !== 0) return tierDiff;
      return b.target - a.target;
    });

    const idsToInsert = sortedNew.map((d) => d.id);
    const nowIso = new Date().toISOString();

    await socialTransaction(async (client) => {
      await client.query(
        `insert into user_achievements (user_id, achievement_id)
         select $1, unnest($2::text[])
         on conflict (user_id, achievement_id) do nothing`,
        [userId, idsToInsert],
      );

      for (const id of idsToInsert) {
        unlockedMap.set(id, nowIso);
        newlyUnlockedIds.push(id);
      }

      // Auto-pasang bila slot (< 5) masih tersedia
      let changedEquipped = false;
      const nextEquipped = [...equipped];
      for (const id of idsToInsert) {
        if (nextEquipped.length >= MAX_EQUIPPED_EMBLEMS) break;
        if (!nextEquipped.includes(id)) {
          nextEquipped.push(id);
          changedEquipped = true;
        }
      }

      if (changedEquipped) {
        await client.query(
          "update social_profiles set equipped_emblems = $2::text[], updated_at = now() where user_id = $1",
          [userId, nextEquipped],
        );
        equipped = nextEquipped;
      }
    });

    if (newlyUnlockedIds.length > 0) {
      await bumpProfileSignal(userId).catch(() => {});
    }
  }

  // Pastikan equipped hanya berisi achievement yang benar-benar sudah terbuka
  const validEquipped = equipped.filter((id) => unlockedMap.has(id));
  const equippedSet = new Set(validEquipped);

  const items: UserAchievementState[] = ACHIEVEMENTS.map((def) => {
    const rawProgress = metrics[def.metric] ?? 0;
    const unlockedAt = unlockedMap.get(def.id) ?? null;
    const unlocked = unlockedAt !== null;
    return {
      ...def,
      progress: unlocked ? Math.max(rawProgress, def.target) : Math.min(rawProgress, def.target),
      unlocked,
      unlockedAt,
      equipped: equippedSet.has(def.id),
    };
  });

  return {
    maxSlots: MAX_EQUIPPED_EMBLEMS,
    unlockedCount: unlockedMap.size,
    totalCount: ACHIEVEMENTS.length,
    equipped: validEquipped,
    newlyUnlocked: newlyUnlockedIds,
    items,
  };
}

/**
 * Simpan pilihan lencana yang dipasang user (maks 5, harus sudah terbuka).
 */
export async function setUserEquippedEmblems(
  userId: string,
  requestedIds: string[],
): Promise<{ equipped: string[] }> {
  const cleaned = sanitizeEquippedEmblems(requestedIds);

  const { rows } = await socialQuery<{ achievement_id: string }>(
    "select achievement_id from user_achievements where user_id = $1",
    [userId],
  );
  const owned = new Set(rows.map((r) => r.achievement_id));

  const valid = cleaned.filter((id) => owned.has(id) && Boolean(ACHIEVEMENT_MAP[id]));

  await socialQuery(
    "update social_profiles set equipped_emblems = $2::text[], updated_at = now() where user_id = $1",
    [userId, valid],
  );

  await bumpProfileSignal(userId).catch(() => {});
  revalidateTag("social-posts", { expire: 0 });

  return { equipped: valid };
}

/**
 * Ambil daftar ringkas pencapaian milik user publik (untuk halaman profil publik).
 */
export async function getPublicUserAchievements(userId: string): Promise<{
  equipped: string[];
  unlockedCount: number;
  totalCount: number;
}> {
  const [prof, cnt] = await Promise.all([
    socialQuery<{ equipped_emblems: string[] | null }>(
      "select equipped_emblems from social_profiles where user_id = $1 limit 1",
      [userId],
    ),
    socialQuery<{ cnt: number }>(
      "select count(*)::int as cnt from user_achievements where user_id = $1",
      [userId],
    ),
  ]);
  return {
    equipped: sanitizeEquippedEmblems(prof.rows[0]?.equipped_emblems),
    unlockedCount: Number(cnt.rows[0]?.cnt || 0),
    totalCount: ACHIEVEMENTS.length,
  };
}
