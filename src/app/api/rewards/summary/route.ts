import { requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson } from "@/lib/social/http";
import { getRewardsLiteSummary, getRewardsSummary } from "@/lib/rewards/ledger";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const userId = await requireUserId(request);
    const lite = new URL(request.url).searchParams.get("lite") === "1";
    const summary = lite ? await getRewardsLiteSummary(userId) : await getRewardsSummary(userId);
    return socialJson(summary, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
