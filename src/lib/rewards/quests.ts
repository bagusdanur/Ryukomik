/**
 * Definisi Quest (Harian & Mingguan) dan Achievement Permanen untuk Shards.
 *
 * Semua periode dihitung berdasarkan waktu WIB (Asia/Jakarta, UTC+7) agar
 * konsisten dengan fungsi SQL `wib_today()`.
 */

export type QuestPeriod = "daily" | "weekly" | "once";

export type QuestDef = {
  slug: string;
  period: QuestPeriod;
  title: string;
  description: string;
  metric: "reads_daily" | "comments_daily" | "likes_daily" | "posts_daily" | "reads_weekly" | "checkins_weekly" | "total_reads" | "total_comments" | "best_streak";
  target: number;
  shards: number;
  /** Apakah hadiah ikut dikali 2 untuk member VIP/Premium (khusus daily/weekly). */
  vipDouble: boolean;
};

export const QUEST_DEFS: QuestDef[] = [
  // Harian
  {
    slug: "daily:read_5",
    period: "daily",
    title: "Pembaca Aktif",
    description: "Baca 5 chapter unik hari ini.",
    metric: "reads_daily",
    target: 5,
    shards: 10,
    vipDouble: true,
  },
  {
    slug: "daily:read_15",
    period: "daily",
    title: "Maraton Harian",
    description: "Baca 15 chapter unik hari ini.",
    metric: "reads_daily",
    target: 15,
    shards: 20,
    vipDouble: true,
  },
  {
    slug: "daily:comment_2",
    period: "daily",
    title: "Ikut Diskusi",
    description: "Tulis 2 komentar bermakna (minimal 10 karakter).",
    metric: "comments_daily",
    target: 2,
    shards: 10,
    vipDouble: true,
  },
  {
    slug: "daily:like_3",
    period: "daily",
    title: "Dukung Komunitas",
    description: "Beri 3 like ke postingan anggota lain.",
    metric: "likes_daily",
    target: 3,
    shards: 5,
    vipDouble: true,
  },
  {
    slug: "daily:post_1",
    period: "daily",
    title: "Bagikan Cerita",
    description: "Buat 1 postingan di timeline Komunitas.",
    metric: "posts_daily",
    target: 1,
    shards: 5,
    vipDouble: true,
  },

  // Mingguan
  {
    slug: "weekly:read_50",
    period: "weekly",
    title: "Pembaca Setia",
    description: "Baca 50 chapter unik dalam minggu ini (Senin–Minggu WIB).",
    metric: "reads_weekly",
    target: 50,
    shards: 60,
    vipDouble: true,
  },
  {
    slug: "weekly:checkin_5",
    period: "weekly",
    title: "Rajin Check-in",
    description: "Lakukan check-in harian 5 kali dalam minggu ini.",
    metric: "checkins_weekly",
    target: 5,
    shards: 40,
    vipDouble: true,
  },

  // Achievement Permanen (sekali seumur hidup)
  {
    slug: "ach:reads_10",
    period: "once",
    title: "Langkah Pertama",
    description: "Selesaikan membaca 10 chapter unik.",
    metric: "total_reads",
    target: 10,
    shards: 20,
    vipDouble: false,
  },
  {
    slug: "ach:reads_100",
    period: "once",
    title: "Kutu Buku",
    description: "Selesaikan membaca 100 chapter unik.",
    metric: "total_reads",
    target: 100,
    shards: 80,
    vipDouble: false,
  },
  {
    slug: "ach:reads_500",
    period: "once",
    title: "Pustakawan Ryukomik",
    description: "Selesaikan membaca 500 chapter unik.",
    metric: "total_reads",
    target: 500,
    shards: 200,
    vipDouble: false,
  },
  {
    slug: "ach:streak_7",
    period: "once",
    title: "Seminggu Tanpa Absen",
    description: "Capai streak check-in 7 hari berturut-turut.",
    metric: "best_streak",
    target: 7,
    shards: 50,
    vipDouble: false,
  },
  {
    slug: "ach:streak_30",
    period: "once",
    title: "Penjaga Naga",
    description: "Capai streak check-in 30 hari berturut-turut.",
    metric: "best_streak",
    target: 30,
    shards: 200,
    vipDouble: false,
  },
  {
    slug: "ach:comments_50",
    period: "once",
    title: "Suara Komunitas",
    description: "Kirim total 50 komentar di Ryukomik.",
    metric: "total_comments",
    target: 50,
    shards: 60,
    vipDouble: false,
  },
];

export function getQuestDef(slug: string): QuestDef | undefined {
  return QUEST_DEFS.find((q) => q.slug === slug);
}

/** Tanggal hari ini di WIB (`YYYY-MM-DD`). */
export function wibDateString(now = new Date()): string {
  const shifted = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

/** Kunci minggu ISO di WIB (`YYYY-W##`, Senin–Minggu) + tanggal Senin minggu ini (`YYYY-MM-DD`). */
export function wibWeekInfo(now = new Date()): { weekKey: string; weekStart: string } {
  const shifted = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth();
  const d = shifted.getUTCDate();
  const utcDate = new Date(Date.UTC(y, m, d));
  const dayNum = utcDate.getUTCDay() || 7; // Senin = 1 .. Minggu = 7

  const monday = new Date(utcDate);
  monday.setUTCDate(utcDate.getUTCDate() - (dayNum - 1));
  const weekStart = monday.toISOString().slice(0, 10);

  const thursday = new Date(utcDate);
  thursday.setUTCDate(utcDate.getUTCDate() + (4 - dayNum));
  const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const weekKey = `${thursday.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;

  return { weekKey, weekStart };
}

export function periodKeyForQuest(period: QuestPeriod, now = new Date()): string {
  if (period === "once") return "once";
  if (period === "daily") return wibDateString(now);
  return wibWeekInfo(now).weekKey;
}
