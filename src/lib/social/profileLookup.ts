import "server-only";

import { socialQuery } from "@/lib/social/db";

/**
 * Baca data tampilan profil dari database LOKAL sekaligus (batch), untuk
 * menggantikan `join profiles(...)` di Supabase pada jalur komentar.
 *
 * Satu query untuk seluruh halaman — bukan satu query per komentar — dan nol
 * egress Supabase. `xp` sengaja tidak ada di sini: kolom itu hanya hidup di
 * Supabase, jadi UI yang membutuhkannya harus menangani nilai kosong.
 */
export type SocialProfileLite = {
  user_id: string;
  username: string;
  avatar_url: string | null;
  level: number;
  xp: number;
  role: string | null;
  is_scanlator?: boolean | null;
  is_premium: boolean;
  total_reads: number;
  avatar_border: string | null;
  banner_url?: string | null;
  banner_preset?: string | null;
  name_color?: string | null;
  comment_bubble?: string | null;
  profile_title?: string | null;
  equipped_emblems?: string[] | null;
};

export async function getSocialProfiles(
  userIds: Array<string | null | undefined>,
): Promise<Map<string, SocialProfileLite>> {
  const ids = Array.from(new Set(userIds.filter((id): id is string => Boolean(id))));
  if (!ids.length) return new Map();

  try {
    const { rows } = await socialQuery<SocialProfileLite>(
      `select p.user_id, p.username, p.avatar_url, p.level, coalesce(p.xp, 0) as xp, p.role, p.is_premium,
              coalesce(p.total_reads, 0) as total_reads, p.avatar_border,
              p.banner_url, p.banner_preset,
              p.name_color, p.comment_bubble, p.profile_title,
              coalesce(p.equipped_emblems, '{}'::text[]) as equipped_emblems,
              exists (
                select 1 from scanlator_profiles s
                 where s.user_id = p.user_id and s.status <> 'revoked'
              ) as is_scanlator
         from social_profiles p
        where p.user_id = any($1::uuid[])`,
      [ids],
    );
    return new Map(rows.map((row) => [String(row.user_id), row]));
  } catch (error) {
    // Data pelengkap tampilan: jangan runtuhkan halaman komentar.
    console.error("[profile-lookup] gagal:", error instanceof Error ? error.message : error);
    return new Map();
  }
}
