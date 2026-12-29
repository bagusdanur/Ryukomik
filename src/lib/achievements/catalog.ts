/**
 * Katalog 40 Lencana Pencapaian (Achievement Emblems — Gaya Hex Crest).
 *
 * - Terpisah sepenuhnya dari badge lama (ADMIN, VIP, SCANLATOR, MURIM).
 * - Warna 100% konsisten per Tier:
 *   Common = Silver, Rare = Biru, Epic = Ungu, Legendary = Emas.
 * - Maksimal 5 lencana dapat dipasang bersamaan di profil, komentar, & timeline.
 */

export type AchievementTier = "Common" | "Rare" | "Epic" | "Legendary";

export type AchievementCategory =
  | "reader"
  | "streak"
  | "social"
  | "habit"
  | "collection"
  | "special";

export type AchievementMetric =
  | "total_reads"
  | "unique_series"
  | "best_streak"
  | "total_comments"
  | "total_posts"
  | "likes_received"
  | "followers"
  | "night_reads"
  | "morning_reads"
  | "max_daily_reads"
  | "weekend_reads"
  | "bookmarks_count"
  | "public_collections"
  | "watch_episodes"
  | "nobar_hosted"
  | "marathon_joined"
  | "marathon_top3"
  | "lifetime_shards"
  | "scanlator_tips"
  | "pioneer_2026"
  | "referrals_completed";

export type AchievementDef = {
  id: string;
  category: AchievementCategory;
  name: string;
  description: string;
  tier: AchievementTier;
  metric: AchievementMetric;
  target: number;
};

export const MAX_EQUIPPED_EMBLEMS = 5;

export const ACHIEVEMENT_CATEGORIES: ReadonlyArray<{
  id: "all" | AchievementCategory;
  label: string;
}> = [
  { id: "all", label: "Semua" },
  { id: "reader", label: "Pembaca" },
  { id: "streak", label: "Streak" },
  { id: "social", label: "Komunitas" },
  { id: "habit", label: "Gaya Baca" },
  { id: "collection", label: "Koleksi & Tonton" },
  { id: "special", label: "Event & Spesial" },
];

export const ACHIEVEMENT_TIER_META: Record<
  AchievementTier,
  {
    label: string;
    colorName: string;
    stroke: string;
    bgFrom: string;
    bgTo: string;
    rankWeight: number;
  }
