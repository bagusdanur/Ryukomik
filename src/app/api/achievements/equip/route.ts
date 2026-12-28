import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { setUserEquippedEmblems } from "@/lib/achievements/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 30)) {
      return socialJson({ error: "Terlalu banyak permintaan. Coba lagi sebentar." }, { status: 429 });
    }
    await ensureSocialProfile(userId);

    const body = (await request.json().catch(() => ({}))) as { emblems?: unknown };
    if (!Array.isArray(body.emblems)) {
      return socialJson({ error: "Daftar lencana tidak valid." }, { status: 400 });
    }

    const ids = body.emblems.filter((item): item is string => typeof item === "string");
    const result = await setUserEquippedEmblems(userId, ids);
    return socialJson(
      { success: true, equipped: result.equipped },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
