export type DownloadChapter = {
  images: string[];
  chapterSlug?: string;
  currentChapter?: string;
};

export type PdfPageSlice = {
  dataUrl: string;
  width: number;
  height: number;
};

export const MAX_CHAPTER_IMAGES_STANDARD = 250;
const FETCH_CONCURRENCY = 4;
const IMAGE_MAX_RETRIES = 3;
const PDF_MAX_WIDTH = 1000;
const PDF_MAX_SLICE_HEIGHT = 2800;

export function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && (error.name === "AbortError" || error.message === "Download dibatalkan."))
  );
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException("Download dibatalkan.", "AbortError");
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Download dibatalkan.", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("Download dibatalkan.", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function getOptionalAuthHeaders(): Promise<HeadersInit | undefined> {
  try {
    const { getSession } = await import("@/lib/auth/getSession");
    const session = await getSession();
    const token = session.data.session?.access_token;
    return token ? { authorization: `Bearer ${token}` } : undefined;
  } catch {
    return undefined;
  }
}

export function sanitizeFileName(raw: string, fallback = "Ryukomik"): string {
  const cleaned = raw
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.+$/, "")
    .slice(0, 96);
  return cleaned || fallback;
}

export function formatChapterFileTitle(
  slug?: string,
  currentChapter?: string,
  fallbackLabel?: string,
): string {
  if (currentChapter) {
    const fullMatch = currentChapter.match(/^Baca\s+(.+?)\s+Chapter\s+([\d.]+)/i);
    if (fullMatch) {
      const title = fullMatch[1].trim();
      const ch = fullMatch[2].split(".")[0].padStart(2, "0");
      return sanitizeFileName(`${title} - Ch. ${ch}`);
    }

    const shortMatch = currentChapter.match(/^Chapter\s+([\d.]+)/i);
    if (shortMatch) {
      const titleFromSlug = slug
        ? slug
            .split("/")[0]
            .replace(/-chapter-[\d.]+$/i, "")
            .split("-")
            .filter(Boolean)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(" ")
        : "Komik";
      const ch = shortMatch[1].split(".")[0].padStart(2, "0");
      return sanitizeFileName(`${titleFromSlug} - Ch. ${ch}`);
    }
  }

  if (slug) {
    const parts = slug.split("/").filter(Boolean);
    const basePart = parts.length > 1 ? parts[0] : (parts[0] ?? "").replace(/-?chapter[-/]?[\d.]+.*$/i, "");
    const title = basePart
      .split("-")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    const chMatch = slug.match(/chapter[-/]?([\d.]+)/i);
    const ch = chMatch ? chMatch[1].split(".")[0].padStart(2, "0") : "";
    if (title && ch) return sanitizeFileName(`${title} - Ch. ${ch}`);
    if (title) return sanitizeFileName(title);
  }

  return sanitizeFileName(fallbackLabel || "Chapter");
}

function normalizeImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  // Perbaiki URL proxy backend lokal jika pernah ter-cache dengan host loopback.
  if (/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(trimmed)) {
    return trimmed.replace(/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i, "https://api.ryukomik.com");
  }
  return trimmed;
}

export async function fetchDownloadChapter(
  source: string,
  slug: string,
  signal?: AbortSignal,
): Promise<DownloadChapter> {
  throwIfAborted(signal);
  const cleanSource = source.toLowerCase();
  let url: string;

  if (cleanSource === "project") {
    const parts = slug.split("/").filter(Boolean);
    const chapter = parts.pop();
    const mangaSlug = parts.join("/");
    if (!mangaSlug || !chapter) throw new Error("Slug chapter Project tidak valid");
    url = `/api/project/chapter/${encodeURIComponent(mangaSlug)}/${encodeURIComponent(chapter)}`;
  } else {
    url = `https://api.ryukomik.com/${encodeURIComponent(cleanSource)}/chapter/${slug}`;
  }

  const headers = cleanSource === "project" ? await getOptionalAuthHeaders() : undefined;

  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    throwIfAborted(signal);
    try {
      const response = await fetch(url, { cache: "no-store", headers, signal });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.success === false) {
        const message = data?.error || `Gagal mengambil chapter (${response.status})`;
        if (response.status >= 500 && attempt === 0) {
          lastError = new Error(message);
          await sleep(600, signal);
          continue;
        }
        throw new Error(message);
      }
      if (data?.locked) {
        throw new Error("Chapter ini khusus Premium aktif selama masa lock.");
      }

      const images = Array.isArray(data?.images)
        ? data.images
            .filter((item: unknown): item is string => typeof item === "string" && item.trim().length > 0)
            .map(normalizeImageUrl)
            .filter(Boolean)
        : [];

      return {
        images,
        chapterSlug: data?.chapterSlug || slug,
        currentChapter: data?.currentChapter,
      };
    } catch (error) {
      if (isAbortError(error)) throw error;
      lastError = error instanceof Error ? error : new Error("Gagal mengambil data chapter");
      if (attempt === 0) await sleep(600, signal);
    }
  }

  throw lastError || new Error("Gagal mengambil data chapter.");
}

