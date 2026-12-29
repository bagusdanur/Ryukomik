import "server-only";

import type {
  NobarEpisodeOption,
  NobarEpisodePayload,
  NobarMediaType,
  NobarPlayer,
} from "@/lib/social/nobarShared";

const API_BASE = "https://apiv2.ryukomik.com";

type ApiEnvelope<T> = { success?: boolean; data?: T };

type RawAnimeEpisode = {
  title?: string;
  prev?: string;
  next?: string;
  allEpisode?: string;
  players?: { name?: string; iframe?: string; streamUrl?: string }[];
};

type RawDonghuaEpisode = {
  episodeTitle?: string;
  title?: string;
  navigation?: { prev?: string; next?: string; allEpisode?: string };
  players?: { label?: string; name?: string; iframe?: string; streamUrl?: string }[];
};

type RawAnimeDetail = {
  episodeList?: { title?: string; label?: string; slug?: string }[];
};

type RawDonghuaDetail = {
  episodeList?: { title?: string; slug?: string; num?: string | number }[];
  episodeListAsc?: { title?: string; slug?: string; num?: string | number }[];
};

function cleanEpisodeTitle(title?: string | null): string {
  return String(title || "")
    .replace(/\s*Sub(?:title)?\s*Indo(?:nesia)?\s*$/i, "")
    .trim();
}

export async function fetchNobarEpisode(
  mediaType: NobarMediaType,
  rawSlug: string,
): Promise<NobarEpisodePayload | null> {
  const slug = rawSlug.trim();
  if (!slug) return null;

  try {
    if (mediaType === "donghua") {
      const res = await fetch(`${API_BASE}/anichin/episode/${encodeURIComponent(slug)}`, {
        next: { revalidate: 900 },
      });
      if (!res.ok) return null;
      const json = (await res.json()) as ApiEnvelope<RawDonghuaEpisode>;
      const data = json.success ? json.data : null;
      if (!data) return null;

      const blockedEmbedHosts = ["nunadrama.sbs", "anichin.care", "anichin.moe", "anichin-player"];
      const players: NobarPlayer[] = (data.players || [])
        .filter((p) => {
          const u = String(p.iframe || p.streamUrl || "").toLowerCase();
          return Boolean(u) && !blockedEmbedHosts.some((h) => u.includes(h));
        })
        .map((p) => ({
          name: p.label || p.name || "Server",
          iframe: p.iframe,
          streamUrl: p.streamUrl,
        }));

      return {
        mediaType: "donghua",
        slug,
        title: cleanEpisodeTitle(data.episodeTitle || data.title) || slug,
        seriesSlug: data.navigation?.allEpisode?.trim() || null,
        prevSlug: data.navigation?.prev?.trim() || null,
        nextSlug: data.navigation?.next?.trim() || null,
        players,
      };
    }

    const res = await fetch(`${API_BASE}/animeid/episode/${encodeURIComponent(slug)}`, {
      next: { revalidate: 900 },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as ApiEnvelope<RawAnimeEpisode>;
    const data = json.success ? json.data : null;
    if (!data) return null;

    const players: NobarPlayer[] = (data.players || [])
      .filter((p) => p.iframe || p.streamUrl)
      .map((p) => ({
        name: p.name || "Server",
        iframe: p.iframe,
        streamUrl: p.streamUrl,
      }));

    return {
      mediaType: "anime",
      slug,
      title: cleanEpisodeTitle(data.title) || slug,
      seriesSlug: data.allEpisode?.trim() || null,
      prevSlug: data.prev?.trim() || null,
      nextSlug: data.next?.trim() || null,
      players,
    };
  } catch {
    return null;
  }
}

export async function fetchNobarSeriesEpisodes(
  mediaType: NobarMediaType,
  rawSeriesSlug: string,
): Promise<NobarEpisodeOption[]> {
  const seriesSlug = rawSeriesSlug.trim();
  if (!seriesSlug) return [];

  try {
    if (mediaType === "donghua") {
      const res = await fetch(`${API_BASE}/anichin/detail/${encodeURIComponent(seriesSlug)}`, {
        next: { revalidate: 900 },
      });
      if (!res.ok) return [];
      const json = (await res.json()) as ApiEnvelope<RawDonghuaDetail>;
      const data = json.success ? json.data : null;
      const list = data?.episodeList || data?.episodeListAsc || [];
      return list
        .filter((ep) => ep.slug)
        .map((ep) => {
          const numStr = ep.num !== undefined && ep.num !== null ? String(ep.num).trim() : undefined;
          const title =
            cleanEpisodeTitle(ep.title) || (numStr ? `Episode ${numStr}` : String(ep.slug));
          return { slug: String(ep.slug), title, num: numStr };
        });
    }

    const res = await fetch(`${API_BASE}/animeid/detail/${encodeURIComponent(seriesSlug)}`, {
      next: { revalidate: 900 },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as ApiEnvelope<RawAnimeDetail>;
    const data = json.success ? json.data : null;
    const list = data?.episodeList || [];
    return list
      .filter((ep) => ep.slug)
      .map((ep) => {
        const rawTitle = cleanEpisodeTitle(ep.title || ep.label);
        const numMatch = `${rawTitle} ${ep.slug}`.match(/(?:episode|ep)\s*[-_ ]*([\d.]+)/i);
        return {
          slug: String(ep.slug),
          title: rawTitle || String(ep.slug),
          num: numMatch?.[1],
        };
      });
  } catch {
    return [];
  }
}
