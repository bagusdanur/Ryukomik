import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { buyShopItem } from "@/lib/rewards/ledger";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 15)) {
      return socialJson({ ok: false, message: "Terlalu banyak transaksi, tunggu sebentar." }, { status: 429 });
    }
    const body = (await request.json().catch(() => null)) as { slug?: unknown } | null;
    const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
    if (!slug) return socialJson({ ok: false, message: "Item tidak valid." }, { status: 400 });

    const result = await buyShopItem(userId, slug);
    return socialJson(result, {
      status: result.ok ? 200 : 400,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
