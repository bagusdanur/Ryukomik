import { revalidateTag } from "next/cache";
import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialQuery } from "@/lib/social/db";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { ensureSocialExtras } from "@/lib/social/socialSchema";
import { getCachedRole } from "@/lib/serverRoleCache";

const GUEST_UUID = "00000000-0000-0000-0000-000000000000";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await ensureSocialExtras();
    const authed = await requireUserId(request).catch(() => null);
    const viewerId = authed || GUEST_UUID;
    let viewerCanModerate = false;
    if (authed) {
      await ensureSocialProfile(authed).catch(() => undefined);
      const role = await getCachedRole(authed).catch(() => null);
      viewerCanModerate = Boolean(role?.isAdmin || role?.isStaff);
    }

    const { id } = await context.params;
    const result = await socialQuery(
      `select p.id,
              p.author_id,
              p.parent_id,
              p.content,
              p.image_url,
              p.is_sensitive,
              p.visibility,
              p.likes_count,
              p.replies_count,
              coalesce(p.reposts_count, 0) as reposts_count,
              p.created_at,
              p.updated_at,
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
                'equipped_emblems', coalesce(s.equipped_emblems, '{}'::text[]),
                'level', s.level,
                'role', s.role,
                'is_premium', s.is_premium,
                'total_reads', s.total_reads,
                'is_scanlator', exists(
                  select 1 from scanlator_profiles sp
                   where sp.user_id = s.user_id and sp.status <> 'revoked'
                )
              ) as profiles,
              exists(select 1 from social_post_likes l where l.post_id = p.id and l.user_id = $1) as viewer_liked,
              exists(select 1 from social_post_bookmarks k where k.post_id = p.id and k.user_id = $1) as viewer_bookmarked,
              exists(select 1 from social_post_reposts r where r.post_id = p.id and r.user_id = $1) as viewer_reposted,
              (p.author_id = $1) as viewer_owns,
              $3::boolean as viewer_can_moderate
         from social_posts p
         join social_profiles s on s.user_id = p.author_id
        where p.id = $2
          and p.context_type is null
          and (
            p.visibility = 'public'
            or p.author_id = $1
            or exists(select 1 from social_follows f where f.follower_id = $1 and f.following_id = p.author_id)
          )
          and not exists(
            select 1 from social_blocks b
             where (b.blocker_id = $1 and b.blocked_id = p.author_id)
                or (b.blocker_id = p.author_id and b.blocked_id = $1)
          )`,
      [viewerId, id, viewerCanModerate],
    );

    const post = result.rows[0];
    if (!post) return socialJson({ error: "Posting tidak tersedia." }, { status: 404 });
    return socialJson({ post }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  } catch (error) {
    return socialError(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 15)) {
      return socialJson({ error: "Terlalu banyak perubahan." }, { status: 429 });
    }
    const { id } = await context.params;
    const body = (await request.json()) as { content?: string; visibility?: string };
    const content = body.content?.trim().slice(0, 500);
    if (!content) return socialJson({ error: "Posting tidak boleh kosong." }, { status: 400 });

    const result = await socialQuery(
      "update social_posts set content = $3, visibility = $4, edited_at = now(), updated_at = now() where id = $1 and author_id = $2 and context_type is null returning id",
      [id, userId, content, body.visibility === "followers" ? "followers" : "public"],
    );
    if (!result.rowCount) {
      return socialJson({ error: "Posting tidak ditemukan." }, { status: 404 });
    }
    revalidateTag("social-posts", { expire: 0 });
    return socialJson({ success: true });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
