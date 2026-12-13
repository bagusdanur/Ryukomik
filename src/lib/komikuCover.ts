/**
 * Komiku berpindah-pindah host thumbnail: .to → .org → .to lagi. Kalau data
 * lama (cache/prerender) masih menunjuk host yang sudah mati, cover tampil
 * kosong ("No Image"). Semua varian disatukan ke host yang saat ini hidup,
 * dipakai sebelum data masuk ke kartu.
 */
const LIVE_KOMIKU_THUMB_HOST = "thumbnail.komiku.to";

export function fixKomikuCoverUrl<T>(value: T): T {
  if (typeof value === "string") {
    return value.replace(
      /:\/\/thumbnail\.komiku\.(?:org|id|co\.id|to)\//g,
      `://${LIVE_KOMIKU_THUMB_HOST}/`,
    ) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => fixKomikuCoverUrl(item)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = fixKomikuCoverUrl(item);
    }
    return out as T;
  }
  return value;
}
