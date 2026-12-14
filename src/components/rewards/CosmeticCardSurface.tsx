"use client";

import type { ReactNode } from "react";
import ExclusiveCommentWallpaper from "@/components/ExclusiveCommentWallpaper";
import CommentBubbleDecor from "@/components/rewards/CommentBubbleDecor";
import { resolveCommentBubble } from "@/lib/cosmetics";

export type CosmeticVisualType = "admin" | "staff" | "premium" | "normal";

export function resolveVisualType(user?: {
  role?: string | null;
  is_premium?: boolean | null;
} | null): CosmeticVisualType {
  if (user?.role === "admin") return "admin";
  if (user?.role === "staff") return "staff";
  if (user?.is_premium) return "premium";
  return "normal";
}

/**
 * Satu komponen permukaan card bersama untuk SEMUA komentar & postingan sosial:
 * - Komentar chapter/komik (`CommentsSupabase`)
 * - Komentar terbaru di beranda & `/komentar` (`LatestComments`)
 * - Timeline Komunitas (`SocialTimeline`)
 * - Postingan profil publik (`PublicProfilePosts`)
 *
 * Setiap penambahan atau perubahan kosmetik card (gelembung, motif, blend GIF VIP/Admin)
 * cukup diubah di sini + `src/lib/cosmetics.ts` dan otomatis berlaku di seluruh situs.
 */
export default function CosmeticCardSurface({
  as = "article",
  variant = "card",
  visualType,
  commentBubble,
  showDefaultAccentBar = false,
  className = "",
  children,
}: {
  as?: "article" | "div";
  /** "card" = rounded-2xl border penuh (komentar); "row" = list border-b (timeline/profil). */
  variant?: "card" | "row";
  visualType: CosmeticVisualType;
  commentBubble?: string | null;
  showDefaultAccentBar?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const bubble = resolveCommentBubble(commentBubble);
  const Tag = as;

  const baseClass =
    variant === "card"
      ? `rk-card-soft relative overflow-visible rounded-2xl border ${
          visualType !== "normal" ? "border-white/15" : ""
        }`
      : "relative overflow-hidden border-b border-white/[0.08] bg-[var(--surface-0)] transition last:border-b-0";

  const style = bubble
    ? variant === "card"
      ? {
          backgroundColor: bubble.bg,
          borderColor: bubble.border,
          borderLeftWidth: 3,
          borderLeftColor: bubble.accentLeft,
        }
      : {
          backgroundColor: bubble.bg,
          borderLeftWidth: 3,
          borderLeftColor: bubble.accentLeft,
          borderBottomColor: bubble.border,
        }
    : undefined;

  return (
    <Tag className={`${baseClass} ${className}`} style={style}>
      <ExclusiveCommentWallpaper type={visualType} overlayColor={bubble?.gifOverlay} />
      <CommentBubbleDecor bubble={bubble} roundedClass={variant === "card" ? "rounded-2xl" : ""} />
      {showDefaultAccentBar && !bubble && (
        <div
          className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-full ${
            visualType === "normal" ? "bg-white/[0.12]" : "bg-white/25"
          }`}
        />
      )}
      {children}
    </Tag>
  );
}
