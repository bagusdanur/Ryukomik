import "server-only";

import {
  DEFAULT_SOURCE,
  FILTERABLE_SOURCE_IDS,
  getSourceConfig,
  isAdultGroupSource,
  VISIBLE_SOURCES,
  type SourceId,
} from "@/config/sources";
import { ADULT_ENABLED } from "@/config/siteMode";
import { CONTENT_API_URL } from "@/lib/contentApi";
import { allowSupabaseProjectReadFallback, projectApiUrl } from "@/lib/projectApiServer";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { isAdultProject } from "@/lib/adultGenres";

export type NormalizedGenreOption = {
  slug: string;
  label: string;
  value: string;
  count?: number;
};

export type NormalizedGenreComic = {
  slug: string;
  title: string;
  image: string;
  source: SourceId;
  href: string;
  type: string;
  typeGenre: string;
  chapterLast: string;
  info: string;
  isAdult?: boolean;
};

export type GenreListingResult = {
  success: boolean;
  source: SourceId;
  sourceLabel: string;
  genre: {
    slug: string;
    label: string;
    upstreamValue: string | null;
  };
  page: number;
  hasMore: boolean;
  results: NormalizedGenreComic[];
  notSupportedInSource?: boolean;
};

type RawFilterOption = { value?: unknown; label?: unknown } | string;

const GENRE_CACHE_TTL_MS = 15 * 60 * 1000;
const genreCache = new Map<string, { at: number; items: NormalizedGenreOption[] }>();

/** Alias genre lintas bahasa/ejaan antar source. */
const GENRE_ALIASES: Record<string, string[]> = {
  action: ["action", "aksi"],
  adventure: ["adventure", "petualangan"],
  comedy: ["comedy", "komedi"],
  drama: ["drama"],
  fantasy: ["fantasy", "fantasi"],
  horror: ["horror", "horor"],
  isekai: ["isekai"],
  romance: ["romance", "romantis"],
  "martial-arts": ["martial-arts", "martial-art", "bela-diri"],
  "slice-of-life": ["slice-of-life", "slice-of-life-1"],
  "sci-fi": ["sci-fi", "scifi", "science-fiction"],
  "school-life": ["school-life", "school", "sekolah"],
  "boys-love": ["boys-love", "boy-s-love", "bl", "shounen-ai", "yaoi"],
  "girls-love": ["girls-love", "girl-s-love", "gl", "shoujo-ai", "yuri"],
  "shounen-ai": ["shounen-ai", "boys-love", "bl"],
  "shoujo-ai": ["shoujo-ai", "girls-love", "gl", "yuri"],
  yuri: ["yuri", "girls-love", "shoujo-ai"],
  supernatural: ["supernatural", "supranatural"],
  psychological: ["psychological", "psikologis"],
  historical: ["historical", "sejarah"],
  mystery: ["mystery", "misteri"],
  thriller: ["thriller"],
  tragedy: ["tragedy", "tragedi"],
  sports: ["sports", "sport", "olahraga"],
  mecha: ["mecha"],
  medical: ["medical", "medis"],
  music: ["music", "musik"],
  ecchi: ["ecchi"],
  harem: ["harem"],
  josei: ["josei"],
  seinen: ["seinen"],
  shoujo: ["shoujo"],
  shounen: ["shounen"],
  wuxia: ["wuxia", "xianxia", "cultivation"],
  "magical-girls": ["magical-girls", "magical-girl"],
  superhero: ["superhero"],
  crime: ["crime"],
  philosophical: ["philosophical"],
};

