import "server-only";

import crypto from "crypto";
import { socialQuery } from "@/lib/social/db";
import { SITE_URL } from "@/lib/canonicalUrl";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { createSocialNotification } from "@/lib/social/notifications";
import { awardShards } from "@/lib/rewards/ledger";
import { evaluateAndSyncAchievements } from "@/lib/achievements/engine";

export const REFERRAL_CONFIG = {
  inviterShards: 100,
  inviteeShards: 75,
  inviterDailyCap: 1000, // maks 10 referral berhasil/hari per pengundang
  maxAccountAgeDaysForApply: 14,
} as const;

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateReferralCode(len = 8): string {
  const bytes = crypto.randomBytes(len);
  let out = "RK";
  for (let i = 0; i < len - 2; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function normalizeReferralCode(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 16);
}

/**
 * Pastikan user memiliki `referral_code` unik di `social_profiles`.
 */
export async function ensureReferralCode(userId: string): Promise<string> {
  await ensureSocialProfile(userId);
  const existing = await socialQuery<{ referral_code: string | null }>(
    "select referral_code from social_profiles where user_id = $1 limit 1",
    [userId],
  );
  const current = existing.rows[0]?.referral_code;
  if (current) return current;

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateReferralCode(8);
    try {
      const updated = await socialQuery<{ referral_code: string }>(
        `update social_profiles
            set referral_code = coalesce(referral_code, $2),
                updated_at = now()
          where user_id = $1
          returning referral_code`,
        [userId, candidate],
      );
      if (updated.rows[0]?.referral_code) {
        return updated.rows[0].referral_code;
      }
    } catch {
      // Tabrakan kode unik — coba lagi
    }
  }
  throw new Error("Gagal membuat kode undangan.");
}

/**
 * Catat pengundang (`referred_by`) untuk user baru yang masuk lewat link/kode undangan.
 * Anti-self-referral, hanya bisa sekali, dan jika user sudah baca >= 1 chapter langsung cairkan hadiah.
 */
export async function applyReferralCode(
  userId: string,
  rawCode: string,
): Promise<{ ok: boolean; message: string; rewarded?: boolean }> {
  const code = normalizeReferralCode(rawCode);
  if (!code || code.length < 4) {
    return { ok: false, message: "Kode undangan tidak valid." };
  }

  await ensureSocialProfile(userId);

  const [meRes, inviterRes] = await Promise.all([
    socialQuery<{
      referred_by: string | null;
      referral_rewarded_at: string | null;
      created_at: string | null;
      total_reads: number | null;
      reads_cnt: number;
    }>(
      `select p.referred_by,
              p.referral_rewarded_at,
              p.created_at,
              coalesce(p.total_reads, 0) as total_reads,
              (select count(*)::int from user_reads ur where ur.user_id = p.user_id) as reads_cnt
         from social_profiles p
        where p.user_id = $1
        limit 1`,
      [userId],
    ),
    socialQuery<{ user_id: string; username: string | null }>(
      `select user_id, username
         from social_profiles
        where upper(referral_code) = $1
        limit 1`,
      [code],
    ),
  ]);

  const me = meRes.rows[0];
  const inviter = inviterRes.rows[0];

  if (!inviter) {
    return { ok: false, message: "Kode undangan tidak ditemukan." };
  }
  if (inviter.user_id === userId) {
    return { ok: false, message: "Kamu tidak bisa menggunakan kode undangan milik sendiri." };
  }
  if (me?.referred_by) {
    return { ok: false, message: "Akunmu sudah terhubung dengan kode undangan." };
  }

  // Cegah akun veteran yang sudah lama & banyak membaca menempelkan kode referral belakangan.
  const readsTotal = Math.max(Number(me?.total_reads || 0), Number(me?.reads_cnt || 0));
  const createdMs = me?.created_at ? Date.parse(me.created_at) : Date.now();
  const ageDays = (Date.now() - createdMs) / (24 * 60 * 60 * 1000);
  if (readsTotal > 5 && ageDays > REFERRAL_CONFIG.maxAccountAgeDaysForApply) {
    return {
      ok: false,
      message: "Kode undangan hanya berlaku untuk pengguna baru.",
    };
  }

  const updateRes = await socialQuery<{ referred_by: string | null }>(
    `update social_profiles
        set referred_by = $2,
            updated_at = now()
      where user_id = $1
        and referred_by is null
      returning referred_by`,
    [userId, inviter.user_id],
  );

  if (!updateRes.rowCount) {
    return { ok: false, message: "Akunmu sudah menggunakan kode undangan." };
  }

  // Jika user sudah baca minimal 1 chapter, langsung cairkan hadiah keduanya!
  if (readsTotal >= 1) {
    const done = await completeReferralIfEligible(userId);
    if (done.rewarded) {
      return {
        ok: true,
        rewarded: true,
        message: `Undangan dari ${inviter.username || "teman"} aktif! Kamu & pengundang langsung dapat bonus Shards.`,
      };
    }
  }

  return {
    ok: true,
    rewarded: false,
    message: `Undangan dari ${inviter.username || "teman"} terpasang! Baca 1 chapter komik untuk klaim +${REFERRAL_CONFIG.inviteeShards} Shards.`,
  };
}