function buildDownloadImageCandidates(url: string, source?: string): string[] {
  const clean = normalizeImageUrl(url);
  const candidates = [`/api/image?url=${encodeURIComponent(clean)}`];

  // Fallback proxy backend untuk host Kiryuu yang kadang kena Cloudflare dari VPS.
  if (source?.toLowerCase() === "kiryuu") {
    try {
      const host = new URL(clean).hostname.toLowerCase();
      if (
        host === "kiryuu.to" ||
        host.endsWith(".kiryuu.to") ||
        host === "kiryuu.org" ||
        host.endsWith(".kiryuu.org") ||
        host === "yuucdn.com" ||
        host.endsWith(".yuucdn.com")
      ) {
        const backendProxy = `https://api.ryukomik.com/kiryuu/image?url=${encodeURIComponent(clean)}`;
        candidates.push(`/api/image?url=${encodeURIComponent(backendProxy)}`);
      }
    } catch {
      // ignore invalid URL
    }
  }

  return candidates;
}

export async function fetchDownloadImage(
  url: string,
  page: number,
  options?: {
    source?: string;
    headers?: HeadersInit;
    signal?: AbortSignal;
  },
): Promise<Blob> {
  const headers = options?.headers ?? (await getOptionalAuthHeaders());
  const candidates = buildDownloadImageCandidates(url, options?.source);
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < IMAGE_MAX_RETRIES; attempt++) {
    throwIfAborted(options?.signal);
    for (const candidateUrl of candidates) {
      try {
        const response = await fetch(candidateUrl, {
          headers,
          signal: options?.signal,
        });
        if (!response.ok) {
          lastError = new Error(`Gambar halaman ${page} gagal dimuat (${response.status})`);
          // Jangan retry 401/403 (akses/host ditolak) kecuali ada kandidat cadangan.
          if (response.status === 401 || response.status === 403) continue;
          continue;
        }
        const blob = await response.blob();
        if (!blob.type.startsWith("image/") || blob.size < 256) {
          lastError = new Error(`Data gambar halaman ${page} tidak valid`);
          continue;
        }
        return blob;
      } catch (error) {
        if (isAbortError(error)) throw error;
        lastError = error instanceof Error ? error : new Error(`Gambar halaman ${page} gagal dimuat`);
      }
    }

    if (attempt < IMAGE_MAX_RETRIES - 1) {
      await sleep(450 * (attempt + 1), options?.signal);
    }
  }

  throw lastError || new Error(`Gambar halaman ${page} gagal dimuat`);
}

export type DownloadedPage = {
  index: number;
  blob: Blob;
};

/**
 * Mengunduh seluruh halaman chapter secara paralel (maks. 4 bersamaan)
 * dengan retry otomatis. Jika 1-2 panel upstream benar-benar mati tapi >= 85%
 * halaman berhasil, panel rusak dilewati agar download tidak gagal total.
 */
export async function fetchAllChapterImages(
  images: string[],
  options?: {
    source?: string;
    signal?: AbortSignal;
    onProgress?: (completed: number, total: number) => void;
  },
): Promise<{ pages: DownloadedPage[]; failedPages: number[] }> {
  const total = images.length;
  const authHeaders = await getOptionalAuthHeaders();
  const results: Array<Blob | null> = new Array(total).fill(null);
  const failedPages: number[] = [];
  let cursor = 0;
  let completed = 0;

  const workers = Array.from({ length: Math.min(FETCH_CONCURRENCY, total) }, async () => {
    while (true) {
      throwIfAborted(options?.signal);
      const currentIndex = cursor++;
      if (currentIndex >= total) break;

      try {
        results[currentIndex] = await fetchDownloadImage(images[currentIndex], currentIndex + 1, {
          source: options?.source,
          headers: authHeaders,
          signal: options?.signal,
        });
      } catch (error) {
        if (isAbortError(error)) throw error;
        failedPages.push(currentIndex + 1);
      } finally {
        completed++;
        options?.onProgress?.(completed, total);
      }
    }
  });

  await Promise.all(workers);

  const pages: DownloadedPage[] = [];
  for (let i = 0; i < total; i++) {
    const blob = results[i];
    if (blob) pages.push({ index: i, blob });
  }

  if (pages.length === 0) {
    throw new Error("Semua gambar chapter gagal dimuat. Coba lagi beberapa saat.");
  }

  // Jika lebih dari 20% halaman gagal (dan gagal > 2 halaman), anggap gagal supaya
  // pengguna tidak menerima file yang bolong parah dan kuota tidak terpotong sia-sia.
  if (failedPages.length > 2 && pages.length / total < 0.8) {
    throw new Error(
      `${failedPages.length} dari ${total} halaman gagal dimuat. Coba lagi nanti.`,
    );
  }

  return { pages, failedPages };
}

export function imageExtension(blob: Blob): string {
  if (blob.type.includes("png")) return "png";
  if (blob.type.includes("webp")) return "webp";
  if (blob.type.includes("gif")) return "gif";
  if (blob.type.includes("avif")) return "avif";
  return "jpg";
}

