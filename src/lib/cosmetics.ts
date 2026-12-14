/**
 * Registry kosmetik sosial Ryukomik (client + server).
 *
 * Semua item menggunakan warna solid & pola ringan tanpa gradient berlebihan
 * agar menyatu dengan 12 tema Ryukomik dan tajam di semua ukuran layar.
 */

export type CosmeticRarity = "uncommon" | "rare" | "epic" | "prestige";

export type CosmeticKind = "border" | "name_color" | "comment_bubble" | "banner" | "title";

export const RARITY_META: Record<CosmeticRarity, { label: string; textClass: string; borderClass: string; bgClass: string }> = {
  uncommon: {
    label: "UNCOMMON",
    textClass: "text-emerald-400",
    borderClass: "border-emerald-500/30",
    bgClass: "bg-emerald-500/10",
  },
  rare: {
    label: "RARE",
    textClass: "text-cyan-400",
    borderClass: "border-cyan-500/30",
    bgClass: "bg-cyan-500/10",
  },
  epic: {
    label: "EPIC",
    textClass: "text-violet-400",
    borderClass: "border-violet-500/30",
    bgClass: "bg-violet-500/10",
  },
  prestige: {
    label: "PRESTIGE",
    textClass: "text-amber-400",
    borderClass: "border-amber-500/35",
    bgClass: "bg-amber-500/10",
  },
};

export const KIND_LABELS: Record<CosmeticKind, string> = {
  border: "Frame Avatar",
  name_color: "Warna Nama",
  comment_bubble: "Gelembung Komentar",
  banner: "Banner Profil",
  title: "Gelar Profil",
};

/* ---------------- Warna Nama ---------------- */

export type NameColorId = "rose" | "cyan" | "emerald" | "violet" | "crimson" | "gold";

export const NAME_COLORS: Record<NameColorId, { id: NameColorId; label: string; color: string; slug: string }> = {
  rose: { id: "rose", label: "Nama Mawar", color: "#f472b6", slug: "name:rose" },
  cyan: { id: "cyan", label: "Nama Sian", color: "#22d3ee", slug: "name:cyan" },
  emerald: { id: "emerald", label: "Nama Zamrud", color: "#34d399", slug: "name:emerald" },
  violet: { id: "violet", label: "Nama Violet", color: "#a78bfa", slug: "name:violet" },
  crimson: { id: "crimson", label: "Nama Crimson", color: "#fb7185", slug: "name:crimson" },
  gold: { id: "gold", label: "Nama Emas", color: "#fbbf24", slug: "name:gold" },
};

export function resolveNameColor(id?: string | null): string | undefined {
  if (!id) return undefined;
  const clean = id.replace(/^name:/, "") as NameColorId;
  return NAME_COLORS[clean]?.color;
}

/* ---------------- Gelembung Komentar ---------------- */

export type CommentBubbleId = "violet" | "cyan" | "emerald" | "crimson" | "gold";

export type CommentBubbleStyle = {
  id: CommentBubbleId;
  label: string;
  slug: string;
  bg: string;
  border: string;
  accentLeft: string;
};

export const COMMENT_BUBBLES: Record<CommentBubbleId, CommentBubbleStyle> = {
  violet: {
    id: "violet",
    label: "Gelembung Violet",
    slug: "bubble:violet",
    bg: "rgba(139, 92, 246, 0.16)",
    border: "rgba(139, 92, 246, 0.42)",
    accentLeft: "#8b5cf6",
  },
  cyan: {
    id: "cyan",
    label: "Gelembung Sian",
    slug: "bubble:cyan",
    bg: "rgba(34, 211, 238, 0.15)",
    border: "rgba(34, 211, 238, 0.40)",
    accentLeft: "#22d3ee",
  },
  emerald: {
    id: "emerald",
    label: "Gelembung Zamrud",
    slug: "bubble:emerald",
    bg: "rgba(16, 185, 129, 0.15)",
    border: "rgba(16, 185, 129, 0.40)",
    accentLeft: "#10b981",
  },
  crimson: {
    id: "crimson",
    label: "Gelembung Crimson",
    slug: "bubble:crimson",
    bg: "rgba(244, 63, 94, 0.16)",
    border: "rgba(244, 63, 94, 0.42)",
    accentLeft: "#f43f5e",
  },
  gold: {
    id: "gold",
    label: "Gelembung Emas",
    slug: "bubble:gold",
    bg: "rgba(245, 158, 11, 0.17)",
    border: "rgba(245, 158, 11, 0.48)",
    accentLeft: "#f59e0b",
  },
};

