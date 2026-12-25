export interface Series {
  id?: string;
  title: string;
  slug?: string;
  source?: string;
  thumbnail?: string;
  image?: string;
  cover_url?: string;
  synopsis?: string;
  description?: string;
  status?: string;
  type?: string;
  genres?: string[];
  rating?: number;
  chapters?: Chapter[];
  created_at?: string;
  updated_at?: string;
  upvote_count?: number;
  reaction_counts?: Record<string, number>;
  is_adult?: boolean;
}

export interface Chapter {
  id?: string;
  series_id?: string;
  title?: string;
  slug?: string;
  chapter_number?: number;
  chapter?: string;
  url?: string;
  images?: string[];
  created_at?: string;
  updated_at?: string;
  view_count?: number;
}

export interface Genre {
  id?: string;
  name: string;
  slug: string;
}

export interface ReaderChapter {
  title?: string;
  mangaId?: string;
  currentChapter?: string;
  images: string[];
  /** Seri Project bertanda 18+ — dipakai menyaring di mode SFW. */
  isAdult?: boolean;
  /** Daftar chapter seri (untuk modal "Daftar Chapter" di akhir reader). */
  chapters?: Array<{ slug: string; title: string }>;
  /** Cover series (untuk riwayat baca) — diambil dari endpoint detail. */
  thumbnail?: string;
  prev?: string;
  next?: string;
  locked?: boolean;
  lockUntil?: string | null;
  accessRequirement?: 'premium' | null;
  /** true = gambar chapter sudah 403 di CDN sumber (chapter lama rusak). */
  sourceBroken?: boolean;
  /** status HTTP gambar pertama saat dicek backend. */
  sourceStatus?: number;
  /** Sumber memblokir scraper (403/Cloudflare) — chapter belum tentu hilang. */
  blocked?: boolean;
}

import type { SourceId as ImportedSourceId } from "@/config/sources";
export type SourceId = ImportedSourceId;

export interface UpdateItem {
  slug: string;
  title: string;
  image?: string;
  info?: string;
  type_genre?: string;
  chapter_terbaru?: string;
  status?: string;
  source?: SourceId;
  upvote_count?: number;
  is_adult?: boolean;
}

export interface FilterOption {
  label: string;
  value: string;
}

export interface TerbaruFilters {
  tipe?: FilterOption[];
  status?: FilterOption[];
  genre?: FilterOption[];
  genre2?: FilterOption[];
}

export interface NotificationItem {
  id: string;
  user_id?: string;
  actor_name?: string;
  type?: string;
  slug?: string;
  chapter?: string | null;
  target_id?: string | null;
  notification_title?: string | null;
  notification_message?: string | null;
  notification_image?: string | null;
  reward_shards?: number | null;
  reward_claimed?: boolean;
  is_read?: boolean;
  created_at: string;
}

export interface SearchResultItem {
  slug: string;
  title?: string;
  image?: string;
  info?: string;
  status?: string;
  update?: string;
  latest_chapter?: string;
  chapter_terbaru?: string;
  detail_link?: string;
  link?: string;
  source: SourceId;
  sourceLabel: string;
}

export interface ListKomikItem {
  title: string;
  image?: string;
  link: string;
  status?: string;
}
