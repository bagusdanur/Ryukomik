import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { executeGachaSpin } from "@/lib/rewards/gacha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 20)) {
      return socialJson({ error: "Terlalu cepat memutar gacha. Tunggu sebentar." }, { status: 429 });
    }

    const body = (await request.json().catch(() => ({}))) as { count?: unknown };
    const count: 1 | 5 = Number(body.count) === 5 ? 5 : 1;

    const result = await executeGachaSpin(userId, count);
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
