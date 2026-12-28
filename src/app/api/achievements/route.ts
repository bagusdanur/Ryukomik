import { requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson } from "@/lib/social/http";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { evaluateAndSyncAchievements } from "@/lib/achievements/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const userId = await requireUserId(request);
    await ensureSocialProfile(userId);
    const data = await evaluateAndSyncAchievements(userId);
    return socialJson(data, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
