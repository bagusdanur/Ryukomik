import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/adminApi";
import { socialQuery } from "@/lib/social/db";
import { sendAnnouncementWebPush } from "@/lib/announcementPush";

type Audience = "all" | "free" | "premium";

function normalizeLink(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new Error("LINK_INVALID");
  const link = value.trim();
  if (!link.startsWith("/") || link.startsWith("//") || link.length > 500) {
    throw new Error("LINK_INVALID");
  }
  return link;
}

function normalizeImageUrl(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new Error("IMAGE_INVALID");
  const url = value.trim();
  if (!url) return null;
  if (url.length > 1000) throw new Error("IMAGE_INVALID");
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  if (/^https?:\/\//i.test(url)) return url;
  throw new Error("IMAGE_INVALID");
}

function normalizeRewardShards(value: unknown) {
  if (value === undefined || value === null || value === "") return 0;
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0 || n > 5000) throw new Error("REWARD_INVALID");
  return n;
}

function normalizeDate(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new Error("DATE_INVALID");
  return new Date(value).toISOString();
}

export async function GET(request: Request) {
  const admin = await verifyAdminRequest(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  try {
    const result = await socialQuery(
      `select a.id,a.title,a.message,a.link,a.image_url,a.show_home_banner,a.reward_shards,a.audience,a.is_active,a.published_at,a.expires_at,
              a.created_at,count(distinct r.user_id)::int as read_count,
              count(distinct c.user_id)::int as claim_count
       from social_announcements a
       left join social_announcement_reads r on r.announcement_id=a.id
       left join social_announcement_claims c on c.announcement_id=a.id
       group by a.id order by a.created_at desc limit 50`,
    );
    return NextResponse.json({ items: result.rows }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memuat pengumuman." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const admin = await verifyAdminRequest(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  try {
    const body = await request.json() as Record<string, unknown>;
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const audience: Audience = body.audience === "free" || body.audience === "premium" ? body.audience : "all";
    const link = normalizeLink(body.link);
    const imageUrl = normalizeImageUrl(body.imageUrl);
    const showHomeBanner = body.showHomeBanner === true;
    const rewardShards = normalizeRewardShards(body.rewardShards);
    const expiresAt = normalizeDate(body.expiresAt);
    if (!title || title.length > 120 || !message || message.length > 500) {
      return NextResponse.json({ error: "Judul atau isi pengumuman tidak valid." }, { status: 400 });
    }
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      return NextResponse.json({ error: "Waktu kedaluwarsa harus setelah waktu sekarang." }, { status: 400 });
    }
    const result = await socialQuery<{ id: string; title: string; message: string; link: string | null; image_url: string | null; show_home_banner: boolean; reward_shards: number; audience: Audience }>(
      `insert into social_announcements(title,message,link,image_url,show_home_banner,reward_shards,audience,expires_at,created_by)
       values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
      [title, message, link, imageUrl, showHomeBanner, rewardShards, audience, expiresAt, admin.userId],
    );
    const created = result.rows[0];
    let push: { total: number; sent: number; gone: number; failed: number; skipped?: boolean } | null = null;
    if (body.sendPush === true && created) {
      push = await sendAnnouncementWebPush({
        id: created.id,
        title: created.title,
        message: created.message,
        link: created.link,
        audience: created.audience,
      }).catch(() => ({ total: 0, sent: 0, gone: 0, failed: 0, skipped: true }));
    }
    return NextResponse.json({ success: true, item: created, push }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error && error.message === "LINK_INVALID"
      ? "Link harus berupa path internal, misalnya /premium."
      : error instanceof Error && error.message === "IMAGE_INVALID"
        ? "URL gambar tidak valid (harus https:// atau path internal /images/...)."
        : error instanceof Error && error.message === "REWARD_INVALID"
          ? "Hadiah Shards harus antara 0 sampai 5000."
          : error instanceof Error && error.message === "DATE_INVALID"
          ? "Format waktu kedaluwarsa tidak valid."
          : "Gagal membuat pengumuman.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  const admin = await verifyAdminRequest(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  try {
    const body = await request.json() as {
      id?: string;
      isActive?: boolean;
      showHomeBanner?: boolean;
      imageUrl?: string | null;
      rewardShards?: number;
    };
    if (!body.id) {
      return NextResponse.json({ error: "ID pengumuman diperlukan." }, { status: 400 });
    }
    const sets: string[] = [];
    const params: unknown[] = [body.id];
    if (typeof body.isActive === "boolean") {
      params.push(body.isActive);
      sets.push(`is_active=$${params.length}`);
    }
    if (typeof body.showHomeBanner === "boolean") {
      params.push(body.showHomeBanner);
      sets.push(`show_home_banner=$${params.length}`);
    }
    if (body.imageUrl !== undefined) {
      params.push(normalizeImageUrl(body.imageUrl));
      sets.push(`image_url=$${params.length}`);
    }
    if (body.rewardShards !== undefined) {
      params.push(normalizeRewardShards(body.rewardShards));
      sets.push(`reward_shards=$${params.length}`);
    }
    if (!sets.length) {
      return NextResponse.json({ error: "Perubahan pengumuman tidak valid." }, { status: 400 });
    }
    const result = await socialQuery(
      `update social_announcements set ${sets.join(",")},updated_at=now() where id=$1 returning id,is_active,show_home_banner,image_url,reward_shards`,
      params,
    );
    if (!result.rowCount) return NextResponse.json({ error: "Pengumuman tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ success: true, item: result.rows[0] });
  } catch (error) {
    const msg = error instanceof Error && error.message === "IMAGE_INVALID"
      ? "URL gambar tidak valid."
      : "Gagal mengubah pengumuman.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const admin = await verifyAdminRequest(request);
  if ("error" in admin) return NextResponse.json({ error: admin.error }, { status: admin.status });
  try {
    const body = await request.json() as { id?: string };
    if (!body.id) return NextResponse.json({ error: "ID pengumuman diperlukan." }, { status: 400 });
    const result = await socialQuery("delete from social_announcements where id=$1 returning id", [body.id]);
    if (!result.rowCount) return NextResponse.json({ error: "Pengumuman tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Gagal menghapus pengumuman." }, { status: 500 });
  }
}
