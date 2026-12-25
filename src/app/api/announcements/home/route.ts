import { NextResponse } from "next/server";
import { socialQuery } from "@/lib/social/db";
import { requireUserId } from "@/lib/social/auth";

export async function GET(request: Request) {
  try {
    let userId: string | null = null;
    if (request.headers.get("authorization")) {
      userId = await requireUserId(request).catch(() => null);
    }

    const result = await socialQuery<{
      id: string;
      title: string;
      message: string;
      link: string | null;
      image_url: string | null;
      reward_shards: number;
      reward_claimed: boolean;
      published_at: string;
    }>(
      `select a.id, a.title, a.message, a.link, a.image_url, a.reward_shards,
              (c.user_id is not null) as reward_claimed,
              a.published_at
       from social_announcements a
       left join social_announcement_claims c
         on c.announcement_id = a.id and c.user_id = $1::uuid
       where a.is_active
         and a.show_home_banner
         and a.audience = 'all'
         and a.published_at <= now()
         and (a.expires_at is null or a.expires_at > now())
       order by a.published_at desc, a.id desc
       limit 3`,
      [userId],
    );

    return NextResponse.json(
      { items: result.rows },
      {
        headers: userId
          ? { "Cache-Control": "private, no-store" }
          : { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" },
      },
    );
  } catch {
    return NextResponse.json({ items: [] }, { status: 200 });
  }
}
