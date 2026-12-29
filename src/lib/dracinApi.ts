// Sumber Dracin yang didukung backend:
//   default -> /dracin/*          (huangguodrama.ai)
//   guo     -> /dracin/guo/*      (guo.watch, katalog umum)
//   huang   -> /dracin/huang/*    (huang.guo.xxx, katalog 18+)
// Sumber dipilih lewat query `?source=guo|huang` di halaman /dracin/*.

import { ADULT_ENABLED } from "@/config/siteMode";

export type DracinSource = "default" | "guo" | "huang" | "pinedrama";

type DracinSourceTab = { key: DracinSource; label: string; hint?: string };

const ALL_DRACIN_TABS: DracinSourceTab[] = [
  { key: "default", label: "Huangguodrama" },
  { key: "guo", label: "Guo Watch" },
  { key: "huang", label: "Huang Guo 18+" },
  { key: "pinedrama", label: "PineDrama" },
];

// Situs SFW tidak boleh menampilkan/menerima source 18+ sama sekali.
export const DRACIN_SOURCE_TABS: DracinSourceTab[] = ALL_DRACIN_TABS.filter(
  (t) => t.key !== "huang" || ADULT_ENABLED,
);

export const DRACIN_API_ORIGIN = "https://apiv2.ryukomik.com";

export function normalizeDracinSource(value: string | string[] | null | undefined): DracinSource {
  const raw = Array.isArray(value) ? value[0] : value;
  const v = String(raw || "").toLowerCase();
  if (v === "guo") return "guo";
  if (v === "huang" && ADULT_ENABLED) return "huang";
  if (v === "pinedrama") return "pinedrama";
  return "default";
}

export function dracinApiBase(source: DracinSource): string {
  return source === "default"
    ? `${DRACIN_API_ORIGIN}/dracin`
    : `${DRACIN_API_ORIGIN}/dracin/${source}`;
}

export function dracinSourceQuery(source: DracinSource): string {
  return source === "default" ? "" : `source=${source}`;
}

export function dracinHref(path: string, source: DracinSource): string {
  const q = dracinSourceQuery(source);
  if (!q) return path;
  return `${path}${path.includes("?") ? "&" : "?"}${q}`;
}
