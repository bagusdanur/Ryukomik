import { NextResponse } from "next/server";
import { fetchNobarEpisode, fetchNobarSeriesEpisodes } from "@/lib/anime/nobarEpisode";
import type { NobarMediaType } from "@/lib/social/nobarShared";

/**
 * GET /api/social/nobar/episode?type=anime|donghua&slug=<rawEpSlug>&series=<rawSeriesSlug>&list=1
 *
 * Dipakai ruang Nobar saat host berpindah episode tanpa membuat ruang baru,
 * dan untuk memuat daftar episode seri di picker host.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawType = url.searchParams.get("type");
  const mediaType: NobarMediaType = rawType === "donghua" ? "donghua" : "anime";
  const slug = String(url.searchParams.get("slug") || "").trim().slice(0, 200);
  const seriesParam = String(url.searchParams.get("series") || "").trim().slice(0, 200);
  const wantList = url.searchParams.get("list") === "1";

  if (!slug && !seriesParam) {
    return NextResponse.json({ error: "Parameter slug atau series wajib diisi." }, { status: 400 });
  }

  const episode = slug ? await fetchNobarEpisode(mediaType, slug) : null;
  const resolvedSeries = seriesParam || episode?.seriesSlug || "";
  const episodes =
    wantList && resolvedSeries ? await fetchNobarSeriesEpisodes(mediaType, resolvedSeries) : undefined;

  return NextResponse.json(
    { episode, episodes },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
  );
}
