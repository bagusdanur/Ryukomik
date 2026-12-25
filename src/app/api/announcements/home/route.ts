import { NextResponse } from "next/server";
import { socialQuery } from "@/lib/social/db";

export async function GET() {
  try {
    const result = await socialQuery<{
      id: string;
      title: string;
      message: string;
      link: string | null;
      image_url: string | null;
      published_at: string;
    }>(
      `select id, title, message, link, image_url, published_at
       from social_announcements
       where is_active
         and show_home_banner
         and audience = 'all'
         and published_at <= now()
         and (expires_at is null or expires_at > now())
       order by published_at desc, id desc
       limit 3`,
    );
    return NextResponse.json(
      { items: result.rows },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch {
    return NextResponse.json({ items: [] }, { status: 200 });
  }
}
