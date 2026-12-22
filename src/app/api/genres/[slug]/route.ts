import { NextResponse } from "next/server";
import { adultContentHidden } from "@/lib/adultPrefServer";
import { ADULT_ENABLED } from "@/config/siteMode";
import { isAdultGroupSource } from "@/config/sources";
import { fetchComicsByGenre, normalizeGenreSource } from "@/lib/genreBackend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

/**
 * GET /api/genres/[slug]?source=<sourceId>&page=<n>
 * Backend genre seragam untuk semua source komik (Kiryuu, Josei, Luvyaa, Komiku,
 * Komikid, Project, serta Sekte & Doujindesu saat mode 18+ aktif).
 */
export async function GET(request: Request, context: Ctx) {
  try {
    const { slug } = await context.params;
    const { searchParams } = new URL(request.url);
    const hideAdult = (await adultContentHidden()) || !ADULT_ENABLED;
    const rawSource = searchParams.get("source");

    if (rawSource && isAdultGroupSource(rawSource) && hideAdult) {
      return NextResponse.json(
        { success: false, error: "Sumber dewasa sedang disembunyikan." },
        { status: 403, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const source = normalizeGenreSource(rawSource, !hideAdult);
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const payload = await fetchComicsByGenre({ source, slug, page, hideAdult });

    return NextResponse.json(payload, {
      status: payload.success ? 200 : 502,
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
        Vary: "Cookie",
      },
    });
  } catch (error) {
    console.error("[api/genres/[slug]] error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat komik berdasarkan genre." },
      { status: 500 },
    );
  }
}
