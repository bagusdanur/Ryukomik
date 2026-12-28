import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { performDailyCheckin } from "@/lib/rewards/ledger";
import { evaluateAndSyncAchievements } from "@/lib/achievements/engine";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 10)) {
      return socialJson({ error: "Terlalu banyak permintaan." }, { status: 429 });
    }
    const result = await performDailyCheckin(userId);
    // Buka & pasang otomatis lencana pencapaian baru (non-blocking)
    void evaluateAndSyncAchievements(userId).catch(() => {});
    return socialJson(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
