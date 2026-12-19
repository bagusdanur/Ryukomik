import "server-only";

import { stickers } from "@/data/stickers";
import { socialQuery } from "@/lib/social/db";
import type {
  LiveChatMediaType,
  LiveChatMessage,
  LiveChatReplyRef,
} from "@/lib/social/liveChatBus";

const MAX_BODY_LENGTH = 280;
const KEEP_HISTORY_LIMIT = 400;
const STICKER_SET = new Set(stickers);
const ALLOWED_IMAGE_HOSTS = new Set(["i.ibb.co", "ibb.co", "ryukomik.com", "cdn.ryukomik.com"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

declare global {
  var __ryukomikLiveChatReadyV2: Promise<void> | undefined;
}

type RawLiveChatRow = {
  id: string;
  seq: string | number;
  user_id: string;
  body: string;
  media_url: string | null;
  media_type: string | null;
  reply_to_id: string | null;
  reply_to_user_id: string | null;
  reply_to_username: string | null;
  reply_to_excerpt: string | null;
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
  const mediaType: LiveChatMediaType | null =
    row.media_type === "sticker" || row.media_type === "image" ? row.media_type : null;
  const replyTo: LiveChatReplyRef | null = row.reply_to_id
    ? {
        id: row.reply_to_id,
        userId: row.reply_to_user_id || null,
        username: row.reply_to_username?.trim() || "Pembaca",
        excerpt: row.reply_to_excerpt?.trim() || "Pesan",
      }
    : null;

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
    body: row.body || "",
    mediaUrl: row.media_url || null,
    mediaType,
    replyTo,
    createdAt: row.created_at,
  };
}

export async function ensureLiveChatTable(): Promise<void> {
  if (!globalThis.__ryukomikLiveChatReadyV2) {
    globalThis.__ryukomikLiveChatReadyV2 = (async () => {
      await socialQuery(`
        create table if not exists live_chat_messages (
          id uuid primary key default gen_random_uuid(),
          seq bigserial not null,
          user_id uuid not null,
          body text not null default '',
          media_url text,
          media_type text,
          reply_to_id uuid,
          reply_to_user_id uuid,
          reply_to_username text,
          reply_to_excerpt text,
          created_at timestamptz not null default now()
        )
      `);
      await socialQuery(`alter table live_chat_messages add column if not exists media_url text`);
      await socialQuery(`alter table live_chat_messages add column if not exists media_type text`);
      await socialQuery(`alter table live_chat_messages add column if not exists reply_to_id uuid`);
      await socialQuery(`alter table live_chat_messages add column if not exists reply_to_user_id uuid`);
      await socialQuery(`alter table live_chat_messages add column if not exists reply_to_username text`);
      await socialQuery(`alter table live_chat_messages add column if not exists reply_to_excerpt text`);
      await socialQuery(`
        create index if not exists idx_live_chat_messages_seq
          on live_chat_messages (seq desc)
      `);
      await socialQuery(`
        create index if not exists idx_live_chat_messages_reply_user
          on live_chat_messages (reply_to_user_id, seq desc)
          where reply_to_user_id is not null
      `);
    })().catch((error) => {
      globalThis.__ryukomikLiveChatReadyV2 = undefined;
      throw error;
    });
  }
  await globalThis.__ryukomikLiveChatReadyV2;
}

export function cleanLiveChatBody(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, MAX_BODY_LENGTH);
}

export function validateLiveChatMedia(
  rawUrl: unknown,
  rawType: unknown,
): { mediaUrl: string | null; mediaType: LiveChatMediaType | null; error?: string } {
  if (!rawUrl) return { mediaUrl: null, mediaType: null };
  if (typeof rawUrl !== "string") return { mediaUrl: null, mediaType: null, error: "URL media tidak valid." };
  const url = rawUrl.trim();
  if (!url) return { mediaUrl: null, mediaType: null };

  const type: LiveChatMediaType = rawType === "sticker" ? "sticker" : "image";
  if (type === "sticker") {
    if (!STICKER_SET.has(url)) {
      return { mediaUrl: null, mediaType: null, error: "Stiker tidak terdaftar." };
    }
    return { mediaUrl: url, mediaType: "sticker" };
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") {
      return { mediaUrl: null, mediaType: null, error: "Gambar harus menggunakan HTTPS." };
    }
    const host = parsed.hostname.toLowerCase();
    const isAllowed =
      ALLOWED_IMAGE_HOSTS.has(host) ||
      host.endsWith(".ibb.co") ||
      host.endsWith(".ryukomik.com");
    if (!isAllowed) {
      return { mediaUrl: null, mediaType: null, error: "Sumber gambar tidak diizinkan." };
    }
    return { mediaUrl: parsed.toString(), mediaType: "image" };
  } catch {
    return { mediaUrl: null, mediaType: null, error: "URL gambar tidak valid." };
  }
}

