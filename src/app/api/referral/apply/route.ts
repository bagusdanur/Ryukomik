import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { applyReferralCode } from "@/lib/rewards/referral";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 10)) {
      return socialJson({ error: "Terlalu banyak percobaan. Coba lagi sebentar." }, { status: 429 });
    }
    const body = (await request.json().catch(() => ({}))) as { code?: unknown };
    const result = await applyReferralCode(userId, String(body.code || ""));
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
