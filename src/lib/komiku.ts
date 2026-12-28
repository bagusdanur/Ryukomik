// app/lib/komiku.js
import type { Dict } from "@/types/common";
import { CONTENT_API_URL, fetchContentJson } from "@/lib/contentApi";
import { fixKomikuCoverUrl } from "@/lib/komikuCover";

type KomikuListItem = {
  link: string;
  slug?: string;
  source?: string;
  image?: string;
  title?: string;
  type?: string;
  up?: string;
  chapter_terbaru?: string;
  waktu?: string;
  genre?: string;
};

type KomikuHomeData = {
  manga: KomikuListItem[];
  manhwa: KomikuListItem[];
  manhua: KomikuListItem[];
};

const isKomikuListItem = (value: unknown): value is KomikuListItem => {
  return typeof value === "object" && value !== null && "link" in value;
};

const toKomikuList = (value: unknown): KomikuListItem[] => {
  return Array.isArray(value) ? value.filter(isKomikuListItem) : [];
};

/**
 * Update terbaru dari Komikid (slot 1).
 *
 * Komiku sedang diblokir Cloudflare, jadi feed beranda memakai Komikid lebih
 * dulu. Bentuk data /komikid/pustaka dipetakan ke bentuk yang dipakai kartu
 * UpdateList (link, slug, chapter_terbaru, waktu).
 */
async function getTerbaruKiryuu(): Promise<KomikuListItem[]> {
  const json = await fetchContentJson<{ data?: Array<Record<string, unknown>> }>(
    `${CONTENT_API_URL}/kiryuu/pustaka?page=1`,
    { revalidate: 60, timeoutMs: 27_000 },
  );
  const rows = Array.isArray(json?.data) ? json.data : [];
  return rows
    .map((row) => {
      const slug = String(row.slug ?? "").trim();
      if (!slug) return null;
      return {
        link: `${slug}/`,
        slug,
        source: "kiryuu",
        title: typeof row.title === "string" ? row.title : undefined,
        image: typeof row.image === "string" ? row.image : undefined,
        chapter_terbaru:
          typeof row.chapter_terbaru === "string" ? row.chapter_terbaru : undefined,
        waktu: typeof row.info === "string" ? row.info : undefined,
        type: typeof row.type_genre === "string" ? row.type_genre : undefined,
      } satisfies KomikuListItem;
    })
    .filter((item) => item !== null) as KomikuListItem[];
}

async function getTerbaruKomikid(): Promise<KomikuListItem[]> {
  const json = await fetchContentJson<{ data?: Array<Record<string, unknown>> }>(
    `${CONTENT_API_URL}/komikid/pustaka?page=1`,
    { revalidate: 60, timeoutMs: 27_000 },
  );
  const rows = Array.isArray(json?.data) ? json.data : [];
  return rows
    .map((row) => {
      const slug = String(row.slug ?? "").trim();
      if (!slug) return null;
      return {
        link: `${slug}/`,
        slug,
        source: "komikid",
        title: typeof row.title === "string" ? row.title : undefined,
        image: typeof row.image === "string" ? row.image : undefined,
        chapter_terbaru:
          typeof row.chapter_terbaru === "string" ? row.chapter_terbaru : undefined,
        waktu: typeof row.info === "string" ? row.info : undefined,
        type: typeof row.type === "string" ? row.type : undefined,
      } satisfies KomikuListItem;
    })
    .filter((item) => item !== null) as KomikuListItem[];
}

export async function getTerbaru(): Promise<KomikuListItem[]> {
  // Slot 1 (Kiryuu) jadi sumber utama feed beranda.
  try {
    const kiryuu = await getTerbaruKiryuu();
    if (kiryuu.length) return kiryuu;
  } catch (error) {
    console.error("getTerbaru kiryuu error:", error);
  }

  try {
    const komikid = await getTerbaruKomikid();
    if (komikid.length) return komikid;
  } catch (error) {
    console.error("getTerbaru komikid error:", error);
  }

  try {
    const json = await fetchContentJson<unknown>(
      `${CONTENT_API_URL}/komiku/terbaru`,
      { revalidate: 60, timeoutMs: 27_000 },
    );

    if (Array.isArray(json)) {
      const items = fixKomikuCoverUrl(toKomikuList(json));
      if (items.length) return items;
    }
    const data = json as Dict;
    if (Array.isArray(data.data)) {
      const items = fixKomikuCoverUrl(toKomikuList(data.data));
      if (items.length) return items;
    }
    const found = Object.values(data).find((v) => Array.isArray(v));
    const items = fixKomikuCoverUrl(toKomikuList(found));
    if (!items.length) throw new Error("Content API returned an empty latest update list");
    return items;
  } catch (e) {
    console.error("getTerbaru error:", e);
    return [];
  }
}

