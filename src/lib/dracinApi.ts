// Sumber Drama AI yang didukung backend:
//   pinedrama -> /dracin/pinedrama/*  (Source 1 — default)
//   default   -> /dracin/*            (Source 2 — Huangguo)
//   guo       -> /dracin/guo/*        (Source 3 — Guo Watch)
//   huang     -> /dracin/huang/*      (Source 4 — 18+)
// Sumber dipilih lewat query `?source=...` di halaman /dracin/*.

import { ADULT_ENABLED } from "@/config/siteMode";

export type DracinSource = "pinedrama" | "default" | "guo" | "huang";

export type DracinSourceTab = {
  key: DracinSource;
  num: 1 | 2 | 3 | 4;
  label: string;
  hint: string;
  adult?: boolean;
};

export const DEFAULT_DRACIN_SOURCE: DracinSource = "pinedrama";

export const ALL_DRACIN_TABS: DracinSourceTab[] = [
  { key: "pinedrama", num: 1, label: "Source 1", hint: "PineDrama" },
  { key: "default", num: 2, label: "Source 2", hint: "Huangguo" },
  { key: "guo", num: 3, label: "Source 3", hint: "Guo Watch" },
  { key: "huang", num: 4, label: "Source 4", hint: "Dewasa", adult: true },
];

// Situs SFW tidak boleh menampilkan/menerima source 18+ sama sekali.
export const DRACIN_SOURCE_TABS: DracinSourceTab[] = ALL_DRACIN_TABS.filter(
  (t) => !t.adult || ADULT_ENABLED,
);

export function getVisibleDracinTabs(hideAdult: boolean): DracinSourceTab[] {
  return DRACIN_SOURCE_TABS.filter((t) => !t.adult || (!hideAdult && ADULT_ENABLED));
}

export function isAdultDracinSource(source: DracinSource): boolean {
  return source === "huang";
}

export function getDracinSourceMeta(source: DracinSource): DracinSourceTab {
  return ALL_DRACIN_TABS.find((t) => t.key === source) || ALL_DRACIN_TABS[0];
}

export const DRACIN_API_ORIGIN = "https://apiv2.ryukomik.com";

export function normalizeDracinSource(value: string | string[] | null | undefined): DracinSource {
  const raw = Array.isArray(value) ? value[0] : value;
  const v = String(raw || "").toLowerCase().trim();
  if (v === "pinedrama" || v === "1") return "pinedrama";
  if (v === "default" || v === "huangguo" || v === "2") return "default";
  if (v === "guo" || v === "3") return "guo";
  if ((v === "huang" || v === "4") && ADULT_ENABLED) return "huang";
  return DEFAULT_DRACIN_SOURCE;
}

export function dracinApiBase(source: DracinSource): string {
  return source === "default"
    ? `${DRACIN_API_ORIGIN}/dracin`
    : `${DRACIN_API_ORIGIN}/dracin/${source}`;
}

export function dracinSourceQuery(source: DracinSource): string {
  return source === DEFAULT_DRACIN_SOURCE ? "" : `source=${source}`;
}

export function dracinHref(path: string, source: DracinSource): string {
  const q = dracinSourceQuery(source);
  if (!q) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${q}`;
}

// ── Simpan URL katalog terakhir (termasuk page=3, genre, q) agar balik dari Detail tidak reset ke halaman 1 ──
const CATALOG_RETURN_PREFIX = "rk_drama_ai_catalog_return:";

export function saveDramaCatalogReturnUrl(source: DracinSource, url: string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(`${CATALOG_RETURN_PREFIX}${source}`, url);
  } catch {
    /* abaikan */
  }
}

export function getDramaCatalogReturnUrl(source: DracinSource): string {
  const fallback = dracinHref("/dracin/terbaru", source);
  if (typeof window === "undefined") return fallback;
  try {
    const saved = sessionStorage.getItem(`${CATALOG_RETURN_PREFIX}${source}`);
    if (saved && saved.startsWith("/dracin/terbaru")) return saved;
  } catch {
    /* abaikan */
  }
  return fallback;
}
