"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  FiArrowLeft,
  FiBookmark,
  FiCheck,
  FiCopy,
  FiEdit3,
  FiHeart,
  FiLogIn,
  FiMessageCircle,
  FiRefreshCw,
  FiRepeat,
  FiSave,
  FiSend,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import { socialFetch, socialRead } from "@/lib/social/client";
import { parseComicPost } from "@/lib/social/comicLink";
import ComicLinkCard from "@/components/social/ComicLinkCard";
import LinkifiedText from "@/components/social/LinkifiedText";
import SensitiveMedia from "@/components/social/SensitiveMedia";
import CosmeticCardSurface from "@/components/rewards/CosmeticCardSurface";
import UserBadges from "@/components/UserBadges";
import UserAvatar from "@/components/UserAvatar";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { resolveNameColor } from "@/lib/cosmetics";

type Author = {
  username?: string;
  avatar_url?: string | null;
  avatar_border?: string | null;
  banner_url?: string | null;
  banner_preset?: string | null;
  name_color?: string | null;
  comment_bubble?: string | null;
  profile_title?: string | null;
  level?: number;
  role?: string | null;
  is_premium?: boolean | null;
  is_scanlator?: boolean | null;
  total_reads?: number | null;
};

type Post = {
  id: string;
  author_id: string;
  parent_id?: string | null;
  reply_to_id?: string | null;
  reply_to_name?: string | null;
  content: string;
  image_url?: string | null;
  is_sensitive?: boolean;
  visibility: string;
  likes_count: number;
  replies_count: number;
  reposts_count?: number;
  created_at: string;
  edited_at?: string | null;
  viewer_liked: boolean;
  viewer_bookmarked: boolean;
  viewer_reposted?: boolean;
  viewer_owns: boolean;
  viewer_can_moderate?: boolean;
  profiles?: Author | Author[] | null;
};

function authorOf(post: Post): Author {
  return Array.isArray(post.profiles) ? post.profiles[0] || {} : post.profiles || {};
}

function visualType(author: Author) {
  if (author.role === "admin") return "admin";
  if (author.role === "staff") return "staff";
  if (author.is_premium) return "premium";
  return "normal";
}

