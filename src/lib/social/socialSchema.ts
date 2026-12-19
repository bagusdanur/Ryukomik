import "server-only";

import { socialQuery } from "@/lib/social/db";

declare global {
  var __ryukomikSocialExtrasReady: Promise<void> | undefined;
}

/**
 * Inisialisasi kolom & tabel tambahan fitur sosial ala X/Twitter secara idempoten:
 * - social_posts.reposts_count
 * - social_post_reposts
 * - social_profiles.pinned_post_id
 */
export async function ensureSocialExtras(): Promise<void> {
  if (!globalThis.__ryukomikSocialExtrasReady) {
    globalThis.__ryukomikSocialExtrasReady = (async () => {
      await socialQuery(
        `alter table social_posts add column if not exists reposts_count int not null default 0`,
      );
      await socialQuery(`
        create table if not exists social_post_reposts (
          post_id uuid not null,
          user_id uuid not null,
          created_at timestamptz not null default now(),
          primary key (post_id, user_id)
        )
      `);
      await socialQuery(`
        create index if not exists idx_social_post_reposts_user
          on social_post_reposts (user_id, created_at desc)
      `);
      await socialQuery(
        `alter table social_profiles add column if not exists pinned_post_id uuid`,
      );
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
