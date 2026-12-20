import "server-only";

/**
 * Bus event Live Chat global (in-memory) untuk dorongan real-time lewat SSE.
 * Karena frontend berjalan sebagai satu proses PM2 (fork), bus memori sudah
 * sangat ringan dan tidak membutuhkan Redis.
 */

export type LiveChatMediaType = "image" | "sticker";

export type LiveChatReplyRef = {
  id: string;
  userId: string | null;
  username: string;
  excerpt: string;
};

export type LiveChatReactions = Record<string, string[]>;

export type LiveChatMessage = {
  id: string;
  userId: string;
  username: string;
  avatarUrl: string | null;
  avatarBorder: string | null;
  role: string | null;
  isPremium: boolean;
  isScanlator: boolean;
  level: number;
  nameColor: string | null;
  profileTitle: string | null;
  body: string;
  mediaUrl: string | null;
  mediaType: LiveChatMediaType | null;
  replyTo: LiveChatReplyRef | null;
  reactions?: LiveChatReactions;
  isPinned?: boolean;
  createdAt: string;
  seq: number;
};

export type LiveChatSignal =
  | { kind: "message"; message: LiveChatMessage }
  | { kind: "delete"; id: string }
  | { kind: "reaction"; id: string; reactions: LiveChatReactions }
  | { kind: "pin"; pinned: LiveChatMessage | null }
  | { kind: "presence"; online: number };

type Listener = (signal: LiveChatSignal) => void;

type LiveChatBus = {
  listeners: Set<Listener>;
  lastSentByUser: Map<string, number>;
};

const globalForLiveChat = globalThis as unknown as { __ryukomikLiveChatBus?: LiveChatBus };
const bus: LiveChatBus =
  globalForLiveChat.__ryukomikLiveChatBus ??
  (globalForLiveChat.__ryukomikLiveChatBus = {
    listeners: new Set(),
    lastSentByUser: new Map(),
  });

export function subscribeLiveChat(listener: Listener): () => void {
  bus.listeners.add(listener);
  publishLiveChat({ kind: "presence", online: bus.listeners.size });
  return () => {
    bus.listeners.delete(listener);
    publishLiveChat({ kind: "presence", online: bus.listeners.size });
  };
}

export function publishLiveChat(signal: LiveChatSignal): void {
  for (const listener of bus.listeners) {
    try {
      listener(signal);
    } catch {
      /* satu listener gagal tidak menghentikan listener lain */
    }
  }
}

export function liveChatOnlineCount(): number {
  return bus.listeners.size;
}

/** Cooldown anti-spam per user (default 2 detik). Mengembalikan sisa ms jika masih cooldown. */
export function checkLiveChatCooldown(userId: string, cooldownMs = 2_000): number {
  const now = Date.now();
  const prev = bus.lastSentByUser.get(userId) ?? 0;
  const remaining = prev + cooldownMs - now;
  if (remaining > 0) return remaining;

  bus.lastSentByUser.set(userId, now);
  if (bus.lastSentByUser.size > 2_000) {
    const cutoff = now - 60_000;
    for (const [key, ts] of bus.lastSentByUser.entries()) {
      if (ts < cutoff) bus.lastSentByUser.delete(key);
    }
  }
  return 0;
}
