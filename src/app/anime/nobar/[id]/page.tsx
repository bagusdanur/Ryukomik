import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { socialQuery } from "@/lib/social/db";
import NobarRoom from "@/components/anime/NobarRoom";
import { fetchNobarEpisode } from "@/lib/anime/nobarEpisode";
import { parseNobarSlug } from "@/lib/social/nobarShared";

export const dynamic = "force-dynamic";

type RouteProps = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { id } = await params;
  if (!UUID.test(id)) return { title: "Nobar - Ryukomik" };
  const result = await socialQuery<{ episode_title: string | null }>(
    "select episode_title from nobar_rooms where id=$1",
    [id],
  );
  const title = result.rows[0]?.episode_title?.replace(/\s*Sub(?:title)?\s*Indo(?:nesia)?\s*$/i, "");
  return {
    title: title ? `Nobar: ${title} - Ryukomik` : "Nobar - Ryukomik",
    robots: { index: false, follow: true },
  };
}

export default async function NobarPage({ params }: RouteProps) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  // Ambil ruang langsung dari PostgreSQL VPS (server-side).
  const result = await socialQuery<{
    episode_slug: string;
    episode_title: string | null;
    anime_slug: string | null;
  }>(
    "select episode_slug, episode_title, anime_slug from nobar_rooms where id=$1",
    [id],
  );
  const roomRow = result.rows[0];
  if (!roomRow) notFound();

  const parsedEp = parseNobarSlug(roomRow.episode_slug);
  const parsedSeries = parseNobarSlug(roomRow.anime_slug);
  const episode = await fetchNobarEpisode(parsedEp.mediaType, parsedEp.rawSlug);

  return (
    <main className="rk-page min-h-screen">
      <NobarRoom
        roomId={id}
        episodeSlug={roomRow.episode_slug}
        mediaType={parsedEp.mediaType}
        initialSeriesSlug={episode?.seriesSlug || parsedSeries.rawSlug || null}
        episode={{
          title: episode?.title || roomRow.episode_title || undefined,
          players: episode?.players,
          prevSlug: episode?.prevSlug ?? null,
          nextSlug: episode?.nextSlug ?? null,
        }}
      />
      <div className="mx-auto max-w-6xl px-4 pb-8 text-center">
        <Link
          href={parsedEp.mediaType === "donghua" ? "/donghua/terbaru" : "/tonton"}
          className="text-[11px] font-bold text-white/30 hover:text-cyan-200"
        >
          {parsedEp.mediaType === "donghua" ? "Jelajahi donghua lain →" : "Jelajahi tontonan lain →"}
        </Link>
      </div>
    </main>
  );
}
