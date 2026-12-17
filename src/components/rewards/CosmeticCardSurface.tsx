"use client";

import type { ReactNode } from "react";
import ExclusiveCommentWallpaper from "@/components/ExclusiveCommentWallpaper";
import CommentBubbleDecor from "@/components/rewards/CommentBubbleDecor";
import { resolveCommentBubble, type CosmeticVisualType } from "@/lib/cosmetics";

export type { CosmeticVisualType };

/**
 * Satu komponen permukaan card bersama untuk SEMUA komentar & postingan sosial:
 * - Komentar chapter/komik (`CommentsSupabase`)
 * - Komentar terbaru di beranda & `/komentar` (`LatestComments`)
 * - Timeline Komunitas (`SocialTimeline`)
 * - Postingan profil publik (`PublicProfilePosts`)
 */
export default function CosmeticCardSurface({
  as = "article",
  variant = "card",
  visualType,
  commentBubble,
  className = "",
  children,
}: {
  as?: "article" | "div";
  /** "card" = rounded-lg border tipis (komentar); "row" = list border-b (timeline/feed). */
  variant?: "card" | "row";
  visualType: CosmeticVisualType;
  commentBubble?: string | null;
  /** Dipertahankan opsional untuk kompatibilitas, tidak lagi merender garis kiri default pada komentar normal. */
  showDefaultAccentBar?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const bubble = resolveCommentBubble(commentBubble);
  const Tag = as;

  const baseClass =
    variant === "card"
      ? `relative overflow-visible rounded-lg border bg-[var(--surface-1)] transition-colors ${
          visualType !== "normal" ? "border-white/15" : "border-[var(--line-soft)]"
        }`
      : "relative overflow-hidden border-b border-[var(--line-soft)] bg-transparent transition-colors last:border-b-0";

  const style = bubble
    ? variant === "card"
      ? {
          backgroundColor: bubble.bg,
          borderColor: bubble.border,
          borderLeftWidth: 2,
          borderLeftColor: bubble.accentLeft,
        }
      : {
          backgroundColor: bubble.bg,
          borderLeftWidth: 2,
          borderLeftColor: bubble.accentLeft,
          borderBottomColor: bubble.border,
        }
    : undefined;

  const roundedClass = variant === "card" ? "rounded-lg" : "";

  return (
    <Tag className={`${baseClass} ${className}`} style={style}>
      <ExclusiveCommentWallpaper
        type={visualType}
        overlayColor={bubble?.gifOverlay}
        roundedClass={roundedClass}
      />
      <CommentBubbleDecor bubble={bubble} roundedClass={roundedClass} />
      {children}
    </Tag>
  );
}
