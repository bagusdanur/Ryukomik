import { requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson } from "@/lib/social/http";
import { getArenaMe } from "@/lib/arena/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const userId = await requireUserId(request);
    const data = await getArenaMe(userId);
    return socialJson(data, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const authRes = authErrorResponse(error);
    if (authRes) return authRes;
    return socialError(error);
  }
}
