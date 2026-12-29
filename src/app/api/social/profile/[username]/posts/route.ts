import { bearerToken } from "@/lib/social/auth";
import { decodeSocialCursor, encodeSocialCursor } from "@/lib/social/cursor";
import { socialQuery } from "@/lib/social/db";
import { socialError, socialJson } from "@/lib/social/http";
import { ensureSocialExtras } from "@/lib/social/socialSchema";
import { getVerifiedUserId } from "@/lib/serverRoleCache";
import { evaluateBan } from "@/lib/banPolicy";

export async function GET(request: Request, context: { params: Promise<{ username: string }> }) {
  try {
    await ensureSocialExtras();
    const { username } = await context.params;
    const token = bearerToken(request);
    const viewerId = token ? await getVerifiedUserId(token).catch(() => null) : null;
    const url = new URL(request.url);
    const cursor = decodeSocialCursor(url.searchParams.get("cursor"));
    const mediaOnly = url.searchParams.get("media") === "1";

    const profile = await socialQuery<{ user_id: string; is_banned: boolean | null; banned_until: string | null }>(
      "select user_id, is_banned, banned_until from social_profiles where lower(username) = lower($1)",
      [decodeURIComponent(username)],
    );
    if (!profile.rows[0]) {
      return socialJson({ error: "Profil tidak ditemukan." }, { status: 404 });
    }
    if (evaluateBan(profile.rows[0]).banned) {
      return socialJson(
        { items: [], nextCursor: null, suspended: true },
        { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" } },
      );
    }

    const result = await socialQuery(
      `select p.id,
              p.author_id,
              p.content,
              p.image_url,
              p.is_sensitive,
              p.likes_count,
              p.replies_count,
              coalesce(p.reposts_count, 0) as reposts_count,
              p.created_at,
              p.edited_at,
              (s.pinned_post_id = p.id) as is_pinned,
              json_build_object(
                'username', s.username,
                'avatar_url', s.avatar_url,
                'avatar_border', s.avatar_border,
                'banner_url', s.banner_url,
                'banner_preset', s.banner_preset,
                'name_color', s.name_color,
                'comment_bubble', s.comment_bubble,
                'profile_title', s.profile_title,
                'level', s.level,
                'role', s.role,
                'is_premium', s.is_premium,
                'total_reads', s.total_reads,
                'is_scanlator', exists(
                  select 1 from scanlator_profiles sc
                   where sc.user_id = s.user_id and sc.status <> 'revoked'
                )
              ) as profiles
         from social_posts p
         join social_profiles s on s.user_id = p.author_id
        where p.author_id = $1
          and p.parent_id is null
          and p.context_type is null
          and (not $5::boolean or (p.image_url is not null and p.content <> '[sticker]'))
          and (
            p.visibility = 'public'
            or ($2::uuid is not null and (p.author_id = $2::uuid or exists(select 1 from social_follows f where f.follower_id = $2::uuid and f.following_id = p.author_id)))
          )
          and ($3::timestamptz is null or (p.created_at, p.id) < ($3::timestamptz, $4::uuid))
        order by (s.pinned_post_id = p.id) desc, p.created_at desc, p.id desc
        limit 21`,
      [profile.rows[0].user_id, viewerId, cursor?.createdAt || null, cursor?.id || null, mediaOnly],
    );

    const items = result.rows.slice(0, 20);
    return socialJson(
      {
        items,
        nextCursor:
          result.rows.length > 20
            ? encodeSocialCursor(items.at(-1)?.created_at as string, items.at(-1)?.id as string)
            : null,
      },
      {
        headers: token
          ? { "Cache-Control": "private, no-store", Vary: "Authorization" }
          : { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" },
      },
    );
  } catch (error) {
    return socialError(error);
  }
}
