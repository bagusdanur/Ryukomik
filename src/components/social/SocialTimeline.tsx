"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CustomSelect from "@/components/ui/CustomSelect";
import {
  FiAlertTriangle,
  FiBookmark,
  FiCheck,
  FiCopy,
  FiEdit2,
  FiEdit3,
  FiFlag,
  FiHash,
  FiHeart,
  FiImage,
  FiLink,
  FiLogIn,
  FiMessageCircle,
  FiMoreHorizontal,
  FiRefreshCw,
  FiRepeat,
  FiSearch,
  FiSend,
  FiSlash,
  FiTrash2,
  FiUserPlus,
  FiVolumeX,
  FiX,
} from "react-icons/fi";
import { BsPinAngle } from "react-icons/bs";
import { RiEmojiStickerLine } from "react-icons/ri";
import { socialFetch, socialRead } from "@/lib/social/client";
import SensitiveMedia from "@/components/social/SensitiveMedia";
import { uploadImageToImgbb } from "@/utils/uploadImage";
import { parseComicPost } from "@/lib/social/comicLink";
import { relativeTime } from "@/lib/social/relativeTime";
import ComicLinkCard from "@/components/social/ComicLinkCard";
import LinkifiedText from "@/components/social/LinkifiedText";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { announceShardGain } from "@/components/rewards/ShardsToastHost";
import { notifyRewardsUpdated } from "@/components/rewards/ShardsBadge";
import { stickers } from "@/data/stickers";
import CosmeticCardSurface from "@/components/rewards/CosmeticCardSurface";
import { resolveNameColor } from "@/lib/cosmetics";
import UserBadges from "@/components/UserBadges";
import { AchievementEmblemRow } from "@/components/achievements/AchievementEmblem";
import UserAvatar from "@/components/UserAvatar";
import { getSession } from "@/lib/auth/getSession";

type Author = {
  username?: string;
  avatar_url?: string | null;
  avatar_border?: string | null;
  banner_url?: string | null;
  banner_preset?: string | null;
  name_color?: string | null;
  comment_bubble?: string | null;
  profile_title?: string | null;
  equipped_emblems?: string[] | null;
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
  viewer_bookmarked?: boolean;
  viewer_reposted?: boolean;
  viewer_owns: boolean;
  viewer_can_moderate?: boolean;
  is_pinned?: boolean;
  is_community_pinned?: boolean;
  context_type?: string | null;
  profiles?: Author | Author[] | null;
  pending?: boolean;
};

type DiscoveryPerson = {
  id: string;
  username: string;
  avatar_url?: string | null;
  avatar_border?: string | null;
  bio?: string | null;
  level?: number;
  followers: number;
  viewer_following?: boolean;
};

type ViewerProfile = Author & { id: string };
type FeedScope = "community" | "following" | "bookmarks";

function authorOf(post: Post): Author {
  return Array.isArray(post.profiles) ? post.profiles[0] || {} : post.profiles || {};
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
    <div
      ref={panelRef}
      className="fixed bottom-24 left-1/2 z-[60] w-[min(21rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-lg border border-[var(--line-strong)] bg-[var(--surface-2)] p-3 shadow-xl sm:absolute sm:bottom-12 sm:left-0 sm:translate-x-0"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="grid flex-1 grid-cols-2 rounded-md bg-black/25 p-1">
          {(["sticker", "link"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setTab(item);
                setError("");
              }}
              className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-bold transition ${
                tab === item
                  ? "bg-[var(--accent)]/25 text-[var(--accent-2)]"
                  : "text-white/40 hover:text-white/75"
              }`}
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
          className="grid h-8 w-8 place-items-center rounded-md text-white/40 hover:bg-white/5 hover:text-white"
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
              className="group aspect-square overflow-hidden rounded-md border border-white/[0.08] bg-black/20 transition hover:border-[var(--accent)]/60"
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
            <div className="mx-auto aspect-video max-h-24 max-w-48 overflow-hidden rounded-lg border border-white/10 bg-black/20">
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
            className="rk-input w-full rounded-lg px-3 py-2.5 text-xs"
          />
          {error && <p className="text-[10px] text-red-300">{error}</p>}
          <button
            type="button"
            onClick={addManualUrl}
            className="rk-btn-primary w-full rounded-lg px-3 py-2.5 text-xs font-black"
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
        post: {
          id: string;
          author_id: string;
          created_at: string;
          reply_to_name?: string | null;
          profiles: Author;
        };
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
        reposts_count: 0,
        created_at: result.post.created_at,
        viewer_liked: false,
        viewer_reposted: false,
        viewer_bookmarked: false,
        viewer_owns: true,
        profiles: result.post.profiles || optimisticAuthor,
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
          ? "relative z-[1] border-t border-[var(--line-soft)] bg-[var(--surface-1)] p-3"
          : hideHeading
            ? "p-0"
            : "border-b border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5 sm:p-4"
      }
    >
      {parentId && replyToName && (
        <div className="mb-2.5 flex items-center gap-2 rounded-md border border-[color:color-mix(in_srgb,var(--accent)_30%,transparent)] bg-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] px-3 py-1.5 text-xs text-[var(--accent-2)]">
          <span className="min-w-0 truncate">
            Membalas <strong>@{replyToName}</strong>
          </span>
        </div>
      )}
      <textarea
        disabled={sending}
        value={content}
        onChange={(event) => setContent(event.target.value.slice(0, 500))}
        rows={compact ? 2 : 3}
        placeholder={
          parentId
            ? replyToName
              ? `Balas @${replyToName}...`
              : "Tulis balasan..."
            : "Tulis sesuatu, pakai @mention atau #tagar..."
        }
        className={`${compact ? "min-h-20" : "min-h-24"} rk-input w-full resize-y rounded-lg px-3.5 py-2.5 text-sm leading-relaxed`}
      />
      {image && (
        <div className="relative mx-auto mt-2.5 max-w-64 overflow-hidden rounded-lg border border-white/10 bg-black/15">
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
            className="absolute right-2 top-2 rounded-md bg-black/75 px-2 py-0.5 text-[11px] font-bold text-white"
          >
            Hapus
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowMediaPicker((value) => !value)}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-bold text-white/60 transition hover:bg-white/[0.06] hover:text-white ${
                showMediaPicker ? "bg-white/[0.06] text-[var(--accent-2)]" : ""
              }`}
            >
              <RiEmojiStickerLine className="text-base" />
              <span>Sticker</span>
            </button>
            {showMediaPicker && (
              <MediaPicker onSelect={setImage} onClose={() => setShowMediaPicker(false)} />
            )}
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-bold text-white/60 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
          >
            {uploading ? (
              <FiRefreshCw className="animate-spin text-base" />
            ) : (
              <FiImage className="text-base" />
            )}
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
            title={
              image
                ? "Gambar akan diblur untuk pengguna yang mengaktifkan filter 18+"
                : "Lampirkan gambar dulu"
            }
            aria-pressed={sensitive && Boolean(image)}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-35 ${
              sensitive && image
                ? "bg-rose-500/15 text-rose-300"
                : "text-white/60 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <FiAlertTriangle className="text-base" />
            <span>18+</span>
          </button>
          {!parentId && (
            <CustomSelect
              size="xs"
              value={visibility}
              onChange={setVisibility}
              ariaLabel="Visibilitas postingan"
              className="w-[108px]"
              options={[
                { value: "public", label: "Publik", dotColor: "#34d399" },
                { value: "followers", label: "Pengikut", dotColor: "#38bdf8" },
              ]}
            />
          )}
          <span className="ml-auto text-[10px] text-white/55 sm:ml-1">{content.length}/500</span>
        </div>
        <button
          disabled={(!content.trim() && !image) || sending}
          className="rk-btn-primary flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35 sm:w-auto"
        >
          {sending ? <FiRefreshCw className="animate-spin" /> : <FiSend size={12} />}
          {sending ? "Mengirim..." : parentId ? "Balas" : "Posting"}
        </button>
      </div>
    </form>
  );
}

