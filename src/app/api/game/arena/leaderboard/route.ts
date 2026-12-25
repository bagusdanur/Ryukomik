import { socialError, socialJson } from "@/lib/social/http";
import { getArenaLeaderboard } from "@/lib/arena/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const limit = Number(new URL(request.url).searchParams.get("limit") || "30");
    const items = await getArenaLeaderboard(Number.isFinite(limit) ? limit : 30);
    return socialJson(
      { ok: true, items },
      { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=60" } },
    );
  } catch (error) {
    return socialError(error);
  }
}