export async function listLiveChatMessages(limit = 60): Promise<LiveChatMessage[]> {
  await ensureLiveChatTable();
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const { rows } = await socialQuery<RawLiveChatRow>(
    `select m.id,
            m.seq,
            m.user_id,
            m.body,
            m.media_url,
            m.media_type,
            m.reply_to_id,
            m.reply_to_user_id,
            m.reply_to_username,
            m.reply_to_excerpt,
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

export async function countUnreadLiveChatReplies(
  userId: string,
  sinceSeq: number,
): Promise<{ unreadReplies: number; latestSeq: number }> {
  await ensureLiveChatTable();
  const safeSince = Number.isFinite(sinceSeq) && sinceSeq > 0 ? Math.floor(sinceSeq) : 0;
  const { rows } = await socialQuery<{ unread_replies: string; latest_seq: string | null }>(
    `select
       (select count(*)::text
          from live_chat_messages
         where reply_to_user_id = $1
           and user_id <> $1
           and seq > $2) as unread_replies,
       (select max(seq)::text from live_chat_messages) as latest_seq`,
    [userId, safeSince],
  );
  return {
    unreadReplies: Number(rows[0]?.unread_replies || 0),
    latestSeq: Number(rows[0]?.latest_seq || 0),
  };
}

export async function createLiveChatMessage(input: {
  userId: string;
  body: string;
  mediaUrl: string | null;
  mediaType: LiveChatMediaType | null;
  replyToId?: string | null;
}): Promise<LiveChatMessage> {
  await ensureLiveChatTable();

  let replyToId: string | null = null;
  let replyToUserId: string | null = null;
  let replyToUsername: string | null = null;
  let replyToExcerpt: string | null = null;

  if (input.replyToId && UUID.test(input.replyToId)) {
    const target = await socialQuery<{
      id: string;
      user_id: string;
      body: string;
      media_type: string | null;
      username: string | null;
    }>(
      `select m.id, m.user_id, m.body, m.media_type, p.username
         from live_chat_messages m
         left join social_profiles p on p.user_id = m.user_id
        where m.id = $1
        limit 1`,
      [input.replyToId],
    );
    const ref = target.rows[0];
    if (ref) {
      replyToId = ref.id;
      replyToUserId = ref.user_id;
      replyToUsername = ref.username?.trim() || "Pembaca";
      const snippet = (ref.body || "").trim();
      replyToExcerpt = snippet
        ? snippet.slice(0, 80)
        : ref.media_type === "sticker"
          ? "[Stiker]"
          : "[Gambar]";
    }
  }

  const { rows } = await socialQuery<RawLiveChatRow>(
    `with inserted as (
       insert into live_chat_messages (
         user_id,
         body,
         media_url,
         media_type,
         reply_to_id,
         reply_to_user_id,
         reply_to_username,
         reply_to_excerpt
       )
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       returning id, seq, user_id, body, media_url, media_type,
                 reply_to_id, reply_to_user_id, reply_to_username, reply_to_excerpt,
                 created_at
     )
     select i.id,
            i.seq,
            i.user_id,
            i.body,
            i.media_url,
            i.media_type,
            i.reply_to_id,
            i.reply_to_user_id,
            i.reply_to_username,
            i.reply_to_excerpt,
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
    [
      input.userId,
      input.body,
      input.mediaUrl,
      input.mediaType,
      replyToId,
      replyToUserId,
      replyToUsername,
      replyToExcerpt,
    ],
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
