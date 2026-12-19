"use client";

import Link from "next/link";
import {
  useCallback,
  useContext,
  useEffect,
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
  FiX,
} from "react-icons/fi";
import { AuthContext } from "@/components/auth/AuthProvider";
import { stickers } from "@/data/stickers";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { getSession } from "@/lib/auth/getSession";
import { resolveMurimRank } from "@/lib/cosmetics";
import { socialFetch, socialRead } from "@/lib/social/client";
import type { LiveChatMessage } from "@/lib/social/liveChatBus";

export const LIVE_CHAT_SEEN_SEQ_KEY = "rk_livechat_seen_seq";

type LiveChatListResponse = {
  messages: LiveChatMessage[];
  online: number;
  viewer?: { userId: string | null; isMod: boolean };
};

type Props = {
  onOnlineChange?: (count: number) => void;
  onUnreadRepliesChange?: (count: number) => void;
  onNavigateProfile?: () => void;
};

const GROUP_WINDOW_MS = 2 * 60 * 1000;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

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

export default function LiveChatPanel({
  onOnlineChange,
  onUnreadRepliesChange,
  onNavigateProfile,
}: Props) {
  const { user: localUser } = useContext(AuthContext);
  const { user: supaUser } = useSupabaseUser();
  const user = localUser || supaUser;

  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [isMod, setIsMod] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [unreadBelow, setUnreadBelow] = useState(false);
  const [unreadReplyBelow, setUnreadReplyBelow] = useState(false);

  const [replyTo, setReplyTo] = useState<LiveChatMessage | null>(null);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pinnedToBottomRef = useRef(true);
  const currentUserIdRef = useRef<string | null>(null);

  const currentUserId = viewerId || user?.id || null;
  currentUserIdRef.current = currentUserId;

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

  // Muat riwayat awal & tandai balasan sudah dibaca.
  useEffect(() => {
    let active = true;
    setLoading(true);
    socialRead<LiveChatListResponse>("/api/social/live-chat")
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data.messages) ? data.messages : [];
        setMessages(list);
        setViewerId(data.viewer?.userId ?? user?.id ?? null);
        setIsMod(Boolean(data.viewer?.isMod));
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
        const isReplyToMe = Boolean(
          me && incoming.replyTo?.userId === me && incoming.userId !== me,
        );

        if (pinnedToBottomRef.current) {
          window.setTimeout(() => scrollToBottom("smooth"), 20);
        } else {
          setUnreadBelow(true);
          if (isReplyToMe) setUnreadReplyBelow(true);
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
      setError("Format gambar harus JPG, PNG, atau WebP.");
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

  const handleDelete = async (id: string) => {
    try {
      await socialFetch<{ ok: boolean }>(`/api/social/live-chat?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      setMessages((prev) => prev.filter((m) => m.id !== id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menghapus pesan.");
    }
  };

  const startReply = (msg: LiveChatMessage) => {
    setReplyTo(msg);
    setStickerOpen(false);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  };

  const handleLogin = () => {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/api/auth/google/start?next=${next}`;
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-[var(--background)]">
      {/* Aliran Live Chat datar & rapat (gaya Discord / YouTube Live) */}
      <div
        ref={listRef}
        onScroll={handleScroll}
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
              const isHighlighted = highlightedId === msg.id;
              const role = (msg.role || "").toLowerCase();
              const isAdmin = role === "admin";
              const isStaff = role === "staff" || role === "moderator";
              const canDelete = Boolean(isMod || isOwn);
              const initial = (msg.username || "P").slice(0, 1).toUpperCase();
              const profileHref = `/u/${encodeURIComponent(msg.username)}`;
              const murimRank = resolveMurimRank(msg.level);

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

              if (grouped) {
                return (
                  <li
                    key={msg.id}
                    data-chat-id={msg.id}
                    className={`group flex items-start gap-2.5 px-3 py-[2px] transition-colors hover:bg-[var(--surface-1)]/70 ${
                      isHighlighted ? "bg-[color:color-mix(in_srgb,var(--accent-2)_16%,transparent)]" : ""
                    }`}
                  >
                    <span className="w-[30px] shrink-0 text-right text-[9.5px] leading-[1.6] text-transparent select-none group-hover:text-[var(--muted-soft)]">
                      {formatTime(msg.createdAt)}
                    </span>
                    <div className="min-w-0 flex-1">
                      {msg.body && (
                        <p className="break-words text-[13px] leading-[1.45] text-[var(--foreground)]/92">
                          {msg.body}
                        </p>
                      )}
                      {renderMedia()}
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5 opacity-70 sm:opacity-0 sm:group-hover:opacity-100">
                      {user && (
                        <button
                          type="button"
                          onClick={() => startReply(msg)}
                          aria-label="Balas pesan"
                          className="grid h-5 w-5 place-items-center rounded text-[var(--muted-soft)] transition hover:text-[var(--foreground)]"
                        >
                          <FiCornerUpLeft size={11} />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(msg.id)}
                          aria-label="Hapus pesan"
                          className="grid h-5 w-5 place-items-center rounded text-[var(--muted-soft)] transition hover:text-rose-400"
                        >
                          <FiTrash2 size={11} />
                        </button>
                      )}
                    </div>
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
                      : isReplyToMe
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
                    {/* Foto profil → tap langsung masuk profil publik */}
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
                      {/* Satu baris identitas: Nama + Role mikro (Admin / VIP / Murim) + Waktu */}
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
                              MOD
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
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          <span className="mr-0.5 text-[10px] text-[var(--muted-soft)]">
                            {formatTime(msg.createdAt)}
                          </span>
                          {user && (
                            <button
                              type="button"
                              onClick={() => startReply(msg)}
                              aria-label="Balas pesan"
                              className="grid h-5 w-5 place-items-center rounded text-[var(--muted-soft)] opacity-75 transition hover:text-[var(--foreground)] sm:opacity-0 sm:group-hover:opacity-100"
                            >
                              <FiCornerUpLeft size={11} />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(msg.id)}
                              aria-label="Hapus pesan"
                              className="grid h-5 w-5 place-items-center rounded text-[var(--muted-soft)] opacity-75 transition hover:text-rose-400 sm:opacity-0 sm:group-hover:opacity-100"
                            >
                              <FiTrash2 size={11} />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Isi teks + media */}
                      {msg.body && (
                        <p className="mt-0.5 break-words text-[13px] leading-[1.45] text-[var(--foreground)]/92">
                          {msg.body}
                        </p>
                      )}
                      {renderMedia()}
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
            className="sticky bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold shadow-md"
            style={{
              background: unreadReplyBelow ? "var(--accent-2)" : "var(--accent)",
              color: unreadReplyBelow ? "#09090b" : "var(--accent-fg, #ffffff)",
            }}
          >
            <FiArrowDown size={12} />
            {unreadReplyBelow ? "Balasan baru untukmu" : "Pesan baru"}
          </button>
        )}
      </div>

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

      {/* Status error singkat */}
      {error && (
        <div className="shrink-0 border-t border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-[11px] font-medium text-rose-400">
          {error}
        </div>
      )}

      {/* Composer */}
      <div className="shrink-0 border-t border-[var(--line-soft)] bg-[var(--surface-1)] p-2.5">
        {user ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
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
                    ? "Kirim pesan..."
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