> = {
  Common: {
    label: "Common",
    colorName: "Silver",
    stroke: "#cbd5e1",
    bgFrom: "#1e293b",
    bgTo: "#0f172a",
    rankWeight: 1,
  },
  Rare: {
    label: "Rare",
    colorName: "Biru",
    stroke: "#38bdf8",
    bgFrom: "#0c2d48",
    bgTo: "#071829",
    rankWeight: 2,
  },
  Epic: {
    label: "Epic",
    colorName: "Ungu",
    stroke: "#c084fc",
    bgFrom: "#2e1065",
    bgTo: "#14072b",
    rankWeight: 3,
  },
  Legendary: {
    label: "Legendary",
    colorName: "Emas",
    stroke: "#fbbf24",
    bgFrom: "#451a03",
    bgTo: "#1c0a00",
    rankWeight: 4,
  },
};

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  // ── 1. PEMBACA & EKSPLORASI (10) ─────────────────────────────
  { id: "reads_1", category: "reader", name: "Halaman Pertama", description: "Baca 1 chapter pertama", tier: "Common", metric: "total_reads", target: 1 },
  { id: "reads_10", category: "reader", name: "Langkah Pertama", description: "Baca 10 chapter unik", tier: "Common", metric: "total_reads", target: 10 },
  { id: "reads_50", category: "reader", name: "Pembaca Tetap", description: "Baca 50 chapter unik", tier: "Common", metric: "total_reads", target: 50 },
  { id: "reads_100", category: "reader", name: "Kutu Buku", description: "Baca 100 chapter unik", tier: "Rare", metric: "total_reads", target: 100 },
  { id: "reads_250", category: "reader", name: "Maratoner Sejati", description: "Baca 250 chapter unik", tier: "Rare", metric: "total_reads", target: 250 },
  { id: "reads_500", category: "reader", name: "Pustakawan Ryukomik", description: "Baca 500 chapter unik", tier: "Epic", metric: "total_reads", target: 500 },
  { id: "reads_1000", category: "reader", name: "Archmage Panel", description: "Baca 1.000 chapter unik", tier: "Epic", metric: "total_reads", target: 1000 },
  { id: "reads_2500", category: "reader", name: "Dewa Chapter", description: "Baca 2.500 chapter unik", tier: "Legendary", metric: "total_reads", target: 2500 },
  { id: "reads_5000", category: "reader", name: "Legenda Abadi", description: "Baca 5.000 chapter unik", tier: "Legendary", metric: "total_reads", target: 5000 },
  { id: "series_25", category: "reader", name: "Penjelajah Multiverse", description: "Baca minimal 25 judul komik berbeda", tier: "Rare", metric: "unique_series", target: 25 },

  // ── 2. STREAK & DEDIKASI (7) ─────────────────────────────────
  { id: "streak_3", category: "streak", name: "Pemanasan 3 Hari", description: "Streak check-in 3 hari berturut-turut", tier: "Common", metric: "best_streak", target: 3 },
  { id: "streak_7", category: "streak", name: "Api Mingguan", description: "Streak check-in 7 hari berturut-turut", tier: "Rare", metric: "best_streak", target: 7 },
  { id: "streak_14", category: "streak", name: "Konsisten Dua Pekan", description: "Streak check-in 14 hari berturut-turut", tier: "Rare", metric: "best_streak", target: 14 },
  { id: "streak_30", category: "streak", name: "Penjaga Api Abadi", description: "Streak check-in 30 hari berturut-turut", tier: "Epic", metric: "best_streak", target: 30 },
  { id: "streak_60", category: "streak", name: "Tekad Baja", description: "Streak check-in 60 hari berturut-turut", tier: "Epic", metric: "best_streak", target: 60 },
  { id: "streak_100", category: "streak", name: "Centurion Streak", description: "Streak check-in 100 hari berturut-turut", tier: "Legendary", metric: "best_streak", target: 100 },
  { id: "streak_365", category: "streak", name: "Setahun Tanpa Putus", description: "Streak check-in 365 hari penuh", tier: "Legendary", metric: "best_streak", target: 365 },

  // ── 3. KOMUNITAS & SOSIAL (8) ────────────────────────────────
  { id: "comments_1", category: "social", name: "Suara Pertama", description: "Kirim komentar pertamamu", tier: "Common", metric: "total_comments", target: 1 },
  { id: "comments_10", category: "social", name: "Pembuka Diskusi", description: "Tulis 10 komentar", tier: "Common", metric: "total_comments", target: 10 },
  { id: "comments_50", category: "social", name: "Kritikus Aktif", description: "Tulis 50 komentar", tier: "Rare", metric: "total_comments", target: 50 },
  { id: "comments_200", category: "social", name: "Orator Komunitas", description: "Tulis 200 komentar", tier: "Epic", metric: "total_comments", target: 200 },
  { id: "comments_500", category: "social", name: "Sesepuh Komentar", description: "Tulis 500 komentar", tier: "Legendary", metric: "total_comments", target: 500 },
  { id: "posts_10", category: "social", name: "Kreator Timeline", description: "Buat 10 postingan di komunitas", tier: "Rare", metric: "total_posts", target: 10 },
  { id: "likes_100", category: "social", name: "Idola Komunitas", description: "Dapatkan total 100 like di postingan", tier: "Epic", metric: "likes_received", target: 100 },
  { id: "followers_25", category: "social", name: "Influencer Ryukomik", description: "Miliki 25 pengikut di profil publik", tier: "Epic", metric: "followers", target: 25 },
  { id: "invite_1", category: "social", name: "Pengajak Pertama", description: "Undang 1 teman daftar & baca 1 chapter", tier: "Common", metric: "referrals_completed", target: 1 },
  { id: "invite_3", category: "social", name: "Lingkar Pembaca", description: "Undang 3 teman daftar & baca 1 chapter", tier: "Rare", metric: "referrals_completed", target: 3 },
  { id: "invite_10", category: "social", name: "Duta Ryukomik", description: "Undang 10 teman daftar & baca 1 chapter", tier: "Epic", metric: "referrals_completed", target: 10 },
  { id: "invite_25", category: "social", name: "Panglima Rekrutmen", description: "Undang 25 teman daftar & baca 1 chapter", tier: "Epic", metric: "referrals_completed", target: 25 },
  { id: "invite_50", category: "social", name: "Legenda Pengundang", description: "Undang 50 teman daftar & baca 1 chapter", tier: "Legendary", metric: "referrals_completed", target: 50 },

  // ── 4. WAKTU & GAYA BACA (5) ─────────────────────────────────
  { id: "night_owl", category: "habit", name: "Burung Hantu", description: "Baca 25 chapter pukul 00:00–05:00 WIB", tier: "Rare", metric: "night_reads", target: 25 },
  { id: "early_bird", category: "habit", name: "Pemburu Fajar", description: "Baca 20 chapter pukul 05:00–08:00 WIB", tier: "Rare", metric: "morning_reads", target: 20 },
  { id: "binge_20", category: "habit", name: "Mode Ngebut", description: "Baca 20 chapter dalam satu hari", tier: "Rare", metric: "max_daily_reads", target: 20 },
  { id: "binge_50", category: "habit", name: "Speedreader Gila", description: "Baca 50 chapter dalam satu hari", tier: "Epic", metric: "max_daily_reads", target: 50 },
  { id: "weekend_warrior", category: "habit", name: "Pejuang Akhir Pekan", description: "Baca 40 chapter di hari Sabtu–Minggu", tier: "Common", metric: "weekend_reads", target: 40 },

  // ── 5. KOLEKSI, TONTON & NOBAR (5) ───────────────────────────
  { id: "bookmarks_10", category: "collection", name: "Kurator Pemula", description: "Simpan 10 judul ke bookmark", tier: "Common", metric: "bookmarks_count", target: 10 },
  { id: "bookmarks_50", category: "collection", name: "Kolektor Arsip", description: "Simpan 50 judul ke bookmark", tier: "Rare", metric: "bookmarks_count", target: 50 },
  { id: "collection_public", category: "collection", name: "Pustaka Terbuka", description: "Buat 1 koleksi publik di profil", tier: "Common", metric: "public_collections", target: 1 },
  { id: "watch_25", category: "collection", name: "Penikmat Layar", description: "Tonton 25 episode Anime atau Donghua", tier: "Rare", metric: "watch_episodes", target: 25 },
  { id: "nobar_host", category: "collection", name: "Tuan Rumah Nobar", description: "Buat & jalankan 5 sesi Nobar", tier: "Epic", metric: "nobar_hosted", target: 5 },

  // ── 6. EVENT, KOMPETISI & SPESIAL (5) ────────────────────────
  { id: "marathon_join", category: "special", name: "Peserta Marathon", description: "Ikut serta di 1 event Marathon mingguan", tier: "Common", metric: "marathon_joined", target: 1 },
  { id: "marathon_top", category: "special", name: "Juara Marathon", description: "Finish Top 3 di Marathon mingguan", tier: "Legendary", metric: "marathon_top3", target: 1 },
  { id: "shards_1000", category: "special", name: "Kolektor Shards", description: "Kumpulkan total 1.000 Shards", tier: "Rare", metric: "lifetime_shards", target: 1000 },
  { id: "supporter_tip", category: "special", name: "Dermawan Scanlator", description: "Berikan tip Shards ke grup scanlator", tier: "Epic", metric: "scanlator_tips", target: 1 },
  { id: "pioneer_2026", category: "special", name: "Perintis Ryukomik", description: "Bergabung & aktif pada era 2026", tier: "Legendary", metric: "pioneer_2026", target: 1 },
];

export const ACHIEVEMENT_MAP: Record<string, AchievementDef> = Object.fromEntries(
  ACHIEVEMENTS.map((item) => [item.id, item]),
);

export function getAchievementDef(id: string): AchievementDef | undefined {
  return ACHIEVEMENT_MAP[id];
}

export function sanitizeEquippedEmblems(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    const id = typeof entry === "string" ? entry.trim() : "";
    if (!id || seen.has(id) || !ACHIEVEMENT_MAP[id]) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MAX_EQUIPPED_EMBLEMS) break;
  }
  return out;
}