/**
 * Dipanggil otomatis ketika user menyelesaikan baca chapter (`POST /api/xp/read`).
 * Jika user diundang dan belum pernah dicairkan, tandai `referral_rewarded_at` secara atomik
 * lalu berikan Shards ke KEDUA pihak via `awardShards` (idempoten).
 */
export async function completeReferralIfEligible(
  inviteeUserId: string,
): Promise<{ rewarded: boolean; inviteeAwarded: number; inviterAwarded: number }> {
  try {
    // Atomik: hanya satu proses yang boleh mencairkan referral milik invitee ini.
    const claimed = await socialQuery<{
      referred_by: string;
      username: string | null;
    }>(
      `update social_profiles
          set referral_rewarded_at = now(),
              updated_at = now()
        where user_id = $1
          and referred_by is not null
          and referred_by <> $1
          and referral_rewarded_at is null
        returning referred_by, username`,
      [inviteeUserId],
    );

    const row = claimed.rows[0];
    if (!row?.referred_by) {
      return { rewarded: false, inviteeAwarded: 0, inviterAwarded: 0 };
    }

    const inviterId = row.referred_by;
    const inviteeName = row.username || "Teman baru";

    const [inviterRes, inviteeRes] = await Promise.all([
      awardShards({
        userId: inviterId,
        amount: REFERRAL_CONFIG.inviterShards,
        reason: "referral_inviter",
        capPerReason: REFERRAL_CONFIG.inviterDailyCap,
        capDailyTotal: null,
        refType: "referral",
        refId: inviteeUserId,
        idem: `ref:inviter:${inviteeUserId}`,
      }),
      awardShards({
        userId: inviteeUserId,
        amount: REFERRAL_CONFIG.inviteeShards,
        reason: "referral_invitee",
        capPerReason: null,
        capDailyTotal: null,
        refType: "referral",
        refId: inviterId,
        idem: `ref:invitee:${inviteeUserId}`,
      }),
    ]);

    // Kirim notifikasi & langsung sinkronkan lencana pencapaian Invite pengundang (non-blocking)
    void Promise.all([
      createSocialNotification({
        userId: inviterId,
        actorName: `${inviteeName} (+${inviterRes.awarded || REFERRAL_CONFIG.inviterShards} Shards undangan)`,
        type: "shards_tip",
        slug: "/komunitas?tab=shards",
        targetId: `ref-inviter-${inviteeUserId}`,
      }).catch(() => {}),
      createSocialNotification({
        userId: inviteeUserId,
        actorName: `Bonus Undangan (+${inviteeRes.awarded || REFERRAL_CONFIG.inviteeShards} Shards)`,
        type: "shards_tip",
        slug: "/komunitas?tab=shards",
        targetId: `ref-invitee-${inviteeUserId}`,
      }).catch(() => {}),
      evaluateAndSyncAchievements(inviterId).catch(() => {}),
    ]);

    return {
      rewarded: true,
      inviteeAwarded: inviteeRes.awarded,
      inviterAwarded: inviterRes.awarded,
    };
  } catch (err) {
    console.error("[referral] completeReferralIfEligible error:", err instanceof Error ? err.message : err);
    return { rewarded: false, inviteeAwarded: 0, inviterAwarded: 0 };
  }
}

