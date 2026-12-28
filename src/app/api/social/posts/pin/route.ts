import { revalidateTag } from "next/cache";
import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialQuery } from "@/lib/social/db";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { ensureSocialExtras } from "@/lib/social/socialSchema";
import { getCachedRole } from "@/lib/serverRoleCache";

type PinPayload = {
  postId?: string;
  scope?: "profile" | "community";
};

export async function POST(request: Request) {
  try {
    await ensureSocialExtras();
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 20)) {
      return socialJson({ error: "Terlalu banyak permintaan." }, { status: 429 });
    }
    await ensureSocialProfile(userId);
    const { postId, scope } = (await request.json().catch(() => ({}))) as PinPayload;
    if (!postId) return socialJson({ error: "Post tidak valid." }, { status: 400 });

    if (scope === "community") {
      const role = await getCachedRole(userId).catch(() => null);
      if (!role?.isAdmin && !role?.isStaff) {
        return socialJson({ error: "Hanya admin atau staff yang bisa menyematkan di timeline komunitas." }, { status: 403 });
      }
      const target = await socialQuery(
        "select id from social_posts where id = $1 and parent_id is null and context_type is null and visibility = 'public'",
        [postId],
      );
      if (!target.rowCount) {
        return socialJson({ error: "Hanya postingan publik utama yang bisa disematkan di komunitas." }, { status: 404 });
      }
      await socialQuery(
        `update social_posts
            set is_community_pinned = true,
                community_pinned_at = now(),
                community_pinned_by = $2
          where id = $1`,
        [postId, userId],
      );
      revalidateTag("social-posts", { expire: 0 });
      return socialJson({ pinned: true, scope: "community", postId });
    }

    const owned = await socialQuery(
      "select id from social_posts where id = $1 and author_id = $2 and parent_id is null and context_type is null",
      [postId, userId],
    );
    if (!owned.rowCount) {
      return socialJson({ error: "Hanya postingan sendiri yang bisa disematkan." }, { status: 404 });
    }

    await socialQuery("update social_profiles set pinned_post_id = $2 where user_id = $1", [
      userId,
      postId,
    ]);
    revalidateTag("social-posts", { expire: 0 });
    return socialJson({ pinned: true, scope: "profile", postId });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureSocialExtras();
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    const body = (await request.json().catch(() => ({}))) as PinPayload;

    if (body.scope === "community") {
      const role = await getCachedRole(userId).catch(() => null);
      if (!role?.isAdmin && !role?.isStaff) {
        return socialJson({ error: "Hanya admin atau staff yang bisa melepas sematan komunitas." }, { status: 403 });
      }
      if (!body.postId) return socialJson({ error: "Post tidak valid." }, { status: 400 });
      await socialQuery(
        `update social_posts
            set is_community_pinned = false,
                community_pinned_at = null,
                community_pinned_by = null
          where id = $1`,
        [body.postId],
      );
      revalidateTag("social-posts", { expire: 0 });
      return socialJson({ pinned: false, scope: "community", postId: body.postId });
    }

    await socialQuery("update social_profiles set pinned_post_id = null where user_id = $1", [
      userId,
    ]);
    revalidateTag("social-posts", { expire: 0 });
    return socialJson({ pinned: false, scope: "profile" });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
