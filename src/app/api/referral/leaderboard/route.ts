import { requireUserId } from "@/lib/social/auth";
import { socialError, socialJson } from "@/lib/social/http";
import { getReferralLeaderboard } from "@/lib/rewards/referral";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit")) || 20;
    const hasAuth = Boolean(request.headers.get("authorization"));
    const userId = hasAuth ? await requireUserId(request).catch(() => null) : null;

    const data = await getReferralLeaderboard(userId, limit);
    return socialJson(data, {
      headers: userId
        ? { "Cache-Control": "private, no-store" }
        : { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" },
    });
  } catch (error) {
    return socialError(error);
  }
}
