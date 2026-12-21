/**
 * Konstanta nobar yang dipakai KLIEN maupun server.
 *
 * Sengaja tidak memakai `import "server-only"` supaya bisa diimpor komponen
 * klien. Tipe & helper khusus server ada di `src/lib/social/nobar.ts`.
 */

export const NOBAR_EMOJIS = ["🔥", "😂", "😱", "😭", "👏", "❤️"] as const;

/** Interval polling ruang nobar (ms). */
export const NOBAR_POLL_MS = 2500;

/** Batas panjang satu pesan chat nobar. */
export const NOBAR_MESSAGE_MAX = 300;

/** Kalau laporan posisi host lebih basi dari ini (detik), jangan diekstrapolasi
 *  (host mungkin berhenti melapor / jaringan putus) — bekukan di posisi terakhir
 *  supaya penonton tidak melompat-lompat. */
export const MAX_SYNC_STALE_S = 20;

export type NobarSyncReason =
  | "play"
  | "pause"
  | "seek"
  | "heartbeat"
  | "force"
  | "server"
  | "episode";

export type NobarMediaType = "anime" | "donghua";

export type NobarPlayer = {
  name?: string;
  iframe?: string;
  streamUrl?: string;
};

export type NobarEpisodeOption = {
  slug: string;
  title: string;
  num?: string;
};

export type NobarEpisodePayload = {
  mediaType: NobarMediaType;
  slug: string;
  title: string;
  seriesSlug: string | null;
  prevSlug: string | null;
  nextSlug: string | null;
  players: NobarPlayer[];
};

const DONGHUA_PREFIX = "donghua:";

/** Enkode slug episode/seri dengan prefix `donghua:` agar tidak butuh migrasi DB
 *  dan tidak pernah bertabrakan dengan slug anime pada unique index nobar_rooms. */
export function encodeNobarSlug(rawSlug: string, mediaType: NobarMediaType): string {
  const clean = rawSlug.trim();
  if (!clean) return "";
  if (mediaType === "donghua") {
    return clean.startsWith(DONGHUA_PREFIX) ? clean : `${DONGHUA_PREFIX}${clean}`;
  }
  return clean.startsWith(DONGHUA_PREFIX) ? clean.slice(DONGHUA_PREFIX.length) : clean;
}

/** Dekode slug tersimpan menjadi { mediaType, rawSlug }. */
export function parseNobarSlug(storedSlug?: string | null): {
  mediaType: NobarMediaType;
  rawSlug: string;
} {
  const value = String(storedSlug || "").trim();
  if (value.startsWith(DONGHUA_PREFIX)) {
    return { mediaType: "donghua", rawSlug: value.slice(DONGHUA_PREFIX.length) };
  }
  return { mediaType: "anime", rawSlug: value };
}

export function getNobarEpisodePageHref(storedEpisodeSlug: string): string {
  const { mediaType, rawSlug } = parseNobarSlug(storedEpisodeSlug);
  return mediaType === "donghua" ? `/donghua/episode/${rawSlug}` : `/anime/episode/${rawSlug}`;
}
