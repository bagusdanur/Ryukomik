import "server-only";

import { stickers } from "@/data/stickers";
import { socialQuery } from "@/lib/social/db";
import type {
  LiveChatMediaType,
  LiveChatMessage,
  LiveChatReactions,
  LiveChatReplyRef,
} from "@/lib/social/liveChatBus";

const MAX_BODY_LENGTH = 280;
const KEEP_HISTORY_LIMIT = 400;
const STICKER_SET = new Set(stickers);
const ALLOWED_IMAGE_HOSTS = new Set(["i.ibb.co", "ibb.co", "ryukomik.com", "v1.ryukomik.com", "cdn.ryukomik.com"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const LIVE_CHAT_EMOJIS = ["👍", "❤️", "😂", "🔥", "😮", "😭"] as const;
const EMOJI_SET = new Set<string>(LIVE_CHAT_EMOJIS);

declare global {
  var __ryukomikLiveChatReadyV3: Promise<void> | undefined;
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
  reactions?: Record<string, unknown> | null;
  is_pinned?: boolean | null;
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

function normalizeReactions(raw: unknown): LiveChatReactions {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: LiveChatReactions = {};
  for (const [emoji, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!EMOJI_SET.has(emoji) || !Array.isArray(list)) continue;
    const clean = list.filter((x): x is string => typeof x === "string" && x.length > 0).slice(0, 60);
    if (clean.length) out[emoji] = clean;
  }
  return out;
}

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
    reactions: normalizeReactions(row.reactions),
    isPinned: Boolean(row.is_pinned),
    createdAt: row.created_at,
  };
}

export async function ensureLiveChatTable(): Promise<void> {
  if (!globalThis.__ryukomikLiveChatReadyV3) {
    globalThis.__ryukomikLiveChatReadyV3 = (async () => {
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
          reactions jsonb not null default '{}'::jsonb,
          is_pinned boolean not null default false,
          pinned_at timestamptz,
          created_at timestamptz not null default now()
        )
      `);
      await socialQuery(`alter table live_chat_messages add column if not exists media_url text`);
      await socialQuery(`alter table live_chat_messages add column if not exists media_type text`);
      await socialQuery(`alter table live_chat_messages add column if not exists reply_to_id uuid`);
      await socialQuery(`alter table live_chat_messages add column if not exists reply_to_user_id uuid`);
      await socialQuery(`alter table live_chat_messages add column if not exists reply_to_username text`);
      await socialQuery(`alter table live_chat_messages add column if not exists reply_to_excerpt text`);
      await socialQuery(`alter table live_chat_messages add column if not exists reactions jsonb not null default '{}'::jsonb`);
      await socialQuery(`alter table live_chat_messages add column if not exists is_pinned boolean not null default false`);
      await socialQuery(`alter table live_chat_messages add column if not exists pinned_at timestamptz`);
      await socialQuery(`
        create table if not exists live_chat_mutes (
          user_id uuid primary key,
          muted_until timestamptz not null,
          reason text,
          muted_by uuid,
          created_at timestamptz not null default now()
        )
      `);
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
      globalThis.__ryukomikLiveChatReadyV3 = undefined;
      throw error;
    });
  }
  await globalThis.__ryukomikLiveChatReadyV3;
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

const MESSAGE_SELECT = `
  select m.id,
         m.seq,
         m.user_id,
         m.body,
         m.media_url,
         m.media_type,
         m.reply_to_id,
         m.reply_to_user_id,
         m.reply_to_username,
         m.reply_to_excerpt,
         m.reactions,
         m.is_pinned,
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
`;

export async function listLiveChatMessages(limit = 60): Promise<LiveChatMessage[]> {
  await ensureLiveChatTable();
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const { rows } = await socialQuery<RawLiveChatRow>(
    `${MESSAGE_SELECT}
      order by m.seq desc
      limit $1`,
    [safeLimit],
  );
  return rows.map(mapRow).reverse();
}

export async function getPinnedLiveChatMessage(): Promise<LiveChatMessage | null> {
  await ensureLiveChatTable();
  const { rows } = await socialQuery<RawLiveChatRow>(
    `${MESSAGE_SELECT}
      where m.is_pinned = true
      order by m.pinned_at desc nulls last, m.seq desc
      limit 1`,
  );
  return rows[0] ? mapRow(rows[0]) : null;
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

export async function getLiveChatMute(
  userId: string,
): Promise<{ mutedUntil: string; reason: string | null } | null> {
  await ensureLiveChatTable();
  const { rows } = await socialQuery<{ muted_until: string; reason: string | null }>(
    `select muted_until, reason
       from live_chat_mutes
      where user_id = $1 and muted_until > now()
      limit 1`,
    [userId],
  );
  if (!rows[0]) return null;
  return { mutedUntil: rows[0].muted_until, reason: rows[0].reason || null };
}

export async function setLiveChatMute(
  targetUserId: string,
  minutes: number,
  mutedBy: string,
  reason?: string | null,
): Promise<{ mutedUntil: string | null }> {
  await ensureLiveChatTable();
  if (minutes <= 0) {
    await socialQuery("delete from live_chat_mutes where user_id = $1", [targetUserId]);
    return { mutedUntil: null };
  }
  const safeMins = Math.min(24 * 60, Math.max(1, Math.floor(minutes)));
  const { rows } = await socialQuery<{ muted_until: string }>(
    `insert into live_chat_mutes (user_id, muted_until, reason, muted_by, created_at)
     values ($1, now() + ($2::int * interval '1 minute'), $3, $4, now())
     on conflict (user_id) do update
       set muted_until = excluded.muted_until,
           reason = excluded.reason,
           muted_by = excluded.muted_by,
           created_at = now()
     returning muted_until`,
    [targetUserId, safeMins, reason?.trim().slice(0, 140) || null, mutedBy],
  );
  return { mutedUntil: rows[0]?.muted_until ?? null };
}

export async function toggleLiveChatReaction(
  messageId: string,
  userId: string,
  emoji: string,
): Promise<LiveChatReactions | null> {
  await ensureLiveChatTable();
  if (!EMOJI_SET.has(emoji)) return null;

  const { rows } = await socialQuery<{ reactions: unknown }>(
    "select reactions from live_chat_messages where id = $1 limit 1",
    [messageId],
  );
  if (!rows[0]) return null;

  const current = normalizeReactions(rows[0].reactions);
  const existing = current[emoji] ? [...current[emoji]] : [];
  const idx = existing.indexOf(userId);
  if (idx >= 0) {
    existing.splice(idx, 1);
  } else if (existing.length < 60) {
    existing.push(userId);
  }

  if (existing.length > 0) current[emoji] = existing;
  else delete current[emoji];

  await socialQuery(
    "update live_chat_messages set reactions = $2::jsonb where id = $1",
    [messageId, JSON.stringify(current)],
  );
  return current;
}

export async function setLiveChatPin(messageId: string | null): Promise<LiveChatMessage | null> {
  await ensureLiveChatTable();
  await socialQuery("update live_chat_messages set is_pinned = false, pinned_at = null where is_pinned = true");
  if (!messageId) return null;
  await socialQuery(
    "update live_chat_messages set is_pinned = true, pinned_at = now() where id = $1",
    [messageId],
  );
  return getPinnedLiveChatMessage();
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
                 reactions, is_pinned, created_at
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
            i.reactions,
            i.is_pinned,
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

  // Jaga tabel tetap ringkas tanpa pernah menghapus pesan yang sedang di-pin admin.
  void socialQuery(
    `delete from live_chat_messages
      where is_pinned = false
        and seq < coalesce(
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
): Promise<{ deleted: boolean; wasPinned: boolean }> {
  await ensureLiveChatTable();
  const result = canModerate
    ? await socialQuery<{ id: string; is_pinned: boolean }>(
        "delete from live_chat_messages where id = $1 returning id, is_pinned",
        [messageId],
      )
    : await socialQuery<{ id: string; is_pinned: boolean }>(
        "delete from live_chat_messages where id = $1 and user_id = $2 returning id, is_pinned",
        [messageId, requesterId],
      );
  return {
    deleted: (result.rowCount ?? 0) > 0,
    wasPinned: Boolean(result.rows[0]?.is_pinned),
  };
}
