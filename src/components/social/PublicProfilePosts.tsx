"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiHeart, FiImage, FiMessageCircle, FiRepeat } from "react-icons/fi";
import { BsPinAngle } from "react-icons/bs";
import { socialRead } from "@/lib/social/client";
import { parseComicPost } from "@/lib/social/comicLink";
import { relativeTime } from "@/lib/social/relativeTime";
import ComicLinkCard from "@/components/social/ComicLinkCard";
import LinkifiedText from "@/components/social/LinkifiedText";
import SensitiveMedia from "@/components/social/SensitiveMedia";
import CosmeticCardSurface from "@/components/rewards/CosmeticCardSurface";
import UserBadges from "@/components/UserBadges";
import UserAvatar from "@/components/UserAvatar";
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
  content: string;
  image_url?: string | null;
  is_sensitive?: boolean;
  is_pinned?: boolean;
  likes_count: number;
  replies_count: number;
  reposts_count?: number;
  created_at: string;
  profiles?: Author | Author[] | null;
};

function postAuthor(post: Post): Author {
  return Array.isArray(post.profiles) ? post.profiles[0] || {} : post.profiles || {};
}

function visualType(author: Author) {
  if (author.role === "admin") return "admin";
  if (author.role === "staff") return "staff";
  if (author.is_premium) return "premium";
  return "normal";
}

export default function PublicProfilePosts({ username }: { username: string }) {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "media">("all");
  const [items, setItems] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load(reset = false) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter === "media") params.set("media", "1");
      if (!reset && cursor) params.set("cursor", cursor);
      const qs = params.toString();
      const result = await socialRead<{ items: Post[]; nextCursor: string | null }>(
        `/api/social/profile/${encodeURIComponent(username)}/posts${qs ? `?${qs}` : ""}`,
      );
      setItems((current) => (reset ? result.items : [...current, ...result.items]));
      setCursor(result.nextCursor);
    } catch {
      if (reset) setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(true);
  }, [username, filter]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section
      id="social-profile-posts"
      className="mx-auto max-w-2xl border-x border-white/[0.08] bg-[var(--surface-0)] text-white"
    >
      <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2.5">
        <h2 className="text-sm font-black">Postingan</h2>
        <div className="flex items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] p-0.5">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
              filter === "all"
                ? "bg-[var(--accent)] text-[var(--accent-fg,#ffffff)]"
                : "text-white/50 hover:text-white"
            }`}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setFilter("media")}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
              filter === "media"
                ? "bg-[var(--accent)] text-[var(--accent-fg,#ffffff)]"
                : "text-white/50 hover:text-white"
            }`}
          >
            <FiImage size={11} /> Media
          </button>
        </div>
      </div>

      {items.map((post) => {
        const author = postAuthor(post);
        const displayName = author.username || username;
        const customNameColor = resolveNameColor(author.name_color);
        return (
          <CosmeticCardSurface
            key={post.id}
            as="article"
            variant="row"
            visualType={visualType(author)}
            commentBubble={author.comment_bubble}
            bannerUrl={author.banner_url}
            bannerPreset={author.banner_preset}
            className="hover:bg-white/[0.02]"
          >
            <div className="relative z-[1] p-4">
              {post.is_pinned && (
                <p className="mb-1.5 flex items-center gap-1 text-[10.5px] font-bold text-[var(--accent-2)]">
                  <BsPinAngle size={11} /> Postingan disematkan
                </p>
              )}
              <div className="flex items-center gap-3">
                <Link href={`/u/${encodeURIComponent(displayName)}`} className="shrink-0">
                  <UserAvatar
                    src={author.avatar_url}
                    name={displayName}
                    size={40}
                    border={author.avatar_border}
                  />
                </Link>
                <div className="min-w-0">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <Link
                      href={`/u/${encodeURIComponent(displayName)}`}
                      className="max-w-[10rem] truncate text-sm font-black hover:underline sm:max-w-[14rem]"
                      style={customNameColor ? { color: customNameColor } : undefined}
                    >
                      {displayName}
                    </Link>
                    <UserBadges user={author} />
                  </div>
                  <time className="text-[10px] text-white/40">
                    Level {author.level || 1} · {relativeTime(post.created_at)}
                  </time>
                </div>
              </div>

              <div
                onClick={() => router.push(`/post/${post.id}`)}
                className="cursor-pointer"
              >
                {parseComicPost(post.content) ? (
                  <ComicLinkCard content={post.content} imageUrl={post.image_url} />
                ) : (
                  <>
                    {post.content !== "[sticker]" && (
                      <LinkifiedText
                        text={post.content}
                        className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-white/90"
                      />
                    )}
                    {post.image_url && (
                      <div onClick={(e) => e.stopPropagation()}>
                        <SensitiveMedia
                          postId={post.id}
                          sensitive={post.is_sensitive === true}
                          className={
                            post.content === "[sticker]"
                              ? "mx-auto mt-3 max-h-24 max-w-24 rounded-lg"
                              : "mt-3 w-full rounded-lg"
                          }
                        >
                          <img
                            src={post.image_url}
                            alt="Lampiran posting"
                            className={`border border-white/10 object-contain ${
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

              <div className="mt-3 flex gap-6 text-xs text-white/50">
                <Link
                  href={`/post/${post.id}`}
                  className="flex items-center gap-1.5 hover:text-[var(--accent-2)]"
                >
                  <FiMessageCircle /> {post.replies_count}
                </Link>
                <span className="flex items-center gap-1.5">
                  <FiRepeat /> {post.reposts_count || 0}
                </span>
                <span className="flex items-center gap-1.5">
                  <FiHeart /> {post.likes_count}
                </span>
              </div>
            </div>
          </CosmeticCardSurface>
        );
      })}

      {!loading && !items.length && (
        <p className="border-b border-white/[0.08] px-4 py-10 text-center text-sm text-white/35">
          {filter === "media" ? "Belum ada postingan bergambar." : "Belum ada postingan publik."}
        </p>
      )}
      {cursor && (
        <button
          type="button"
          disabled={loading}
          onClick={() => load()}
          className="w-full border-b border-white/[0.08] py-4 text-sm font-black text-white/55 hover:text-white"
        >
          {loading ? "Memuat..." : "Muat lagi"}
        </button>
      )}
    </section>
  );
}
