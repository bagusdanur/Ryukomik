"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  FiBookmark,
  FiCopy,
  FiEdit3,
  FiExternalLink,
  FiHeart,
  FiImage,
  FiLink,
  FiAlertTriangle,
  FiMessageCircle,
  FiMoreHorizontal,
  FiRefreshCw,
  FiSend,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import { RiEmojiStickerLine } from "react-icons/ri";
import { socialFetch } from "@/lib/social/client";
import SensitiveMedia from "@/components/social/SensitiveMedia";
import { supabase } from "@/lib/supabaseClient";
import { uploadImageToImgbb } from "@/utils/uploadImage";
import { parseComicPost } from "@/lib/social/comicLink";
import { relativeTime } from "@/lib/social/relativeTime";
import ComicLinkCard from "@/components/social/ComicLinkCard";
import LinkifiedText from "@/components/social/LinkifiedText";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { announceShardGain } from "@/components/rewards/ShardsToastHost";
import { notifyRewardsUpdated } from "@/components/rewards/ShardsBadge";
import { stickers } from "@/data/stickers";
import ExclusiveCommentWallpaper from "@/components/ExclusiveCommentWallpaper";
import CommentBubbleDecor from "@/components/rewards/CommentBubbleDecor";
import { resolveCommentBubble, resolveNameColor } from "@/lib/cosmetics";
import UserBadges from "@/components/UserBadges";
import UserAvatar from "@/components/UserAvatar";
import { getSession } from "@/lib/auth/getSession";

type Author = { username?: string; avatar_url?: string | null; avatar_border?: string | null; name_color?: string | null; comment_bubble?: string | null; profile_title?: string | null; level?: number; role?: string | null; is_premium?: boolean | null; total_reads?: number | null };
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
  created_at: string;
  viewer_liked: boolean;
  viewer_bookmarked?: boolean;
  viewer_owns: boolean;
  profiles?: Author | Author[] | null;
  pending?: boolean;

};
type ViewerProfile = Author & { id: string };

function authorOf(post: Post): Author {
  return Array.isArray(post.profiles)
    ? post.profiles[0] || {}
    : post.profiles || {};
}

function authorVisualType(author: Author) {
  if (author.role === "admin") return "admin";
  if (author.role === "staff") return "staff";
  if (author.is_premium) return "premium";
  return "normal";
}

