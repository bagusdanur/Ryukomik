"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiHeart, FiMessageCircle } from "react-icons/fi";
import { supabase } from "@/lib/supabaseClient";
import { parseComicPost } from "@/lib/social/comicLink";
import { relativeTime } from "@/lib/social/relativeTime";
import ComicLinkCard from "@/components/social/ComicLinkCard";
import LinkifiedText from "@/components/social/LinkifiedText";
import SensitiveMedia from "@/components/social/SensitiveMedia";
import ExclusiveCommentWallpaper from "@/components/ExclusiveCommentWallpaper";
import UserBadges from "@/components/UserBadges";
import UserAvatar from "@/components/UserAvatar";
import { getSession } from "@/lib/auth/getSession";
import { resolveCommentBubble, resolveNameColor } from "@/lib/cosmetics";

type Author = {
  username?: string;
  avatar_url?: string | null;
  avatar_border?: string | null;
  name_color?: string | null;
  comment_bubble?: string | null;
  profile_title?: string | null;
  level?: number;
  role?: string | null;
  is_premium?: boolean | null;
  total_reads?: number | null;
};

type Post = {
  id: string;
  content: string;
  image_url?: string | null;
  is_sensitive?: boolean;
  likes_count: number;
  replies_count: number;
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
  const [items, setItems] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load(reset = false) {
    setLoading(true);
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      const response = await fetch(
        `/api/social/profile/${encodeURIComponent(username)}/posts${!reset && cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
        { cache: "no-store", headers: token ? { authorization: token } : undefined },
      );
      if (!response.ok) return;
      const result = (await response.json()) as { items: Post[]; nextCursor: string | null };
      setItems((current) => (reset ? result.items : [...current, ...result.items]));
      setCursor(result.nextCursor);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(true);
  }, [username]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section id="social-profile-posts" className="mx-auto max-w-2xl border-x border-white/[0.08] bg-[var(--surface-0)] text-white">
      <div className="border-b border-white/[0.08] px-4 py-3">
        <h2 className="text-sm font-black">Postingan</h2>
      </div>
      {items.map((post) => {
        const author = postAuthor(post);
        const displayName = author.username || username;
        const customNameColor = resolveNameColor(author.name_color);
        const customBubble = resolveCommentBubble(author.comment_bubble);
        return (
          <article key={post.id} className="relative overflow-hidden border-b border-white/[0.08]">
            <ExclusiveCommentWallpaper type={visualType(author)} />
            <div className="relative z-[1] p-4">
              <div className="flex items-center gap-3">
                <Link href={`/u/${encodeURIComponent(displayName)}`} className="shrink-0">
                  <UserAvatar src={author.avatar_url} name={displayName} size={40} border={author.avatar_border} />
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
              {parseComicPost(post.content) ? (
                <ComicLinkCard content={post.content} imageUrl={post.image_url} />
              ) : (
                <>
                  {post.content !== "[sticker]" && (
                    <div
                      className={customBubble ? "mt-3 rounded-xl border px-3 py-2" : ""}
                      style={
                        customBubble
                          ? {
                              backgroundColor: customBubble.bg,
                              borderColor: customBubble.border,
                              borderLeftWidth: 3,
                              borderLeftColor: customBubble.accentLeft,
                            }
                          : undefined
                      }
                    >
                      <LinkifiedText
                        text={post.content}
                        className={`${customBubble ? "" : "mt-3"} whitespace-pre-wrap text-[15px] leading-relaxed text-white/90`}
                      />
                    </div>
                  )}
                  {post.image_url && (
                    <SensitiveMedia
                      postId={post.id}
                      sensitive={post.is_sensitive === true}
                      className={post.content === "[sticker]" ? "mx-auto mt-3 max-h-24 max-w-24 rounded-xl" : "mt-3 w-full rounded-2xl"}
                    >
                      <img src={post.image_url} alt="Lampiran posting" className={`border border-white/10 object-contain ${post.content === "[sticker]" ? "max-h-24 w-24 rounded-xl" : "max-h-80 w-full rounded-2xl"}`} loading="lazy" referrerPolicy="no-referrer" />
                    </SensitiveMedia>
                  )}
                </>
              )}
              <div className="mt-3 flex gap-8 text-xs text-white/50">
                <Link href={`/post/${post.id}`} className="flex items-center gap-2 hover:text-cyan-200"><FiMessageCircle />{post.replies_count}</Link>
                <span className="flex items-center gap-2"><FiHeart />{post.likes_count}</span>
              </div>
            </div>
          </article>
        );
      })}
      {!loading && !items.length && <p className="border-b border-white/[0.08] px-4 py-10 text-center text-sm text-white/35">Belum ada postingan publik.</p>}
      {cursor && <button disabled={loading} onClick={() => load()} className="w-full border-b border-white/[0.08] py-4 text-sm font-black text-white/55">{loading ? "Memuat..." : "Muat lagi"}</button>}
    </section>
  );
}
