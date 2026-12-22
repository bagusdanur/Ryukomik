"use client";

import Link from "next/link";
import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  FiArrowDown,
  FiCornerUpLeft,
  FiImage,
  FiLogIn,
  FiSend,
  FiSmile,
  FiTrash2,
  FiVolumeX,
  FiX,
} from "react-icons/fi";
import { BsPinAngle, BsPinAngleFill } from "react-icons/bs";
import { AuthContext } from "@/components/auth/AuthProvider";
import { stickers } from "@/data/stickers";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { getSession } from "@/lib/auth/getSession";
import { resolveMurimRank } from "@/lib/cosmetics";
import { socialFetch, socialRead } from "@/lib/social/client";
import type { LiveChatMessage, LiveChatReactions } from "@/lib/social/liveChatBus";

export const LIVE_CHAT_SEEN_SEQ_KEY = "rk_livechat_seen_seq";

type LiveChatListResponse = {
  messages: LiveChatMessage[];
  pinned?: LiveChatMessage | null;
  online: number;
  viewer?: {
    userId: string | null;
    username?: string | null;
    isMod: boolean;
    mutedUntil?: string | null;
  };
};

type Props = {
  onOnlineChange?: (count: number) => void;
  onUnreadRepliesChange?: (count: number) => void;
  onNavigateProfile?: () => void;
};

const GROUP_WINDOW_MS = 2 * 60 * 1000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const QUICK_EMOJIS = ["👍", "❤️", "😂", "🔥", "😮", "😭"] as const;
const MUTE_PRESETS = [
  { label: "5m", minutes: 5 },
  { label: "15m", minutes: 15 },
  { label: "1j", minutes: 60 },
  { label: "24j", minutes: 1440 },
] as const;

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function shouldGroup(prev: LiveChatMessage | undefined, curr: LiveChatMessage): boolean {
  if (!prev || prev.userId !== curr.userId) return false;
  if (curr.replyTo) return false;
  const prevMs = new Date(prev.createdAt).getTime();
  const currMs = new Date(curr.createdAt).getTime();
  if (Number.isNaN(prevMs) || Number.isNaN(currMs)) return false;
  return currMs - prevMs >= 0 && currMs - prevMs <= GROUP_WINDOW_MS;
}

function saveSeenSeq(seq: number) {
  if (!Number.isFinite(seq) || seq <= 0) return;
  try {
    const prev = Number(localStorage.getItem(LIVE_CHAT_SEEN_SEQ_KEY) || "0");
    if (seq > prev) localStorage.setItem(LIVE_CHAT_SEEN_SEQ_KEY, String(seq));
  } catch {
    /* abaikan */
  }
}

function isMentioned(body: string, username: string | null): boolean {
  if (!body || !username) return false;
  const clean = username.trim().toLowerCase();
  if (!clean) return false;
  const handle = clean.replace(/\s+/g, "_");
  const lower = body.toLowerCase();
  return lower.includes(`@${clean}`) || lower.includes(`@${handle}`);
}

