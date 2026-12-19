import "server-only";

import { socialQuery } from "@/lib/social/db";
import type { LiveChatMessage } from "@/lib/social/liveChatBus";

const MAX_BODY_LENGTH = 280;
const KEEP_HISTORY_LIMIT = 400;

declare global {
  var __ryukomikLiveChatReady: Promise<void> | undefined;
}

type RawLiveChatRow = {
  id: string;
  seq: string | number;
  user_id: string;
  body: string;
  created_at: string;
  username: string | null;
  avatar_url: string | null;
  avatar_border: string | null;
  role: string | null;
  is_premium: boolean | null;
  is_scanlator: boolean | null;
  level: number | null;
  name_color: string | null;
  profile_title: string | null;
};

function mapRow(row: RawLiveChatRow): LiveChatMessage {
  return {
    id: row.id,
    seq: Number(row.seq),
    userId: row.user_id,
    username: row.username?.trim() || "Pembaca",
    avatarUrl: row.avatar_url || null,
    avatarBorder: row.avatar_border || null,
    role: row.role || null,
    isPremium: Boolean(row.is_premium),
    isScanlator: Boolean(row.is_scanlator),
    level: Number(row.level) || 1,
    nameColor: row.name_color || null,
    profileTitle: row.profile_title || null,
    body: row.body,
    createdAt: row.created_at,
  };
}

export async function ensureLiveChatTable(): Promise<void> {
  if (!globalThis.__ryukomikLiveChatReady) {
    globalThis.__ryukomikLiveChatReady = (async () => {
      await socialQuery(`
        create table if not exists live_chat_messages (
          id uuid primary key default gen_random_uuid(),
          seq bigserial not null,
          user_id uuid not null,
          body text not null,
          created_at timestamptz not null default now()
        )
      `);
      await socialQuery(`
        create index if not exists idx_live_chat_messages_seq
          on live_chat_messages (seq desc)
      `);
    })().catch((error) => {
      globalThis.__ryukomikLiveChatReady = undefined;
      throw error;
    });
  }
  await globalThis.__ryukomikLiveChatReady;
}

export function cleanLiveChatBody(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, MAX_BODY_LENGTH);
}

export async function listLiveChatMessages(limit = 60): Promise<LiveChatMessage[]> {
  await ensureLiveChatTable();
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const { rows } = await socialQuery<RawLiveChatRow>(
    `select m.id,
            m.seq,
            m.user_id,
            m.body,
            m.created_at,
            p.username,
            p.avatar_url,
            p.avatar_border,
            p.role,
            p.is_premium,
            p.level,
            p.name_color,
            p.profile_title,
            exists (
              select 1 from scanlator_profiles s
               where s.user_id = m.user_id and s.status <> 'revoked'
            ) as is_scanlator
       from live_chat_messages m
       left join social_profiles p on p.user_id = m.user_id
      order by m.seq desc
      limit $1`,
    [safeLimit],
  );
  return rows.map(mapRow).reverse();
}

export async function createLiveChatMessage(
  userId: string,
  body: string,
): Promise<LiveChatMessage> {
  await ensureLiveChatTable();
  const { rows } = await socialQuery<RawLiveChatRow>(
    `with inserted as (
       insert into live_chat_messages (user_id, body)
       values ($1, $2)
       returning id, seq, user_id, body, created_at
     )
     select i.id,
            i.seq,
            i.user_id,
            i.body,
            i.created_at,
            p.username,
            p.avatar_url,
            p.avatar_border,
            p.role,
            p.is_premium,
            p.level,
            p.name_color,
            p.profile_title,
            exists (
              select 1 from scanlator_profiles s
               where s.user_id = i.user_id and s.status <> 'revoked'
            ) as is_scanlator
       from inserted i
       left join social_profiles p on p.user_id = i.user_id`,
    [userId, body],
  );

  // Jaga tabel tetap ringkas di latar belakang tanpa menahan respons user.
  void socialQuery(
    `delete from live_chat_messages
      where seq < coalesce(
        (select seq from live_chat_messages order by seq desc offset $1 limit 1),
        0
      )`,
    [KEEP_HISTORY_LIMIT],
  ).catch(() => undefined);

  return mapRow(rows[0]);
}

export async function deleteLiveChatMessage(
  messageId: string,
  requesterId: string,
  canModerate: boolean,
): Promise<boolean> {
  await ensureLiveChatTable();
  const result = canModerate
    ? await socialQuery<{ id: string }>(
        "delete from live_chat_messages where id = $1 returning id",
        [messageId],
      )
    : await socialQuery<{ id: string }>(
        "delete from live_chat_messages where id = $1 and user_id = $2 returning id",
        [messageId, requesterId],
      );
  return (result.rowCount ?? 0) > 0;
}
