// Helper murni untuk studio: token, fetch sabar-429, cache bust, format ukuran.
// Tidak ada state React di sini supaya bisa dipakai hook maupun komponen.

import { getSession } from "@/lib/auth/getSession";

export async function getAccessToken(): Promise<string> {
  return (await getSession()).data.session?.access_token || "";
}

/**
 * Fetch yang sabar terhadap 429 (batas permintaan).
 *
 * Upload chapter manga bisa ratusan gambar; kalau server membalas 429 kita
 * menunggu sesuai Retry-After lalu mencoba lagi, supaya antrean tidak putus
 * dan pengguna tidak perlu menekan "Ulangi" manual.
 */
export async function fetchRetry429(
  url: string,
  init: RequestInit,
  onWait?: (seconds: number) => void,
  tries = 10,
): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(url, init);
    if (response.status !== 429 || attempt >= tries) return response;
    const retryAfter = Number(response.headers.get("Retry-After") || 0);
    const waitSeconds = Math.min(60, Math.max(2, retryAfter || (attempt + 1) * 3));
    onWait?.(waitSeconds);
    await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
  }
}

/**
 * Cache-bust untuk gambar pratinjau/editor.
 *
 * Objek R2 disajikan dengan Cache-Control immutable 1 tahun. Kalau sebuah key
 * pernah dipakai chapter lain (mis. setelah hapus+upload ulang), browser/CDN
 * bisa menahan byte lama. Menambah query unik memaksa ambil ulang dari origin.
 */
export function withBust(url: string, token: number): string {
  if (!token) return url;
  return `${url}${url.includes("?") ? "&" : "?"}cb=${token}`;
}

export function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
