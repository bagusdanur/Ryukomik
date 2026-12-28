import { revalidateTag } from "next/cache";
import { ADULT_ENABLED } from "@/config/siteMode";
import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { decodeSocialCursor, encodeSocialCursor } from "@/lib/social/cursor";
import { socialQuery, socialTransaction } from "@/lib/social/db";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { allowsSocialNotification } from "@/lib/social/notifications";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { ensureSocialExtras, extractMentions } from "@/lib/social/socialSchema";
import { getCachedRole } from "@/lib/serverRoleCache";
import { awardActivityShards, bumpDailyCounter } from "@/lib/rewards/ledger";

const GUEST_UUID = "00000000-0000-0000-0000-000000000000";

function validMedia(value: unknown) {
  if (value === null || value === "" || value === undefined) return null;
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("https://")) {
    throw new Error("INVALID_MEDIA");
  }
  const url = new URL(value);
  if (["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(url.hostname)) {
    throw new Error("INVALID_MEDIA");
  }
  return value;
}

export async function GET(request: Request) {
  try {
    await ensureSocialExtras();

    const url = new URL(request.url);
    const scope = url.searchParams.get("scope") || "community";
    const profileId = url.searchParams.get("userId");
    const parentId = url.searchParams.get("parentId");
    const cursor = decodeSocialCursor(url.searchParams.get("cursor"));
    const searchQuery = (url.searchParams.get("q") || "").trim().slice(0, 80);
    const hashtag = (url.searchParams.get("tag") || "")
      .replace(/^#/, "")
      .replace(/[^a-zA-Z0-9_]/g, "")
      .slice(0, 40);

    const rawCtx = url.searchParams.get("contextType");
    const contextType = rawCtx === "anime" || rawCtx === "donghua" ? rawCtx : null;
    const contextId = contextType ? url.searchParams.get("contextId") || null : null;
    if (contextType && !contextId) {
      return socialJson({ error: "Konteks tidak lengkap." }, { status: 400 });
    }

    const requiresAuth = !contextType && !parentId && (scope === "following" || scope === "bookmarks");
    let viewerId = GUEST_UUID;
    let viewerCanModerate = false;

    if (requiresAuth) {
      viewerId = await requireUserId(request);
      await ensureSocialProfile(viewerId);
    } else {
      const authed = await requireUserId(request).catch(() => null);
      if (authed) {
        viewerId = authed;
        await ensureSocialProfile(viewerId).catch(() => undefined);
      }
    }

    if (viewerId !== GUEST_UUID) {
      const role = await getCachedRole(viewerId).catch(() => null);
      viewerCanModerate = Boolean(role?.isAdmin || role?.isStaff);
    }

    const asc = Boolean(parentId);
    const direction = asc ? ">" : "<";
    const order = asc ? "asc" : "desc";
    const isCommunityFeed =
      !parentId &&
      !contextType &&
      !searchQuery &&
      !hashtag &&
      (scope === "community" || scope === "public" || scope === "explore");
    const orderBySql = isCommunityFeed && !cursor
      ? `coalesce(p.is_community_pinned, false) desc, p.community_pinned_at desc nulls last, p.created_at ${order}, p.id ${order}`
      : `p.created_at ${order}, p.id ${order}`;
    const excludePinnedOnNextPageSql =
      isCommunityFeed && cursor ? "and not coalesce(p.is_community_pinned, false)" : "";
    const searchPattern = searchQuery ? `%${searchQuery}%` : null;
    const tagPattern = hashtag ? `%#${hashtag}%` : null;

    const result = await socialQuery(
      `select p.id,
              p.author_id,
              p.parent_id,
              p.reply_to_id,
              (select rp.username
                 from social_posts rp2
                 join social_profiles rp on rp.user_id = rp2.author_id
                where rp2.id = p.reply_to_id) as reply_to_name,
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
              p.context_type,
              p.context_id,
              (sp.pinned_post_id = p.id) as is_pinned,
              coalesce(p.is_community_pinned, false) as is_community_pinned,
              json_build_object(
                'username', sp.username,
                'avatar_url', sp.avatar_url,
                'avatar_border', sp.avatar_border,
                'banner_url', sp.banner_url,
                'banner_preset', sp.banner_preset,
                'name_color', sp.name_color,
                'comment_bubble', sp.comment_bubble,
                'profile_title', sp.profile_title,
                'equipped_emblems', coalesce(sp.equipped_emblems, '{}'::text[]),
                'level', sp.level,
                'role', sp.role,
                'is_premium', sp.is_premium,
                'total_reads', sp.total_reads,
                'is_scanlator', exists(
                  select 1 from scanlator_profiles sc
                   where sc.user_id = sp.user_id and sc.status <> 'revoked'
                )
              ) as profiles,
              exists(select 1 from social_post_likes l where l.post_id = p.id and l.user_id = $1) as viewer_liked,
              exists(select 1 from social_post_bookmarks k where k.post_id = p.id and k.user_id = $1) as viewer_bookmarked,
              exists(select 1 from social_post_reposts r where r.post_id = p.id and r.user_id = $1) as viewer_reposted,
              (p.author_id = $1) as viewer_owns,
              $12::boolean as viewer_can_moderate
         from social_posts p
         join social_profiles sp on sp.user_id = p.author_id
        where (($2::uuid is null and p.parent_id is null) or ($2::uuid is not null and p.parent_id = $2))
          and ($3 <> 'profile' or p.author_id = $4::uuid)
          and (
            $2::uuid is not null
            or $3 <> 'following'
            or p.author_id = $1
            or exists(select 1 from social_follows f where f.follower_id = $1 and f.following_id = p.author_id)
            or exists(
              select 1 from social_post_reposts rp
              join social_follows f2 on f2.following_id = rp.user_id
              where rp.post_id = p.id and f2.follower_id = $1
            )
          )
          and ($3 <> 'bookmarks' or exists(select 1 from social_post_bookmarks bk where bk.post_id = p.id and bk.user_id = $1))
          and ($3 not in ('public', 'explore', 'community') or p.visibility = 'public' or p.author_id = $1)
          and (
            p.visibility = 'public'
            or p.author_id = $1
            or exists(select 1 from social_follows f where f.follower_id = $1 and f.following_id = p.author_id)
          )
          and (($7::text is null and p.context_type is null) or (p.context_type = $7 and p.context_id = $8))
          and (p.is_sensitive = false or $9::boolean)
          and ($10::text is null or p.content ilike $10 or sp.username ilike $10)
          and ($11::text is null or p.content ilike $11)
          and not exists(select 1 from social_mutes m where m.user_id = $1 and m.muted_id = p.author_id)
          and not exists(select 1 from social_blocks b where (b.blocker_id = $1 and b.blocked_id = p.author_id) or (b.blocker_id = p.author_id and b.blocked_id = $1))
          and ($5::timestamptz is null or (p.created_at, p.id) ${direction} ($5::timestamptz, $6::uuid))
          ${excludePinnedOnNextPageSql}
        order by ${orderBySql}
        limit 21`,
      [
        viewerId,
        parentId || null,
        scope,
        profileId || null,
        cursor?.createdAt || null,
        cursor?.id || null,
        contextType,
        contextId,
        ADULT_ENABLED,
        searchPattern,
        tagPattern,
        viewerCanModerate,
      ],
    );

    const items = result.rows.slice(0, 20);
    const cursorAnchor =
      (isCommunityFeed
        ? [...items].reverse().find((row) => !row.is_community_pinned)
        : null) || items.at(-1);
    return socialJson(
      {
        items,
        nextCursor:
          result.rows.length > 20 && cursorAnchor
            ? encodeSocialCursor(cursorAnchor.created_at as string, cursorAnchor.id as string)
            : null,
      },
      { headers: { "Cache-Control": "private, no-store, max-age=0", Vary: "Authorization" } },
    );
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}

export async function POST(request: Request) {
  try {
    await ensureSocialExtras();
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    await ensureSocialProfile(userId);
    if (!socialLimit(request, userId, 12)) {
      return socialJson({ error: "Terlalu banyak posting." }, { status: 429 });
    }

    const body = (await request.json()) as {
      content?: string;
      image_url?: string;
      visibility?: string;
      parent_id?: string;
      reply_to_id?: string;
      contextType?: string;
      contextId?: string;
      is_sensitive?: boolean;
    };

    const contextType =
      body.contextType === "anime" || body.contextType === "donghua" ? body.contextType : null;
    const contextId = contextType ? String(body.contextId || "").trim().slice(0, 200) || null : null;
    if (contextType && !contextId) {
      return socialJson({ error: "Konteks tidak lengkap." }, { status: 400 });
    }

    const media = validMedia(body.image_url);
    const content = body.content?.trim().slice(0, 500) || (media ? "[sticker]" : "");
    const sensitive = media && ADULT_ENABLED ? body.is_sensitive === true : false;
    if (!content) {
      return socialJson({ error: "Posting tidak boleh kosong." }, { status: 400 });
    }

    const visibility = contextType ? "public" : body.visibility === "followers" ? "followers" : "public";

    let parent: { id: string; author_id: string; context_type?: string | null; context_id?: string | null; username?: string } | undefined;
    let replyTarget: { id: string; author_id: string; parent_id: string | null; username?: string } | undefined;

    if (body.parent_id) {
      const found = await socialQuery<{ id: string; author_id: string; context_type: string | null; context_id: string | null; username: string }>(
        "select p.id, p.author_id, p.context_type, p.context_id, sp.username from social_posts p join social_profiles sp on sp.user_id = p.author_id where p.id = $1 and p.parent_id is null",
        [body.parent_id],
      );
      parent = found.rows[0];
      if (!parent) return socialJson({ error: "Posting induk tidak ditemukan." }, { status: 404 });
      await ensureSocialProfile(parent.author_id);
    }

    if (body.reply_to_id && parent) {
      const found = await socialQuery<{ id: string; author_id: string; parent_id: string | null; username: string }>(
        "select p.id, p.author_id, p.parent_id, sp.username from social_posts p join social_profiles sp on sp.user_id = p.author_id where p.id = $1",
        [body.reply_to_id],
      );
      replyTarget = found.rows[0];
      if (!replyTarget || (replyTarget.id !== parent.id && replyTarget.parent_id !== parent.id)) {
        return socialJson({ error: "Balasan yang dituju tidak ditemukan." }, { status: 404 });
      }
      await ensureSocialProfile(replyTarget.author_id);
    }

    const notificationTarget = replyTarget || parent;
    const notify =
      notificationTarget && notificationTarget.author_id !== userId
        ? await allowsSocialNotification(notificationTarget.author_id, "replies")
        : false;

    // Resolve @mentions untuk notifikasi mention.
    const mentionedUsernames = contextType ? [] : extractMentions(content);
    let mentionRecipientIds: string[] = [];
    if (mentionedUsernames.length > 0) {
      const foundMentions = await socialQuery<{ user_id: string }>(
        `select user_id from social_profiles where lower(username) = any($1::text[])`,
        [mentionedUsernames],
      );
      const excludeIds = new Set<string>([userId]);
      if (notificationTarget?.author_id) excludeIds.add(notificationTarget.author_id);
      const candidates = foundMentions.rows
        .map((r) => r.user_id)
        .filter((id) => !excludeIds.has(id));
      for (const candidateId of candidates) {
        if (await allowsSocialNotification(candidateId, "mentions")) {
          mentionRecipientIds.push(candidateId);
        }
      }
    }

    const post = await socialTransaction(async (client) => {
      const actor = await client.query<{
        username: string;
        avatar_url: string | null;
        avatar_border: string | null;
        name_color: string | null;
        comment_bubble: string | null;
        profile_title: string | null;
        level: number;
        role: string | null;
        is_premium: boolean;
      }>(
        "select username, avatar_url, avatar_border, name_color, comment_bubble, profile_title, level, role, is_premium from social_profiles where user_id = $1",
        [userId],
      );
      const profile = actor.rows[0] || {
        username: "User",
        avatar_url: null,
        avatar_border: null,
        name_color: null,
        comment_bubble: null,
        profile_title: null,
        level: 1,
        role: null,
        is_premium: false,
      };
      const name = profile.username;

      const inserted = await client.query<{
        id: string;
        author_id: string;
        parent_id: string | null;
        reply_to_id: string | null;
        content: string;
        image_url: string | null;
        is_sensitive: boolean;
        visibility: string;
        likes_count: number;
        replies_count: number;
        reposts_count: number;
        created_at: string;
      }>(
        `insert into social_posts
           (author_id, parent_id, reply_to_id, content, image_url, visibility, context_type, context_id, is_sensitive)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         returning id, author_id, parent_id, reply_to_id, content, image_url, is_sensitive, visibility,
                   likes_count, replies_count, coalesce(reposts_count, 0) as reposts_count, created_at`,
        [
          userId,
          parent?.id || null,
          replyTarget?.id || parent?.id || null,
          content,
          media,
          visibility,
          contextType,
          contextId,
          sensitive,
        ],
      );

      const newPost = inserted.rows[0];

      if (notificationTarget && notify) {
        await client.query(
          "insert into social_notifications(user_id, actor_id, actor_name, type, slug, target_id) values($1, $2, $3, 'social_reply', $5, $4)",
          [
            notificationTarget.author_id,
            userId,
            name,
            parent?.id || notificationTarget.id,
            parent?.context_id
              ? `${parent.context_type === "donghua" ? "donghua" : "anime"}:${parent.context_id}:${newPost.id}`
              : newPost.id,
          ],
        );
      }

      for (const targetUid of mentionRecipientIds) {
        await client.query(
          "insert into social_notifications(user_id, actor_id, actor_name, type, slug, target_id) values($1, $2, $3, 'social_mention', $5, $4)",
          [targetUid, userId, name, parent?.id || newPost.id, newPost.id],
        );
      }

      if (!contextType) {
        await client.query(
          "insert into social_activity_events(actor_id, actor_name, event_type, entity_id, entity_label, visibility) values($1, $2, $3, $4, $5, $6)",
          [userId, name, parent ? "replied_post" : "created_post", newPost.id, content.slice(0, 80), visibility],
        );
      }

      return {
        ...newPost,
        reply_to_name: replyTarget?.username || parent?.username || null,
        viewer_liked: false,
        viewer_bookmarked: false,
        viewer_reposted: false,
        viewer_owns: true,
        is_pinned: false,
        profiles: profile,
      };
    });

    let shardReward = { awarded: 0, balance: 0 };
    if (!contextType && !parent && content.length >= 5) {
      void bumpDailyCounter(userId, "posts", 1);
      shardReward = await awardActivityShards(userId, "post", post.id);
    } else if (content.length >= 10 && (parent || contextType === "anime" || contextType === "donghua")) {
      void bumpDailyCounter(userId, "comments", 1);
      shardReward = await awardActivityShards(userId, "comment", post.id);
    }

    revalidateTag("social-posts", { expire: 0 });
    return socialJson(
      { post, shards_awarded: shardReward.awarded, shards_balance: shardReward.balance },
      { status: 201 },
    );
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    if (error instanceof Error && error.message === "INVALID_MEDIA") {
      return socialJson({ error: "Gambar wajib URL HTTPS publik." }, { status: 400 });
    }
    return socialError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    const { id } = (await request.json()) as { id?: string };
    if (!id) return socialJson({ error: "ID posting diperlukan." }, { status: 400 });

    const role = await getCachedRole(userId).catch(() => null);
    const canModerate = Boolean(role?.isAdmin || role?.isStaff);

    const res = canModerate
      ? await socialQuery("delete from social_posts where id = $1 returning id", [id])
      : await socialQuery("delete from social_posts where id = $1 and author_id = $2 returning id", [
          id,
          userId,
        ]);

    if (!res.rowCount) {
      return socialJson({ error: "Posting tidak ditemukan atau tidak berhak menghapus." }, { status: 404 });
    }

    await socialQuery("update social_profiles set pinned_post_id = null where pinned_post_id = $1", [id]).catch(
      () => undefined,
    );

    revalidateTag("social-posts", { expire: 0 });
    return socialJson({ success: true });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
