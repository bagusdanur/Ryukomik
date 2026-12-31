import { isAdultSource, ADULT_SOURCE_IDS } from "@/config/sources";
import { parseProxyImageUrl, resolveProxyImageUrl } from "./imageProxyPolicy";
import { PRIMARY_STORAGE_HOST, isStorageHost } from "./storageHosts";

const PUBLIC_PROXY_IMAGE_SOURCES = ADULT_SOURCE_IDS;
const PUBLIC_PROXY_IMAGE_HOSTS = new Set(["desu.photos"]);
const DOUJINDESU_IMAGE_WORKER = "/api/image-proxy";
const DOUJINDESU_BACKEND_HOST = "api.ryukomik.com";
const DOUJINDESU_BACKEND_IMAGE_PATH = "/doujindesu/image";
// Proxy gambar backend untuk Kiryuu: dipakai sebagai kandidat CADANGAN saat
// direct ke v7.kiryuu.to gagal (403 di browser/WebView tertentu).
const KIRYUU_BACKEND_IMAGE_PATH = "/kiryuu/image";

function isDoujindesuBackendImageUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === DOUJINDESU_BACKEND_HOST &&
      parsed.pathname.replace(/\/$/, "") === DOUJINDESU_BACKEND_IMAGE_PATH &&
      Boolean(parsed.searchParams.get("url"))
    );
  } catch {
    return false;
  }
}

export function getOriginalImageUrl(url?: string): string {
  if (!url) return "";

  try {
    let cleanUrl = url;
    if (cleanUrl.includes(".wp.com/")) {
      cleanUrl = cleanUrl.replace(/^https?:\/\/[a-z0-9]+\.wp\.com\//i, "https://");
    }

    const base = typeof window !== "undefined" ? window.location.origin : "http://localhost";
    const parsed = new URL(cleanUrl, base);

    // Proxy backend Doujindesu sudah mengirim Referer yang benar ke CDN.
    // Jangan bongkar query `url`-nya menjadi URL CDN mentah.
    if (isDoujindesuBackendImageUrl(parsed.href)) return parsed.href;

    const isFrontendProxy =
      parsed.origin === "https://proxy.ryukomik.com" ||
      parsed.origin === "https://cdn.ryukomik.com" ||
      parsed.pathname === "/api/image-proxy" ||
      parsed.pathname === "/api/image" ||
      parsed.pathname === "/image";

    let shouldExtract = isFrontendProxy;

    if (!shouldExtract && parsed.origin === "https://api.ryukomik.com") {
      const pathParts = parsed.pathname.split("/").filter(Boolean);
      const urlSource = pathParts[0];
      if (urlSource && isAdultSource(urlSource)) {
        shouldExtract = true;
      }
    }

    if (shouldExtract) {
      const nestedUrl = parsed.searchParams.get("url");
      if (nestedUrl) {
        return getOriginalImageUrl(nestedUrl);
      }
    }
    return resolveProxyImageUrl(cleanUrl)?.href || cleanUrl;
  } catch {
    return url;
  }
}

export function toDoujindesuWorkerImageUrl(url?: string) {
  if (!url) return "";
  if (!parseProxyImageUrl(url)) return url;
  return `${DOUJINDESU_IMAGE_WORKER}?url=${encodeURIComponent(url)}`;
}

export function shouldUsePublicChapterProxy(source: string, url?: string) {
  if (!url) return false;
  if (!parseProxyImageUrl(url)) return false;
  if (PUBLIC_PROXY_IMAGE_SOURCES.has(source)) return true;

  try {
    const { hostname } = new URL(url);
    return PUBLIC_PROXY_IMAGE_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

export function getChapterImageCandidates(source: string, url?: string) {
  const originalUrl = getOriginalImageUrl(url);
  if (!originalUrl) return [];

  // Hindari double proxy: URL ini harus diminta langsung dari backend.
  if (source === "doujindesu" && isDoujindesuBackendImageUrl(originalUrl)) {
    return [originalUrl];
  }

  // Image project di storage.komano.my.id dijaga Worker, tapi cookie akses
  // di-set untuk origin Ryukomik (domain .ryukomik.com) sehingga browser
  // tidak mengirimkannya ke host komano. Lewatkan /api/image agar cookie
  // first-party dipakai; proxy akan meneruskan cookie signed ke Worker.
  if (source === "project") {
    try {
      const parsed = new URL(originalUrl);
      if (isStorageHost(parsed.hostname) && parsed.hostname !== PRIMARY_STORAGE_HOST && parsed.pathname.startsWith("/chapters/")) {
        const proxied = `/api/image?url=${encodeURIComponent(originalUrl)}`;
        return [proxied, originalUrl];
      }
    } catch {
      // jatuh ke perilaku default di bawah
    }
  }

  if (!shouldUsePublicChapterProxy(source, originalUrl)) return [originalUrl];

  return [
    toDoujindesuWorkerImageUrl(originalUrl),
    originalUrl,
  ];
}

export function getProxiedThumbnailUrl(url?: string, source?: string): string {
  if (!url) return "";
  const originalUrl = getOriginalImageUrl(url);

  if (source === "doujindesu" && isDoujindesuBackendImageUrl(originalUrl)) {
    return originalUrl;
  }

  // Jika URL relatif (tidak dimulai http), skip — biar gak error di image proxy
  if (!originalUrl.startsWith("http")) return "";

  let shouldProxy = source ? isAdultSource(source) : false;

  if (!shouldProxy) {
    try {
      const parsed = new URL(originalUrl);
      if (
        parsed.hostname.includes("desu.") ||
        parsed.hostname.includes("doujindesu") ||
        parsed.hostname.includes("sektedoujin") ||
        PUBLIC_PROXY_IMAGE_HOSTS.has(parsed.hostname)
      ) {
        shouldProxy = true;
      }
    } catch {}
  }

  if (shouldProxy) {
    return toDoujindesuWorkerImageUrl(originalUrl);
  }

  // Kiryuu: direct ke v7.kiryuu.to bisa 403 (Cloudflare) di sebagian browser.
  // Sediakan proxy backend sebagai kandidat fallback; SeriesCard menaruhnya
  // setelah direct supaya egress VPS hanya terpakai saat direct gagal.
  if (source === "kiryuu") {
    try {
      const parsed = new URL(originalUrl);
      const host = parsed.hostname.toLowerCase();
      if (host === "kiryuu.to" || host.endsWith(".kiryuu.to") || host === "kiryuu.org" || host.endsWith(".kiryuu.org")) {
        return `${DOUJINDESU_BACKEND_HOST ? "https://" : ""}${DOUJINDESU_BACKEND_HOST}${KIRYUU_BACKEND_IMAGE_PATH}?url=${encodeURIComponent(originalUrl)}`;
      }
    } catch {}
  }

  return originalUrl;
}