/**
 * Mengonversi satu gambar menjadi satu atau beberapa slice JPEG yang aman
 * untuk PDF & RAM browser mobile (panel webtoon panjang > 2800px dipecah rapi
 * agar tidak melebihi batas tinggi canvas Safari/Chrome Android).
 */
export function blobToPdfPages(blob: Blob): Promise<PdfPageSlice[]> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const image = new Image();
    const timer = window.setTimeout(() => finish(new Error("Gambar timeout saat diproses")), 25_000);

    const finish = (error?: Error, value?: PdfPageSlice[]) => {
      window.clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      if (error) reject(error);
      else if (value) resolve(value);
    };

    image.onload = () => {
      try {
        const naturalWidth = Math.max(1, image.naturalWidth);
        const naturalHeight = Math.max(1, image.naturalHeight);
        const ratio = Math.min(1, PDF_MAX_WIDTH / naturalWidth);
        const targetWidth = Math.max(1, Math.round(naturalWidth * ratio));
        const totalTargetHeight = Math.max(1, Math.round(naturalHeight * ratio));

        const slices: PdfPageSlice[] = [];
        const sliceCount = Math.max(1, Math.ceil(totalTargetHeight / PDF_MAX_SLICE_HEIGHT));

        for (let s = 0; s < sliceCount; s++) {
          const destYStart = s * PDF_MAX_SLICE_HEIGHT;
          const destHeight = Math.min(PDF_MAX_SLICE_HEIGHT, totalTargetHeight - destYStart);
          const srcYStart = (destYStart / totalTargetHeight) * naturalHeight;
          const srcHeight = (destHeight / totalTargetHeight) * naturalHeight;

          const canvas = document.createElement("canvas");
          canvas.width = targetWidth;
          canvas.height = destHeight;
          const context = canvas.getContext("2d");
          if (!context) {
            finish(new Error("Browser gagal memproses gambar"));
            return;
          }
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, targetWidth, destHeight);
          context.drawImage(
            image,
            0,
            srcYStart,
            naturalWidth,
            srcHeight,
            0,
            0,
            targetWidth,
            destHeight,
          );
          const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
          // Bebaskan buffer canvas segera agar browser mobile tidak kehabisan RAM.
          canvas.width = 0;
          canvas.height = 0;
          slices.push({ dataUrl, width: targetWidth, height: destHeight });
        }

        finish(undefined, slices);
      } catch (err) {
        finish(err instanceof Error ? err : new Error("Gagal mengonversi gambar ke PDF"));
      }
    };
    image.onerror = () => finish(new Error("Format gambar tidak dapat dibaca"));
    image.src = objectUrl;
  });
}

/** Backwards-compatible wrapper untuk satu halaman PDF. */
export async function blobToPdfImage(blob: Blob): Promise<PdfPageSlice> {
  const pages = await blobToPdfPages(blob);
  return pages[0];
}

export async function buildChapterPdf(
  pages: DownloadedPage[],
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  let pdf: import("jspdf").jsPDF | null = null;

  for (let i = 0; i < pages.length; i++) {
    throwIfAborted(signal);
    const slices = await blobToPdfPages(pages[i].blob);
    for (let s = 0; s < slices.length; s++) {
      const slice = slices[s];
      const orientation = slice.width > slice.height ? "l" : "p";
      if (!pdf) {
        pdf = new jsPDF({
          orientation,
          unit: "px",
          format: [slice.width, slice.height],
          compress: true,
        });
      } else {
        pdf.addPage([slice.width, slice.height], orientation);
      }

      pdf.addImage(slice.dataUrl, "JPEG", 0, 0, slice.width, slice.height, undefined, "FAST");

      // Watermark halus di slice terakhir tiap gambar agar tidak mengganggu panel.
      if (s === slices.length - 1) {
        const GState = pdf.GState as unknown as new (options: {
          opacity: number;
        }) => Parameters<typeof pdf.setGState>[0];
        pdf.saveGraphicsState();
        pdf.setGState(new GState({ opacity: 0.45 }));
        pdf.setFillColor(0, 0, 0);
        pdf.rect(slice.width / 2 - 54, slice.height - 22, 108, 16, "F");
        pdf.setGState(new GState({ opacity: 0.85 }));
        pdf.setFontSize(11);
        pdf.setTextColor(255, 255, 255);
        pdf.text("Ryukomik.com", slice.width / 2, slice.height - 11, { align: "center" });
        pdf.restoreGraphicsState();
      }
    }
    onProgress?.(i + 1, pages.length);
  }

  if (!pdf) throw new Error("PDF gagal dibuat");
  return pdf.output("blob");
}

export async function buildChapterZip(
  chapterTitle: string,
  pages: DownloadedPage[],
): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const folder = zip.folder(chapterTitle);

  for (const page of pages) {
    const fileName = `${String(page.index + 1).padStart(3, "0")}.${imageExtension(page.blob)}`;
    folder?.file(fileName, page.blob);
  }

  // Gambar sudah terkompresi (JPG/WebP/PNG), gunakan STORE agar instan & hemat RAM.
  return zip.generateAsync({ type: "blob", compression: "STORE" });
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