function MediaPicker({
  onSelect,
  onClose,
}: {
  onSelect: (url: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"sticker" | "link">("sticker");
  const [manualUrl, setManualUrl] = useState("");
  const [error, setError] = useState("");
  const panelRef = useRef<HTMLDivElement | null>(null);

  function addManualUrl() {
    const value = manualUrl.trim();
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== "https:") throw new Error();
      onSelect(value);
      onClose();
    } catch {
      setError("Masukkan URL gambar HTTPS yang valid.");
    }
  }

  return (
    <div ref={panelRef} className="fixed bottom-24 left-1/2 z-[60] w-[min(21rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-2xl border border-white/10 bg-[var(--surface-2)] p-3 shadow-2xl sm:absolute sm:bottom-12 sm:left-0 sm:translate-x-0">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="grid flex-1 grid-cols-2 rounded-xl bg-black/25 p-1">
          {(["sticker", "link"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setTab(item);
                setError("");
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${tab === item ? "bg-[var(--accent)]/25 text-[var(--accent-2)]" : "text-white/40 hover:text-white/75"}`}
            >
              {item === "sticker" ? (
                <>
                  <RiEmojiStickerLine /> Sticker
                </>
              ) : (
                <>
                  <FiLink /> Link
                </>
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pilihan media"
          className="grid h-8 w-8 place-items-center rounded-full text-white/40 hover:bg-white/5 hover:text-white"
        >
          <FiX />
        </button>
      </div>
      {tab === "sticker" && (
        <div className="grid max-h-64 grid-cols-4 gap-2 overflow-y-auto pr-1">
          {stickers.map((url, index) => (
            <button
              key={`${url}-${index}`}
              type="button"
              onClick={() => {
                onSelect(url);
                onClose();
              }}
              className="group aspect-square overflow-hidden rounded-xl border border-white/[0.08] bg-black/20 transition hover:border-cyan-300/40"
            >
              <img
                src={url}
                alt={`Sticker ${index + 1}`}
                loading="lazy"
                className="h-full w-full object-cover transition group-hover:scale-105"
                referrerPolicy="no-referrer"
              />
            </button>
          ))}
        </div>
      )}
      {tab === "link" && (
        <div className="space-y-3">
          {manualUrl && (
            <div className="mx-auto aspect-video max-h-24 max-w-48 overflow-hidden rounded-xl border border-white/10 bg-black/20">
              <img
                src={manualUrl}
                alt="Preview gambar"
                className="h-full w-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          )}
          <input
            type="url"
            value={manualUrl}
            onChange={(event) => {
              setManualUrl(event.target.value);
              setError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addManualUrl();
              }
            }}
            placeholder="https://contoh.com/gambar.jpg"
            className="rk-input w-full rounded-xl px-3 py-3 text-xs"
          />
          {error && <p className="text-[10px] text-red-300">{error}</p>}
          <button
            type="button"
            onClick={addManualUrl}
            className="w-full rounded-xl bg-[var(--accent)] px-3 py-2.5 text-xs font-black text-white"
          >
            Gunakan gambar
          </button>
        </div>
      )}
    </div>
  );
}

function Composer({
  parentId,
  replyToId,
  replyToName,
  compact = false,
  hideHeading = false,
  onCreated,
  optimisticAuthor,
}: {
  parentId?: string;
  replyToId?: string;
  replyToName?: string;
  compact?: boolean;
  /** Sembunyikan judul "Buat postingan" (dipakai saat sudah ada header sheet). */
  hideHeading?: boolean;
  onCreated: (post?: Post, replaceId?: string) => void;
  optimisticAuthor?: ViewerProfile;
}) {
  const [content, setContent] = useState("");
  const [image, setImage] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sensitive, setSensitive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function uploadToImgbb(file: File) {
    if (!file.type.startsWith("image/")) return setError("File harus berupa gambar.");
    if (file.size > 8 * 1024 * 1024) return setError("Ukuran gambar maksimal 8 MB.");
    setUploading(true);
    setError("");
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Login diperlukan.");
      setImage(await uploadImageToImgbb(file, { token }));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Upload gambar gagal. Coba lagi.");
    } finally {
      setUploading(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if ((!content.trim() && !image) || sending) return;

    const submittedContent = content.trim() || "[sticker]";
    const submittedImage = image || null;

    setSending(true);
    setError("");

    try {
      const result = await socialFetch<{
        post: { id: string; author_id: string; created_at: string; reply_to_name?: string | null; profiles: Author };
        shards_awarded?: number;
        shards_balance?: number;
      }>("/api/social/posts", {
        method: "POST",
        body: JSON.stringify({
          content: submittedContent === "[sticker]" ? "" : submittedContent,
          image_url: submittedImage,
          visibility,
          parent_id: parentId || null,
          reply_to_id: replyToId || null,
          is_sensitive: submittedImage ? sensitive : false,
        }),
      });
      if (result.shards_awarded && result.shards_awarded > 0) {
        announceShardGain({
          shards: result.shards_awarded,
          title: parentId ? "Komentar" : "Postingan",
        });
        notifyRewardsUpdated(result.shards_balance);
      }
      const createdPost: Post = {
        id: result.post.id,
        author_id: result.post.author_id,
        parent_id: parentId || null,
        reply_to_id: replyToId || parentId || null,
        reply_to_name: result.post.reply_to_name || replyToName || undefined,
        content: submittedContent,
        image_url: submittedImage,
        is_sensitive: submittedImage ? sensitive : false,
        visibility,
        likes_count: 0,
        replies_count: 0,
        created_at: result.post.created_at,
        viewer_liked: false,
        viewer_owns: true,
        profiles: result.post.profiles,
      };
      setContent("");
      setImage("");
      setSensitive(false);
      onCreated(createdPost);
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : "Gagal mengirim postingan.";
      setError(message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className={
        compact
          ? "relative z-[1] border-t border-white/[0.08] bg-[#0a0e19]/95 p-3 backdrop-blur-sm"
          : hideHeading
            ? "p-0"
            : "rounded-2xl border border-white/[0.1] bg-[linear-gradient(145deg,rgba(255,255,255,.045),rgba(255,255,255,.018))] p-3 shadow-[inset_0_1px_rgba(255,255,255,.025)] sm:p-5"
      }
    >
      {!compact && !hideHeading && (
        <div className="mb-4">
          <p className="text-base font-black">Buat postingan</p>
          <p className="mt-0.5 text-xs text-white/40">
            Bagikan kabar atau rekomendasi komik ke komunitas.
          </p>
        </div>
      )}
      {parentId && replyToName && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-300/[0.06] px-3 py-2 text-xs text-cyan-100/85">
          <span className="min-w-0 truncate">Membalas <strong>@{replyToName}</strong></span>
        </div>
      )}
      <textarea
        disabled={sending}
        value={content}
        onChange={(event) => setContent(event.target.value.slice(0, 500))}
        rows={compact ? 3 : 6}
        placeholder={
          parentId
            ? replyToName ? `Balas @${replyToName}...` : "Tulis balasan..."
            : "Apa yang ingin kamu bagikan hari ini?"
        }
        className={`${compact ? "min-h-28" : "min-h-44 sm:min-h-48"} w-full resize-y rounded-2xl border border-white/[0.12] bg-[#090b14] px-4 py-4 text-[15px] leading-relaxed text-white shadow-inner outline-none transition placeholder:text-white/35 focus:border-cyan-300/45 focus:bg-[#0b0e18]`}
      />
      {image && (
      <div className="relative mx-auto mt-3 max-w-64 overflow-hidden rounded-2xl border border-white/10 bg-black/15">
          <img
            src={image}
            alt="Preview"
            className="max-h-44 w-full object-contain"
            referrerPolicy="no-referrer"
          />
          <button
            type="button"
            onClick={() => {
              setImage("");
              setSensitive(false);
            }}
            className="absolute right-2 top-2 rounded-full bg-black/70 px-2 py-1 text-xs"
          >
            Hapus
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowMediaPicker((value) => !value)}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-2 text-[10px] font-bold text-[var(--accent-2)] transition hover:bg-white/5 ${showMediaPicker ? "bg-white/5" : ""}`}
            >
              <RiEmojiStickerLine className="text-base" />
              <span>Sticker</span>
            </button>
            {showMediaPicker && (
              <MediaPicker
                onSelect={setImage}
                onClose={() => setShowMediaPicker(false)}
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1.5 rounded-full px-2.5 py-2 text-[10px] font-bold text-[var(--accent-2)] transition hover:bg-white/5 disabled:opacity-50"
          >
            {uploading ? <FiRefreshCw className="animate-spin text-base" /> : <FiImage className="text-base" />}
            <span>{uploading ? "Mengunggah..." : "Gambar"}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void uploadToImgbb(file);
            }}
          />
          <button
            type="button"
            onClick={() => setSensitive((value) => !value)}
            disabled={!image}
            title={image ? "Gambar akan diblur untuk pengguna yang mengaktifkan filter 18+" : "Lampirkan gambar dulu"}
            aria-pressed={sensitive && Boolean(image)}
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-2 text-[10px] font-bold transition disabled:cursor-not-allowed disabled:opacity-35 ${
              sensitive && image ? "bg-rose-500/15 text-rose-300" : "text-[var(--accent-2)] hover:bg-white/5"
            }`}
          >
            <FiAlertTriangle className="text-base" />
            <span>18+</span>
          </button>
          {image && sensitive && (
            <span className="hidden text-[10px] font-semibold text-rose-300/80 sm:inline">Gambar akan diblur</span>
          )}
          {!parentId && (
            <select
              value={visibility}
              onChange={(event) => setVisibility(event.target.value)}
              className="rounded-full border border-white/10 bg-[var(--surface-1)] px-2.5 py-2 text-[10px] font-bold text-white/60"
            >
              <option value="public">Publik</option>
              <option value="followers">Pengikut</option>
            </select>
          )}
          <span className="ml-auto text-[10px] text-white/30 sm:ml-0">
            {content.length}/500
          </span>
        </div>
        <button
          disabled={(!content.trim() && !image) || sending}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-2)] px-4 py-2.5 text-xs font-black text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35 sm:w-auto"
        >
          {sending ? <FiRefreshCw className="animate-spin" /> : <FiSend />}
          {sending ? "Sedang mengirim..." : parentId ? "Balas" : "Posting"}
        </button>
      </div>
    </form>
  );
}

function PostCard({ post, onChanged, threadRootId, refreshThread }: { post: Post; onChanged: () => void; threadRootId?: string; refreshThread?: () => Promise<void> }) {
  const author = authorOf(post);
  const comic = parseComicPost(post.content);
  const [liked, setLiked] = useState(post.viewer_liked);
  const [bookmarked, setBookmarked] = useState(Boolean(post.viewer_bookmarked));
  const [likes, setLikes] = useState(post.likes_count);
  const [replying, setReplying] = useState(false);
  const [replies, setReplies] = useState<Post[]>([]);
  const [loadedReplies, setLoadedReplies] = useState(false);

  // Sinkronkan dengan keadaan server terbaru (mis. setelah refetch timeline).
  useEffect(() => { setBookmarked(Boolean(post.viewer_bookmarked)); }, [post.viewer_bookmarked]);

  async function toggleLike() {
    if (post.pending) return;
    const next = !liked;
    setLiked(next);
    setLikes((value) => Math.max(0, value + (next ? 1 : -1)));
    try {
      const res = await socialFetch<{ liked?: boolean; shards_awarded?: number; shards_balance?: number }>("/api/social/posts/like", {
        method: next ? "POST" : "DELETE",
        body: JSON.stringify({ postId: post.id }),
      });
      if (next && res?.shards_awarded && res.shards_awarded > 0) {
        announceShardGain({ shards: res.shards_awarded, title: "Like" });
        notifyRewardsUpdated(res.shards_balance);
      }
    } catch {
      setLiked(!next);
      setLikes((value) => Math.max(0, value + (next ? -1 : 1)));
    }
  }
  async function toggleBookmark() {
    if (post.pending) return;
    const next = !bookmarked; setBookmarked(next);
    try { await socialFetch("/api/social/posts/bookmark", { method: next ? "POST" : "DELETE", body: JSON.stringify({ postId: post.id }) }); }
    catch { setBookmarked(!next); }
  }
  async function copyLink() {
    if (post.pending) return;
    await navigator.clipboard.writeText(`${window.location.origin}/post/${post.id}`);
  }
  async function openReplies() {
    if (post.pending) return;
    setReplying((value) => !value);
    if (loadedReplies) return;
    try {
      const result = await socialFetch<{ items: Post[] }>(
        `/api/social/posts?parentId=${post.id}`,
      );
      setReplies(result.items);
      setLoadedReplies(true);
    } catch {
      setReplies([]);
    }
  }
  async function refreshReplies() {
    const result = await socialFetch<{ items: Post[] }>(
      `/api/social/posts?parentId=${post.id}`,
    );
    setReplies(result.items);
    setLoadedReplies(true);
    setReplying(true);
    onChanged();
  }
  const rootId = threadRootId || post.id;
  const refreshRoot = refreshThread || refreshReplies;
  async function remove() {
    if (post.pending) return;
    if (!confirm("Hapus posting ini?")) return;
    await socialFetch("/api/social/posts", {
      method: "DELETE",
      body: JSON.stringify({ id: post.id }),
    });
    onChanged();
  }
  async function report() {
    const reason = prompt("Alasan laporan:");
    if (!reason) return;
    await socialFetch("/api/social/reports", {
      method: "POST",
      body: JSON.stringify({ targetType: "post", targetId: post.id, reason }),
    });
    alert("Laporan dikirim.");
  }

  const profileHref = `/u/${encodeURIComponent(author.username || post.author_id)}`;
  const customNameColor = resolveNameColor(author.name_color);
  const customBubble = resolveCommentBubble(author.comment_bubble);
  return (
    <article
      className="relative overflow-hidden border-b border-white/[0.08] bg-[var(--surface-0)] transition last:border-b-0 hover:bg-white/[0.02]"
      style={
        customBubble
          ? {
              backgroundColor: customBubble.bg,
              borderLeftWidth: 3,
              borderLeftColor: customBubble.accentLeft,
              borderBottomColor: customBubble.border,
            }
          : undefined
      }
    >
      <ExclusiveCommentWallpaper
        type={authorVisualType(author)}
        overlayColor={customBubble?.gifOverlay}
      />
      <CommentBubbleDecor bubble={customBubble} />
      <div className="relative z-[1] flex gap-3 p-4">
        <Link href={profileHref} className="shrink-0">
          <UserAvatar src={author.avatar_url} name={author.username} size={44} border={author.avatar_border} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <Link
                  href={profileHref}
                  className="block max-w-[10rem] truncate text-sm font-black hover:underline sm:max-w-[14rem]"
                  style={customNameColor ? { color: customNameColor } : undefined}
                >
                  {author.username || "User"}
                </Link>
                <UserBadges user={author} />
              </div>
              <span className="text-[11px] text-white/35">
                Lv.{author.level || 1} ·{" "}
                {post.pending ? "Mengirim..." : relativeTime(post.created_at)}
              </span>
            </div>
            <button
              onClick={post.pending ? undefined : post.viewer_owns ? remove : report}
              className="rounded-full p-2 text-white/35 hover:bg-white/5 hover:text-white"
            >
              {post.pending ? <FiRefreshCw className="animate-spin" size={14} /> : post.viewer_owns ? <FiTrash2 size={14} /> : <FiMoreHorizontal />}
            </button>
          </div>
          {post.reply_to_name && (
            <p className="mt-1 text-xs text-white/45">
              Membalas <Link href={`/u/${encodeURIComponent(post.reply_to_name)}`} className="font-bold text-cyan-200/90 hover:underline">@{post.reply_to_name}</Link>
            </p>
          )}
          {comic ? (
            <ComicLinkCard content={post.content} imageUrl={post.image_url} />
          ) : (
            <>
              {post.content !== "[sticker]" && (
                <LinkifiedText
                  text={post.content}
                  className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-white/90"
                />
              )}
              {post.image_url && (
                <SensitiveMedia
                  postId={post.id}
                  sensitive={post.is_sensitive === true}
                  owned={post.viewer_owns === true}
                  className={post.content === "[sticker]" ? "mx-auto mt-3 max-h-24 max-w-24 rounded-xl" : "mt-3 w-full rounded-2xl"}
                >
                  <img
                    src={post.image_url}
                    alt="Sticker atau gambar posting"
                    className={`border border-white/10 object-contain ${post.content === "[sticker]" ? "max-h-24 w-24 rounded-xl" : "max-h-80 w-full rounded-2xl"}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </SensitiveMedia>
              )}
            </>
          )}
          <div className="mt-4 flex max-w-sm items-center justify-between gap-3 text-white/40">
            <button
              onClick={openReplies}
              className="flex items-center gap-2 text-xs hover:text-[var(--accent-2)]"
            >
              <FiMessageCircle size={17} />
              {post.replies_count || "Balas"}
            </button>
            <Link href={`/post/${post.id}`} aria-label="Buka posting" className="hover:text-cyan-300"><FiExternalLink size={16}/></Link>
            <button onClick={copyLink} aria-label="Salin tautan" className="hover:text-cyan-300"><FiCopy size={16}/></button>
            <button onClick={toggleBookmark} aria-label="Simpan posting" className={bookmarked ? "text-cyan-300" : "hover:text-cyan-300"}><FiBookmark size={17} fill={bookmarked ? "currentColor" : "none"}/></button>
            <button
              onClick={toggleLike}
              className={`flex items-center gap-2 text-xs ${liked ? "text-pink-400" : "hover:text-pink-400"}`}
            >
              <FiHeart size={17} fill={liked ? "currentColor" : "none"} />
              {likes || "Suka"}
            </button>
          </div>
        </div>
      </div>
      {replying && (
        <div className="relative z-[1] ml-8 border-l border-white/[0.08]">
          <Composer
            parentId={rootId}
            replyToId={post.parent_id ? post.id : undefined}
            replyToName={post.parent_id ? author.username : undefined}
            compact
            onCreated={refreshRoot}
          />
          {replies.map((reply) => (
            <PostCard key={reply.id} post={reply} onChanged={refreshRoot} threadRootId={rootId} refreshThread={refreshRoot} />
          ))}
          {loadedReplies && !replies.length && (
            <p className="p-4 text-center text-xs text-white/35">
              Belum ada balasan.
            </p>
          )}
        </div>
      )}
    </article>
  );
}

function SocialTimelineEnabled({ viewerProfile = null }: { viewerProfile?: ViewerProfile | null }) {
  const { user, loading: userLoading } = useSupabaseUser();
  const [scope, setScope] = useState<"following" | "community">("community");
  const [items, setItems] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const viewer: ViewerProfile = viewerProfile || {
    id: user?.id || "",
    username: user?.email?.split("@")[0] || "User",
    avatar_url: null,
    level: 1,
  };
  const handleCreated = (post?: Post, replaceId?: string) => {
    if (!post) return;
    setItems((current) => replaceId
      ? current.map((item) => item.id === replaceId ? post : item)
      : [post, ...current]);
  };
  const load = useCallback(
    async (reset = false) => {
      if (!user) return;
      setLoading(true);
      setError("");
      try {
        const result = await socialFetch<{
          items: Post[];
          nextCursor: string | null;
        }>(
          `/api/social/posts?scope=${scope}${!reset && cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
        );
        setItems((current) =>
          reset ? result.items : [...current, ...result.items],
        );
        setCursor(result.nextCursor);
      } catch (failure) {
        setError(
          failure instanceof Error ? failure.message : "Timeline gagal dimuat.",
        );
      } finally {
        setLoading(false);
      }
    },
    [cursor, scope, user],
  );

  const refreshLatest = useCallback(async () => {
    if (!user || document.visibilityState === "hidden") return;
    try {
      const result = await socialFetch<{ items: Post[]; nextCursor: string | null }>(
        `/api/social/posts?scope=${scope}&live=${Date.now()}`,
        { cache: "no-store" },
      );
      setItems((current) => {
        const incomingIds = new Set(result.items.map((item) => item.id));
        const pending = current.filter((item) => item.pending);
        const older = current.filter((item) => !item.pending && !incomingIds.has(item.id));
        return [...pending, ...result.items, ...older];
      });
      setError("");
    } catch {
      // Kegagalan refresh latar belakang tidak mengganggu timeline yang sedang dibaca.
    }
  }, [scope, user]);

  useEffect(() => {
    void load(true);
  }, [scope, user, version]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user) return;
    const refreshOnFocus = () => void refreshLatest();
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);
    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, [refreshLatest, user]);
  if (userLoading)
    return (
      <div className="rk-card-soft animate-pulse rounded-2xl py-16 text-center text-sm text-white/35">
        Menyiapkan komunitas...
      </div>
    );
  if (!user)
    return (
      <div className="rk-card-soft rounded-2xl p-8 text-center text-white/50">
        <p className="font-black text-white/80">Masuk untuk bergabung</p>
        <p className="mt-2 text-sm">
          Login diperlukan untuk melihat dan membuat postingan komunitas.
        </p>
      </div>
    );

  return (
    <section className="flex min-h-[calc(100dvh-17rem)] w-full flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[var(--surface-0)] shadow-[0_20px_70px_rgba(0,0,0,.22)] sm:min-h-[620px]">
      <div className="grid shrink-0 grid-cols-2 border-b border-white/[0.08] bg-white/[0.02]">
        {(["community", "following"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setScope(tab)}
            className={`relative h-14 text-sm font-black transition hover:bg-white/[0.035] ${scope === tab ? "text-white" : "text-white/40"}`}
          >
            {tab === "following" ? "Mengikuti" : "Untuk Kamu"}
            {scope === tab && (
              <span className="absolute inset-x-1/3 bottom-0 h-1 rounded-full bg-[var(--accent-2)]" />
            )}
          </button>
        ))}
      </div>
      <div className="hidden shrink-0 p-5 sm:block">
        <Composer optimisticAuthor={viewer} onCreated={handleCreated} />
      </div>
      {error && (
        <div className="mx-3 mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-400/20 bg-red-400/5 px-3 py-2 text-xs text-red-200 sm:mx-4">
          <span>{error}</span>
          <button onClick={() => load(true)} className="font-black">
            Coba lagi
          </button>
        </div>
      )}
      <div>
        {items.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onChanged={() => setVersion((value) => value + 1)}
          />
        ))}
      </div>
      {loading && !items.length && (
        <div className="grid min-h-52 flex-1 place-content-center border-t border-white/[0.08] p-10 text-center text-sm text-white/35">
          <FiRefreshCw className="mx-auto mb-2 animate-spin" />
          Memuat postingan...
        </div>
      )}
      {!loading && !error && !items.length && (
        <div className="grid min-h-52 flex-1 place-content-center border-t border-white/[0.08] p-10 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full border border-white/10 bg-white/[0.035] text-xl text-white/35">
            <FiMessageCircle />
          </div>
          <p className="text-lg font-black">Timeline masih sepi</p>
          <p className="mt-2 text-sm text-white/40">
            Jadilah yang pertama membagikan rekomendasi hari ini.
          </p>
        </div>
      )}
      {cursor && (
        <button
          disabled={loading}
          onClick={() => load()}
          className="flex w-full items-center justify-center gap-2 border-t border-white/[0.08] py-4 text-sm font-black text-white/60"
        >
          <FiRefreshCw className={loading ? "animate-spin" : ""} />
          {loading ? "Memuat" : "Muat posting lain"}
        </button>
      )}
      <button
        type="button"
        onClick={() => setComposerOpen(true)}
        aria-label="Buat postingan"
        title="Buat postingan"
        className="fixed bottom-[5.25rem] right-4 z-40 grid h-11 w-11 place-items-center rounded-full border border-cyan-300/20 bg-[#111827] text-cyan-300 shadow-[0_10px_28px_rgba(0,0,0,.45)] transition hover:bg-[#172033] active:scale-95 sm:hidden"
      >
        <FiEdit3 className="text-base" />
      </button>
      {composerOpen && (
        <div className="fixed inset-0 z-[70] flex items-end sm:hidden">
          <button
            type="button"
            aria-label="Tutup composer"
            onClick={() => setComposerOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative z-10 max-h-[88dvh] w-full overflow-y-auto rounded-t-3xl border-t border-white/15 bg-[var(--surface-1)] px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between px-1">
              <div>
                <h2 className="font-black">Buat postingan</h2>
                <p className="text-[11px] text-white/40">
                  Bagikan sesuatu ke komunitas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-full bg-white/5 text-white/60"
              >
                <FiX />
              </button>
            </div>
            <Composer
              optimisticAuthor={viewer}
              hideHeading
              onCreated={(post, replaceId) => {
                handleCreated(post, replaceId);
                if (!replaceId) setComposerOpen(false);
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
}

export default function SocialTimeline() {
  return <SocialTimelineEnabled />;
}