export function resolveCommentBubble(id?: string | null): CommentBubbleStyle | null {
  if (!id) return null;
  const clean = id.replace(/^bubble:/, "") as CommentBubbleId;
  return COMMENT_BUBBLES[clean] ?? null;
}

/* ---------------- Banner Profil Preset (SVG pola ringan) ---------------- */

export type BannerPresetId = "midnight-grid" | "ocean-wave" | "crimson-peak" | "jade-mist";

export type ExclusiveBannerId = "exclusive-vip" | "exclusive-staff" | "exclusive-admin";

export type ExclusiveBanner = {
  id: ExclusiveBannerId;
  label: string;
  badge: string;
  wallpaperType: "premium" | "staff" | "admin";
  previewUrl: string;
  overlayClass: string;
  premiumOnly?: boolean;
  roleOnly?: "staff" | "admin";
};

export const EXCLUSIVE_BANNERS: Record<ExclusiveBannerId, ExclusiveBanner> = {
  "exclusive-vip": {
    id: "exclusive-vip",
    label: "Banner VIP",
    badge: "Eksklusif VIP",
    wallpaperType: "premium",
    previewUrl:
      "https://media0.giphy.com/media/v1.Y2lkPTc5MGI3NjExOGhhMzlyejhqdjh2dnZzM2s0eXUxYmkzcmkwMHFoaWVzNmk2djNlNCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/QU7IFSUto0kIV0l5H8/giphy.gif",
    overlayClass: "bg-[rgba(12,8,24,0.68)]",
    premiumOnly: true,
  },
  "exclusive-staff": {
    id: "exclusive-staff",
    label: "Banner Staff",
    badge: "Eksklusif Staff",
    wallpaperType: "staff",
    previewUrl:
      "https://media2.giphy.com/media/v1.Y2lkPTc5MGI3NjExZG05MXBnaGJ5dmhwbTB2M2puY3JvNnF4dGhkdGczanB5bGZsMHU5dCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/XnZacC7iFtMcj5eQsW/giphy.gif",
    overlayClass: "bg-[rgba(4,18,12,0.68)]",
    roleOnly: "staff",
  },
  "exclusive-admin": {
    id: "exclusive-admin",
    label: "Banner Admin",
    badge: "Eksklusif Admin",
    wallpaperType: "admin",
    previewUrl:
      "https://media0.giphy.com/media/v1.Y2lkPTc5MGI3NjExODVtZGc5bnFoMmMycjhvMnd2eTF5eDRtZ2syazM4cGZuaGFjdHVmcyZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/lH6DWLFh4mWtk7ou9f/giphy.gif",
    overlayClass: "bg-[rgba(18,4,8,0.68)]",
    roleOnly: "admin",
  },
};

export function resolveExclusiveBanner(id?: string | null): ExclusiveBanner | null {
  if (!id) return null;
  const clean = id.replace(/^banner:/, "") as ExclusiveBannerId;
  return EXCLUSIVE_BANNERS[clean] ?? null;
}

export function defaultExclusiveBannerForRole(input: {
  role?: string | null;
  is_premium?: boolean | null;
}): ExclusiveBannerId | null {
  if (input.role === "admin") return "exclusive-admin";
  if (input.role === "staff") return "exclusive-staff";
  if (input.is_premium) return "exclusive-vip";
  return null;
}

export type BannerPreset = {
  id: BannerPresetId;
  label: string;
  slug: string;
  bg: string;
  stroke: string;
  pattern: "grid" | "wave" | "peak" | "diamond";
};

