import { requireUserId } from "@/lib/social/auth";
import { socialError, socialJson } from "@/lib/social/http";
import { redeemVipTrial } from "@/lib/rewards/ledger";
import { rateLimitResponse } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const userId = await requireUserId(request);
    const limited = rateLimitResponse(`rewards:vip-trial:${userId}`, 6, 60_000);
    if (limited) return limited;

    const result = await redeemVipTrial(userId);
    if (!result.ok) {
      return socialJson(result, { status: 400 });
    }
    return socialJson(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return socialError(error);
  }
}