function renderFormattedBody(body: string, myUsername: string | null) {
  const parts = body.split(/(@[A-Za-z0-9_.\-]{2,32})/g);
  const myClean = myUsername?.trim().toLowerCase() || "";
  const myHandle = myClean.replace(/\s+/g, "_");

  return parts.map((part, idx) => {
    if (part.startsWith("@") && part.length > 2) {
      const target = part.slice(1).toLowerCase();
      const hitsMe = Boolean(myClean && (target === myClean || target === myHandle));
      return (
        <span
          key={idx}
          className={
            hitsMe
              ? "rounded bg-[color:color-mix(in_srgb,var(--accent-2)_22%,transparent)] px-1 font-bold text-[var(--accent-2)]"
              : "font-bold text-[var(--accent-2)]"
          }
        >
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function LiveChatPanel({
  onOnlineChange,
  onUnreadRepliesChange,
  onNavigateProfile,
}: Props) {
  const { user: localUser } = useContext(AuthContext);
  const { user: supaUser } = useSupabaseUser();
  const user = localUser || supaUser;

  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [pinned, setPinned] = useState<LiveChatMessage | null>(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [viewerUsername, setViewerUsername] = useState<string | null>(null);
  const [isMod, setIsMod] = useState(false);
  const [mutedUntil, setMutedUntil] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [unreadBelow, setUnreadBelow] = useState(false);
  const [unreadReplyBelow, setUnreadReplyBelow] = useState(false);

  const [replyTo, setReplyTo] = useState<LiveChatMessage | null>(null);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [reactPickerFor, setReactPickerFor] = useState<string | null>(null);
  const [muteTarget, setMuteTarget] = useState<{ userId: string; username: string } | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pinnedToBottomRef = useRef(true);
  const currentUserIdRef = useRef<string | null>(null);
  const viewerUsernameRef = useRef<string | null>(null);

  const currentUserId = viewerId || user?.id || null;
  currentUserIdRef.current = currentUserId;
  viewerUsernameRef.current = viewerUsername;

  const flashNotice = useCallback((text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice((prev) => (prev === text ? "" : prev)), 2800);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    pinnedToBottomRef.current = true;
    setUnreadBelow(false);
    setUnreadReplyBelow(false);
  }, []);

  const jumpToMessage = useCallback((messageId: string) => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-chat-id="${messageId}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedId(messageId);
    window.setTimeout(() => {
      setHighlightedId((prev) => (prev === messageId ? null : prev));
    }, 1500);
  }, []);

  const handleScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distance < 64;
    pinnedToBottomRef.current = nearBottom;
    if (nearBottom) {
      setUnreadBelow(false);
      setUnreadReplyBelow(false);
    }
  }, []);

  // Daftar user aktif terbaru untuk autocomplete @mention
  const recentUsers = useMemo(() => {
    const seen = new Map<string, { username: string; avatarUrl: string | null }>();
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      if (!m.username || m.userId === currentUserId) continue;
      const key = m.username.toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, { username: m.username, avatarUrl: m.avatarUrl });
      }
      if (seen.size >= 24) break;
    }
    return [...seen.values()];
  }, [messages, currentUserId]);

  const mentionMatch = useMemo(() => {
    const m = draft.match(/(?:^|\s)@([A-Za-z0-9_.\-]{0,24})$/);
    return m ? m[1].toLowerCase() : null;
  }, [draft]);

  const mentionSuggestions = useMemo(() => {
    if (mentionMatch === null) return [];
    return recentUsers
      .filter((u) => {
        const lower = u.username.toLowerCase();
        const handle = lower.replace(/\s+/g, "_");
        return !mentionMatch || lower.includes(mentionMatch) || handle.includes(mentionMatch);
      })
      .slice(0, 5);
  }, [mentionMatch, recentUsers]);

  const insertMention = (username: string) => {
    const token = username.replace(/\s+/g, "_");
    setDraft((prev) => prev.replace(/(^|\s)@[A-Za-z0-9_.\-]{0,24}$/, `$1@${token} `));
    inputRef.current?.focus();
  };

  // Muat riwayat awal & tandai balasan sudah dibaca.
  useEffect(() => {
    let active = true;
    setLoading(true);
    socialRead<LiveChatListResponse>("/api/social/live-chat")
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data.messages) ? data.messages : [];
        setMessages(list);
        setPinned(data.pinned ?? null);
        setViewerId(data.viewer?.userId ?? user?.id ?? null);
        setViewerUsername(data.viewer?.username ?? null);
        setIsMod(Boolean(data.viewer?.isMod));
        setMutedUntil(data.viewer?.mutedUntil ?? null);
        if (typeof data.online === "number") onOnlineChange?.(data.online);
        const latest = list[list.length - 1]?.seq || 0;
        if (latest > 0) saveSeenSeq(latest);
        onUnreadRepliesChange?.(0);
        setError("");
        window.setTimeout(() => scrollToBottom("auto"), 30);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Gagal memuat live chat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onOnlineChange, onUnreadRepliesChange, scrollToBottom, user?.id]);

  // Koneksi SSE real-time hanya aktif selama tab Live Chat dibuka.
  useEffect(() => {
    const es = new EventSource("/api/social/live-chat/stream");

    es.addEventListener("ready", (event) => {
      setConnected(true);
      try {
        const data = JSON.parse((event as MessageEvent).data) as { online?: number };
        if (typeof data.online === "number") onOnlineChange?.(data.online);
      } catch {
        /* abaikan */
      }
    });

    es.addEventListener("presence", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { online?: number };
        if (typeof data.online === "number") onOnlineChange?.(data.online);
      } catch {
        /* abaikan */
      }
    });

    es.addEventListener("message", (event) => {
      try {
        const incoming = JSON.parse((event as MessageEvent).data) as LiveChatMessage;
        if (!incoming?.id) return;
        saveSeenSeq(incoming.seq);
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          const next = [...prev, incoming];
          return next.length > 100 ? next.slice(next.length - 100) : next;
        });

        const me = currentUserIdRef.current;
        const isDirectPing =
          Boolean(me && incoming.userId !== me) &&
          (incoming.replyTo?.userId === me ||
            isMentioned(incoming.body, viewerUsernameRef.current));

        if (pinnedToBottomRef.current) {
          window.setTimeout(() => scrollToBottom("smooth"), 20);
        } else {
          setUnreadBelow(true);
          if (isDirectPing) setUnreadReplyBelow(true);
        }
      } catch {
        /* abaikan */
      }
    });

    es.addEventListener("delete", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as { id?: string };
        if (!data.id) return;
        setMessages((prev) => prev.filter((m) => m.id !== data.id));
        setPinned((prev) => (prev?.id === data.id ? null : prev));
      } catch {
        /* abaikan */
      }
    });

    es.addEventListener("reaction", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          id?: string;
          reactions?: LiveChatReactions;
        };
        if (!data.id || !data.reactions) return;
        setMessages((prev) =>
          prev.map((m) => (m.id === data.id ? { ...m, reactions: data.reactions } : m)),
        );
      } catch {
        /* abaikan */
      }
    });

    es.addEventListener("pin", (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data) as {
          pinned?: LiveChatMessage | null;
        };
        const nextPinned = data.pinned ?? null;
        setPinned(nextPinned);
        setMessages((prev) =>
          prev.map((m) => ({ ...m, isPinned: Boolean(nextPinned && m.id === nextPinned.id) })),
        );
      } catch {
        /* abaikan */
      }
    });

    es.onerror = () => {
      setConnected(false);
    };

    return () => {
      es.close();
      setConnected(false);
    };
  }, [onOnlineChange, scrollToBottom]);

  const sendPayload = async (payload: {
    body?: string;
    mediaUrl?: string | null;
    mediaType?: "image" | "sticker" | null;
    replyToId?: string | null;
  }) => {
    setSending(true);
    setError("");
    try {
      const result = await socialFetch<{ message: LiveChatMessage }>("/api/social/live-chat", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setDraft("");
      setPendingImageUrl(null);
      setReplyTo(null);
      setStickerOpen(false);
      if (result.message?.id) {
        saveSeenSeq(result.message.seq);
        setMessages((prev) => {
          if (prev.some((m) => m.id === result.message.id)) return prev;
          const next = [...prev, result.message];
          return next.length > 100 ? next.slice(next.length - 100) : next;
        });
      }
      window.setTimeout(() => scrollToBottom("smooth"), 20);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mengirim pesan.");
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if ((!text && !pendingImageUrl) || sending || uploadingImage) return;

    await sendPayload({
      body: text,
      mediaUrl: pendingImageUrl,
      mediaType: pendingImageUrl ? "image" : null,
      replyToId: replyTo?.id ?? null,
    });
  };

  const handlePickSticker = async (stickerUrl: string) => {
    if (sending) return;
    await sendPayload({
      body: "",
      mediaUrl: stickerUrl,
      mediaType: "sticker",
      replyToId: replyTo?.id ?? null,
    });
  };

  const handleImageFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError("Format gambar harus JPG, PNG, WebP, atau GIF.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Ukuran gambar maksimal 8 MB.");
      return;
    }

    setUploadingImage(true);
    setStickerOpen(false);
    setError("");
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Login diperlukan untuk mengirim gambar.");

      const form = new FormData();
      form.append("image", file);
      const response = await fetch("/api/images/upload", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        body: form,
      });
      const json = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !json.url) {
        throw new Error(json.error || "Upload gambar gagal.");
      }
      setPendingImageUrl(json.url);
      inputRef.current?.focus();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Upload gambar gagal.");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleToggleReaction = async (messageId: string, emoji: string) => {
    if (!user) return;
    setReactPickerFor(null);
    try {
      const res = await socialFetch<{ reactions: LiveChatReactions }>("/api/social/live-chat", {
        method: "PATCH",
        body: JSON.stringify({ action: "react", messageId, emoji }),
      });
      if (res.reactions) {
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, reactions: res.reactions } : m)),
        );
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal memberi reaksi.");
    }
  };

  const handleTogglePin = async (messageId: string | null) => {
    if (!isMod) return;
    try {
      const res = await socialFetch<{ pinned: LiveChatMessage | null }>("/api/social/live-chat", {
        method: "PATCH",
        body: JSON.stringify({ action: "pin", messageId }),
      });
      const nextPinned = res.pinned ?? null;
      setPinned(nextPinned);
      setMessages((prev) =>
        prev.map((m) => ({ ...m, isPinned: Boolean(nextPinned && m.id === nextPinned.id) })),
      );
      flashNotice(nextPinned ? "Pesan disematkan di atas obrolan." : "Sematkan dilepas.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menyematkan pesan.");
    }
  };

  const handleMuteUser = async (targetUserId: string, username: string, minutes: number) => {
    if (!isMod) return;
    setMuteTarget(null);
    try {
      await socialFetch("/api/social/live-chat", {
        method: "PATCH",
        body: JSON.stringify({ action: "mute", targetUserId, minutes }),
      });
      const label = minutes >= 60 ? `${minutes / 60} jam` : `${minutes} menit`;
      flashNotice(`@${username} di-mute selama ${label}.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mute pengguna.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await socialFetch<{ ok: boolean }>(`/api/social/live-chat?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      setMessages((prev) => prev.filter((m) => m.id !== id));
      setPinned((prev) => (prev?.id === id ? null : prev));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menghapus pesan.");
    }
  };

  const startReply = (msg: LiveChatMessage) => {
    setReplyTo(msg);
    setStickerOpen(false);
    setReactPickerFor(null);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  };

  const handleLogin = () => {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/api/auth/google/start?next=${next}`;
  };

  const isCurrentlyMuted = Boolean(mutedUntil && Date.parse(mutedUntil) > Date.now());

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-[var(--background)]">
      {/* Banner Pesan Disematkan (Pin Admin/Mod) */}
      {pinned && (
        <div className="flex shrink-0 items-center gap-2 border-b border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2">
          <BsPinAngleFill size={12} className="shrink-0 text-[var(--accent-2)]" />
          <button
            type="button"
            onClick={() => jumpToMessage(pinned.id)}
            className="min-w-0 flex-1 text-left"
          >
            <p className="truncate text-[11px] font-bold text-[var(--foreground)]">
              <span className="text-[var(--accent-2)]">{pinned.username}:</span>{" "}
              {pinned.body || (pinned.mediaType === "sticker" ? "[Stiker]" : "[Gambar]")}
            </p>
          </button>
          {isMod && (
            <button
              type="button"
              onClick={() => void handleTogglePin(null)}
              aria-label="Lepas pin"
              title="Lepas pin"
              className="grid h-5 w-5 shrink-0 place-items-center rounded text-[var(--muted-soft)] hover:text-[var(--foreground)]"
            >
              <FiX size={12} />
            </button>
          )}
        </div>
      )}

      {/* Aliran Live Chat datar & rapat */}
      <div
        ref={listRef}
        onScroll={handleScroll}
        onClick={() => {
          if (reactPickerFor) setReactPickerFor(null);
        }}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain py-2"
      >
        {loading ? (
          <div className="flex h-full items-center justify-center text-xs font-medium text-[var(--muted-soft)]">
            Memuat obrolan...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
            <p className="text-xs font-bold text-[var(--foreground)]">Belum ada obrolan</p>
            <p className="text-[11px] text-[var(--muted-soft)]">
              Sapa pembaca Ryukomik lainnya di sini.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col">
            {messages.map((msg, index) => {
              const grouped = shouldGroup(messages[index - 1], msg);
              const isOwn = Boolean(currentUserId && msg.userId === currentUserId);
              const isReplyToMe = Boolean(
                currentUserId && msg.replyTo?.userId === currentUserId && !isOwn,
              );
              const mentionsMe = Boolean(!isOwn && isMentioned(msg.body, viewerUsername));
              const isPingToMe = isReplyToMe || mentionsMe;
              const isHighlighted = highlightedId === msg.id;
              const role = (msg.role || "").toLowerCase();
              const isAdmin = role === "admin";
              const isStaff = role === "staff" || role === "moderator";
              const canDelete = Boolean(isMod || isOwn);
              const canMute = Boolean(isMod && !isOwn && !isAdmin);
              const isPinnedMsg = Boolean(pinned && pinned.id === msg.id);
              const initial = (msg.username || "P").slice(0, 1).toUpperCase();
              const profileHref = `/u/${encodeURIComponent(msg.username)}`;
              const murimRank = resolveMurimRank(msg.level);
              const reactionEntries = Object.entries(msg.reactions || {}).filter(
                ([, list]) => Array.isArray(list) && list.length > 0,
              );

              const renderMedia = () => {
                if (!msg.mediaUrl) return null;
                if (msg.mediaType === "sticker") {
                  return (
                    <img
                      src={msg.mediaUrl}
                      alt="Stiker"
                      loading="lazy"
                      className="mt-1 h-24 w-24 rounded-md border border-[var(--line-soft)] object-cover"
                    />
                  );
                }
                return (
                  <button
                    type="button"
                    onClick={() => setLightboxUrl(msg.mediaUrl)}
                    className="mt-1 block overflow-hidden rounded-md border border-[var(--line-soft)] bg-[var(--surface-1)]"
                  >
                    <img
                      src={msg.mediaUrl}
                      alt="Gambar obrolan"
                      loading="lazy"
                      className="max-h-52 max-w-[230px] object-cover transition hover:opacity-90"
                    />
                  </button>
                );
              };

              const renderReactions = () => {
                if (!reactionEntries.length) return null;
                return (
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    {reactionEntries.map(([emoji, users]) => {
                      const reacted = Boolean(currentUserId && users.includes(currentUserId));
                      return (
                        <button
                          key={emoji}
                          type="button"
                          disabled={!user}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleToggleReaction(msg.id, emoji);
                          }}
                          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-bold transition ${
                            reacted
                              ? "border-[var(--accent)] bg-[color:color-mix(in_srgb,var(--accent)_18%,transparent)] text-[var(--foreground)]"
                              : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:border-[var(--line-strong)]"
                          }`}
                        >
                          <span>{emoji}</span>
                          <span className="tabular-nums text-[9.5px]">{users.length}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              };

              const renderActions = () => (
                <div className="relative flex shrink-0 items-center gap-0.5 opacity-75 sm:opacity-0 sm:group-hover:opacity-100">
                  {user && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setReactPickerFor((cur) => (cur === msg.id ? null : msg.id));
                        }}
                        aria-label="Beri reaksi"
                        title="Reaksi"
                        className="grid h-5 w-5 place-items-center rounded text-[var(--muted-soft)] transition hover:text-[var(--foreground)]"
                      >
                        <FiSmile size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => startReply(msg)}
                        aria-label="Balas pesan"
                        title="Balas"
                        className="grid h-5 w-5 place-items-center rounded text-[var(--muted-soft)] transition hover:text-[var(--foreground)]"
                      >
                        <FiCornerUpLeft size={11} />
                      </button>
                    </>
                  )}
                  {isMod && (
                    <button
                      type="button"
                      onClick={() => void handleTogglePin(isPinnedMsg ? null : msg.id)}
                      aria-label={isPinnedMsg ? "Lepas pin" : "Sematkan pesan"}
                      title={isPinnedMsg ? "Lepas pin" : "Pin pesan"}
                      className={`grid h-5 w-5 place-items-center rounded transition ${
                        isPinnedMsg
                          ? "text-[var(--accent-2)]"
                          : "text-[var(--muted-soft)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      {isPinnedMsg ? <BsPinAngleFill size={10} /> : <BsPinAngle size={10} />}
                    </button>
                  )}
                  {canMute && (
                    <button
                      type="button"
                      onClick={() => setMuteTarget({ userId: msg.userId, username: msg.username })}
                      aria-label={`Mute ${msg.username}`}
                      title={`Mute @${msg.username}`}
                      className="grid h-5 w-5 place-items-center rounded text-[var(--muted-soft)] transition hover:text-amber-400"
                    >
                      <FiVolumeX size={11} />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(msg.id)}
                      aria-label="Hapus pesan"
                      title="Hapus"
                      className="grid h-5 w-5 place-items-center rounded text-[var(--muted-soft)] transition hover:text-rose-400"
                    >
                      <FiTrash2 size={11} />
                    </button>
                  )}

                  {reactPickerFor === msg.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-6 z-30 flex items-center gap-0.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-1)] p-1 shadow-xl"
                    >
                      {QUICK_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => void handleToggleReaction(msg.id, emoji)}
                          className="grid h-6 w-6 place-items-center rounded text-sm transition hover:bg-white/10 active:scale-90"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );

              if (grouped) {
                return (
                  <li
                    key={msg.id}
                    data-chat-id={msg.id}
                    className={`group flex items-start gap-2.5 px-3 py-[2px] transition-colors hover:bg-[var(--surface-1)]/70 ${
                      isHighlighted
                        ? "bg-[color:color-mix(in_srgb,var(--accent-2)_16%,transparent)]"
                        : isPingToMe
                          ? "border-l-2 border-[var(--accent-2)] bg-[color:color-mix(in_srgb,var(--accent-2)_8%,transparent)] pl-2.5"
                          : ""
                    }`}
                  >
                    <span className="w-[30px] shrink-0 text-right text-[9.5px] leading-[1.6] text-transparent select-none group-hover:text-[var(--muted-soft)]">
                      {formatTime(msg.createdAt)}
                    </span>
                    <div className="min-w-0 flex-1">
                      {msg.body && (
                        <p className="break-words text-[13px] leading-[1.45] text-[var(--foreground)]/92">
                          {renderFormattedBody(msg.body, viewerUsername)}
                        </p>
                      )}
                      {renderMedia()}
                      {renderReactions()}
                    </div>
                    {renderActions()}
                  </li>
                );
              }

              return (
                <li
                  key={msg.id}
                  data-chat-id={msg.id}
                  className={`group px-3 pb-1 transition-colors hover:bg-[var(--surface-1)]/70 ${
                    index === 0 ? "pt-1" : "mt-2 pt-1"
                  } ${
                    isHighlighted
                      ? "bg-[color:color-mix(in_srgb,var(--accent-2)_16%,transparent)]"
                      : isPingToMe
                        ? "border-l-2 border-[var(--accent-2)] bg-[color:color-mix(in_srgb,var(--accent-2)_8%,transparent)] pl-2.5"
                        : ""
                  }`}
                >
                  {/* Baris kutipan balasan */}
                  {msg.replyTo && (
                    <button
                      type="button"
                      onClick={() => msg.replyTo && jumpToMessage(msg.replyTo.id)}
                      className="mb-1 flex w-full items-center gap-1.5 pl-1 text-left text-[11px] text-[var(--muted-soft)] transition hover:text-[var(--foreground)]"
                    >
                      <FiCornerUpLeft size={11} className="shrink-0 text-[var(--accent-2)]" />
                      <span className="shrink-0 font-bold text-[var(--accent-2)]">
                        @{msg.replyTo.username}
                      </span>
                      <span className="min-w-0 truncate opacity-80">{msg.replyTo.excerpt}</span>
                    </button>
                  )}

                  <div className="flex items-start gap-2.5">
                    <Link
                      href={profileHref}
                      onClick={onNavigateProfile}
                      aria-label={`Lihat profil ${msg.username}`}
                      className="mt-0.5 shrink-0 overflow-hidden rounded-[5px] border border-[var(--line-soft)] transition active:scale-95"
                    >
                      {msg.avatarUrl ? (
                        <img
                          src={msg.avatarUrl}
                          alt={msg.username}
                          width={30}
                          height={30}
                          loading="lazy"
                          className="h-[30px] w-[30px] object-cover"
                        />
                      ) : (
                        <span className="grid h-[30px] w-[30px] place-items-center bg-[var(--surface-2)] text-[11px] font-black text-[var(--foreground)]">
                          {initial}
                        </span>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                          <Link
                            href={profileHref}
                            onClick={onNavigateProfile}
                            className="max-w-[125px] truncate text-[12.5px] font-bold leading-tight hover:underline"
                            style={{ color: msg.nameColor || "var(--foreground)" }}
                          >
                            {msg.username}
                          </Link>

                          {isAdmin && (
                            <span className="rounded-[3px] border border-rose-500/35 bg-rose-500/15 px-1 py-[1px] text-[8.5px] font-black uppercase leading-none tracking-wider text-rose-400">
                              ADMIN
                            </span>
                          )}
                          {!isAdmin && isStaff && (
                            <span className="rounded-[3px] border border-emerald-500/35 bg-emerald-500/15 px-1 py-[1px] text-[8.5px] font-black uppercase leading-none tracking-wider text-emerald-400">
                              STAFF
                            </span>
                          )}
                          {msg.isPremium && (
                            <span className="rounded-[3px] border border-amber-500/35 bg-amber-500/15 px-1 py-[1px] text-[8.5px] font-black uppercase leading-none tracking-wider text-amber-400">
                              VIP
                            </span>
                          )}
                          <span
                            title={`${murimRank.rank} · Lv.${msg.level}`}
                            className="rounded-[3px] border px-1 py-[1px] text-[8.5px] font-extrabold uppercase leading-none tracking-wide"
                            style={{
                              color: murimRank.text,
                              borderColor: `${murimRank.edgeFrom}55`,
                              background: murimRank.core,
                            }}
                          >
                            {murimRank.label}
                          </span>
                          {isReplyToMe && (
                            <span className="rounded-[3px] border border-[var(--accent-2)]/40 bg-[color:color-mix(in_srgb,var(--accent-2)_14%,transparent)] px-1 py-[1px] text-[8.5px] font-black uppercase leading-none tracking-wider text-[var(--accent-2)]">
                              BALASAN
                            </span>
                          )}
                          {!isReplyToMe && mentionsMe && (
                            <span className="rounded-[3px] border border-[var(--accent-2)]/40 bg-[color:color-mix(in_srgb,var(--accent-2)_14%,transparent)] px-1 py-[1px] text-[8.5px] font-black uppercase leading-none tracking-wider text-[var(--accent-2)]">
                              MENTION
                            </span>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <span className="mr-0.5 text-[10px] text-[var(--muted-soft)]">
                            {formatTime(msg.createdAt)}
                          </span>
                          {renderActions()}
                        </div>
                      </div>

                      {msg.body && (
                        <p className="mt-0.5 break-words text-[13px] leading-[1.45] text-[var(--foreground)]/92">
                          {renderFormattedBody(msg.body, viewerUsername)}
                        </p>
                      )}
                      {renderMedia()}
                      {renderReactions()}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {unreadBelow && (
          <button
            type="button"
            onClick={() => scrollToBottom("smooth")}
            className="sticky bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold shadow-md"
            style={{
              background: unreadReplyBelow ? "var(--accent-2)" : "var(--accent)",
              color: unreadReplyBelow ? "#09090b" : "var(--accent-fg, #ffffff)",
            }}
          >
            <FiArrowDown size={12} />
            {unreadReplyBelow ? "Balasan / mention baru" : "Pesan baru"}
          </button>
        )}
      </div>

      {/* Panel Mute Cepat (Admin/Mod) */}
      {muteTarget && isMod && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-amber-500/30 bg-[var(--surface-1)] px-3 py-2">
          <span className="text-[11px] font-bold text-amber-400">
            Mute @{muteTarget.username}:
          </span>
          <div className="flex items-center gap-1">
            {MUTE_PRESETS.map((p) => (
              <button
                key={p.minutes}
                type="button"
                onClick={() => void handleMuteUser(muteTarget.userId, muteTarget.username, p.minutes)}
                className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10.5px] font-bold text-amber-300 hover:bg-amber-500/20"
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setMuteTarget(null)}
              aria-label="Batal mute"
              className="ml-1 rounded p-0.5 text-[var(--muted-soft)] hover:text-[var(--foreground)]"
            >
              <FiX size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Autocomplete @mention */}
      {mentionSuggestions.length > 0 && user && (
        <div className="shrink-0 border-t border-[var(--line-soft)] bg-[var(--surface-1)] px-2 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {mentionSuggestions.map((u) => (
              <button
                key={u.username}
                type="button"
                onClick={() => insertMention(u.username)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] px-2 py-1 text-[11px] font-bold text-[var(--foreground)] hover:border-[var(--accent)]"
              >
                <span className="text-[var(--accent-2)]">@</span>
                <span>{u.username}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Picker Stiker */}
      {stickerOpen && user && (
        <div className="shrink-0 border-t border-[var(--line-soft)] bg-[var(--surface-1)] p-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
              Pilih Stiker
            </span>
            <button
              type="button"
              onClick={() => setStickerOpen(false)}
              aria-label="Tutup stiker"
              className="rounded p-0.5 text-[var(--muted-soft)] hover:text-[var(--foreground)]"
            >
              <FiX size={13} />
            </button>
          </div>
          <div className="grid max-h-44 grid-cols-5 gap-1.5 overflow-y-auto">
            {stickers.map((url, idx) => (
              <button
                key={url}
                type="button"
                disabled={sending}
                onClick={() => void handlePickSticker(url)}
                aria-label={`Kirim stiker ${idx + 1}`}
                className="overflow-hidden rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] transition hover:border-[var(--accent)] active:scale-95 disabled:opacity-50"
              >
                <img
                  src={url}
                  alt={`Stiker ${idx + 1}`}
                  loading="lazy"
                  className="aspect-square w-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Preview balasan aktif */}
      {replyTo && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5 text-[11px]">
            <FiCornerUpLeft size={12} className="shrink-0 text-[var(--accent-2)]" />
            <span className="shrink-0 font-bold text-[var(--foreground)]">
              Membalas @{replyTo.username}
            </span>
            <span className="truncate text-[var(--muted-soft)]">
              {replyTo.body || (replyTo.mediaType === "sticker" ? "[Stiker]" : "[Gambar]")}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setReplyTo(null)}
            aria-label="Batalkan balasan"
            className="shrink-0 rounded p-0.5 text-[var(--muted-soft)] hover:text-[var(--foreground)]"
          >
            <FiX size={13} />
          </button>
        </div>
      )}

      {/* Preview gambar siap kirim */}
      {(pendingImageUrl || uploadingImage) && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            {pendingImageUrl ? (
              <img
                src={pendingImageUrl}
                alt="Pratinjau gambar"
                className="h-10 w-10 shrink-0 rounded-md border border-[var(--line-soft)] object-cover"
              />
            ) : (
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] text-[10px] text-[var(--muted-soft)]">
                ...
              </span>
            )}
            <span className="truncate text-[11.5px] font-medium text-[var(--muted)]">
              {uploadingImage ? "Mengunggah gambar..." : "Gambar siap dikirim (tambah caption opsional)"}
            </span>
          </div>
          {!uploadingImage && (
            <button
              type="button"
              onClick={() => setPendingImageUrl(null)}
              aria-label="Hapus gambar"
              className="shrink-0 rounded p-1 text-[var(--muted-soft)] hover:text-rose-400"
            >
              <FiX size={14} />
            </button>
          )}
        </div>
      )}

      {/* Notice & Error */}
      {notice && (
        <div className="shrink-0 border-t border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-medium text-emerald-400">
          {notice}
        </div>
      )}
      {error && (
        <div className="shrink-0 border-t border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-[11px] font-medium text-rose-400">
          {error}
        </div>
      )}

      {/* Composer */}
      <div className="shrink-0 border-t border-[var(--line-soft)] bg-[var(--surface-1)] p-2.5">
        {isCurrentlyMuted ? (
          <div className="flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11.5px] font-semibold text-amber-300">
            <FiVolumeX size={14} className="shrink-0" />
            <span>
              Kamu sedang di-mute sampai{" "}
              {new Date(mutedUntil!).toLocaleTimeString("id-ID", {
                hour: "2-digit",
                minute: "2-digit",
              })}
              .
            </span>
          </div>
        ) : user ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => void handleImageFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setStickerOpen((prev) => !prev)}
              aria-label="Buka stiker"
              title="Stiker"
              className={`grid h-10 w-9 shrink-0 place-items-center rounded-md border transition sm:h-9 sm:w-9 ${
                stickerOpen
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg,#ffffff)]"
                  : "border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              <FiSmile size={15} />
            </button>
            <button
              type="button"
              disabled={uploadingImage || sending}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Kirim gambar"
              title="Kirim gambar"
              className="grid h-10 w-9 shrink-0 place-items-center rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] transition hover:text-[var(--foreground)] disabled:opacity-40 sm:h-9 sm:w-9"
            >
              <FiImage size={15} />
            </button>

            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={280}
              placeholder={
                replyTo
                  ? `Balas @${replyTo.username}...`
                  : connected
                    ? "Kirim pesan... (ketik @ untuk mention)"
                    : "Menyambung..."
              }
              className="h-10 min-w-0 flex-1 rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 text-[14px] text-[var(--foreground)] placeholder:text-[var(--muted-soft)] focus:border-[var(--accent)] focus:outline-none sm:h-9 sm:text-xs"
            />
            <button
              type="submit"
              disabled={sending || uploadingImage || (!draft.trim() && !pendingImageUrl)}
              aria-label="Kirim pesan"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-md transition active:scale-95 disabled:opacity-40 sm:h-9 sm:w-9"
              style={{
                background: "var(--accent)",
                color: "var(--accent-fg, #ffffff)",
              }}
            >
              <FiSend size={14} />
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2">
            <span className="text-xs font-medium text-[var(--muted)]">
              Masuk untuk ikut ngobrol
            </span>
            <button
              type="button"
              onClick={handleLogin}
              className="flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold active:scale-95"
              style={{
                background: "var(--accent)",
                color: "var(--accent-fg, #ffffff)",
              }}
            >
              <FiLogIn size={12} />
              Masuk
            </button>
          </div>
        )}
      </div>

      {/* Lightbox pratinjau gambar */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 p-4"
        >
          <img
            src={lightboxUrl}
            alt="Gambar penuh"
            className="max-h-[88dvh] max-w-[94vw] rounded-md object-contain"
          />
        </div>
      )}
    </div>
  );
}