export const BANNER_PRESETS: Record<BannerPresetId, BannerPreset> = {
  "midnight-grid": {
    id: "midnight-grid",
    label: "Banner Langit Malam",
    slug: "banner:midnight-grid",
    bg: "#16142a",
    stroke: "rgba(167, 139, 250, 0.22)",
    pattern: "grid",
  },
  "ocean-wave": {
    id: "ocean-wave",
    label: "Banner Samudra Dalam",
    slug: "banner:ocean-wave",
    bg: "#0e2230",
    stroke: "rgba(34, 211, 238, 0.24)",
    pattern: "wave",
  },
  "crimson-peak": {
    id: "crimson-peak",
    label: "Banner Puncak Crimson",
    slug: "banner:crimson-peak",
    bg: "#26121b",
    stroke: "rgba(251, 113, 133, 0.24)",
    pattern: "peak",
  },
  "jade-mist": {
    id: "jade-mist",
    label: "Banner Kabut Zamrud",
    slug: "banner:jade-mist",
    bg: "#0e241d",
    stroke: "rgba(52, 211, 153, 0.24)",
    pattern: "diamond",
  },
};

export function resolveBannerPreset(id?: string | null): BannerPreset | null {
  if (!id) return null;
  const clean = id.replace(/^banner:/, "") as BannerPresetId;
  return BANNER_PRESETS[clean] ?? null;
}

export function bannerPresetSvgDataUri(preset: BannerPreset): string {
  const s = preset.stroke;
  let body = "";
  if (preset.pattern === "grid") {
    body = `<path d="M0 24H48M24 0V48" stroke="${s}" stroke-width="1"/>`;
  } else if (preset.pattern === "wave") {
    body = `<path d="M0 28Q12 18 24 28T48 28" stroke="${s}" stroke-width="1.4" fill="none"/><path d="M0 40Q12 30 24 40T48 40" stroke="${s}" stroke-width="1" fill="none"/>`;
  } else if (preset.pattern === "peak") {
    body = `<path d="M0 44L16 18L32 44M20 44L34 24L48 44" stroke="${s}" stroke-width="1.3" fill="none"/>`;
  } else {
    body = `<polygon points="24,6 42,24 24,42 6,24" stroke="${s}" stroke-width="1.2" fill="none"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/* ---------------- Gelar Profil (Title) ---------------- */

export type ProfileTitleId = "night-owl" | "murim-wanderer" | "raw-hunter" | "sky-dragon";

export const PROFILE_TITLES: Record<ProfileTitleId, { id: ProfileTitleId; label: string; slug: string; accent: string }> = {
  "night-owl": { id: "night-owl", label: "Penjaga Malam", slug: "title:night-owl", accent: "#34d399" },
  "murim-wanderer": { id: "murim-wanderer", label: "Pendekar Murim", slug: "title:murim-wanderer", accent: "#22d3ee" },
  "raw-hunter": { id: "raw-hunter", label: "Pemburu Raw", slug: "title:raw-hunter", accent: "#a78bfa" },
  "sky-dragon": { id: "sky-dragon", label: "Naga Langit", slug: "title:sky-dragon", accent: "#fbbf24" },
};

export function resolveProfileTitle(id?: string | null): { id: ProfileTitleId; label: string; accent: string } | null {
  if (!id) return null;
  const clean = id.replace(/^title:/, "") as ProfileTitleId;
  const found = PROFILE_TITLES[clean];
  return found ? { id: found.id, label: found.label, accent: found.accent } : null;
}

/** Gelar otomatis berdasarkan level (fallback kalau user belum pasang gelar toko). */
export function levelRankTitle(level: number): string {
  if (level >= 100) return "Penguasa Naga";
  if (level >= 50) return "Pendekar Utama";
  if (level >= 25) return "Pembaca Veteran";
  if (level >= 10) return "Penjelajah Komik";
  if (level >= 5) return "Pembaca Aktif";
  return "Pembaca Baru";
}
