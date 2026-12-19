import { assertSameOrigin } from "@/lib/social/auth";
import { socialQuery, socialTransaction } from "@/lib/social/db";
import { socialError, socialJson, socialLimit } from "@/lib/social/http";
import { requireModerator } from "@/lib/social/moderator";

export const dynamic = "force-dynamic";

type ReportRow = {
  id: number;
  reporter_id: string | null;
  reporter_name: string | null;
  target_type: string;
  target_id: string;
  target_username: string | null;
  target_excerpt: string | null;
  reason: string;
  status: string;
  moderator_id: string | null;
  moderator_note: string | null;
  resolved_at: string | null;
  created_at: string;
};

export async function GET(request: Request) {
  try {
    const moderator = await requireModerator(request);
    if (!socialLimit(request, moderator.userId, 60)) {
      return socialJson({ error: "Terlalu banyak permintaan." }, { status: 429 });
    }

    const status = new URL(request.url).searchParams.get("status") || "open";

    const [reportsRes, summaryRes] = await Promise.all([
      socialQuery<ReportRow>(
        `select r.id,
                r.reporter_id,
                rep.username as reporter_name,
                r.target_type,
                r.target_id,
                coalesce(tp.username, post_author.username) as target_username,
                left(sp.content, 160) as target_excerpt,
                r.reason,
                r.status,
                r.moderator_id,
                r.moderator_note,
                r.resolved_at,
                r.created_at
           from social_reports r
           left join social_profiles rep on rep.user_id = r.reporter_id
           left join social_profiles tp
             on r.target_type = 'profile' and tp.user_id::text = r.target_id
           left join social_posts sp
             on r.target_type = 'post' and sp.id::text = r.target_id
           left join social_profiles post_author
             on post_author.user_id = sp.author_id
          where ($1 = 'all' or r.status = $1)
          order by r.created_at desc
          limit 50`,
        [status],
      ),
      socialQuery<{
        open_reports: string;
        total_reports: string;
        total_posts: string;
        total_follows: string;
        total_blocks: string;
        total_live_chat: string;
      }>(
        `select
           (select count(*)::text from social_reports where status = 'open') as open_reports,
           (select count(*)::text from social_reports) as total_reports,
           (select count(*)::text from social_posts) as total_posts,
           (select count(*)::text from social_follows) as total_follows,
           (select count(*)::text from social_blocks) as total_blocks,
           coalesce((select count(*)::text from live_chat_messages), '0') as total_live_chat`,
      ).catch(() => ({
        rows: [
          {
            open_reports: "0",
            total_reports: "0",
            total_posts: "0",
            total_follows: "0",
            total_blocks: "0",
            total_live_chat: "0",
          },
        ],
      })),
    ]);

    const s = summaryRes.rows[0];
    return socialJson(
      {
        items: reportsRes.rows,
        summary: {
          openReports: Number(s?.open_reports || 0),
          totalReports: Number(s?.total_reports || 0),
          totalPosts: Number(s?.total_posts || 0),
          totalFollows: Number(s?.total_follows || 0),
          totalBlocks: Number(s?.total_blocks || 0),
          totalLiveChat: Number(s?.total_live_chat || 0),
        },
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    if (e instanceof Error && e.message === "FORBIDDEN") {
      return socialJson({ error: "Akses moderator diperlukan." }, { status: 403 });
    }
    return socialError(e);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const moderator = await requireModerator(request);
    const body = (await request.json()) as {
      id?: number;
      status?: string;
      note?: string;
      removeTarget?: boolean;
    };

    if (!body.id || !["reviewed", "dismissed", "actioned"].includes(body.status || "")) {
      return socialJson({ error: "Keputusan moderasi tidak valid." }, { status: 400 });
    }

    const found = await socialQuery<{ target_type: string; target_id: string }>(
      "select target_type, target_id from social_reports where id = $1",
      [body.id],
    );
    const report = found.rows[0];
    if (!report) {
      return socialJson({ error: "Laporan tidak ditemukan." }, { status: 404 });
    }

    await socialTransaction(async (client) => {
      if (body.removeTarget && report.target_type === "post") {
        await client.query("delete from social_posts where id::text = $1", [report.target_id]);
      }
      await client.query(
        "update social_reports set status = $2, moderator_id = $3, moderator_note = $4, resolved_at = now() where id = $1",
        [body.id, body.status, moderator.userId, body.note?.trim().slice(0, 500) || null],
      );
    });

    return socialJson({ success: true });
  } catch (e) {
    if (e instanceof Error && e.message === "FORBIDDEN") {
      return socialJson({ error: "Akses moderator diperlukan." }, { status: 403 });
    }
    return socialError(e);
  }
}
