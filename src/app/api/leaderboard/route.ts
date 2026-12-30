import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { listAwardedTitleRushWinners } from "@/lib/social/titleRushStore";
import { socialQuery } from "@/lib/social/db";
import { bearerToken } from "@/lib/social/auth";
import { getVerifiedUserId } from "@/lib/serverRoleCache";

interface LeaderboardProfile {
  id: string;
  username?: string;
  avatar_url?: string;
  avatar_border?: string | null;
  name_color?: string | null;
  profile_title?: string | null;
  xp?: number;
  level?: number;
  role?: string;
  is_scanlator?: boolean;
  is_premium?: boolean;
  total_reads?: number;
  total_comments?: number;
  total_referrals?: number;
  total_signups?: number;
  title_rush_rank?: number | null;
  rank?: number;
}

export type LeaderboardCategory = "xp" | "reads" | "comments" | "referrals";

const CATEGORY_FIELD: Record<LeaderboardCategory, keyof LeaderboardProfile> = {
  xp: "xp",
  reads: "total_reads",
  comments: "total_comments",
  referrals: "total_referrals",
};

const POOL_SIZE = 30;
const TOP_N = 10;

const PROFILE_SELECT = `
  select user_id as id, username, avatar_url, xp, level, role, is_premium,
         total_reads, total_comments, avatar_border, name_color, profile_title,
         exists(select 1 from scanlator_profiles sp where sp.user_id = social_profiles.user_id and sp.status <> 'revoked') as is_scanlator
    from social_profiles
`;

