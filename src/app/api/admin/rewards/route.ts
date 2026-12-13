import { NextResponse } from "next/server";
import { verifyAdminRequest, adminErrorResponse } from "@/lib/adminApi";
import { socialQuery } from "@/lib/social/db";
import { adminAdjustShards } from "@/lib/rewards/ledger";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await verifyAdminRequest(request);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const [statsRes, holdersRes, itemsRes] = await Promise.all([
      socialQuery<{
        wallets: number;
        total_balance: number;
        total_earned: number;
        total_spent: number;
        purchases: number;
      }>(
        `select
           (select count(*)::int from reward_wallets) as wallets,
           coalesce((select sum(balance)::bigint from reward_wallets), 0)::int as total_balance,
           coalesce((select sum(lifetime_earned)::bigint from reward_wallets), 0)::int as total_earned,
           coalesce((select sum(lifetime_spent)::bigint from reward_wallets), 0)::int as total_spent,
           (select count(*)::int from reward_purchases) as purchases`,
      ),
      socialQuery<{
        user_id: string;
        username: string | null;
        balance: number;
        lifetime_earned: number;
        lifetime_spent: number;
        streak_days: number;
      }>(
        `select w.user_id::text as user_id, p.username, w.balance, w.lifetime_earned, w.lifetime_spent, w.streak_days
           from reward_wallets w
           left join social_profiles p on p.user_id = w.user_id
          order by w.balance desc, w.lifetime_earned desc
          limit 25`,
      ),
      socialQuery<{
        slug: string;
        kind: string;
        label: string;
        price: number;
        rarity: string;
        min_level: number;
        premium_only: boolean;
        is_active: boolean;
        sort_order: number;
        sold: number;
      }>(
        `select i.slug, i.kind, i.label, i.price, i.rarity, i.min_level, i.premium_only, i.is_active, i.sort_order,
                (select count(*)::int from reward_purchases rp where rp.item_slug = i.slug) as sold
           from reward_shop_items i
          order by i.sort_order asc, i.price asc`,
      ),
    ]);

    return NextResponse.json(
      {
        stats: statsRes.rows[0] ?? { wallets: 0, total_balance: 0, total_earned: 0, total_spent: 0, purchases: 0 },
        holders: holdersRes.rows,
        items: itemsRes.rows,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return adminErrorResponse(error, "Gagal memuat data Shards.");
  }
}

/** Adjust saldo Shards (+/-) berdasarkan user_id atau username. */
export async function POST(request: Request) {
  const auth = await verifyAdminRequest(request);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = (await request.json().catch(() => null)) as {
      target?: string;
      delta?: number;
      note?: string;
    } | null;

    const target = String(body?.target || "").trim();
    const delta = Math.trunc(Number(body?.delta || 0));
    const note = String(body?.note || "").trim().slice(0, 160);

    if (!target) return NextResponse.json({ error: "Target username atau UUID wajib diisi." }, { status: 400 });
    if (!delta || !Number.isFinite(delta) || Math.abs(delta) > 100_000) {
      return NextResponse.json({ error: "Nominal harus antara -100.000 sampai +100.000 (bukan 0)." }, { status: 400 });
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target);
    const found = await socialQuery<{ user_id: string; username: string | null }>(
      isUuid
        ? "select user_id::text as user_id, username from social_profiles where user_id = $1::uuid limit 1"
        : "select user_id::text as user_id, username from social_profiles where lower(username) = lower($1) limit 1",
      [target],
    );
    const user = found.rows[0];
    if (!user) return NextResponse.json({ error: "User tidak ditemukan." }, { status: 404 });

    const result = await adminAdjustShards(user.user_id, delta, auth.userId, note);
    if (!result.ok) return NextResponse.json({ error: result.message }, { status: 400 });

    return NextResponse.json({
      success: true,
      user_id: user.user_id,
      username: user.username,
      balance: result.balance,
      message: result.message,
    });
  } catch (error) {
    return adminErrorResponse(error, "Gagal menyesuaikan Shards.");
  }
}

/** Update harga, status aktif, min_level, atau premium_only pada item toko. */
export async function PATCH(request: Request) {
  const auth = await verifyAdminRequest(request);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = (await request.json().catch(() => null)) as {
      slug?: string;
      price?: number;
      is_active?: boolean;
      min_level?: number;
      premium_only?: boolean;
    } | null;

    const slug = String(body?.slug || "").trim();
    if (!slug) return NextResponse.json({ error: "Slug item wajib diisi." }, { status: 400 });

    const sets: string[] = [];
    const params: unknown[] = [slug];

    if (body?.price !== undefined) {
      const price = Math.trunc(Number(body.price));
      if (!Number.isFinite(price) || price < 1 || price > 1_000_000) {
        return NextResponse.json({ error: "Harga harus >= 1." }, { status: 400 });
      }
      params.push(price);
      sets.push(`price = $${params.length}`);
    }
    if (typeof body?.is_active === "boolean") {
      params.push(body.is_active);
      sets.push(`is_active = $${params.length}`);
    }
    if (body?.min_level !== undefined) {
      const minLevel = Math.max(0, Math.trunc(Number(body.min_level) || 0));
      params.push(minLevel);
      sets.push(`min_level = $${params.length}`);
    }
    if (typeof body?.premium_only === "boolean") {
      params.push(body.premium_only);
      sets.push(`premium_only = $${params.length}`);
    }

    if (!sets.length) return NextResponse.json({ error: "Tidak ada perubahan." }, { status: 400 });

    const updated = await socialQuery(
      `update reward_shop_items set ${sets.join(", ")}, updated_at = now() where slug = $1 returning slug`,
      params,
    );
    if (!updated.rowCount) return NextResponse.json({ error: "Item tidak ditemukan." }, { status: 404 });

    return NextResponse.json({ success: true });
  } catch (error) {
    return adminErrorResponse(error, "Gagal memperbarui item.");
  }
}
