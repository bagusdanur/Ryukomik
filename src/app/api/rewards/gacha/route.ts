import { requireUserId } from "@/lib/social/auth";
import { socialError, socialJson } from "@/lib/social/http";
import { getGachaState } from "@/lib/rewards/gacha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const userId = await requireUserId(request).catch(() => null);
    const state = await getGachaState(userId);
    return socialJson(state, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return socialError(error);
  }
}
