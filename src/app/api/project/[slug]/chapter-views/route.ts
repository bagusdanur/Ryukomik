import { NextResponse } from "next/server";
import { projectApiUrl } from "@/lib/projectApiServer";
import { socialQuery } from "@/lib/social/db";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

// Format komentar chapter di DB ada tiga: `<manga>/chapter-3`,
// `<manga>-chapter-3`, dan `<manga>/chapter/3` (data historis). Semua diambil
// lewat prefix slug, lalu divalidasi ulang di sini supaya manga lain dengan
// awalan slug yang sama tidak ikut terhitung.
const CHAPTER_KEY = /^(.*?)[/-]chapter[-/](\d+(?:\.\d+)?)$/i;

async function fetchCommentCounts(mangaSlug: string): Promise<Record<string, number>> {
  try {
    const { rows } = await socialQuery<{ chapter: string | null; comments: number }>(
      `select chapter, count(*)::int as comments
         from comments
        where type = 'chapter'
          and deleted_at is null
          and chapter is not null
          and (slug like $1 or slug like $2)
        group by chapter`,
      [`project-${mangaSlug}/%`, `project-${mangaSlug}-%`],
    );
    const counts: Record<string, number> = {};
    for (const row of rows) {
      const match = String(row.chapter || "").match(CHAPTER_KEY);
      if (!match || match[1] !== mangaSlug) continue;
      counts[match[2]] = (counts[match[2]] || 0) + (Number(row.comments) || 0);
    }
    return counts;
  } catch {
    // Komentar tidak boleh mematikan counter view: kembalikan kosong saja.
    return {};
  }
}

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!SLUG_PATTERN.test(slug)) return NextResponse.json({ error: "Slug tidak valid" }, { status: 400 });

  const url = projectApiUrl(`/projects/${encodeURIComponent(slug)}/chapter-views`);
  const [views, comments] = await Promise.all([
    (async () => {
      if (!url) return { data: [] as unknown[] };
      try {
        const response = await fetch(url, { cache: "no-store", headers: { Accept: "application/json" } });
        if (!response.ok) return { data: [] as unknown[] };
        return await response.json() as { data?: unknown[] };
      } catch {
        return { data: [] as unknown[] };
      }
    })(),
    fetchCommentCounts(slug),
  ]);

  if (!url) return NextResponse.json({ data: [], comments: {} });

  return NextResponse.json(
    { ...views, data: views.data || [], comments },
    { headers: { "Cache-Control": "public, max-age=5, s-maxage=5, stale-while-revalidate=10" } },
  );
}