export function toGenreSlug(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’"`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatGenreTitle(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function cleanLabelAndCount(rawLabel: string): { label: string; count?: number } {
  const cleaned = rawLabel.replace(/^["']+|["']+$/g, "").trim();
  const countMatch = cleaned.match(/\s*\(([\d.,]+)\)\s*$/);
  if (countMatch) {
    const label = cleaned.slice(0, countMatch.index).trim();
    const numeric = Number(countMatch[1].replace(/[.,]/g, ""));
    return {
      label: label || cleaned,
      count: Number.isFinite(numeric) && numeric > 0 ? numeric : undefined,
    };
  }
  return { label: cleaned };
}

function isPlaceholderOption(value: string, label: string): boolean {
  if (!value.trim()) return true;
  const low = label.trim().toLowerCase();
  return low === "genre" || low === "genre 1" || low === "genre 2" || low === "semua" || low === "all";
}

export function normalizeGenreSource(rawSource?: string | null, allowAdult = true): SourceId {
  const candidate = String(rawSource || "").trim().toLowerCase();
  if (
    candidate &&
    FILTERABLE_SOURCE_IDS.has(candidate) &&
    candidate !== "vt" &&
    (allowAdult || !isAdultGroupSource(candidate)) &&
    (ADULT_ENABLED || !isAdultGroupSource(candidate))
  ) {
    return candidate as SourceId;
  }
  return DEFAULT_SOURCE as SourceId;
}

export function getGenreSupportedSources(hideAdult: boolean) {
  return VISIBLE_SOURCES.filter(
    (s) => s.hasFilter && (!hideAdult || s.group !== "adult"),
  ).map((s) => ({
    id: s.id as SourceId,
    label: s.label,
    group: s.group,
    isAdult: s.group === "adult",
  }));
}

function parseRawGenreOptions(rawList: unknown): NormalizedGenreOption[] {
  if (!Array.isArray(rawList)) return [];
  const bySlug = new Map<string, NormalizedGenreOption>();

  for (const entry of rawList as RawFilterOption[]) {
    const value =
      typeof entry === "string"
        ? entry.trim()
        : typeof entry?.value === "string" || typeof entry?.value === "number"
          ? String(entry.value).trim()
          : "";
    const rawLabel =
      typeof entry === "string"
        ? entry.trim()
        : typeof entry?.label === "string"
          ? entry.label.trim()
          : value;

    if (isPlaceholderOption(value, rawLabel)) continue;
    const { label, count } = cleanLabelAndCount(rawLabel);
    if (!label) continue;
    const slug = toGenreSlug(label);
    if (!slug) continue;

    const existing = bySlug.get(slug);
    if (!existing || (count ?? 0) > (existing.count ?? 0)) {
      bySlug.set(slug, { slug, label, value, count });
    }
  }

  return Array.from(bySlug.values()).sort((a, b) => a.label.localeCompare(b.label, "id"));
}

async function fetchProjectGenres(): Promise<NormalizedGenreOption[]> {
  const url = projectApiUrl("/projects/filters");
  if (url) {
    try {
      const res = await fetch(url, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const json = (await res.json()) as { data?: { genre?: unknown }; genre?: unknown };
        const parsed = parseRawGenreOptions(json?.data?.genre ?? json?.genre);
        if (parsed.length > 0) return parsed;
      }
    } catch {
      /* fallback ke supabase bila diizinkan */
    }
  }

  if (allowSupabaseProjectReadFallback()) {
    try {
      const { data } = await supabaseAdmin
        .from("project_manga")
        .select("genres")
        .eq("is_published", true);
      const all = (data || []).flatMap((r) => (Array.isArray(r.genres) ? r.genres : []));
      return parseRawGenreOptions(all);
    } catch {
      return [];
    }
  }
  return [];
}

/** Ambil daftar genre resmi yang didukung suatu source (ter-cache 15 menit). */
export async function getGenresForSource(source: SourceId): Promise<NormalizedGenreOption[]> {
  const cached = genreCache.get(source);
  if (cached && Date.now() - cached.at < GENRE_CACHE_TTL_MS) {
    return cached.items;
  }

  let items: NormalizedGenreOption[] = [];
  if (source === "project") {
    items = await fetchProjectGenres();
  } else {
    try {
      const res = await fetch(`${CONTENT_API_URL}/${encodeURIComponent(source)}/filters`, {
        next: { revalidate: 1800 },
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          data?: { genre?: unknown; genres?: unknown };
          genre?: unknown;
          genres?: unknown;
        };
        const raw = json?.data?.genre ?? json?.data?.genres ?? json?.genre ?? json?.genres;
        items = parseRawGenreOptions(raw);
      }
    } catch (err) {
      console.error(`[genreBackend] gagal ambil filters ${source}:`, err);
    }
  }

  if (items.length > 0) {
    genreCache.set(source, { at: Date.now(), items });
  } else if (cached) {
    return cached.items;
  }
  return items;
}

/** Petakan canonical slug (mis. "martial-arts") ke nilai parameter upstream source tersebut
 *  (mis. "4" untuk Luvyaa, "Martial Arts" untuk Josei/Project/Sekte, "martial-arts" untuk Kiryuu). */
export async function resolveUpstreamGenre(
  source: SourceId,
  rawSlug: string,
): Promise<NormalizedGenreOption | null> {
  const slug = toGenreSlug(rawSlug);
  if (!slug) return null;

  const list = await getGenresForSource(source);
  if (!list.length) {
    // Jika endpoint filters gagal sementara, fallback langsung pakai slug.
    return { slug, label: formatGenreTitle(slug), value: slug };
  }

  // 1. Cocok persis dengan slug kanonik
  const exact = list.find((g) => g.slug === slug);
  if (exact) return exact;

  // 2. Cocok dengan nilai value mentah (case-insensitive)
  const byVal = list.find((g) => toGenreSlug(g.value) === slug);
  if (byVal) return byVal;

  // 3. Cocok lewat kamus alias lintas bahasa/ejaan
  const candidates = GENRE_ALIASES[slug] || [];
  for (const alias of candidates) {
    const hit = list.find((g) => g.slug === alias);
    if (hit) return hit;
  }

  // 4. Cocok longgar tanpa tanda hubung (mis. "scifi" vs "sci-fi")
  const compact = slug.replace(/-/g, "");
  const loose = list.find((g) => g.slug.replace(/-/g, "") === compact);
  if (loose) return loose;

  return null;
}

function normalizeComicSlug(rawSlug: string, source: string, fallbackLink?: string): string {
  let slug = rawSlug.trim();
  if (!slug && fallbackLink) {
    const parts = fallbackLink.split("/").filter(Boolean);
    slug = parts.at(-1) || parts.at(-2) || "";
  }
  const prefix = `${source}-`;
  if (slug.startsWith(prefix)) slug = slug.slice(prefix.length);
  return slug;
}

function extractComicType(typeGenre?: string, explicitType?: string): string {
  const combined = `${explicitType || ""} ${typeGenre || ""}`.toLowerCase();
  if (combined.includes("manhwa")) return "Manhwa";
  if (combined.includes("manhua")) return "Manhua";
  if (combined.includes("manga")) return "Manga";
  if (combined.includes("doujin")) return "Doujin";
  return "";
}

function formatChapterLabel(ch?: string | number | null): string {
  if (ch === null || ch === undefined) return "";
  const str = String(ch).trim();
  if (!str) return "";
  if (/^ch\.?\s*/i.test(str)) return str;
  const match = str.match(/chapter\s*([\d.]+)/i);
  if (match) return `Ch. ${match[1]}`;
  if (/^\d+(\.\d+)?$/.test(str)) return `Ch. ${str}`;
  return str.replace(/Chapter/i, "Ch.");
}

async function fetchProjectGenreComics(
  genreOption: NormalizedGenreOption,
  page: number,
  hideAdult: boolean,
): Promise<GenreListingResult> {
  const limit = 24;
  const sourceCfg = getSourceConfig("project");
  const upstreamParams = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    genre: genreOption.value,
  });

  const url = projectApiUrl(`/projects?${upstreamParams.toString()}`);
  if (url) {
    try {
      const res = await fetch(url, { next: { revalidate: 120 }, signal: AbortSignal.timeout(10_000) });
      if (res.ok) {
        const json = (await res.json()) as {
          data?: Array<{
            slug?: string;
            title?: string;
            cover_url?: string;
            image?: string;
            type?: string;
            genres?: string[];
            latest_chapter?: string | number | null;
            status?: string;
            is_adult?: boolean;
          }>;
          hasMore?: boolean;
        };
        const rawItems = Array.isArray(json.data) ? json.data : [];
        const filtered = hideAdult
          ? rawItems.filter((item) => !isAdultProject({ is_adult: item.is_adult }))
          : rawItems;

        const results: NormalizedGenreComic[] = filtered
          .filter((item) => item.slug && item.title)
          .map((item) => {
            const slug = String(item.slug);
            const type = extractComicType((item.genres || []).join(" "), item.type);
            return {
              slug,
              title: String(item.title),
              image: String(item.cover_url || item.image || ""),
              source: "project" as SourceId,
              href: `/komik/project/${slug}`,
              type,
              typeGenre: [item.type, ...(item.genres || [])].filter(Boolean).join(", "),
              chapterLast: formatChapterLabel(item.latest_chapter),
              info: item.status || "",
              isAdult: item.is_adult === true,
            };
          });

        return {
          success: true,
          source: "project" as SourceId,
          sourceLabel: sourceCfg?.label || "Project",
          genre: {
            slug: genreOption.slug,
            label: genreOption.label,
            upstreamValue: genreOption.value,
          },
          page,
          hasMore: Boolean(json.hasMore),
          results,
        };
      }
    } catch (err) {
      console.error("[genreBackend] project fetch error:", err);
    }
  }

  return {
    success: true,
    source: "project" as SourceId,
    sourceLabel: sourceCfg?.label || "Project",
    genre: {
      slug: genreOption.slug,
      label: genreOption.label,
      upstreamValue: genreOption.value,
    },
    page,
    hasMore: false,
    results: [],
  };
}