export async function getReferralSummary(userId: string) {
  const code = await ensureReferralCode(userId);

  const [meRes, inviteesRes, earnedRes] = await Promise.all([
    socialQuery<{
      referred_by: string | null;
      referral_rewarded_at: string | null;
      inviter_username: string | null;
      can_apply_code: boolean;
    }>(
      `select p.referred_by,
              p.referral_rewarded_at,
              inv.username as inviter_username,
              (
                p.referred_by is null
                and (
                  greatest(coalesce(p.total_reads, 0), (select count(*)::int from user_reads ur where ur.user_id = p.user_id)) <= 5
                  or p.created_at >= now() - interval '14 days'
                )
              ) as can_apply_code
         from social_profiles p
         left join social_profiles inv on inv.user_id = p.referred_by
        where p.user_id = $1
        limit 1`,
      [userId],
    ),
    socialQuery<{
      user_id: string;
      username: string;
      avatar_url: string | null;
      referral_rewarded_at: string | null;
      created_at: string | null;
    }>(
      `select user_id, username, avatar_url, referral_rewarded_at, created_at
         from social_profiles
        where referred_by = $1
        order by coalesce(referral_rewarded_at, created_at) desc
        limit 30`,
      [userId],
    ),
    socialQuery<{ total_shards: number; total_count: number }>(
      `select coalesce(sum(delta), 0)::int as total_shards,
              count(*)::int as total_count
         from reward_ledger
        where user_id = $1
          and reason = 'referral_inviter'
          and delta > 0`,
      [userId],
    ),
  ]);

  const me = meRes.rows[0];
  const invitees = inviteesRes.rows.map((r) => ({
    id: r.user_id,
    username: r.username,
    avatar_url: r.avatar_url,
    rewarded: Boolean(r.referral_rewarded_at),
    rewarded_at: r.referral_rewarded_at,
    joined_at: r.created_at,
  }));

  const totalInvited = invitees.length;
  const totalRewarded = invitees.filter((x) => x.rewarded).length;

  return {
    code,
    inviteUrl: `${SITE_URL}/?ref=${code}`,
    inviterShards: REFERRAL_CONFIG.inviterShards,
    inviteeShards: REFERRAL_CONFIG.inviteeShards,
    canApplyCode: Boolean(me?.can_apply_code),
    referredBy: me?.referred_by
      ? {
          username: me.inviter_username || "Pengguna Ryukomik",
          rewarded: Boolean(me.referral_rewarded_at),
          rewardedAt: me.referral_rewarded_at,
        }
      : null,
    stats: {
      totalInvited,
      totalRewarded,
      totalShardsEarned: Number(earnedRes.rows[0]?.total_shards || 0),
    },
    invitees,
  };
}

export type ReferralLeaderboardEntry = {
  id: string;
  username: string;
  avatar_url: string | null;
  avatar_border: string | null;
  name_color: string | null;
  profile_title: string | null;
  xp: number;
  level: number;
  role: string | null;
  is_premium: boolean;
  is_scanlator: boolean;
  total_referrals: number;
  total_signups: number;
  total_shards: number;
  rank: number;
};