function relativeTime(value: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "Baru saja";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} menit lalu`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} jam lalu`;
  return new Date(value).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PostDetailClient({ id }: { id: string }) {
  const { user } = useSupabaseUser();
  const [post, setPost] = useState<Post | null>(null);
  const [replies, setReplies] = useState<Post[]>([]);
  const [replyCursor, setReplyCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [content, setContent] = useState("");
  const [reply, setReply] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [copied, setCopied] = useState(false);
  const [highlightReplyId, setHighlightReplyId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [copiedReplyId, setCopiedReplyId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ kind: "post" | "reply"; target: Post } | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const [detail, replyResult] = await Promise.all([
        socialRead<{ post: Post }>(`/api/social/posts/${id}`),
        socialRead<{ items: Post[]; nextCursor: string | null }>(
          `/api/social/posts?parentId=${id}&live=${Date.now()}`,
        ),
      ]);
      setPost(detail.post);
      setContent(detail.post.content);
      setReplies(replyResult.items);
      setReplyCursor(replyResult.nextCursor);
      setError("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Postingan gagal dimuat.");
    }
  }, [id]);

  const loadMoreReplies = async () => {
    if (!replyCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await socialRead<{ items: Post[]; nextCursor: string | null }>(
        `/api/social/posts?parentId=${id}&cursor=${encodeURIComponent(replyCursor)}`,
      );
      setReplies((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...res.items.filter((r) => !seen.has(r.id))];
      });
      setReplyCursor(res.nextCursor);
    } catch {
      /* abaikan */
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  // Notification deep-link: ?reply=<id> scrolls to and highlights that reply.
  useEffect(() => {
    const target = new URLSearchParams(window.location.search).get("reply");
    if (!target) return;
    setHighlightReplyId(target);
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(`reply-${target}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    const clear = window.setTimeout(() => setHighlightReplyId(null), 6000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(clear);
    };
  }, [replies]);

  const triggerLogin = () => {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/api/auth/google/start?next=${next}`;
  };

  async function submitReply(event: FormEvent) {
    event.preventDefault();
    if (!reply.trim() || sendingReply || !user) return;
    setSendingReply(true);
    try {
      await socialFetch("/api/social/posts", {
        method: "POST",
        body: JSON.stringify({
          content: reply.trim(),
          parent_id: id,
          reply_to_id: replyTo?.id,
          visibility: "public",
        }),
      });
      setReply("");
      setReplyTo(null);
      await load();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Balasan gagal dikirim.");
    } finally {
      setSendingReply(false);
    }
  }

  async function toggleLike() {
    if (!post || !user) {
      if (!user) setError("Masuk dulu untuk menyukai postingan.");
      return;
    }
    const next = !post.viewer_liked;
    setPost({
      ...post,
      viewer_liked: next,
      likes_count: Math.max(0, post.likes_count + (next ? 1 : -1)),
    });
    try {
      await socialFetch("/api/social/posts/like", {
        method: next ? "POST" : "DELETE",
        body: JSON.stringify({ postId: post.id }),
      });
    } catch {
      await load();
    }
  }

  async function toggleRepost() {
    if (!post || !user) {
      if (!user) setError("Masuk dulu untuk me-repost postingan.");
      return;
    }
    const next = !post.viewer_reposted;
    const prevCount = Number(post.reposts_count || 0);
    setPost({
      ...post,
      viewer_reposted: next,
      reposts_count: Math.max(0, prevCount + (next ? 1 : -1)),
    });
    try {
      const res = await socialFetch<{ reposted: boolean; reposts_count: number }>(
        "/api/social/posts/repost",
        {
          method: next ? "POST" : "DELETE",
          body: JSON.stringify({ postId: post.id }),
        },
      );
      setPost((cur) =>
        cur ? { ...cur, viewer_reposted: res.reposted, reposts_count: res.reposts_count } : cur,
      );
    } catch {
      await load();
    }
  }

  async function toggleBookmark() {
    if (!post || !user) {
      if (!user) setError("Masuk dulu untuk menyimpan postingan.");
      return;
    }
    const next = !post.viewer_bookmarked;
    setPost({ ...post, viewer_bookmarked: next });
    try {
      await socialFetch("/api/social/posts/bookmark", {
        method: next ? "POST" : "DELETE",
        body: JSON.stringify({ postId: post.id }),
      });
    } catch {
      setPost({ ...post, viewer_bookmarked: !next });
    }
  }

  async function save() {
    if (!post || !content.trim()) return;
    await socialFetch(`/api/social/posts/${post.id}`, {
      method: "PATCH",
      body: JSON.stringify({ content, visibility: post.visibility }),
    });
    setEditing(false);
    await load();
  }

  async function copyLink() {
    await navigator.clipboard.writeText(window.location.href).catch(() => undefined);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function executeDelete() {
    if (!deleteConfirm || deleting) return;
    setDeleting(true);
    try {
      await socialFetch("/api/social/posts", {
        method: "DELETE",
        body: JSON.stringify({ id: deleteConfirm.target.id }),
      });
      if (deleteConfirm.kind === "post") {
        window.location.assign("/komunitas?tab=timeline");
        return;
      }
      setReplies((current) => current.filter((item) => item.id !== deleteConfirm.target.id));
      setPost((current) =>
        current ? { ...current, replies_count: Math.max(0, current.replies_count - 1) } : current,
      );
      setDeleteConfirm(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Gagal menghapus.");
    } finally {
      setDeleting(false);
    }
  }

  async function toggleReplyLike(item: Post) {
    if (!user) {
      setError("Masuk dulu untuk menyukai balasan.");
      return;
    }
    const next = !item.viewer_liked;
    setReplies((current) =>
      current.map((r) =>
        r.id === item.id
          ? { ...r, viewer_liked: next, likes_count: Math.max(0, r.likes_count + (next ? 1 : -1)) }
          : r,
      ),
    );
    try {
      await socialFetch("/api/social/posts/like", {
        method: next ? "POST" : "DELETE",
        body: JSON.stringify({ postId: item.id }),
      });
    } catch {
      setReplies((current) =>
        current.map((r) =>
          r.id === item.id
            ? {
                ...r,
                viewer_liked: !next,
                likes_count: Math.max(0, r.likes_count + (next ? -1 : 1)),
              }
            : r,
        ),
      );
    }
  }

  function startReplyTo(item: Post) {
    const name = authorOf(item).username || "User";
    setReplyTo({ id: item.id, name });
    document.getElementById("reply-composer")?.focus();
  }

  async function copyReplyLink(replyId: string) {
    await navigator.clipboard
      .writeText(`${window.location.origin}/post/${id}?reply=${replyId}`)
      .catch(() => undefined);
    setCopiedReplyId(replyId);
    window.setTimeout(() => setCopiedReplyId(null), 1800);
  }

  if (error && !post) {
    return (
      <div className="mx-3 rounded-xl border border-red-400/20 bg-red-400/5 p-8 text-center text-red-200 sm:mx-0">
        {error}
      </div>
    );
  }
  if (!post) {
    return (
      <div className="mx-3 rounded-xl border border-white/10 py-20 text-center text-white/55 sm:mx-0">
        <FiRefreshCw className="mx-auto mb-3 animate-spin" />
        Memuat postingan...
      </div>
    );
  }

  const author = authorOf(post);
  const customNameColor = resolveNameColor(author.name_color);
  const profileHref = `/u/${encodeURIComponent(author.username || post.author_id)}`;
  const canDeletePost = Boolean(post.viewer_owns || post.viewer_can_moderate);

  return (
    <div className="space-y-4">
      <div className="sticky top-14 z-30 flex h-14 items-center gap-3 border-y border-white/[0.08] bg-[color:color-mix(in_srgb,var(--surface-0)_92%,transparent)] px-3 backdrop-blur-md sm:top-16 sm:rounded-xl sm:border-x">
        <Link
          href="/komunitas?tab=timeline"
          aria-label="Kembali ke timeline"
          className="grid h-9 w-9 place-items-center rounded-lg text-white/75 hover:bg-white/[0.08] hover:text-white"
        >
          <FiArrowLeft />
        </Link>
        <div>
          <h1 className="font-black">Postingan</h1>
          <p className="text-[10.5px] text-white/55">RyuSpace Community</p>
        </div>
      </div>

      <CosmeticCardSurface
        as="article"
        variant="row"
        visualType={visualType(author)}
        commentBubble={author.comment_bubble}
        bannerUrl={author.banner_url}
        bannerPreset={author.banner_preset}
        className="mx-3 overflow-hidden rounded-xl border border-white/[0.1] bg-[var(--surface-0)] sm:mx-0"
      >
        <div className="relative z-[1] p-4 sm:p-5">
          <div className="flex gap-3">
            <Link href={profileHref} className="shrink-0">
              <UserAvatar
                src={author.avatar_url}
                name={author.username}
                size={44}
                border={author.avatar_border}
              />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <Link
                  href={profileHref}
                  className="max-w-[10rem] truncate font-black hover:text-[var(--accent-2)] sm:max-w-[14rem]"
                  style={customNameColor ? { color: customNameColor } : undefined}
                >
                  {author.username || "User"}
                </Link>
                <UserBadges user={author} />
              </div>
              <p className="text-[11px] text-white/55">
                Level {author.level || 1} · {relativeTime(post.created_at)}
                {post.edited_at ? " · diedit" : ""}
              </p>
            </div>
          </div>

          <div className="mt-4">
            {editing ? (
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value.slice(0, 500))}
                className="rk-input min-h-36 w-full rounded-lg p-3.5"
              />
            ) : parseComicPost(post.content) ? null : (
              post.content !== "[sticker]" && (
                <LinkifiedText
                  text={post.content}
                  className="whitespace-pre-wrap break-words text-[15.5px] leading-relaxed text-white/90 sm:text-[16.5px]"
                />
              )
            )}
            {parseComicPost(post.content) ? (
              <ComicLinkCard content={post.content} imageUrl={post.image_url} />
            ) : (
              post.image_url && (
                <SensitiveMedia
                  postId={post.id}
                  sensitive={post.is_sensitive === true}
                  owned={post.viewer_owns === true}
                  className={
                    post.content === "[sticker]"
                      ? "mx-auto mt-4 max-h-24 max-w-24 rounded-lg"
                      : "mt-4 w-full rounded-xl"
                  }
                >
                  <img
                    src={post.image_url}
                    alt="Media postingan"
                    className={`border border-white/10 object-contain ${
                      post.content === "[sticker]"
                        ? "max-h-24 w-24 rounded-lg"
                        : "max-h-[34rem] w-full rounded-xl"
                    }`}
                    referrerPolicy="no-referrer"
                  />
                </SensitiveMedia>
              )
            )}
          </div>

          <div className="mt-5 flex items-center justify-around border-y border-white/[0.08] py-1.5 text-white/60">
            <button
              type="button"
              onClick={() => document.getElementById("reply-composer")?.focus()}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs hover:bg-white/5 hover:text-[var(--accent-2)]"
            >
              <FiMessageCircle /> {post.replies_count}
            </button>
            <button
              type="button"
              onClick={toggleRepost}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs hover:bg-white/5 ${
                post.viewer_reposted ? "text-emerald-400" : "hover:text-emerald-400"
              }`}
              aria-label="Repost"
            >
              <FiRepeat /> {post.reposts_count || 0}
            </button>
            <button
              type="button"
              onClick={toggleLike}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs hover:bg-white/5 ${
                post.viewer_liked ? "text-pink-400" : "hover:text-pink-400"
              }`}
            >
              <FiHeart fill={post.viewer_liked ? "currentColor" : "none"} /> {post.likes_count}
            </button>
            <button
              type="button"
              onClick={toggleBookmark}
              className={`grid h-9 w-9 place-items-center rounded-lg hover:bg-white/5 ${
                post.viewer_bookmarked ? "text-[var(--accent-2)]" : ""
              }`}
              aria-label="Simpan postingan"
            >
              <FiBookmark fill={post.viewer_bookmarked ? "currentColor" : "none"} />
            </button>
            <button
              type="button"
              onClick={copyLink}
              className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/5 hover:text-[var(--accent-2)]"
              aria-label="Salin tautan"
            >
              {copied ? <FiCheck /> : <FiCopy />}
            </button>
            {post.viewer_owns &&
              (editing ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/5"
                  >
                    <FiX />
                  </button>
                  <button
                    type="button"
                    onClick={save}
                    className="grid h-9 w-9 place-items-center rounded-lg text-[var(--accent-2)] hover:bg-white/5"
                  >
                    <FiSave />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/5"
                  aria-label="Edit postingan"
                >
                  <FiEdit3 />
                </button>
              ))}
            {canDeletePost && !editing && (
              <button
                type="button"
                onClick={() => setDeleteConfirm({ kind: "post", target: post })}
                className="grid h-9 w-9 place-items-center rounded-lg text-rose-400/80 hover:bg-white/5 hover:text-rose-400"
                aria-label="Hapus postingan"
              >
                <FiTrash2 />
              </button>
            )}
          </div>

          {user ? (
            <>
              {replyTo && (
                <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-[color:color-mix(in_srgb,var(--accent)_30%,transparent)] bg-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] px-3 py-2 text-xs text-[var(--accent-2)]">
                  <span className="min-w-0 truncate">
                    Membalas <strong>@{replyTo.name}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="shrink-0 rounded-md p-1 hover:bg-white/10"
                    aria-label="Batalkan membalas"
                  >
                    <FiX size={13} />
                  </button>
                </div>
              )}
              <form onSubmit={submitReply} className="mt-4 flex items-end gap-2">
                <textarea
                  id="reply-composer"
                  value={reply}
                  onChange={(event) => setReply(event.target.value.slice(0, 500))}
                  disabled={sendingReply}
                  rows={2}
                  placeholder={replyTo ? `Balas @${replyTo.name}...` : "Tulis balasan..."}
                  className="rk-input min-h-12 flex-1 resize-none rounded-lg px-3.5 py-2.5 text-sm"
                />
                <button
                  disabled={!reply.trim() || sendingReply}
                  className="rk-btn-primary grid h-11 w-11 shrink-0 place-items-center rounded-lg disabled:opacity-35"
                  aria-label="Kirim balasan"
                >
                  {sendingReply ? <FiRefreshCw className="animate-spin" /> : <FiSend />}
                </button>
              </form>
            </>
          ) : (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-3.5 py-2.5">
              <span className="text-xs text-white/60">Masuk untuk ikut membalas diskusi ini.</span>
              <button
                type="button"
                onClick={triggerLogin}
                className="rk-btn-primary flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold"
              >
                <FiLogIn size={13} /> Masuk
              </button>
            </div>
          )}

          {error && <p className="mt-3 text-xs text-red-300">{error}</p>}
        </div>
      </CosmeticCardSurface>

      <section className="mx-3 overflow-hidden rounded-xl border border-white/[0.09] bg-[var(--surface-0)] sm:mx-0">
        <h2 className="border-b border-white/[0.08] px-4 py-3.5 font-black sm:px-5">
          Balasan <span className="ml-1 text-sm text-white/55">{post.replies_count}</span>
        </h2>
        {replies.map((item) => {
          const replyAuthor = authorOf(item);
          const replyNameColor = resolveNameColor(replyAuthor.name_color);
          const canDeleteReply = Boolean(item.viewer_owns || item.viewer_can_moderate);
          return (
            <CosmeticCardSurface
              key={item.id}
              as="article"
              variant="row"
              visualType={visualType(replyAuthor)}
              commentBubble={replyAuthor.comment_bubble}
              bannerUrl={replyAuthor.banner_url}
              bannerPreset={replyAuthor.banner_preset}
              className={`border-b border-white/[0.06] last:border-0 transition-colors duration-700 ${
                highlightReplyId === item.id
                  ? "bg-[color:color-mix(in_srgb,var(--accent)_10%,transparent)]"
                  : ""
              }`}
            >
              <div id={`reply-${item.id}`} className="relative z-[1] flex gap-3 p-4 sm:px-5">
                <Link
                  href={`/u/${encodeURIComponent(replyAuthor.username || item.author_id)}`}
                  className="shrink-0"
                >
                  <UserAvatar
                    src={replyAuthor.avatar_url}
                    name={replyAuthor.username}
                    size={36}
                    border={replyAuthor.avatar_border}
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <Link
                        href={`/u/${encodeURIComponent(replyAuthor.username || item.author_id)}`}
                        className="max-w-[9rem] truncate text-sm font-black hover:text-[var(--accent-2)] sm:max-w-[12rem]"
                        style={replyNameColor ? { color: replyNameColor } : undefined}
                      >
                        {replyAuthor.username || "User"}
                      </Link>
                      <UserBadges user={replyAuthor} />
                    </div>
                    {canDeleteReply && (
                      <button
                        type="button"
                        onClick={() => setDeleteConfirm({ kind: "reply", target: item })}
                        className="shrink-0 rounded-md p-1.5 text-white/50 hover:bg-white/5 hover:text-rose-400"
                        aria-label="Hapus balasan"
                      >
                        <FiTrash2 size={14} />
                      </button>
                    )}
                  </div>
                  {item.reply_to_name && (
                    <p className="mt-1 text-xs text-white/60">
                      Membalas{" "}
                      <Link
                        href={`/u/${encodeURIComponent(item.reply_to_name)}`}
                        className="font-bold text-[var(--accent-2)] hover:underline"
                      >
                        @{item.reply_to_name}
                      </Link>
                    </p>
                  )}
                  <LinkifiedText
                    text={item.content}
                    className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-white/85"
                  />
                  <time className="mt-2 block text-[10.5px] text-white/55">
                    {relativeTime(item.created_at)}
                  </time>
                  <div className="mt-1.5 flex items-center gap-1 text-white/60">
                    <button
                      type="button"
                      onClick={() => void toggleReplyLike(item)}
                      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition hover:bg-white/5 ${
                        item.viewer_liked ? "text-pink-400" : "hover:text-pink-400"
                      }`}
                      aria-label="Suka balasan"
                    >
                      <FiHeart size={13} fill={item.viewer_liked ? "currentColor" : "none"} />
                      {item.likes_count || "Suka"}
                    </button>
                    <button
                      type="button"
                      onClick={() => startReplyTo(item)}
                      className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition hover:bg-white/5 hover:text-[var(--accent-2)]"
                      aria-label="Balas balasan"
                    >
                      <FiMessageCircle size={13} />
                      Balas
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyReplyLink(item.id)}
                      className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition hover:bg-white/5 hover:text-[var(--accent-2)]"
                      aria-label="Salin tautan balasan"
                    >
                      {copiedReplyId === item.id ? (
                        <>
                          <FiCheck size={13} />
                          Tersalin
                        </>
                      ) : (
                        <>
                          <FiCopy size={13} />
                          Salin
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </CosmeticCardSurface>
          );
        })}

        {replyCursor && (
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void loadMoreReplies()}
            className="flex w-full items-center justify-center gap-2 border-t border-white/[0.08] py-3.5 text-xs font-bold text-white/65 hover:bg-white/[0.03] hover:text-white"
          >
            <FiRefreshCw size={13} className={loadingMore ? "animate-spin" : ""} />
            {loadingMore ? "Memuat..." : "Muat balasan lainnya"}
          </button>
        )}

        {!replies.length && (
          <p className="px-4 py-12 text-center text-sm text-white/55">
            Belum ada balasan. Jadilah yang pertama membalas.
          </p>
        )}
      </section>

      {/* Modal konfirmasi hapus */}
      {deleteConfirm && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setDeleteConfirm(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-5 shadow-2xl"
          >
            <h3 className="text-sm font-black text-white">
              {deleteConfirm.kind === "post" ? "Hapus postingan ini?" : "Hapus balasan ini?"}
            </h3>
            <p className="mt-1.5 text-xs text-white/55">
              {deleteConfirm.kind === "post"
                ? "Semua balasan di dalam postingan ini juga akan terhapus."
                : "Balasan yang dihapus tidak bisa dikembalikan."}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="rk-btn-ghost rounded-lg px-3.5 py-2 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void executeDelete()}
                className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-600 disabled:opacity-40"
              >
                {deleting ? "Menghapus..." : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
