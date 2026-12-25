import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialQuery, socialTransaction } from "@/lib/social/db";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { awardShards } from "@/lib/rewards/ledger";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 12)) {
      return socialJson({ error: "Terlalu banyak permintaan. Coba sebentar lagi." }, { status: 429 });
    }

    const body = (await request.json().catch(() => null)) as { announcementId?: string } | null;
    const announcementId = typeof body?.announcementId === "string" ? body.announcementId.trim() : "";
    if (!/^[0-9a-f-]{36}$/i.test(announcementId)) {
      return socialJson({ error: "ID pengumuman tidak valid." }, { status: 400 });
    }

    await ensureSocialProfile(userId);

    // Check announcement eligibility & user audience
    const annRes = await socialQuery<{
      id: string;
      title: string;
      reward_shards: number;
      audience: string;
      is_premium: boolean;
    }>(
      `select a.id, a.title, a.reward_shards, a.audience, coalesce(viewer.is_premium, false) as is_premium
       from social_announcements a
       join social_profiles viewer on viewer.user_id = $2
       where a.id = $1
         and a.is_active
         and a.published_at <= now()
         and (a.expires_at is null or a.expires_at > now())
         and a.reward_shards > 0`,
      [announcementId, userId],
    );

    const ann = annRes.rows[0];
    if (!ann) {
      return socialJson(
        { error: "Hadiah pengumuman ini sudah berakhir atau tidak tersedia." },
        { status: 404 },
      );
    }

    if (
      (ann.audience === "premium" && !ann.is_premium) ||
      (ann.audience === "free" && ann.is_premium)
    ) {
      return socialJson(
        { error: "Hadiah pengumuman ini tidak berlaku untuk tipe akun kamu." },
        { status: 403 },
      );
    }

    // Atomic single-claim lock via primary key (announcement_id, user_id)
    const inserted = await socialTransaction(async (client) => {
      const claimRes = await client.query<{ announcement_id: string }>(
        `insert into social_announcement_claims (announcement_id, user_id, shards_awarded)
         values ($1, $2, $3)
         on conflict (announcement_id, user_id) do nothing
         returning announcement_id`,
        [ann.id, userId, ann.reward_shards],
      );
      return (claimRes.rowCount || 0) > 0;
    });

    if (!inserted) {
      return socialJson(
        { alreadyClaimed: true, error: "Hadiah Shards pengumuman ini sudah kamu klaim." },
        { status: 409 },
      );
    }

    const awardedRes = await awardShards({
      userId,
      amount: ann.reward_shards,
      reason: "announcement_gift",
      refType: "announcement",
      refId: ann.id,
      idem: `ann_gift:${ann.id}:${userId}`,
    });

    // Also mark announcement as read for convenience
    await socialQuery(
      `insert into social_announcement_reads (announcement_id, user_id)
       values ($1, $2) on conflict do nothing`,
      [ann.id, userId],
    ).catch(() => undefined);

    return socialJson(
      {
        ok: true,
        awarded: awardedRes.awarded || ann.reward_shards,
        balance: awardedRes.balance,
        title: ann.title,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    return socialError(error);
  }
}
