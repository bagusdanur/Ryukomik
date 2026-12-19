import { revalidateTag } from "next/cache";
import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialQuery } from "@/lib/social/db";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { ensureSocialExtras } from "@/lib/social/socialSchema";

export async function POST(request: Request) {
  try {
    await ensureSocialExtras();
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 20)) {
      return socialJson({ error: "Terlalu banyak permintaan." }, { status: 429 });
    }
    await ensureSocialProfile(userId);
    const { postId } = (await request.json()) as { postId?: string };
    if (!postId) return socialJson({ error: "Post tidak valid." }, { status: 400 });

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
    return socialJson({ pinned: true, postId });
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
    await socialQuery("update social_profiles set pinned_post_id = null where user_id = $1", [
      userId,
    ]);
    revalidateTag("social-posts", { expire: 0 });
    return socialJson({ pinned: false });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
