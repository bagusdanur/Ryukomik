import { revalidateTag } from "next/cache";
import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { setCosmeticEquipped } from "@/lib/rewards/ledger";
import { clearAllCommentsCache } from "@/lib/commentsCacheControl";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 20)) {
      return socialJson({ ok: false, message: "Terlalu banyak perubahan." }, { status: 429 });
    }
    const body = (await request.json().catch(() => null)) as { slug?: unknown; equip?: unknown } | null;
    const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
    const equip = body?.equip !== false;
    if (!slug) return socialJson({ ok: false, message: "Item tidak valid." }, { status: 400 });

    const result = await setCosmeticEquipped(userId, slug, equip);
    if (result.ok) {
      clearAllCommentsCache();
      revalidateTag("comments", { expire: 0 });
      revalidateTag("social-posts", { expire: 0 });
    }
    return socialJson(result, {
      status: result.ok ? 200 : 403,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
