import "server-only";

import { socialQuery } from "@/lib/social/db";

declare global {
  var __ryukomikSocialExtrasReady: Promise<void> | undefined;
}

/**
 * Verifikasi kolom & tabel tambahan fitur sosial ala X/Twitter secara aman.
 * Hanya mencoba DDL jika kolom belum ada; tidak melempar error hak milik tabel
 * saat kolom sudah dibuat lewat migrasi postgres.
 */
export async function ensureSocialExtras(): Promise<void> {
  if (!globalThis.__ryukomikSocialExtrasReady) {
    globalThis.__ryukomikSocialExtrasReady = (async () => {
      const check = await socialQuery<{ has_reposts: boolean; has_pinned: boolean; has_comm_pin: boolean }>(
        `select
           exists(
             select 1 from information_schema.columns
              where table_name = 'social_posts' and column_name = 'reposts_count'
           ) as has_reposts,
           exists(
             select 1 from information_schema.columns
              where table_name = 'social_profiles' and column_name = 'pinned_post_id'
           ) as has_pinned,
           exists(
             select 1 from information_schema.columns
              where table_name = 'social_posts' and column_name = 'is_community_pinned'
           ) as has_comm_pin`,
      );
      if (!check.rows[0]?.has_reposts) {
        await socialQuery(
          `alter table social_posts add column if not exists reposts_count int not null default 0`,
        ).catch(() => undefined);
      }
      if (!check.rows[0]?.has_pinned) {
        await socialQuery(
          `alter table social_profiles add column if not exists pinned_post_id uuid`,
        ).catch(() => undefined);
      }
      if (!check.rows[0]?.has_comm_pin) {
        await socialQuery(
          `alter table social_posts
             add column if not exists is_community_pinned boolean not null default false,
             add column if not exists community_pinned_at timestamptz,
             add column if not exists community_pinned_by uuid`,
        ).catch(() => undefined);
      }
      await socialQuery(`
        create table if not exists social_post_reposts (
          post_id uuid not null,
          user_id uuid not null,
          created_at timestamptz not null default now(),
          primary key (post_id, user_id)
        )
      `).catch(() => undefined);
    })().catch((error) => {
      globalThis.__ryukomikSocialExtrasReady = undefined;
      throw error;
    });
  }
  await globalThis.__ryukomikSocialExtrasReady;
}

/** Ekstrak daftar username unik yang di-mention (@username) maksimal 5 per posting. */
export function extractMentions(content: string): string[] {
  const found = new Set<string>();
  const regex = /(?:^|[\s(])@([a-zA-Z0-9._-]{2,32})/g;
  for (const match of content.matchAll(regex)) {
    const raw = (match[1] || "").replace(/[.,!?;:]+$/, "");
    if (raw.length >= 2) found.add(raw.toLowerCase());
    if (found.size >= 5) break;
  }
  return Array.from(found);
}
