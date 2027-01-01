/**
 * Label chapter yang ringkas untuk daftar chapter.
 *
 * Sebagian sumber (mis. sekte/doujindesu) mengirim title "Judul Seri Chapter 12".
 * Di layar HP teks itu terpotong ellipsis sehingga nomor chapter tidak kelihatan.
 * Kalau chapter-nya membawa kata "Chapter/Ch./Bab/Episode" dan diawali judul seri,
 * tampilkan "Chapter N" saja. Judul lain dibiarkan utuh.
 */
export function shortChapterTitle(
  title?: string | null,
  slug?: string | null,
  source?: string,
): string {
  const raw = String(title ?? "").trim();
  const slugNum = String(slug ?? "").match(/(\d+(?:\.\d+)?)(?!.*\d)/)?.[1];
  const match = raw.match(/\b(?:chapter|ch\.?|bab|episode|ep\.?)\s*[.:#-]?\s*(\d+(?:\.\d+)?)/i);
  const num = match?.[1] ?? slugNum;

  if (!raw) return num ? `Chapter ${num}` : "";

  // "Judul Seri Chapter 12" → "Chapter 12".
  if (match && !/^(?:chapter|ch\.?|bab|episode|ep\.?)\b/i.test(raw)) {
    return `Chapter ${match[1]}`;
  }

  // Project kadang menyimpan judul seri sebagai title chapter → pakai nomor dari slug.
  if (source === "project" && !/^(?:chapter|ch\.?|bab)\b/i.test(raw) && num) {
    return `Chapter ${num}`;
  }

  return raw;
}
