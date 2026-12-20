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
  title_rush_rank?: number | null;
  rank?: number;
}

export type LeaderboardCategory = "xp" | "reads" | "comments";

const CATEGORY_FIELD: Record<LeaderboardCategory, keyof LeaderboardProfile> = {
  xp: "xp",
  reads: "total_reads",
  comments: "total_comments",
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
    const [xpPoolRes, commentTopRes] = await Promise.all([
      socialQuery<LeaderboardProfile>(
        `${PROFILE_SELECT} order by xp desc limit $1`,
        [POOL_SIZE],
      ),
      socialQuery<LeaderboardProfile>(
        `${PROFILE_SELECT} where total_comments > 0 order by total_comments desc, xp desc limit $1`,
        [TOP_N],
      ),
    ]);

    const xpPool = xpPoolRes.rows;
    const commentRows = commentTopRes.rows;
    const allIds = Array.from(new Set([...xpPool, ...commentRows].map((p) => p.id)));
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

    return {
      xp: topBy("xp"),
      reads: topBy("reads"),
      comments,
    };
  },
  ["leaderboard-v6"],
  { revalidate: 3600, tags: ["leaderboard"] },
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
        LeaderboardProfile & { rank_xp: number; rank_reads: number; rank_comments: number }
      >(
        `select p.user_id as id, p.username, p.avatar_url, p.xp, p.level, p.role, p.is_premium,
                p.total_reads, p.total_comments, p.avatar_border, p.name_color, p.profile_title,
                exists(select 1 from scanlator_profiles sp where sp.user_id = p.user_id and sp.status <> 'revoked') as is_scanlator,
                (select count(*)::int + 1 from social_profiles o where o.xp > p.xp) as rank_xp,
                (select count(*)::int + 1 from social_profiles o where o.total_reads > p.total_reads) as rank_reads,
                (select count(*)::int + 1 from social_profiles o where o.total_comments > p.total_comments) as rank_comments
           from social_profiles p
          where p.user_id = $1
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
      "public, s-maxage=3600, stale-while-revalidate=3600",
    );
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}
