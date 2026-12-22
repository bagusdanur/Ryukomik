import { NextResponse } from "next/server";
import { adultContentHidden } from "@/lib/adultPrefServer";
import { ADULT_ENABLED } from "@/config/siteMode";
import { getSourceConfig, isAdultGroupSource } from "@/config/sources";
import {
  getGenresForSource,
  getGenreSupportedSources,
  normalizeGenreSource,
} from "@/lib/genreBackend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/genres?source=<kiryuu|josei|luvyaa|komiku|komikid|project|sekte|doujindesu>
 * Mengembalikan daftar genre ter-normalisasi untuk source yang dipilih + daftar source tersedia.
 */
export async function GET(request: Request) {
  try {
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
    const genres = await getGenresForSource(source);
    const sources = getGenreSupportedSources(hideAdult);
    const cfg = getSourceConfig(source);

    return NextResponse.json(
      {
        success: true,
        source,
        sourceLabel: cfg?.label || source,
        genres,
        sources,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
          Vary: "Cookie",
        },
      },
    );
  } catch (error) {
    console.error("[api/genres] error:", error);
    return NextResponse.json(
      { success: false, error: "Gagal memuat daftar genre." },
      { status: 500 },
    );
  }
}
