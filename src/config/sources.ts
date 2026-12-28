import { ADULT_ENABLED } from "@/config/siteMode";

export type SourceGroup = "manga" | "adult" | "novel" | "legacy" | "project";
export type ActiveColor = "accent" | "accent-2" | "accent-3" | "emerald-500";

export interface SourceConfig {
  id: string;
  label: string;
  group: SourceGroup;
  gate?: "age+login";
  activeColor: ActiveColor | string;
  order: number;
  hasFilter?: boolean;
}

export const DEFAULT_SOURCE = "kiryuu";

export const SOURCES: readonly SourceConfig[] = [
  // Komiku (komiku.to SvelteKit) aktif kembali di slot 4.
  { id: "komiku",       label: "4",       group: "manga",     order: 4, activeColor: "accent",   hasFilter: true },
  { id: "josei",        label: "2",       group: "manga",     order: 2, activeColor: "accent-2", hasFilter: true },
  // KomikStation (komikstation.org) menggantikan Luvyaa di slot 3.
  { id: "komikstation", label: "3",       group: "manga",     order: 3, activeColor: "accent-2", hasFilter: true },
  // Komikid aktif di slot 5.
  { id: "komikid",      label: "5",       group: "manga",     order: 5, activeColor: "accent",   hasFilter: true },
  // Kiryuu di slot 1.
  { id: "kiryuu",       label: "1",       group: "manga",     order: 1, activeColor: "accent",   hasFilter: true },
  { id: "sekte",        label: "7",       group: "adult",     order: 7, activeColor: "accent-3", gate: "age+login", hasFilter: true },
  { id: "doujindesu",   label: "8",       group: "adult",     order: 8, activeColor: "accent-3", gate: "age+login", hasFilter: true },
  // Luvyaa (v7.luvyaa.co) DIMATIKAN SEMENTARA: upstream memblokir scraping
  // dengan Cloudflare 403, API 403 ACCESS_DENIED, dan gambar chapter ter-scramble.
  // Grup "legacy" menyembunyikannya dari UI namun ID tetap dikenali agar riwayat/URL lama aman.
  { id: "luvyaa",       label: "Luvyaa Legacy", group: "legacy", order: 98, activeColor: "accent-2" },
  // VoraToon (slot 6) DIMATIKAN SEMENTARA: upstream menyajikan halaman login,
  // jadi chapter selalu kosong (server 200 tapi image_urls = []). Grup "legacy"
  // menyembunyikannya dari pemilih sumber & pencarian, tapi ID-nya tetap valid
  // supaya URL lama tidak jadi 404 mendadak. Kembalikan ke "manga" kalau login
  // upstream sudah bisa ditembus.
  { id: "vt",         label: "6",       group: "legacy",    order: 6, activeColor: "accent",   hasFilter: true },
  // MeioNovels DIMATIKAN SEMENTARA: upstream merombak situs & memblokir scraping
  // detail/chapter (konten kosong). Grup "legacy" menyembunyikannya dari pemilih
  // sumber & pencarian, sementara ID tetap dikenali agar link/riwayat lama aman.
  { id: "meionovels", label: "Novel",   group: "legacy",    order: 9, activeColor: "accent"   },
  { id: "project",  label: "Project", group: "project", order: 9, activeColor: "emerald-500", hasFilter: true },
  // Tetap valid untuk URL, histori, bookmark, dan komentar lama, tetapi tidak ditampilkan di pemilih sumber.
  { id: "ikiru", label: "Ikiru Legacy", group: "legacy", order: 99, activeColor: "accent-2" },
] as const;

export type SourceId = (typeof SOURCES)[number]["id"];

// Derived helpers
export const SOURCE_IDS = SOURCES.map(s => s.id);
// Urutan tampil SELALU mengikuti field `order`, bukan urutan deklarasi array.
// Kalau memakai urutan deklarasi, hasil tukar slot (Komikid <-> Komiku) jadi
// tampil acak seperti 4, 2, 3, 1, 5.
const byOrder = (a: SourceConfig, b: SourceConfig) => a.order - b.order;
// Mode SFW: sumber dewasa tidak pernah ditawarkan ke UI. Definisinya tetap ada
// supaya URL lama tetap dikenali (lalu ditolak di lapisan halaman), dan supaya
// situs dewasa bisa memakai daftar yang sama hanya dengan mengganti env.
export const VISIBLE_SOURCES = SOURCES.filter(s => s.group !== "legacy" && (ADULT_ENABLED || s.group !== "adult")).sort(byOrder);
export const MANGA_SOURCES = SOURCES.filter(s => s.group === "manga").sort(byOrder);
export const ADULT_SOURCES = (ADULT_ENABLED ? SOURCES.filter(s => s.group === "adult") : []).sort(byOrder);
export const NOVEL_SOURCES = SOURCES.filter(s => s.group === "novel").sort(byOrder);
export const PROJECT_SOURCES = SOURCES.filter(s => s.group === "project").sort(byOrder);
export const ADULT_SOURCE_IDS = new Set(ADULT_SOURCES.map(s => s.id));
export const VALID_SOURCE_IDS = new Set(SOURCES.map(s => s.id));
export const FILTERABLE_SOURCE_IDS = new Set(SOURCES.filter(s => s.hasFilter).map(s => s.id));

export function sourceHasFilter(id: string): boolean {
  return FILTERABLE_SOURCE_IDS.has(id);
}

export const SOURCE_MAP: Record<string, string> = Object.fromEntries(
  SOURCES.map(s => [s.id, s.label])
);

export function getSourceConfig(id: string): SourceConfig | undefined {
  return SOURCES.find(s => s.id === id);
}

/**
 * Di mode SFW selalu `false`. Dipakai untuk MENAWARKAN/menampilkan sumber,
 * bukan untuk memblokir.
 */
export function isAdultSource(id: string): boolean {
  return ADULT_ENABLED && ADULT_SOURCE_IDS.has(id);
}

/**
 * Apakah id ini sumber dewasa menurut definisi, terlepas dari mode situs.
 * Ini yang dipakai halaman untuk menolak URL sumber dewasa di mode SFW.
 */
export function isAdultGroupSource(id: string): boolean {
  return SOURCES.some(s => s.id === id && s.group === "adult");
}