export async function getReferralLeaderboard(viewerUserId: string | null = null, limit = 20) {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));

  const listRes = await socialQuery<Omit<ReferralLeaderboardEntry, "rank">>(
    `with ref_agg as (
       select referred_by as user_id,
              count(*) filter (where referral_rewarded_at is not null)::int as total_referrals,
              count(*)::int as total_signups
         from social_profiles
        where referred_by is not null
          and referred_by <> user_id
        group by referred_by
     ),
     shard_agg as (
       select user_id, coalesce(sum(delta), 0)::int as total_shards
         from reward_ledger
        where reason = 'referral_inviter'
          and delta > 0
        group by user_id
     )
     select p.user_id as id,
            coalesce(nullif(p.username, ''), 'User_' || left(p.user_id::text, 4)) as username,
            p.avatar_url,
            p.avatar_border,
            p.name_color,
            p.profile_title,
            coalesce(p.xp, 0)::int as xp,
            coalesce(p.level, 1)::int as level,
            p.role,
            coalesce(p.is_premium, false) as is_premium,
            exists(
              select 1 from scanlator_profiles sp
               where sp.user_id = p.user_id and sp.status <> 'revoked'
            ) as is_scanlator,
            ra.total_referrals,
            ra.total_signups,
            coalesce(sa.total_shards, ra.total_referrals * $2)::int as total_shards
       from ref_agg ra
       join social_profiles p on p.user_id = ra.user_id
       left join shard_agg sa on sa.user_id = ra.user_id
      where coalesce(p.role, '') <> 'admin'
        and (ra.total_referrals > 0 or ra.total_signups > 0)
      order by ra.total_referrals desc, ra.total_signups desc, coalesce(p.xp, 0) desc
      limit $1`,
    [safeLimit, REFERRAL_CONFIG.inviterShards],
  );

  const items: ReferralLeaderboardEntry[] = listRes.rows.map((row, idx) => ({
    ...row,
    total_referrals: Number(row.total_referrals || 0),
    total_signups: Number(row.total_signups || 0),
    total_shards: Number(row.total_shards || 0),
    rank: idx + 1,
  }));

  let me: (ReferralLeaderboardEntry & { rank: number | null }) | null = null;
  if (viewerUserId) {
    const existing = items.find((item) => item.id === viewerUserId);
    if (existing) {
      me = existing;
    } else {
      const myRes = await socialQuery<Omit<ReferralLeaderboardEntry, "rank"> & { rank: number | null }>(
        `with ref_agg as (
           select referred_by as user_id,
                  count(*) filter (where referral_rewarded_at is not null)::int as total_referrals,
                  count(*)::int as total_signups
             from social_profiles
            where referred_by is not null
              and referred_by <> user_id
            group by referred_by
         ),
         ranked as (
           select ra.user_id,
                  ra.total_referrals,
                  ra.total_signups,
                  row_number() over (
                    order by ra.total_referrals desc, ra.total_signups desc, coalesce(p.xp, 0) desc
                  )::int as rnk
             from ref_agg ra
             join social_profiles p on p.user_id = ra.user_id
            where coalesce(p.role, '') <> 'admin'
              and (ra.total_referrals > 0 or ra.total_signups > 0)
         )
         select p.user_id as id,
                coalesce(nullif(p.username, ''), 'User_' || left(p.user_id::text, 4)) as username,
                p.avatar_url,
                p.avatar_border,
                p.name_color,
                p.profile_title,
                coalesce(p.xp, 0)::int as xp,
                coalesce(p.level, 1)::int as level,
                p.role,
                coalesce(p.is_premium, false) as is_premium,
                exists(
                  select 1 from scanlator_profiles sp
                   where sp.user_id = p.user_id and sp.status <> 'revoked'
                ) as is_scanlator,
                coalesce(rk.total_referrals, 0)::int as total_referrals,
                coalesce(rk.total_signups, 0)::int as total_signups,
                coalesce(
                  (select sum(delta)::int from reward_ledger rl where rl.user_id = p.user_id and rl.reason = 'referral_inviter' and rl.delta > 0),
                  0
                )::int as total_shards,
                rk.rnk as rank
           from social_profiles p
           left join ranked rk on rk.user_id = p.user_id
          where p.user_id = $1
          limit 1`,
        [viewerUserId],
      );
      const r = myRes.rows[0];
      if (r) {
        me = {
          ...r,
          total_referrals: Number(r.total_referrals || 0),
          total_signups: Number(r.total_signups || 0),
          total_shards: Number(r.total_shards || 0),
          rank: r.rank !== null && r.rank !== undefined ? Number(r.rank) : null,
        };
      }
    }
  }

  return {
    items,
    me,
    inviterShards: REFERRAL_CONFIG.inviterShards,
    inviteeShards: REFERRAL_CONFIG.inviteeShards,
  };
}
