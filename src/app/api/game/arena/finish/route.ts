import { timingSafeEqual } from "node:crypto";
import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { finishArcadeMatch, finishPvpMatchServer } from "@/lib/arena/server";

export const runtime = "nodejs";

function verifyInternalSecret(request: Request): boolean {
  const expected = process.env.ARENA_WS_SECRET || process.env.SOCIAL_INTERNAL_SECRET || "";
  if (!expected) return false;
  const provided = request.headers.get("x-arena-ws-secret") || "";
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return socialJson({ ok: false, message: "Payload tidak valid." }, { status: 400 });

    // Jalur server PVP internal (dipanggil ryukomik-arena-ws setelah match selesai)
    if (body.kind === "pvp") {
      if (!verifyInternalSecret(request)) {
        return socialJson({ ok: false, message: "Unauthorized PVP submit." }, { status: 401 });
      }
      const res = await finishPvpMatchServer({
        matchId: String(body.matchId || ""),
        mode: body.mode === "pvp_ranked" ? "pvp_ranked" : "pvp_room",
        p1UserId: String(body.p1UserId || ""),
        p2UserId: String(body.p2UserId || ""),
        p1Char: String(body.p1Char || "yuki"),
        p2Char: String(body.p2Char || "han"),
        winnerSide: body.winnerSide === 2 ? 2 : 1,
        p1Rounds: Number(body.p1Rounds || 0),
        p2Rounds: Number(body.p2Rounds || 0),
        p1MaxCombo: Number(body.p1MaxCombo || 0),
        p2MaxCombo: Number(body.p2MaxCombo || 0),
        p1MaxComboDamage: Number(body.p1MaxComboDamage || 0),
        p2MaxComboDamage: Number(body.p2MaxComboDamage || 0),
      });
      return socialJson(res, { headers: { "Cache-Control": "no-store" } });
    }

    // Jalur Arcade VS AI (memakai token sesi single-use anti-cheat)
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 20)) {
      return socialJson({ ok: false, message: "Terlalu banyak permintaan." }, { status: 429 });
    }

    const sessionToken = typeof body.sessionToken === "string" ? body.sessionToken.trim() : "";
    if (!sessionToken) {
      return socialJson({ ok: false, message: "Token sesi hilang." }, { status: 400 });
    }

    const res = await finishArcadeMatch({
      userId,
      sessionToken,
      won: Boolean(body.won),
      isChampion: Boolean(body.isChampion),
      p1Char: String(body.p1Char || "yuki"),
      p2Char: String(body.p2Char || "han"),
      p1Rounds: Number(body.p1Rounds || 0),
      p2Rounds: Number(body.p2Rounds || 0),
      maxCombo: Number(body.maxCombo || 0),
      maxComboDamage: Number(body.maxComboDamage || 0),
      perfectGuards: Number(body.perfectGuards || 0),
      difficulty: String(body.difficulty || "normal"),
    });

    return socialJson(res, {
      status: res.ok ? 200 : 400,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    const authRes = authErrorResponse(error);
    if (authRes) return authRes;
    return socialError(error);
  }
}
