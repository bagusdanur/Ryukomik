/**
 * Registry kosmetik sosial Ryukomik (client + server).
 *
 * Semua item menggunakan warna solid & pola ringan tanpa gradient berlebihan
 * agar menyatu dengan 12 tema Ryukomik dan tajam di semua ukuran layar.
 */

export type CosmeticRarity = "uncommon" | "rare" | "epic" | "prestige";

export type CosmeticKind = "border" | "name_color" | "comment_bubble" | "banner" | "title";

export type CosmeticVisualType = "admin" | "staff" | "premium" | "normal";

export function resolveVisualType(user?: {
  role?: string | null;
  is_premium?: boolean | null;
} | null): CosmeticVisualType {
  if (user?.role === "admin") return "admin";
  if (user?.role === "staff") return "staff";
  if (user?.is_premium) return "premium";
  return "normal";
}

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

export type CommentBubblePattern = "screentone" | "speedlines" | "diamond" | "slash" | "scales";

export type CommentBubbleStyle = {
  id: CommentBubbleId;
  label: string;
  slug: string;
  /** Warna latar saat berdiri sendiri (tanpa GIF wallpaper). */
  bg: string;
  /** Warna overlay semi-transparan saat di-blend dengan GIF eksklusif Admin/Staff/VIP. */
  gifOverlay: string;
  border: string;
  accentLeft: string;
  /** Warna garis motif SVG & ornamen sudut. */
  motifColor: string;
  pattern: CommentBubblePattern;
};

export const COMMENT_BUBBLES: Record<CommentBubbleId, CommentBubbleStyle> = {
  violet: {
    id: "violet",
    label: "Gelembung Violet",
    slug: "bubble:violet",
    bg: "rgba(139, 92, 246, 0.12)",
    gifOverlay: "rgba(16, 10, 30, 0.80)",
    border: "rgba(167, 139, 250, 0.40)",
    accentLeft: "#8b5cf6",
    motifColor: "rgba(167, 139, 250, 0.16)",
    pattern: "screentone",
  },
  cyan: {
    id: "cyan",
    label: "Gelembung Sian",
    slug: "bubble:cyan",
    bg: "rgba(34, 211, 238, 0.11)",
    gifOverlay: "rgba(6, 18, 26, 0.80)",
    border: "rgba(34, 211, 238, 0.40)",
    accentLeft: "#22d3ee",
    motifColor: "rgba(34, 211, 238, 0.16)",
    pattern: "speedlines",
  },
  emerald: {
    id: "emerald",
    label: "Gelembung Zamrud",
    slug: "bubble:emerald",
    bg: "rgba(16, 185, 129, 0.11)",
    gifOverlay: "rgba(6, 20, 16, 0.80)",
    border: "rgba(52, 211, 153, 0.40)",
    accentLeft: "#10b981",
    motifColor: "rgba(52, 211, 153, 0.16)",
    pattern: "diamond",
  },
  crimson: {
    id: "crimson",
    label: "Gelembung Crimson",
    slug: "bubble:crimson",
    bg: "rgba(244, 63, 94, 0.12)",
    gifOverlay: "rgba(24, 6, 12, 0.80)",
    border: "rgba(251, 113, 133, 0.42)",
    accentLeft: "#f43f5e",
    motifColor: "rgba(251, 113, 133, 0.17)",
    pattern: "slash",
  },
  gold: {
    id: "gold",
    label: "Gelembung Emas",
    slug: "bubble:gold",
    bg: "rgba(245, 158, 11, 0.12)",
    gifOverlay: "rgba(20, 14, 5, 0.80)",
    border: "rgba(251, 191, 36, 0.46)",
    accentLeft: "#f59e0b",
    motifColor: "rgba(251, 191, 36, 0.18)",
    pattern: "scales",
  },
};

export function resolveCommentBubble(id?: string | null): CommentBubbleStyle | null {
  if (!id) return null;
  const clean = id.replace(/^bubble:/, "") as CommentBubbleId;
  return COMMENT_BUBBLES[clean] ?? null;
}

