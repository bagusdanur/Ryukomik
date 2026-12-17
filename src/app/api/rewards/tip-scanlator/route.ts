import { requireUserId } from "@/lib/social/auth";
import { socialError, socialJson } from "@/lib/social/http";
import { SCANLATOR_TIP_AMOUNTS, tipScanlator } from "@/lib/rewards/ledger";
import { rateLimitResponse } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const userId = await requireUserId(request);
    const limited = rateLimitResponse(`rewards:tip-scanlator:${userId}`, 10, 60_000);
    if (limited) return limited;

    const body = (await request.json().catch(() => ({}))) as {
      handle?: unknown;
      amount?: unknown;
      message?: unknown;
    };

    const handle = typeof body.handle === "string" ? body.handle.trim().toLowerCase() : "";
    const amount = Number(body.amount);
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 120) : "";

    if (!handle || !/^[a-z0-9_-]{2,40}$/.test(handle)) {
      return socialJson({ ok: false, message: "Handle scanlator tidak valid." }, { status: 400 });
    }
    if (!SCANLATOR_TIP_AMOUNTS.includes(amount as (typeof SCANLATOR_TIP_AMOUNTS)[number])) {
      return socialJson({ ok: false, message: "Nominal dukungan harus 10, 25, atau 50 Shards." }, { status: 400 });
    }

    const result = await tipScanlator({
      senderUserId: userId,
      handle,
      amount,
      message: message || null,
    });

    if (!result.ok) {
      return socialJson(result, { status: 400 });
    }
    return socialJson(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return socialError(error);
  }
}
