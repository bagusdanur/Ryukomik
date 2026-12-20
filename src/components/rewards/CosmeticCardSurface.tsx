"use client";

import type { ReactNode } from "react";
import ExclusiveCommentWallpaper from "@/components/ExclusiveCommentWallpaper";
import CommentBubbleDecor from "@/components/rewards/CommentBubbleDecor";
import {
  bannerPresetSvgDataUri,
  resolveBannerPreset,
  resolveCommentBubble,
  resolveExclusiveBanner,
  type CosmeticVisualType,
} from "@/lib/cosmetics";

export type { CosmeticVisualType };

/**
 * Satu komponen permukaan card bersama untuk SEMUA komentar & postingan sosial:
 * - Komentar chapter/komik (`CommentsSupabase`)
 * - Komentar terbaru di beranda & `/komentar` (`LatestComments`)
 * - Timeline Komunitas (`SocialTimeline`)
 * - Postingan profil publik (`PublicProfilePosts`)
 * - Detail postingan & balasan (`PostDetailClient`)
 */
export default function CosmeticCardSurface({
  as = "article",
  variant = "card",
  visualType,
  commentBubble,
  bannerUrl,
  bannerPreset,
  className = "",
  children,
}: {
  as?: "article" | "div";
  /** "card" = rounded-lg border tipis (komentar); "row" = list border-b (timeline/feed). */
  variant?: "card" | "row";
  visualType: CosmeticVisualType;
  commentBubble?: string | null;
  /** URL banner kustom (gambar/GIF HTTPS) milik user jika dipasang. */
  bannerUrl?: string | null;
  /** Preset banner milik user (`midnight-grid`, `exclusive-vip`, `none`, dll.). */
  bannerPreset?: string | null;
  /** Dipertahankan opsional untuk kompatibilitas, tidak lagi merender garis kiri default pada komentar normal. */
  showDefaultAccentBar?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const bubble = resolveCommentBubble(commentBubble);
  const Tag = as;

  // Prioritas latar banner (konsisten dengan header profil publik):
  // 1) Banner eksklusif eksplisit (`exclusive-admin` / `exclusive-staff` / `exclusive-vip`)
  // 2) Banner preset toko (`midnight-grid`, dll.)
  // 3) URL banner kustom HTTPS milik user
  // 4) `bannerPreset === "none"` -> polos (tanpa wallpaper)
  // 5) Fallback wallpaper default Admin/Staff/VIP
  const explicitExclusive = resolveExclusiveBanner(bannerPreset);
  const resolvedPreset = !explicitExclusive ? resolveBannerPreset(bannerPreset) : null;
  const trimmedBannerUrl = typeof bannerUrl === "string" ? bannerUrl.trim() : "";
  const showCustomBannerUrl =
    !explicitExclusive && !resolvedPreset && trimmedBannerUrl.startsWith("https://");
  const effectiveWallpaperType = explicitExclusive
    ? explicitExclusive.wallpaperType
    : !resolvedPreset && !showCustomBannerUrl && bannerPreset !== "none"
      ? visualType
      : "normal";

  const hasVisualBg =
    effectiveWallpaperType !== "normal" || Boolean(resolvedPreset) || showCustomBannerUrl;

  const baseClass =
    variant === "card"
      ? `relative overflow-visible rounded-lg border bg-[var(--surface-1)] transition-colors ${
          hasVisualBg ? "border-white/15" : "border-[var(--line-soft)]"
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
      {showCustomBannerUrl && (
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${roundedClass}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={trimmedBannerUrl}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className={`h-full w-full object-cover ${bubble ? "opacity-45" : "opacity-40"}`}
          />
          <div
            className="absolute inset-0"
            style={{ backgroundColor: bubble?.gifOverlay || "rgba(8, 8, 12, 0.74)" }}
          />
        </div>
      )}
      {resolvedPreset && (
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${roundedClass}`}
          style={{
            backgroundColor: resolvedPreset.bg,
            backgroundImage: bannerPresetSvgDataUri(resolvedPreset),
            backgroundSize: "44px 44px",
            opacity: 0.7,
          }}
        >
          <div
            className="absolute inset-0"
            style={{ backgroundColor: bubble?.gifOverlay || "rgba(8, 8, 12, 0.56)" }}
          />
        </div>
      )}
      {effectiveWallpaperType !== "normal" && (
        <ExclusiveCommentWallpaper
          type={effectiveWallpaperType}
          overlayColor={bubble?.gifOverlay}
          roundedClass={roundedClass}
        />
      )}
      <CommentBubbleDecor bubble={bubble} roundedClass={roundedClass} />
      {children}
    </Tag>
  );
}