async function fetchFilteredType(
  source: "kiryuu" | "komikid",
  tipe: "manga" | "manhwa" | "manhua",
): Promise<KomikuListItem[]> {
  const json = await fetchContentJson<{ data?: Array<Record<string, unknown>> }>(
    `${CONTENT_API_URL}/${source}/pustaka-filter?tipe=${tipe}&page=1`,
    { revalidate: 300, timeoutMs: 20_000 },
  );
  const rows = Array.isArray(json?.data) ? json.data : [];
  const label = tipe === "manhwa" ? "Manhwa" : tipe === "manhua" ? "Manhua" : "Manga";
  return rows
    .map((row) => {
      const slug = String(row.slug ?? "").trim();
      if (!slug) return null;
      return {
        link: `/manga/${slug}/`,
        slug,
        source,
        title: typeof row.title === "string" ? row.title : undefined,
        image: typeof row.image === "string" ? row.image : undefined,
        type: label,
        chapter_terbaru:
          typeof row.chapter_terbaru === "string" && row.chapter_terbaru.trim()
            ? row.chapter_terbaru
            : undefined,
        genre:
          typeof row.info === "string" && row.info.trim()
            ? row.info
            : label,
      } satisfies KomikuListItem;
    })
    .filter((item) => item !== null) as KomikuListItem[];
}

async function getHomeFromSource(source: "kiryuu" | "komikid"): Promise<KomikuHomeData> {
  const [manga, manhwa, manhua] = await Promise.all([
    fetchFilteredType(source, "manga").catch(() => []),
    fetchFilteredType(source, "manhwa").catch(() => []),
    fetchFilteredType(source, "manhua").catch(() => []),
  ]);
  return { manga, manhwa, manhua };
}

export async function getHomeKomiku(): Promise<KomikuHomeData> {
  // Utama: Kiryuu (Slot 1) — cepat, lengkap, dan detail/chapter sehat.
  try {
    const kiryuu = await getHomeFromSource("kiryuu");
    if (kiryuu.manga.length || kiryuu.manhwa.length || kiryuu.manhua.length) {
      return kiryuu;
    }
  } catch (e) {
    console.error("getHomeKomiku kiryuu error:", e);
  }

  // Cadangan 1: Komikid (Slot 5).
  try {
    const komikid = await getHomeFromSource("komikid");
    if (komikid.manga.length || komikid.manhwa.length || komikid.manhua.length) {
      return komikid;
    }
  } catch (e) {
    console.error("getHomeKomiku komikid error:", e);
  }

  // Cadangan terakhir: Komiku (bila suatu saat upstream kembali normal).
  try {
    const json = await fetchContentJson<unknown>(
      `${CONTENT_API_URL}/komiku/home`,
      { revalidate: 300, timeoutMs: 20_000 },
    );

    const d = ((json as Dict).data || {}) as Dict;

    const result = {
      manga: fixKomikuCoverUrl(toKomikuList(d.populer_manga)).map((i) => ({ ...i, source: "komiku" })),
      manhwa: fixKomikuCoverUrl(toKomikuList(d.populer_manhwa)).map((i) => ({ ...i, source: "komiku" })),
      manhua: fixKomikuCoverUrl(toKomikuList(d.populer_manhua)).map((i) => ({ ...i, source: "komiku" })),
    };
    if (!result.manga.length && !result.manhwa.length && !result.manhua.length) {
      throw new Error("Content API returned empty popular lists");
    }
    return result;
  } catch (e) {
    console.error("getHomeKomiku error:", e);
    return { manga: [], manhwa: [], manhua: [] };
  }
}