/** Pola SVG ringan orisinal untuk latar gelembung komentar/postingan (0 byte network). */
export function commentBubblePatternDataUri(bubble: CommentBubbleStyle): {
  image: string;
  size: string;
} {
  const c = bubble.motifColor;
  if (bubble.pattern === "screentone") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18"><circle cx="3" cy="3" r="1.15" fill="${c}"/><circle cx="12" cy="12" r="0.9" fill="${c}"/></svg>`;
    return { image: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, size: "18px 18px" };
  }
  if (bubble.pattern === "speedlines") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44"><path d="M-4 36L36 -4M8 48L48 8" stroke="${c}" stroke-width="1"/><path d="M18 48L48 18" stroke="${c}" stroke-width="0.6" stroke-dasharray="6 6"/></svg>`;
    return { image: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, size: "44px 44px" };
  }
  if (bubble.pattern === "diamond") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><polygon points="14,2 26,14 14,26 2,14" fill="none" stroke="${c}" stroke-width="0.9"/></svg>`;
    return { image: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, size: "28px 28px" };
  }
  if (bubble.pattern === "slash") {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><path d="M6 40L32 0M16 40L42 0" stroke="${c}" stroke-width="1.3"/><path d="M24 40L40 16" stroke="${c}" stroke-width="0.7"/></svg>`;
    return { image: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, size: "40px 40px" };
  }
  // scales — sisik naga prestige Ryukomik
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="20" viewBox="0 0 32 20"><path d="M0 10A8 8 0 0 1 16 10A8 8 0 0 1 32 10M-8 20A8 8 0 0 1 8 20A8 8 0 0 1 24 20A8 8 0 0 1 40 20" fill="none" stroke="${c}" stroke-width="1"/></svg>`;
  return { image: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, size: "32px 20px" };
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

/** Struktur Rank Level Murim Ryukomik — satu sumber kebenaran untuk badge & kartu level. */
export type MurimRankTier = {
  key: string;
  rank: string;
  label: string;
  minLevel: number;
  showBadge: boolean;
  edgeFrom: string;
  edgeTo: string;
  core: string;
  text: string;
  ring: string;
};

export const MURIM_RANK_TIERS: readonly MurimRankTier[] = [
  {
    key: "immortal",
    rank: "Rank VIII",
    label: "IMMORTAL",
    minLevel: 250,
    showBadge: true,
    edgeFrom: "#5c3b09",
    edgeTo: "#fde68a",
    core: "#171106",
    text: "#fef08a",
    ring: "rgba(253, 230, 138, 0.38)",
  },
  {
    key: "sovereign",
    rank: "Rank VII",
    label: "SOVEREIGN",
    minLevel: 150,
    showBadge: true,
    edgeFrom: "#4a3306",
    edgeTo: "#f5c542",
    core: "#14100a",
    text: "#f7d67a",
    ring: "rgba(245, 197, 66, 0.35)",
  },
  {
    key: "transcender",
    rank: "Rank VI",
    label: "TRANSCENDER",
    minLevel: 90,
    showBadge: true,
    edgeFrom: "#4c0d20",
    edgeTo: "#fb7185",
    core: "#19090f",
    text: "#fda4af",
    ring: "rgba(251, 113, 133, 0.35)",
  },
  {
    key: "grandmaster",
    rank: "Rank V",
    label: "GRANDMASTER",
    minLevel: 55,
    showBadge: true,
    edgeFrom: "#3b124a",
    edgeTo: "#e879f9",
    core: "#160a1c",
    text: "#f0abfc",
    ring: "rgba(232, 121, 249, 0.35)",
  },
  {
    key: "master",
    rank: "Rank IV",
    label: "MASTER",
    minLevel: 30,
    showBadge: true,
    edgeFrom: "#241640",
    edgeTo: "#a78bfa",
    core: "#120e1e",
    text: "#c9b6ff",
    ring: "rgba(167, 139, 250, 0.35)",
  },
  {
    key: "warrior",
    rank: "Rank III",
    label: "WARRIOR",
    minLevel: 15,
    showBadge: true,
    edgeFrom: "#0c3534",
    edgeTo: "#2dd4bf",
    core: "#091616",
    text: "#5eead4",
    ring: "rgba(45, 212, 191, 0.32)",
  },
  {
    key: "disciple",
    rank: "Rank II",
    label: "DISCIPLE",
    minLevel: 5,
    showBadge: true,
    edgeFrom: "#152b44",
    edgeTo: "#7dd3fc",
    core: "#0b131d",
    text: "#bae6fd",
    ring: "rgba(125, 211, 252, 0.30)",
  },
  {
    key: "initiate",
    rank: "Rank I",
    label: "INITIATE",
    minLevel: 1,
    showBadge: false,
    edgeFrom: "#1e293b",
    edgeTo: "#94a3b8",
    core: "#0f172a",
    text: "#cbd5e1",
    ring: "rgba(148, 163, 184, 0.25)",
  },
] as const;

export const MIN_MURIM_BADGE_LEVEL = 5;

/** Ambil tier Rank Murim berdasarkan level user. */
export function resolveMurimRank(level?: number | null): MurimRankTier {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  return MURIM_RANK_TIERS.find((tier) => lv >= tier.minLevel) || MURIM_RANK_TIERS[MURIM_RANK_TIERS.length - 1];
}

/** Ambil tier berikutnya (untuk info progres rank), atau null jika sudah di puncak Immortal. */
export function nextMurimRank(level?: number | null): MurimRankTier | null {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  const asc = [...MURIM_RANK_TIERS].reverse();
  return asc.find((tier) => tier.minLevel > lv) ?? null;
}

/** Gelar otomatis berdasarkan level (fallback kalau user belum pasang gelar toko). */
export function levelRankTitle(level: number): string {
  const tier = resolveMurimRank(level);
  const nice = tier.label.charAt(0) + tier.label.slice(1).toLowerCase();
  return `${tier.rank} · ${nice}`;
}
