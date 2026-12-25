import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { createArenaSession } from "@/lib/arena/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 30)) {
      return socialJson({ ok: false, error: "Terlalu banyak permintaan." }, { status: 429 });
    }
    const body = (await request.json().catch(() => ({}))) as {
      mode?: string;
      difficulty?: string;
      charId?: string;
      opponentId?: string;
    };
    const mode = body.mode === "arcade_ladder" ? "arcade_ladder" : "arcade_quick";
    const token = await createArenaSession({
      userId,
      mode,
      difficulty: String(body.difficulty || "normal"),
      charId: String(body.charId || "yuki"),
      opponentId: String(body.opponentId || "han"),
    });
    return socialJson({ ok: Boolean(token), token }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const authRes = authErrorResponse(error);
    if (authRes) return authRes;
    return socialError(error);
  }
}