function PostCard({
  post,
  isAuthed,
  currentUserId,
  onChanged,
  onNotify,
  onHashtagClick,
  onRequestEdit,
  onRequestDelete,
  onRequestReport,
  threadRootId,
  refreshThread,
}: {
  post: Post;
  isAuthed: boolean;
  currentUserId?: string | null;
  onChanged: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
  onHashtagClick: (tag: string) => void;
  onRequestEdit: (post: Post) => void;
  onRequestDelete: (post: Post) => void;
  onRequestReport: (post: Post) => void;
  threadRootId?: string;
  refreshThread?: () => Promise<void>;
}) {
  const router = useRouter();
  const author = authorOf(post);
  const comic = parseComicPost(post.content);
  const [liked, setLiked] = useState(post.viewer_liked);
  const [bookmarked, setBookmarked] = useState(Boolean(post.viewer_bookmarked));
  const [reposted, setReposted] = useState(Boolean(post.viewer_reposted));
  const [likes, setLikes] = useState(post.likes_count);
  const [reposts, setReposts] = useState(Number(post.reposts_count || 0));
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [replying, setReplying] = useState(false);
  const [replies, setReplies] = useState<Post[]>([]);
  const [loadedReplies, setLoadedReplies] = useState(false);

  useEffect(() => {
    setBookmarked(Boolean(post.viewer_bookmarked));
    setReposted(Boolean(post.viewer_reposted));
    setReposts(Number(post.reposts_count || 0));
    setLiked(Boolean(post.viewer_liked));
    setLikes(post.likes_count);
  }, [post.viewer_bookmarked, post.viewer_reposted, post.reposts_count, post.viewer_liked, post.likes_count]);

  const requireAuthAction = () => {
    if (isAuthed) return true;
    onNotify("Masuk dulu untuk berinteraksi di komunitas.", true);
    return false;
  };

  async function toggleLike() {
    if (post.pending || !requireAuthAction()) return;
    const next = !liked;
    setLiked(next);
    setLikes((value) => Math.max(0, value + (next ? 1 : -1)));
    try {
      const res = await socialFetch<{
        liked?: boolean;
        shards_awarded?: number;
        shards_balance?: number;
      }>("/api/social/posts/like", {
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

  async function toggleRepost() {
    if (post.pending || post.parent_id || !requireAuthAction()) return;
    const next = !reposted;
    setReposted(next);
    setReposts((v) => Math.max(0, v + (next ? 1 : -1)));
    try {
      const res = await socialFetch<{ reposted: boolean; reposts_count: number }>(
        "/api/social/posts/repost",
        {
          method: next ? "POST" : "DELETE",
          body: JSON.stringify({ postId: post.id }),
        },
      );
      setReposted(res.reposted);
      setReposts(res.reposts_count);
      onNotify(res.reposted ? "Berhasil di-repost ke pengikutmu." : "Repost dibatalkan.");
    } catch {
      setReposted(!next);
      setReposts((v) => Math.max(0, v + (next ? -1 : 1)));
    }
  }

  async function toggleBookmark() {
    if (post.pending || !requireAuthAction()) return;
    const next = !bookmarked;
    setBookmarked(next);
    try {
      await socialFetch("/api/social/posts/bookmark", {
        method: next ? "POST" : "DELETE",
        body: JSON.stringify({ postId: post.id }),
      });
      onNotify(next ? "Postingan disimpan ke tab Disimpan." : "Dihapus dari Disimpan.");
    } catch {
      setBookmarked(!next);
    }
  }

  async function togglePin() {
    setMenuOpen(false);
    if (!requireAuthAction()) return;
    try {
      await socialFetch("/api/social/posts/pin", {
        method: post.is_pinned ? "DELETE" : "POST",
        body: post.is_pinned ? undefined : JSON.stringify({ postId: post.id, scope: "profile" }),
      });
      onNotify(post.is_pinned ? "Sematan profil dilepas." : "Postingan disematkan di profilmu.");
      onChanged();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Gagal menyematkan post.", true);
    }
  }

  async function toggleCommunityPin() {
    setMenuOpen(false);
    if (!requireAuthAction()) return;
    try {
      await socialFetch("/api/social/posts/pin", {
        method: post.is_community_pinned ? "DELETE" : "POST",
        body: JSON.stringify({ postId: post.id, scope: "community" }),
      });
      onNotify(
        post.is_community_pinned
          ? "Sematan timeline komunitas dilepas."
          : "Postingan disematkan di atas timeline komunitas.",
      );
      onChanged();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Gagal menyematkan di komunitas.", true);
    }
  }

  async function applyRelation(kind: "mute" | "block") {
    setMenuOpen(false);
    if (!requireAuthAction()) return;
    try {
      await socialFetch("/api/social/relationship", {
        method: "POST",
        body: JSON.stringify({ kind, targetUserId: post.author_id }),
      });
      onNotify(
        kind === "mute"
          ? `@${author.username || "user"} dibisukan.`
          : `@${author.username || "user"} diblokir.`,
      );
      onChanged();
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Gagal memproses aksi.", true);
    }
  }

  async function copyLink() {
    if (post.pending) return;
    setMenuOpen(false);
    await navigator.clipboard
      .writeText(`${window.location.origin}/post/${post.id}`)
      .catch(() => undefined);
    setCopied(true);
    onNotify("Tautan postingan disalin.");
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function openReplies() {
    if (post.pending) return;
    setReplying((value) => !value);
    if (loadedReplies) return;
    try {
      const result = await socialRead<{ items: Post[] }>(`/api/social/posts?parentId=${post.id}`);
      setReplies(result.items);
      setLoadedReplies(true);
    } catch {
      setReplies([]);
    }
  }

  async function refreshReplies() {
    const result = await socialRead<{ items: Post[] }>(`/api/social/posts?parentId=${post.id}`);
    setReplies(result.items);
    setLoadedReplies(true);
    setReplying(true);
    onChanged();
  }

  const rootId = threadRootId || post.id;
  const refreshRoot = refreshThread || refreshReplies;
  const profileHref = `/u/${encodeURIComponent(author.username || post.author_id)}`;
  const customNameColor = resolveNameColor(author.name_color);
  const isOwner = Boolean(post.viewer_owns || (currentUserId && post.author_id === currentUserId));
  const canDelete = Boolean(isOwner || post.viewer_can_moderate);

  const openThread = () => {
    if (post.pending || post.parent_id) return;
    router.push(`/post/${post.id}`);
  };

  return (
    <CosmeticCardSurface
      as="article"
      variant="row"
      visualType={authorVisualType(author)}
      commentBubble={author.comment_bubble}
      bannerUrl={author.banner_url}
      bannerPreset={author.banner_preset}
      className="hover:bg-white/[0.02]"
    >
      <div className="relative z-[1] flex gap-3 p-3.5 sm:p-4">
        <Link href={profileHref} className="shrink-0">
          <UserAvatar
            src={author.avatar_url}
            name={author.username}
            size={42}
            border={author.avatar_border}
          />
        </Link>
        <div className="min-w-0 flex-1">
          {post.is_community_pinned ? (
            <p className="mb-1 flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-amber-400">
              <BsPinAngle size={11} /> Disematkan di Komunitas
            </p>
          ) : post.is_pinned ? (
            <p className="mb-1 flex items-center gap-1 text-[10px] font-bold text-[var(--accent-2)]">
              <BsPinAngle size={11} /> Disematkan
            </p>
          ) : null}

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
              <AchievementEmblemRow emblems={author.equipped_emblems} size={20} className="mt-1" />
              <span className="block text-[11px] text-white/50">
                Lv.{author.level || 1} ·{" "}
                {post.pending ? "Mengirim..." : relativeTime(post.created_at)}
                {post.edited_at ? " · diedit" : ""}
              </span>
            </div>

            {/* Tombol titik tiga → buka Action Sheet via portal agar tidak pernah terpotong overflow card */}
            <button
              type="button"
              aria-label="Opsi postingan"
              onClick={(e) => {
                e.stopPropagation();
                if (!post.pending) setMenuOpen(true);
              }}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/55 transition hover:bg-white/5 hover:text-white"
            >
              {post.pending ? (
                <FiRefreshCw className="animate-spin" size={14} />
              ) : (
                <FiMoreHorizontal size={16} />
              )}
            </button>

            {menuOpen &&
              typeof document !== "undefined" &&
              createPortal(
                <div
                  className="fixed inset-0 z-[90] flex items-end justify-center bg-black/65 backdrop-blur-[2px] sm:items-center sm:p-4"
                  onClick={() => setMenuOpen(false)}
                >
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Opsi postingan"
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-sm overflow-hidden rounded-t-xl border-t border-[var(--line-strong)] bg-[var(--surface-1)] pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-xl sm:border sm:pb-1"
                  >
                    <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
                      <span className="h-1 w-9 rounded-full bg-white/20" />
                    </div>
                    <div className="flex items-center justify-between border-b border-[var(--line-soft)] px-4 py-2.5">
                      <span className="truncate text-xs font-bold text-white/60">
                        @{author.username || "User"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setMenuOpen(false)}
                        aria-label="Tutup menu"
                        className="rounded-md p-1 text-white/45 hover:text-white"
                      >
                        <FiX size={15} />
                      </button>
                    </div>

                    <div className="divide-y divide-white/[0.06] py-1">
                      <button
                        type="button"
                        onClick={copyLink}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left text-xs font-semibold text-white/85 hover:bg-white/[0.05]"
                      >
                        <FiCopy size={15} className="text-white/55" /> Salin tautan
                      </button>

                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onRequestEdit(post);
                          }}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left text-xs font-semibold text-white/85 hover:bg-white/[0.05]"
                        >
                          <FiEdit2 size={15} className="text-[var(--accent-2)]" /> Edit postingan
                        </button>
                      )}

                      {post.viewer_can_moderate && !post.parent_id && !post.context_type && (
                        <button
                          type="button"
                          onClick={toggleCommunityPin}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left text-xs font-bold text-amber-300 hover:bg-amber-500/10"
                        >
                          <BsPinAngle size={15} />{" "}
                          {post.is_community_pinned
                            ? "Lepas sematan Komunitas (Admin)"
                            : "Sematkan di Komunitas (Admin)"}
                        </button>
                      )}

                      {isOwner && !post.parent_id && (
                        <button
                          type="button"
                          onClick={togglePin}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left text-xs font-semibold text-white/85 hover:bg-white/[0.05]"
                        >
                          <BsPinAngle size={15} className="text-[var(--accent-2)]" />{" "}
                          {post.is_pinned ? "Lepas sematan profil" : "Sematkan di profil"}
                        </button>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onRequestDelete(post);
                          }}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left text-xs font-bold text-rose-400 hover:bg-rose-500/10"
                        >
                          <FiTrash2 size={15} />{" "}
                          {isOwner ? "Hapus postingan" : "Hapus (Admin)"}
                        </button>
                      )}

                      {!isOwner && isAuthed && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              onRequestReport(post);
                            }}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left text-xs font-semibold text-amber-300 hover:bg-white/[0.05]"
                          >
                            <FiFlag size={15} /> Laporkan postingan
                          </button>
                          <button
                            type="button"
                            onClick={() => void applyRelation("mute")}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left text-xs font-semibold text-white/80 hover:bg-white/[0.05]"
                          >
                            <FiVolumeX size={15} className="text-white/55" /> Bisukan @
                            {author.username || "user"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void applyRelation("block")}
                            className="flex w-full items-center gap-3 px-4 py-3 text-left text-xs font-semibold text-rose-400 hover:bg-rose-500/10"
                          >
                            <FiSlash size={15} /> Blokir @{author.username || "user"}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>,
                document.body,
              )}
          </div>

          {post.reply_to_name && (
            <p className="mt-1 text-xs text-white/45">
              Membalas{" "}
              <Link
                href={`/u/${encodeURIComponent(post.reply_to_name)}`}
                className="font-bold text-[var(--accent-2)] hover:underline"
              >
                @{post.reply_to_name}
              </Link>
            </p>
          )}

          {/* Badan post: tap langsung buka thread /post/[id] */}
          <div
            onClick={openThread}
            className={!post.parent_id ? "cursor-pointer" : undefined}
          >
            {comic ? (
              <ComicLinkCard content={post.content} imageUrl={post.image_url} />
            ) : (
              <>
                {post.content !== "[sticker]" && (
                  <LinkifiedText
                    text={post.content}
                    onHashtagClick={onHashtagClick}
                    className="mt-2 whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-white/90"
                  />
                )}
                {post.image_url && (
                  <div onClick={(e) => e.stopPropagation()}>
                    <SensitiveMedia
                      postId={post.id}
                      sensitive={post.is_sensitive === true}
                      owned={post.viewer_owns === true}
                      className={
                        post.content === "[sticker]"
                          ? "mx-auto mt-2.5 max-h-24 max-w-24 rounded-lg"
                          : "mt-2.5 w-full rounded-lg"
                      }
                    >
                      <img
                        src={post.image_url}
                        alt="Sticker atau gambar posting"
                        className={`border border-[var(--line-soft)] object-contain ${
                          post.content === "[sticker]"
                            ? "max-h-24 w-24 rounded-lg"
                            : "max-h-80 w-full rounded-lg"
                        }`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                      />
                    </SensitiveMedia>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Bar aksi khas X dengan target sentuh nyaman di mobile */}
          <div className="mt-3 -ml-1.5 flex max-w-md items-center justify-between gap-1 text-white/45">
            <button
              type="button"
              onClick={openReplies}
              className="flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold transition hover:bg-white/[0.05] hover:text-[var(--accent-2)]"
            >
              <FiMessageCircle size={16} />
              <span>{post.replies_count || ""}</span>
            </button>

            {!post.parent_id && (
              <button
                type="button"
                onClick={toggleRepost}
                aria-label="Repost"
                className={`flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold transition hover:bg-emerald-500/10 ${
                  reposted ? "text-emerald-400" : "hover:text-emerald-400"
                }`}
              >
                <FiRepeat size={15} />
                <span>{reposts || ""}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleLike}
              className={`flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold transition hover:bg-pink-500/10 ${
                liked ? "text-pink-400" : "hover:text-pink-400"
              }`}
            >
              <FiHeart size={16} fill={liked ? "currentColor" : "none"} />
              <span>{likes || ""}</span>
            </button>

            <button
              type="button"
              onClick={toggleBookmark}
              aria-label="Simpan posting"
              className={`flex h-8 items-center rounded-md px-2 transition hover:bg-white/[0.05] ${
                bookmarked ? "text-[var(--accent-2)]" : "hover:text-[var(--accent-2)]"
              }`}
            >
              <FiBookmark size={16} fill={bookmarked ? "currentColor" : "none"} />
            </button>

            <button
              type="button"
              onClick={copyLink}
              aria-label="Salin tautan"
              className={`flex h-8 items-center gap-1 rounded-md px-2 text-xs transition hover:bg-white/[0.05] ${
                copied ? "text-emerald-400" : "hover:text-[var(--accent-2)]"
              }`}
            >
              {copied ? <FiCheck size={15} /> : <FiCopy size={15} />}
            </button>
          </div>
        </div>
      </div>

      {replying && (
        <div className="relative z-[1] ml-6 border-l border-white/[0.08] sm:ml-8">
          {isAuthed ? (
            <Composer
              parentId={rootId}
              replyToId={post.parent_id ? post.id : undefined}
              replyToName={post.parent_id ? author.username : undefined}
              compact
              onCreated={() => void refreshRoot()}
            />
          ) : (
            <div className="border-t border-[var(--line-soft)] bg-[var(--surface-1)] px-3.5 py-2.5 text-xs text-white/55">
              Masuk untuk ikut membalas diskusi ini.
            </div>
          )}
          {replies.map((reply) => (
            <PostCard
              key={reply.id}
              post={reply}
              isAuthed={isAuthed}
              currentUserId={currentUserId}
              onChanged={onChanged}
              onNotify={onNotify}
              onHashtagClick={onHashtagClick}
              onRequestEdit={onRequestEdit}
              onRequestDelete={onRequestDelete}
              onRequestReport={onRequestReport}
              threadRootId={rootId}
              refreshThread={refreshRoot}
            />
          ))}
        </div>
      )}
    </CosmeticCardSurface>
  );
}

function SocialTimelineEnabled() {
  const { user, loading: userLoading } = useSupabaseUser();
  const [scope, setScope] = useState<FeedScope>("community");
  const [items, setItems] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [composerOpen, setComposerOpen] = useState(false);

  // Search, Hashtag, & Mobile Discovery
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [activeTag, setActiveTag] = useState("");
  const [searchPeople, setSearchPeople] = useState<DiscoveryPerson[]>([]);
  const [mobileDiscovery, setMobileDiscovery] = useState<DiscoveryPerson[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());

  // Custom Modals & Toast (menggantikan confirm/prompt/alert browser)
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);
  const [editTarget, setEditTarget] = useState<Post | null>(null);
  const [editText, setEditText] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Post | null>(null);
  const [reportTarget, setReportTarget] = useState<Post | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [modalBusy, setModalBusy] = useState(false);

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
    window.setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 3000);
  }, []);

  // Baca ?tag= awal dari URL (misal saat klik #hashtag dari profil atau post lain).
  useEffect(() => {
    try {
      const urlTag = new URLSearchParams(window.location.search).get("tag") || "";
      const clean = urlTag.replace(/^#/, "").replace(/[^a-zA-Z0-9_]/g, "");
      if (clean) setActiveTag(clean);
    } catch {
      /* abaikan */
    }
  }, []);

  // Muat rekomendasi akun untuk strip mobile.
  useEffect(() => {
    socialRead<{ people?: DiscoveryPerson[] }>("/api/social/discovery")
      .then((res) => setMobileDiscovery(Array.isArray(res.people) ? res.people : []))
      .catch(() => undefined);
  }, [user?.id]);

  // Pencarian akun saat mengetik query.
  useEffect(() => {
    if (!activeQuery) {
      setSearchPeople([]);
      return;
    }
    socialRead<{ people?: DiscoveryPerson[] }>(
      `/api/social/discovery?q=${encodeURIComponent(activeQuery)}`,
    )
      .then((res) => setSearchPeople(Array.isArray(res.people) ? res.people : []))
      .catch(() => setSearchPeople([]));
  }, [activeQuery]);

  const viewer: ViewerProfile = {
    id: user?.id || "",
    username:
      (user?.user_metadata?.username as string | undefined) ||
      (user?.user_metadata?.full_name as string | undefined) ||
      user?.email?.split("@")[0] ||
      "Kamu",
    avatar_url: (user?.user_metadata?.avatar_url as string | undefined) || null,
    level: 1,
  };

  const handleCreated = (post?: Post, replaceId?: string) => {
    if (!post) return;
    setItems((current) =>
      replaceId ? current.map((item) => (item.id === replaceId ? post : item)) : [post, ...current],
    );
  };

  const buildFeedUrl = useCallback(
    (nextCursor?: string | null, live?: boolean) => {
      const params = new URLSearchParams({ scope });
      if (nextCursor) params.set("cursor", nextCursor);
      if (activeQuery) params.set("q", activeQuery);
      if (activeTag) params.set("tag", activeTag);
      if (live) params.set("live", String(Date.now()));
      return `/api/social/posts?${params.toString()}`;
    },
    [scope, activeQuery, activeTag],
  );

  const load = useCallback(
    async (reset = false) => {
      if ((scope === "following" || scope === "bookmarks") && !user) {
        setItems([]);
        setCursor(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError("");
      try {
        const result = await socialRead<{ items: Post[]; nextCursor: string | null }>(
          buildFeedUrl(reset ? null : cursor),
        );
        setItems((current) => (reset ? result.items : [...current, ...result.items]));
        setCursor(result.nextCursor);
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "Timeline gagal dimuat.");
      } finally {
        setLoading(false);
      }
    },
    [buildFeedUrl, cursor, scope, user],
  );

  const refreshLatest = useCallback(async () => {
    if (document.visibilityState === "hidden") return;
    if ((scope === "following" || scope === "bookmarks") && !user) return;
    try {
      const result = await socialRead<{ items: Post[]; nextCursor: string | null }>(
        buildFeedUrl(null, true),
      );
      setItems((current) => {
        const incomingIds = new Set(result.items.map((item) => item.id));
        const pending = current.filter((item) => item.pending);
        const older = current.filter((item) => !item.pending && !incomingIds.has(item.id));
        return [...pending, ...result.items, ...older];
      });
      setError("");
    } catch {
      /* abaikan error refresh latar */
    }
  }, [buildFeedUrl, scope, user]);

  useEffect(() => {
    if (userLoading) return;
    void load(true);
  }, [scope, user?.id, userLoading, activeQuery, activeTag, version]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const refreshOnFocus = () => void refreshLatest();
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);
    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, [refreshLatest]);

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = searchInput.trim();
    if (cleaned.startsWith("#") && !cleaned.includes(" ")) {
      setActiveTag(cleaned.slice(1).replace(/[^a-zA-Z0-9_]/g, ""));
      setActiveQuery("");
      return;
    }
    setActiveQuery(cleaned);
  };

  const quickFollow = async (person: DiscoveryPerson) => {
    if (!user) {
      showToast("Masuk dulu untuk mengikuti pembaca.", true);
      return;
    }
    const already = followingIds.has(person.id);
    setFollowingIds((prev) => {
      const next = new Set(prev);
      if (already) next.delete(person.id);
      else next.add(person.id);
      return next;
    });
    try {
      await socialFetch("/api/social/follow", {
        method: already ? "DELETE" : "POST",
        body: JSON.stringify({ targetUserId: person.id }),
      });
      showToast(already ? `Batal mengikuti @${person.username}` : `Mengikuti @${person.username}`);
    } catch {
      setFollowingIds((prev) => {
        const next = new Set(prev);
        if (already) next.add(person.id);
        else next.delete(person.id);
        return next;
      });
    }
  };

  const submitEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editText.trim() || modalBusy) return;
    setModalBusy(true);
    try {
      await socialFetch(`/api/social/posts/${editTarget.id}`, {
        method: "PATCH",
        body: JSON.stringify({ content: editText.trim(), visibility: editTarget.visibility }),
      });
      setEditTarget(null);
      showToast("Postingan berhasil diperbarui.");
      setVersion((v) => v + 1);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal mengedit postingan.", true);
    } finally {
      setModalBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || modalBusy) return;
    setModalBusy(true);
    try {
      await socialFetch("/api/social/posts", {
        method: "DELETE",
        body: JSON.stringify({ id: deleteTarget.id }),
      });
      setItems((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast("Postingan dihapus.");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus postingan.", true);
    } finally {
      setModalBusy(false);
    }
  };

  const submitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!reportTarget || reportReason.trim().length < 3 || modalBusy) return;
    setModalBusy(true);
    try {
      await socialFetch("/api/social/reports", {
        method: "POST",
        body: JSON.stringify({
          targetType: "post",
          targetId: reportTarget.id,
          reason: reportReason.trim(),
        }),
      });
      setReportTarget(null);
      setReportReason("");
      showToast("Laporan dikirim ke moderator.");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal mengirim laporan.", true);
    } finally {
      setModalBusy(false);
    }
  };

  const triggerLogin = () => {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/api/auth/google/start?next=${next}`;
  };

  if (userLoading) {
    return (
      <div className="animate-pulse rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] py-16 text-center text-sm text-white/55">
        Menyiapkan komunitas...
      </div>
    );
  }

  return (
    <section className="flex min-h-[calc(100dvh-17rem)] w-full flex-col overflow-hidden rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] sm:min-h-[620px]">
      {/* Tab Timeline: Untuk Kamu | Mengikuti | Disimpan */}
      <div className="grid shrink-0 grid-cols-3 border-b border-[var(--line-soft)] bg-[var(--surface-1)]">
        {(
          [
            { id: "community", label: "Untuk Kamu" },
            { id: "following", label: "Mengikuti" },
            { id: "bookmarks", label: "Disimpan" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setScope(tab.id)}
            className={`relative h-11 text-xs font-bold transition hover:bg-white/[0.03] sm:text-sm ${
              scope === tab.id ? "text-white" : "text-white/45"
            }`}
          >
            {tab.label}
            {scope === tab.id && (
              <span className="absolute inset-x-1/5 bottom-0 h-[2px] bg-[var(--accent)]" />
            )}
          </button>
        ))}
      </div>

      {/* Bar Pencarian Postingan, #Tagar, & Akun */}
      <div className="border-b border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5 sm:px-4">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <FiSearch
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari postingan, #tagar, atau akun..."
              className="rk-input h-9 w-full rounded-lg pl-8 pr-8 text-xs"
            />
            {(searchInput || activeQuery) && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => {
                  setSearchInput("");
                  setActiveQuery("");
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/45 hover:text-white"
              >
                <FiX size={14} />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="rk-btn-ghost h-9 shrink-0 rounded-lg px-3 text-xs font-bold"
          >
            Cari
          </button>
        </form>

        {(activeTag || activeQuery) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {activeTag && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[var(--line-strong)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-bold text-[var(--accent-2)]">
                <FiHash size={11} /> {activeTag}
                <button
                  type="button"
                  onClick={() => setActiveTag("")}
                  aria-label="Hapus filter tagar"
                  className="ml-0.5 text-white/50 hover:text-white"
                >
                  <FiX size={12} />
                </button>
              </span>
            )}
            {activeQuery && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[var(--line-soft)] bg-[var(--surface-1)] px-2 py-1 text-[11px] font-semibold text-white/75">
                Hasil: &ldquo;{activeQuery}&rdquo;
                <button
                  type="button"
                  onClick={() => {
                    setActiveQuery("");
                    setSearchInput("");
                  }}
                  aria-label="Hapus query"
                  className="ml-0.5 text-white/50 hover:text-white"
                >
                  <FiX size={12} />
                </button>
              </span>
            )}
          </div>
        )}

        {/* Hasil pencarian akun */}
        {searchPeople.length > 0 && (
          <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {searchPeople.map((person) => (
              <Link
                key={person.id}
                href={`/u/${encodeURIComponent(person.username)}`}
                className="flex shrink-0 items-center gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-2.5 py-1.5 hover:border-[var(--line-strong)]"
              >
                <UserAvatar
                  src={person.avatar_url}
                  name={person.username}
                  size={26}
                  border={person.avatar_border}
                />
                <div className="min-w-0">
                  <p className="max-w-[110px] truncate text-xs font-bold text-white">
                    @{person.username}
                  </p>
                  <p className="text-[10px] text-white/40">{person.followers} pengikut</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Composer desktop atau ajakan login ringkas untuk tamu */}
      {user ? (
        <div className="hidden shrink-0 sm:block">
          <Composer optimisticAuthor={viewer} onCreated={handleCreated} />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line-soft)] bg-[var(--surface-1)]/60 px-4 py-3">
          <p className="text-xs text-white/65">
            Masuk untuk membuat postingan, like, repost, dan simpan diskusi.
          </p>
          <button
            type="button"
            onClick={triggerLogin}
            className="rk-btn-primary flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold"
          >
            <FiLogIn size={13} /> Masuk
          </button>
        </div>
      )}

      {/* Strip "Disarankan untuk Diikuti" khusus mobile (lg:hidden) */}
      {mobileDiscovery.length > 0 && scope === "community" && !activeQuery && !activeTag && (
        <div className="border-b border-[var(--line-soft)] bg-[var(--surface-1)]/40 px-3 py-2.5 lg:hidden">
          <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-[var(--accent-2)]">
            Disarankan untuk diikuti
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {mobileDiscovery.map((person) => {
              const isFollowed = followingIds.has(person.id);
              return (
                <div
                  key={person.id}
                  className="flex w-36 shrink-0 flex-col justify-between gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] p-2.5"
                >
                  <Link
                    href={`/u/${encodeURIComponent(person.username)}`}
                    className="flex items-center gap-2 min-w-0"
                  >
                    <UserAvatar
                      src={person.avatar_url}
                      name={person.username}
                      size={30}
                      border={person.avatar_border}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">{person.username}</p>
                      <p className="text-[10px] text-white/40">{person.followers} pengikut</p>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => void quickFollow(person)}
                    className={`flex h-7 w-full items-center justify-center gap-1 rounded-md text-[11px] font-bold transition ${
                      isFollowed
                        ? "border border-[var(--line-soft)] bg-[var(--surface-2)] text-white/70"
                        : "rk-btn-primary"
                    }`}
                  >
                    {isFollowed ? (
                      <>
                        <FiCheck size={11} /> Mengikuti
                      </>
                    ) : (
                      <>
                        <FiUserPlus size={11} /> Ikuti
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Prompt login bila tamu membuka tab Mengikuti / Disimpan */}
      {!user && (scope === "following" || scope === "bookmarks") ? (
        <div className="grid min-h-60 flex-1 place-content-center p-8 text-center">
          <p className="text-sm font-black text-white">
            {scope === "bookmarks"
              ? "Masuk untuk melihat postingan yang kamu simpan"
              : "Masuk untuk melihat timeline orang yang kamu ikuti"}
          </p>
          <button
            type="button"
            onClick={triggerLogin}
            className="rk-btn-primary mx-auto mt-3 flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold"
          >
            <FiLogIn size={13} /> Masuk dengan Google
          </button>
        </div>
      ) : (
        <>
          {error && (
            <div className="mx-3 mt-3 flex items-center justify-between gap-3 rounded-lg border border-red-400/20 bg-red-400/5 px-3 py-2 text-xs text-red-200 sm:mx-4">
              <span>{error}</span>
              <button type="button" onClick={() => load(true)} className="font-black">
                Coba lagi
              </button>
            </div>
          )}

          <div>
            {items.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                isAuthed={Boolean(user)}
                currentUserId={user?.id ?? null}
                onChanged={() => setVersion((value) => value + 1)}
                onNotify={showToast}
                onHashtagClick={(tag) => {
                  setActiveTag(tag);
                  setScope("community");
                }}
                onRequestEdit={(p) => {
                  setEditTarget(p);
                  setEditText(p.content === "[sticker]" ? "" : p.content);
                }}
                onRequestDelete={setDeleteTarget}
                onRequestReport={(p) => {
                  setReportTarget(p);
                  setReportReason("");
                }}
              />
            ))}
          </div>

          {loading && !items.length && (
            <div className="grid min-h-52 flex-1 place-content-center border-t border-white/[0.08] p-10 text-center text-sm text-white/55">
              <FiRefreshCw className="mx-auto mb-2 animate-spin" />
              Memuat postingan...
            </div>
          )}

          {!loading && !error && !items.length && (
            <div className="grid min-h-52 flex-1 place-content-center border-t border-white/[0.08] p-10 text-center">
              <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-lg border border-white/10 bg-white/[0.035] text-lg text-white/55">
                {scope === "bookmarks" ? <FiBookmark /> : <FiMessageCircle />}
              </div>
              <p className="text-base font-black">
                {scope === "bookmarks"
                  ? "Belum ada postingan disimpan"
                  : activeTag
                    ? `Belum ada post dengan #${activeTag}`
                    : activeQuery
                      ? `Tidak ada hasil untuk "${activeQuery}"`
                      : "Timeline masih sepi"}
              </p>
              <p className="mt-1.5 text-xs text-white/45">
                {scope === "bookmarks"
                  ? "Tekan ikon bookmark di postingan mana saja untuk menyimpannya di sini."
                  : "Jadilah yang pertama membagikan rekomendasi hari ini."}
              </p>
            </div>
          )}

          {cursor && (
            <button
              type="button"
              disabled={loading}
              onClick={() => load()}
              className="flex w-full items-center justify-center gap-2 border-t border-white/[0.08] py-4 text-sm font-black text-white/60 hover:text-white"
            >
              <FiRefreshCw className={loading ? "animate-spin" : ""} />
              {loading ? "Memuat" : "Muat posting lain"}
            </button>
          )}
        </>
      )}

      {/* FAB Buat Postingan (khusus user login di mobile) */}
      {user && (
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          aria-label="Buat postingan"
          title="Buat postingan"
          className="rk-btn-primary fixed bottom-[5.25rem] right-4 z-40 grid h-11 w-11 place-items-center rounded-lg transition hover:opacity-90 active:scale-95 sm:hidden"
        >
          <FiEdit3 className="text-base" />
        </button>
      )}

      {/* Sheet Composer Mobile */}
      {composerOpen && user && (
        <div className="fixed inset-0 z-[70] flex items-end sm:hidden">
          <button
            type="button"
            aria-label="Tutup composer"
            onClick={() => setComposerOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <div className="relative z-10 max-h-[88dvh] w-full overflow-y-auto rounded-t-xl border-t border-[var(--line-strong)] bg-[var(--surface-1)] px-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between px-1">
              <div>
                <h2 className="font-black">Buat postingan</h2>
                <p className="text-[11px] text-white/40">Bagikan sesuatu ke komunitas.</p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg bg-white/5 text-white/60"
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

      {/* Modal Edit Post */}
      {editTarget && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setEditTarget(null)}
        >
          <form
            onSubmit={submitEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-black text-white">Edit Postingan</h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-md p-1 text-white/50 hover:text-white"
              >
                <FiX size={16} />
              </button>
            </div>
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value.slice(0, 500))}
              rows={4}
              className="rk-input w-full rounded-lg p-3 text-sm"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rk-btn-ghost rounded-lg px-3.5 py-2 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!editText.trim() || modalBusy}
                className="rk-btn-primary rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-40"
              >
                {modalBusy ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-5 shadow-2xl"
          >
            <h3 className="text-sm font-black text-white">Hapus postingan ini?</h3>
            <p className="mt-1.5 text-xs text-white/55">
              Postingan yang dihapus tidak bisa dikembalikan lagi.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rk-btn-ghost rounded-lg px-3.5 py-2 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={modalBusy}
                onClick={() => void confirmDelete()}
                className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-600 disabled:opacity-40"
              >
                {modalBusy ? "Menghapus..." : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Laporkan Post */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4"
          onClick={() => setReportTarget(null)}
        >
          <form
            onSubmit={submitReport}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-black text-white">Laporkan Postingan</h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-md p-1 text-white/50 hover:text-white"
              >
                <FiX size={16} />
              </button>
            </div>
            <textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value.slice(0, 200))}
              rows={3}
              placeholder="Jelaskan alasan laporan (spam, spoiler parah, pelecehan, dll)..."
              className="rk-input w-full rounded-lg p-3 text-xs"
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rk-btn-ghost rounded-lg px-3.5 py-2 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={reportReason.trim().length < 3 || modalBusy}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-black hover:bg-amber-400 disabled:opacity-40"
              >
                {modalBusy ? "Mengirim..." : "Kirim Laporan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div
          className={`fixed bottom-20 left-1/2 z-[85] -translate-x-1/2 rounded-lg border px-4 py-2 text-xs font-bold shadow-xl sm:bottom-6 ${
            toast.isError
              ? "border-rose-500/40 bg-[#1a0d12] text-rose-300"
              : "border-[var(--line-strong)] bg-[var(--surface-2)] text-white"
          }`}
        >
          {toast.text}
        </div>
      )}
    </section>
  );
}

export default function SocialTimeline() {
  return <SocialTimelineEnabled />;
}