const getLeaderboardCached = unstable_cache(
  async () => {
    const [xpPoolRes, commentTopRes, referralTopRes] = await Promise.all([
      socialQuery<LeaderboardProfile>(
        `${PROFILE_SELECT} where coalesce(role, '') <> 'admin' order by xp desc limit $1`,
        [POOL_SIZE],
      ),
      socialQuery<LeaderboardProfile>(
        `${PROFILE_SELECT} where coalesce(role, '') <> 'admin' and total_comments > 0 order by total_comments desc, xp desc limit $1`,
        [TOP_N],
      ),
      socialQuery<LeaderboardProfile>(
        `with ref_agg as (
           select referred_by as user_id,
                  count(*) filter (where referral_rewarded_at is not null)::int as total_referrals,
                  count(*)::int as total_signups
             from social_profiles
            where referred_by is not null
              and referred_by <> user_id
            group by referred_by
         )
         select p.user_id as id, p.username, p.avatar_url, p.xp, p.level, p.role, p.is_premium,
                p.total_reads, p.total_comments, p.avatar_border, p.name_color, p.profile_title,
                ra.total_referrals, ra.total_signups,
                exists(select 1 from scanlator_profiles sp where sp.user_id = p.user_id and sp.status <> 'revoked') as is_scanlator
           from ref_agg ra
           join social_profiles p on p.user_id = ra.user_id
          where coalesce(p.role, '') <> 'admin'
            and (ra.total_referrals > 0 or ra.total_signups > 0)
          order by ra.total_referrals desc, ra.total_signups desc, p.xp desc
          limit $1`,
        [TOP_N],
      ),
    ]);

    const xpPool = xpPoolRes.rows;
    const commentRows = commentTopRes.rows;
    const referralRows = referralTopRes.rows;
    const allIds = Array.from(new Set([...xpPool, ...commentRows, ...referralRows].map((p) => p.id)));
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const titleWinners = await listAwardedTitleRushWinners(since, allIds);

    const titleRank: Record<string, number> = {};
    ((titleWinners || []) as Array<{ user_id: string; rank: number }>).forEach((winner) => {
      titleRank[winner.user_id] = winner.rank;
    });

    const decorate = (p: LeaderboardProfile) => ({
      ...p,
      title_rush_rank: titleRank[p.id] || null,
      avatar_border: p.avatar_border ?? null,
    });

    const withBadges = xpPool.map(decorate);
    const topBy = (category: "xp" | "reads") => {
      const field = CATEGORY_FIELD[category];
      return [...withBadges]
        .sort((a, b) => (Number(b[field]) || 0) - (Number(a[field]) || 0))
        .slice(0, TOP_N)
        .map((p, index) => ({ ...p, rank: index + 1 }));
    };

    const comments = commentRows.map((p, index) => ({
      ...decorate(p),
      rank: index + 1,
    }));

    const referrals = referralRows.map((p, index) => ({
      ...decorate(p),
      total_referrals: Number(p.total_referrals || 0),
      total_signups: Number(p.total_signups || 0),
      rank: index + 1,
    }));

    return {
      xp: topBy("xp"),
      reads: topBy("reads"),
      comments,
      referrals,
    };
  },
  ["leaderboard-v8"],
  { revalidate: 300, tags: ["leaderboard"] },
);

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    if (url.searchParams.get("me") === "1") {
      const token = bearerToken(request);
      if (!token) {
        return NextResponse.json({ me: null }, { headers: { "Cache-Control": "private, no-store" } });
      }
      const userId = await getVerifiedUserId(token).catch(() => null);
      if (!userId) {
        return NextResponse.json({ me: null }, { headers: { "Cache-Control": "private, no-store" } });
      }

      const { rows } = await socialQuery<
        LeaderboardProfile & {
          rank_xp: number;
          rank_reads: number;
          rank_comments: number;
          rank_referrals: number | null;
        }
      >(
        `with ref_agg as (
           select referred_by as user_id,
                  count(*) filter (where referral_rewarded_at is not null)::int as total_referrals,
                  count(*)::int as total_signups
             from social_profiles
            where referred_by is not null
              and referred_by <> user_id
            group by referred_by
         ),
         ref_ranked as (
           select ra.user_id, ra.total_referrals, ra.total_signups,
                  row_number() over (order by ra.total_referrals desc, ra.total_signups desc, p2.xp desc)::int as rnk
             from ref_agg ra
             join social_profiles p2 on p2.user_id = ra.user_id
            where coalesce(p2.role, '') <> 'admin'
              and (ra.total_referrals > 0 or ra.total_signups > 0)
         )
         select p.user_id as id, p.username, p.avatar_url, p.xp, p.level, p.role, p.is_premium,
                p.total_reads, p.total_comments, p.avatar_border, p.name_color, p.profile_title,
                coalesce(rr.total_referrals, 0)::int as total_referrals,
                coalesce(rr.total_signups, 0)::int as total_signups,
                exists(select 1 from scanlator_profiles sp where sp.user_id = p.user_id and sp.status <> 'revoked') as is_scanlator,
                (select count(*)::int + 1 from social_profiles o where coalesce(o.role, '') <> 'admin' and o.xp > p.xp) as rank_xp,
                (select count(*)::int + 1 from social_profiles o where coalesce(o.role, '') <> 'admin' and o.total_reads > p.total_reads) as rank_reads,
                (select count(*)::int + 1 from social_profiles o where coalesce(o.role, '') <> 'admin' and o.total_comments > p.total_comments) as rank_comments,
                rr.rnk as rank_referrals
           from social_profiles p
           left join ref_ranked rr on rr.user_id = p.user_id
          where p.user_id = $1
            and coalesce(p.role, '') <> 'admin'
          limit 1`,
        [userId],
      );
      const row = rows[0];
      return NextResponse.json(
        {
          me: row
            ? {
                ...row,
                ranks: {
                  xp: Number(row.rank_xp) || 1,
                  reads: Number(row.rank_reads) || 1,
                  comments: Number(row.rank_comments) || 1,
                  referrals: row.rank_referrals ? Number(row.rank_referrals) : null,
                },
              }
            : null,
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const result = await getLeaderboardCached();

    const res = NextResponse.json(result);
    res.headers.set(
      "Cache-Control",
      "public, s-maxage=300, stale-while-revalidate=600",
    );
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}
