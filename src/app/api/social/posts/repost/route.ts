import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialQuery, socialTransaction } from "@/lib/social/db";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { ensureSocialExtras } from "@/lib/social/socialSchema";

async function mutate(request: Request, remove: boolean) {
  await ensureSocialExtras();
  assertSameOrigin(request);
  const userId = await requireUserId(request);
  if (!socialLimit(request, userId, 40)) {
    return socialJson({ error: "Terlalu banyak permintaan." }, { status: 429 });
  }
  const { postId } = (await request.json()) as { postId?: string };
  if (!postId) return socialJson({ error: "Post tidak valid." }, { status: 400 });

  await ensureSocialProfile(userId);
  const exists = await socialQuery<{ id: string }>(
    "select id from social_posts where id = $1 and parent_id is null and context_type is null",
    [postId],
  );
  if (!exists.rowCount) {
    return socialJson({ error: "Post tidak ditemukan." }, { status: 404 });
  }

  const repostsCount = await socialTransaction(async (client) => {
    if (remove) {
      const del = await client.query(
        "delete from social_post_reposts where post_id = $1 and user_id = $2 returning post_id",
        [postId, userId],
      );
      if (del.rowCount) {
        const upd = await client.query<{ reposts_count: number }>(
          "update social_posts set reposts_count = greatest(0, coalesce(reposts_count, 0) - 1) where id = $1 returning reposts_count",
          [postId],
        );
        return Number(upd.rows[0]?.reposts_count || 0);
      }
    } else {
      const ins = await client.query(
        "insert into social_post_reposts(post_id, user_id) values($1, $2) on conflict do nothing returning post_id",
        [postId, userId],
      );
      if (ins.rowCount) {
        const upd = await client.query<{ reposts_count: number }>(
          "update social_posts set reposts_count = coalesce(reposts_count, 0) + 1 where id = $1 returning reposts_count",
          [postId],
        );
        return Number(upd.rows[0]?.reposts_count || 0);
      }
    }
    const cur = await client.query<{ reposts_count: number }>(
      "select coalesce(reposts_count, 0) as reposts_count from social_posts where id = $1",
      [postId],
    );
    return Number(cur.rows[0]?.reposts_count || 0);
  });

  return socialJson({ reposted: !remove, reposts_count: repostsCount });
}

export async function POST(request: Request) {
  try {
    return await mutate(request, false);
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    return await mutate(request, true);
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
