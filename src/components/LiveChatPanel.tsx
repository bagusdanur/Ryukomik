"use client";

import Link from "next/link";
import { useCallback, useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { FiArrowDown, FiLogIn, FiSend, FiTrash2 } from "react-icons/fi";
import { AuthContext } from "@/components/auth/AuthProvider";
import UserBadges from "@/components/UserBadges";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { resolveMurimRank } from "@/lib/cosmetics";
import { socialFetch, socialRead } from "@/lib/social/client";
import type { LiveChatMessage } from "@/lib/social/liveChatBus";

type LiveChatListResponse = {
  messages: LiveChatMessage[];
  online: number;
  viewer?: { userId: string | null; isMod: boolean };
};

type Props = {
  onOnlineChange?: (count: number) => void;
  onNavigateProfile?: () => void;
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export default function LiveChatPanel({ onOnlineChange, onNavigateProfile }: Props) {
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

  const listRef = useRef<HTMLDivElement | null>(null);
  const pinnedToBottomRef = useRef(true);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    pinnedToBottomRef.current = true;
    setUnreadBelow(false);
  }, []);

  const handleScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distance < 64;
    pinnedToBottomRef.current = nearBottom;
    if (nearBottom) setUnreadBelow(false);
  }, []);

  // Muat riwayat awal.
  useEffect(() => {
    let active = true;
    setLoading(true);
    socialRead<LiveChatListResponse>("/api/social/live-chat")
      .then((data) => {
        if (!active) return;
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        setViewerId(data.viewer?.userId ?? user?.id ?? null);
        setIsMod(Boolean(data.viewer?.isMod));
        if (typeof data.online === "number") onOnlineChange?.(data.online);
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
  }, [onOnlineChange, scrollToBottom, user?.id]);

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
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          const next = [...prev, incoming];
          return next.length > 100 ? next.slice(next.length - 100) : next;
        });
        if (pinnedToBottomRef.current) {
          window.setTimeout(() => scrollToBottom("smooth"), 20);
        } else {
          setUnreadBelow(true);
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

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    setError("");
    try {
      const result = await socialFetch<{ message: LiveChatMessage }>("/api/social/live-chat", {
        method: "POST",
        body: JSON.stringify({ body: text }),
      });
      setDraft("");
      if (result.message?.id) {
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

  const handleLogin = () => {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/api/auth/google/start?next=${next}`;
  };

  const currentUserId = viewerId || user?.id || null;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--background)]">
      {/* Daftar pesan */}
      <div
        ref={listRef}
        onScroll={handleScroll}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-3.5"
      >
        {loading ? (
          <div className="flex h-full items-center justify-center text-xs font-medium text-[var(--muted-soft)]">
            Memuat obrolan...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-6 text-center">
            <p className="text-sm font-black text-[var(--foreground)]">Belum ada obrolan</p>
            <p className="text-xs text-[var(--muted-soft)]">
              Jadilah yang pertama menyapa pembaca Ryukomik di Live Chat.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {messages.map((msg) => {
              const isOwn = Boolean(currentUserId && msg.userId === currentUserId);
              const isAdmin = (msg.role || "").toLowerCase() === "admin";
              const canDelete = Boolean(isMod || isOwn);
              const initial = (msg.username || "P").slice(0, 1).toUpperCase();
              const profileHref = `/u/${encodeURIComponent(msg.username)}`;
              const murimRank = resolveMurimRank(msg.level);
              const showFallbackInitiate = !murimRank.showBadge && !msg.profileTitle;

              return (
                <li
                  key={msg.id}
                  className={`group flex items-start gap-2.5 rounded-xl border p-2.5 transition ${
                    isAdmin
                      ? "border-rose-500/30 bg-rose-500/[0.06]"
                      : isOwn
                        ? "border-[var(--accent)]/35 bg-[color:color-mix(in_srgb,var(--accent)_9%,var(--surface-1))]"
                        : "border-[var(--line-soft)] bg-[var(--surface-1)]"
                  }`}
                >
                  {/* Foto profil → tap langsung masuk ke profil publik */}
                  <Link
                    href={profileHref}
                    onClick={onNavigateProfile}
                    aria-label={`Lihat profil ${msg.username}`}
                    className={`relative mt-0.5 shrink-0 overflow-hidden rounded-lg border transition active:scale-95 ${
                      isAdmin
                        ? "border-rose-500/60"
                        : msg.isPremium
                          ? "border-amber-400/60"
                          : "border-[var(--line-soft)]"
                    }`}
                  >
                    {msg.avatarUrl ? (
                      <img
                        src={msg.avatarUrl}
                        alt={msg.username}
                        width={36}
                        height={36}
                        loading="lazy"
                        className="h-9 w-9 object-cover"
                      />
                    ) : (
                      <span className="grid h-9 w-9 place-items-center bg-[var(--surface-2)] text-xs font-black text-[var(--foreground)]">
                        {initial}
                      </span>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    {/* Baris nama + waktu + aksi hapus */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Link
                          href={profileHref}
                          onClick={onNavigateProfile}
                          className="truncate text-[13px] font-extrabold leading-tight hover:underline"
                          style={{ color: msg.nameColor || "var(--foreground)" }}
                        >
                          {msg.username}
                        </Link>
                        <span className="shrink-0 text-[10px] font-bold text-[var(--muted-soft)]">
                          Lv.{msg.level}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="text-[10px] font-medium text-[var(--muted-soft)]">
                          {formatTime(msg.createdAt)}
                        </span>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(msg.id)}
                            aria-label="Hapus pesan"
                            className="grid h-6 w-6 place-items-center rounded-md text-[var(--muted-soft)] transition hover:bg-rose-500/15 hover:text-rose-400 sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            <FiTrash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Baris role: Admin / Staff / Scanlator + VIP + Rank Murim */}
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <UserBadges
                        role={msg.role}
                        isScanlator={msg.isScanlator}
                        isPremium={msg.isPremium}
                        level={msg.level}
                        profileTitle={msg.profileTitle}
                      />
                      {showFallbackInitiate && (
                        <span
                          title={`${murimRank.rank} · Initiate (Lv ${murimRank.minLevel}+)`}
                          className="inline-flex items-center rounded-[5px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-1.5 py-[2px] text-[8.5px] font-black uppercase leading-none tracking-[0.06em] text-[var(--muted)]"
                        >
                          {murimRank.label}
                        </span>
                      )}
                    </div>

                    {/* Isi pesan */}
                    <p className="mt-1.5 break-words text-[13px] leading-[1.5] text-[var(--foreground)]/92">
                      {msg.body}
                    </p>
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
            className="sticky bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold text-white shadow-lg"
            style={{ background: "var(--accent)" }}
          >
            <FiArrowDown size={12} />
            Pesan baru
          </button>
        )}
      </div>

      {/* Status error singkat */}
      {error && (
        <div className="shrink-0 border-t border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-[11.5px] font-medium text-rose-400">
          {error}
        </div>
      )}

      {/* Composer mobile-friendly */}
      <div className="shrink-0 border-t border-[var(--line-soft)] bg-[var(--surface-1)] p-3">
        {user ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={280}
              placeholder={connected ? "Tulis pesan ke Live Chat..." : "Menyambung..."}
              className="h-11 min-w-0 flex-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3.5 text-[14px] text-[var(--foreground)] placeholder:text-[var(--muted-soft)] focus:border-[var(--accent)] focus:outline-none sm:h-10 sm:text-xs"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Kirim pesan"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-white transition active:scale-95 disabled:opacity-40 sm:h-10 sm:w-10"
              style={{ background: "var(--accent)" }}
            >
              <FiSend size={15} />
            </button>
          </form>
        ) : (
          <div className="flex items-center justify-between gap-2.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3.5 py-2.5">
            <span className="text-xs font-medium text-[var(--muted)]">
              Masuk untuk ikut ngobrol di Live Chat
            </span>
            <button
              type="button"
              onClick={handleLogin}
              className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white active:scale-95"
              style={{ background: "var(--accent)" }}
            >
              <FiLogIn size={13} />
              Masuk
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
