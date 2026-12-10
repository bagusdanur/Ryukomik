// Tipe dan konstanta bersama untuk Scanlator Studio.
// Dipisah dari komponen supaya tiap tab bisa mengimpor tanpa memuat UI.

export type Profile = {
  handle: string;
  team_name: string;
  bio: string | null;
  avatar_url?: string | null;
  support_dana: string | null;
  support_trakteer: string | null;
  support_tako: string | null;
  support_url_lain: string | null;
  contact_wa: string | null;
  contact_telegram: string | null;
  contact_discord: string | null;
  status: "active" | "suspended" | "revoked";
  warnings: number;
  suspended_until: string | null;
  moderation_note: string | null;
  raw_access?: boolean;
  raw_daily_limit?: number;
};

export type Work = {
  slug: string;
  title: string;
  cover_url: string | null;
  type: string | null;
  review_status: string | null;
  review_note?: string | null;
  is_published: boolean;
  is_adult: boolean;
  chapters?: number;
};

export type StudioChapter = {
  id: string;
  chapter_number: number;
  title: string | null;
  is_published: boolean;
  pages: number;
  review_status?: string | null;
  review_note?: string | null;
};

export type StudioStats = {
  totalViews: number;
  totalChapters: number;
  projects: Array<{ slug: string; title: string; views: number }>;
};

export type StudioQuota = {
  usedLabel: string;
  limitLabel: string;
  percent: number;
  fileCount: number;
};

export type UploadProgress = {
  total: number;
  done: number;
  failed: Array<{ name: string; reason: string }>;
  failedFiles: File[];
  currentName: string;
  savedBytes: number;
  startedAt: number;
};

export type EditChapter = { id: string; number: number; titles: string; images: string[] };

export type PreviewChapter = { number: number; title: string | null; images: string[] };

export type HistoryChapter = {
  number: number;
  items: Array<{
    id: string;
    action: string;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
    created_at: string;
  }>;
};

export type StudioTab = "ringkasan" | "upload" | "karya" | "pendapatan" | "profil" | "raw";

export const TABS: Array<{ id: StudioTab; label: string }> = [
  { id: "ringkasan", label: "Ringkasan" },
  { id: "karya", label: "Project" },
  { id: "profil", label: "Profil" },
];

export const SERIES_TYPES = ["Manhwa", "Manhua", "Manga", "Novel"] as const;

export const MAX_CHAPTER_IMAGES = 100;