/** Ambil daftar komik berdasarkan (source, genreSlug, page) secara seragam untuk semua source. */
export async function fetchComicsByGenre({
  source,
  slug,
  page = 1,
  hideAdult = false,
}: {
  source: SourceId;
  slug: string;
  page?: number;
  hideAdult?: boolean;
}): Promise<GenreListingResult> {
  const safePage = Math.max(1, Math.min(200, Math.floor(page) || 1));
  const cleanSlug = toGenreSlug(slug);
  const sourceCfg = getSourceConfig(source);
  const sourceLabel = sourceCfg?.label || source;

  const resolved = await resolveUpstreamGenre(source, cleanSlug);
  if (!resolved) {
    return {
      success: true,
      source,
      sourceLabel,
      genre: {
        slug: cleanSlug,
        label: formatGenreTitle(cleanSlug),
        upstreamValue: null,
      },
      page: safePage,
      hasMore: false,
      results: [],
      notSupportedInSource: true,
    };
  }

  if (source === "project") {
    return fetchProjectGenreComics(resolved, safePage, hideAdult);
  }

  try {
    const params = new URLSearchParams({
      genre: resolved.value,
      page: String(safePage),
    });
    const url = `${CONTENT_API_URL}/${encodeURIComponent(source)}/pustaka-filter?${params.toString()}`;
    const res = await fetch(url, {
      next: { revalidate: 300 },
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
    });

    type UpstreamItem = {
      slug?: string;
      title?: string;
      image?: string;
      link?: string;
      detail_link?: string;
      type?: string;
      type_genre?: string;
      typeGenre?: string;
      chapter_terbaru?: string;
      chapterLast?: string;
      info?: string;
      status?: string;
      is_adult?: boolean;
    };

    type UpstreamPayload = {
      data?: UpstreamItem[];
      results?: UpstreamItem[];
      hasMore?: boolean;
      meta?: {
        hasNextPage?: boolean;
        currentPage?: number;
        totalPages?: number;
      };
    };

    let rawItems: UpstreamItem[] = [];
    let explicitHasMore: boolean | undefined;

    if (res.ok) {
      const json = (await res.json()) as UpstreamPayload;
      rawItems = Array.isArray(json.data)
        ? json.data
        : Array.isArray(json.results)
          ? json.results
          : [];
      if (typeof json.hasMore === "boolean") {
        explicitHasMore = json.hasMore;
      } else if (typeof json.meta?.hasNextPage === "boolean") {
        explicitHasMore = json.meta.hasNextPage;
      } else if (
        typeof json.meta?.currentPage === "number" &&
        typeof json.meta?.totalPages === "number"
      ) {
        explicitHasMore = json.meta.currentPage < json.meta.totalPages;
      }
    }

    // Fallback khusus Komiku: jika pustaka-filter kosong/gagal, coba endpoint lama /genre/:slug.
    if (source === "komiku" && rawItems.length === 0) {
      const fbRes = await fetch(
        `${CONTENT_API_URL}/genre/${encodeURIComponent(resolved.slug)}?page=${safePage}`,
        {
          next: { revalidate: 300 },
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(10_000),
        },
      ).catch(() => null);
      if (fbRes?.ok) {
        const fbJson = (await fbRes.json()) as UpstreamPayload;
        rawItems = Array.isArray(fbJson.results)
          ? fbJson.results
          : Array.isArray(fbJson.data)
            ? fbJson.data
            : [];
        explicitHasMore = rawItems.length > 0;
      }
    }

    const results: NormalizedGenreComic[] = rawItems
      .map((item): NormalizedGenreComic | null => {
        const itemSlug = normalizeComicSlug(
          String(item.slug || ""),
          source,
          item.detail_link || item.link,
        );
        const title = String(item.title || "").trim();
        if (!itemSlug || !title) return null;

        const typeGenre = String(item.type_genre || item.typeGenre || item.type || "").trim();
        const type = extractComicType(typeGenre, item.type);
        return {
          slug: itemSlug,
          title,
          image: String(item.image || ""),
          source,
          href: `/komik/${source}/${itemSlug}`,
          type,
          typeGenre,
          chapterLast: formatChapterLabel(item.chapter_terbaru || item.chapterLast),
          info: String(item.info || item.status || "").trim(),
          isAdult: item.is_adult === true || isAdultGroupSource(source),
        };
      })
      .filter((x): x is NormalizedGenreComic => Boolean(x));

    const hasMore =
      explicitHasMore !== undefined ? explicitHasMore : results.length >= 10;

    return {
      success: true,
      source,
      sourceLabel,
      genre: {
        slug: resolved.slug,
        label: resolved.label,
        upstreamValue: resolved.value,
      },
      page: safePage,
      hasMore,
      results,
    };
  } catch (err) {
    console.error(`[genreBackend] gagal fetch ${source}/${cleanSlug}:`, err);
    return {
      success: false,
      source,
      sourceLabel,
      genre: {
        slug: resolved.slug,
        label: resolved.label,
        upstreamValue: resolved.value,
      },
      page: safePage,
      hasMore: false,
      results: [],
    };
  }
}
