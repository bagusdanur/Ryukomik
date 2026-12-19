import { requireUserId } from "@/lib/social/auth";
import { socialQuery } from "@/lib/social/db";
import { socialError, socialJson } from "@/lib/social/http";
import { ensureSocialProfile } from "@/lib/social/profileSync";

const GUEST_UUID = "00000000-0000-0000-0000-000000000000";

export async function GET(request: Request) {
  try {
    const authed = await requireUserId(request).catch(() => null);
    const userId = authed || GUEST_UUID;
    if (authed) await ensureSocialProfile(authed).catch(() => undefined);

    const q = (new URL(request.url).searchParams.get("q") || "").trim().slice(0, 60);

    if (q) {
      const pattern = `%${q}%`;
      const found = await socialQuery(
        `select p.user_id id,
                p.username,
                p.avatar_url,
                p.avatar_border,
                p.bio,
                p.level,
                p.is_premium,
                (select count(*)::int from social_follows f where f.following_id = p.user_id) as followers,
                exists(select 1 from social_follows f2 where f2.follower_id = $1 and f2.following_id = p.user_id) as viewer_following
           from social_profiles p
          where (p.username ilike $2 or coalesce(p.bio, '') ilike $2)
            and not exists(
              select 1 from social_blocks b
               where (b.blocker_id = $1 and b.blocked_id = p.user_id)
                  or (b.blocker_id = p.user_id and b.blocked_id = $1)
            )
          order by (lower(p.username) = lower($3)) desc, followers desc, p.updated_at desc
          limit 8`,
        [userId, pattern, q],
      );
      return socialJson({ people: found.rows });
    }

    const [people, trending, stats] = await Promise.all([
      socialQuery(
        `select p.user_id id,
                p.username,
                p.avatar_url,
                p.avatar_border,
                p.bio,
                p.level,
                p.is_premium,
                (select count(*)::int from social_follows f where f.following_id = p.user_id) as followers
           from social_profiles p
          where p.user_id <> $1
            and not exists(select 1 from social_follows f where f.follower_id = $1 and f.following_id = p.user_id)
            and not exists(
              select 1 from social_blocks b
               where (b.blocker_id = $1 and b.blocked_id = p.user_id)
                  or (b.blocker_id = p.user_id and b.blocked_id = $1)
            )
          order by followers desc, p.updated_at desc
          limit 6`,
        [userId],
      ),
      socialQuery(
        `select p.id, p.content, p.likes_count, p.replies_count, p.created_at, s.username
           from social_posts p
           join social_profiles s on s.user_id = p.author_id
          where p.parent_id is null
            and p.context_type is null
            and p.visibility = 'public'
            and not exists(
              select 1 from social_blocks b
               where (b.blocker_id = $1 and b.blocked_id = p.author_id)
                  or (b.blocker_id = p.author_id and b.blocked_id = $1)
            )
          order by (p.likes_count * 2 + p.replies_count * 3) desc, p.created_at desc
          limit 4`,
        [userId],
      ),
      socialQuery(
        `select (select count(*)::int from social_profiles) as members,
                (select count(*)::int from social_posts where parent_id is null and context_type is null) as posts`,
      ),
    ]);

    return socialJson({ people: people.rows, trending: trending.rows, stats: stats.rows[0] });
  } catch (e) {
    return socialError(e);
  }
}
