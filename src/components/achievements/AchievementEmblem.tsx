"use client";

import { useId } from "react";
import {
  ACHIEVEMENT_TIER_META,
  getAchievementDef,
  sanitizeEquippedEmblems,
} from "@/lib/achievements/catalog";

function EmblemGlyph({ id, stroke }: { id: string; stroke: string }) {
  switch (id) {
    // ── 1. PEMBACA & EKSPLORASI ───────────────────────────────
    case "reads_1":
      return (
        <>
          <path d="M7 4.5h7l3 3v12H7v-15Z" fill={stroke} fillOpacity="0.18" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M14 4.5v3h3M9.5 11.5h5M9.5 14.5h3.5" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case "reads_10":
      return (
        <>
          <path d="M12 19V7.5c0-1.1-.9-2-2-2H5.5v11.5H10c1.1 0 2 .9 2 2Z" fill={stroke} fillOpacity="0.22" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M12 19V7.5c0-1.1.9-2 2-2h4.5v11.5H14c-1.1 0-2 .9-2 2Z" fill={stroke} fillOpacity="0.1" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
        </>
      );
    case "reads_50":
      return (
        <>
          <rect x="5" y="6" width="14" height="4" rx="1.2" fill={stroke} fillOpacity="0.22" stroke={stroke} strokeWidth="1.6" />
          <rect x="6" y="10.5" width="12" height="4" rx="1.2" fill={stroke} fillOpacity="0.16" stroke={stroke} strokeWidth="1.6" />
          <rect x="5" y="15" width="14" height="3.8" rx="1.2" fill={stroke} fillOpacity="0.25" stroke={stroke} strokeWidth="1.6" />
        </>
      );
    case "reads_100":
      return (
        <>
          <path d="M6 17.5V6.5a2 2 0 0 1 2-2h10v13H8a2 2 0 0 0-2 2Zm0 0a2 2 0 0 1 2-2h10v3.5H8a2 2 0 0 1-2-1.5Z" fill={stroke} fillOpacity="0.18" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M13 4.5v6l-2-1.4L9 10.5v-6" fill={stroke} />
        </>
      );
    case "reads_250":
      return (
        <path d="M13.5 4.5 6.5 13h5l-1 6.5 7-8.5h-5l1-6.5Z" fill={stroke} fillOpacity="0.26" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
      );
    case "reads_500":
      return (
        <>
          <path d="M4.5 17.5V8l7.5 3.2L19.5 8v9.5L12 20.5l-7.5-3Z" fill={stroke} fillOpacity="0.2" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12 11.2v9.3M12 3.5l1.3 2.7 3 .4-2.2 2 .5 3L12 10.2l-2.6 1.4.5-3-2.2-2 3-.4L12 3.5Z" fill={stroke} fillOpacity="0.35" stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
        </>
      );
    case "reads_1000":
      return (
        <>
          <path d="M4.5 17.5 6.5 9l4 3L12 5.5l1.5 6.5 4-3 2 8.5H4.5Z" fill={stroke} fillOpacity="0.26" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M6 19.5h12" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case "reads_2500":
      return (
        <>
          <polygon points="12,3.5 14.4,8.6 20,9.3 15.8,13.1 16.9,18.7 12,15.9 7.1,18.7 8.2,13.1 4,9.3 9.6,8.6" fill={stroke} fillOpacity="0.26" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="12" cy="11.5" r="2" fill={stroke} />
        </>
      );
    case "reads_5000":
      return (
        <>
          <path d="M12 3.5 18.5 7v5.5c0 4.3-2.9 7.2-6.5 8.5-3.6-1.3-6.5-4.2-6.5-8.5V7L12 3.5Z" fill={stroke} fillOpacity="0.24" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M12 7.5 13.4 10.6 16.5 12 13.4 13.4 12 16.5 10.6 13.4 7.5 12 10.6 10.6 12 7.5Z" fill={stroke} />
        </>
      );
    case "series_25":
      return (
        <>
          <circle cx="12" cy="12" r="7.5" fill={stroke} fillOpacity="0.14" stroke={stroke} strokeWidth="1.7" />
          <polygon points="15.5,8.5 13.2,13.2 8.5,15.5 10.8,10.8" fill={stroke} fillOpacity="0.5" stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
        </>
      );

    // ── 2. STREAK & DEDIKASI ──────────────────────────────────
    case "streak_3":
      return (
        <path d="M12.5 5.5c.8 3.2-2.2 4.8-2.2 7.2 0 1.4 1 2.4 2.3 2.4s2.4-1 2.4-2.5c0-1.5-.8-2.5-1.3-3.4 2 1.2 3.3 3.2 3.3 5.5a5 5 0 0 1-10 0c0-3.4 2.8-5.5 5.5-9.2Z" fill={stroke} fillOpacity="0.25" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
      );
    case "streak_7":
      return (
        <path d="M12.5 4c.9 3.6-2.5 5.2-2.5 8 0 1.6 1.2 2.8 2.7 2.8 1.6 0 2.8-1.2 2.8-2.9 0-1.7-1-2.9-1.5-3.9 2.3 1.3 4 3.7 4 6.4a6 6 0 0 1-12 0c0-3.9 3.2-6.4 6.5-10.4Z" fill={stroke} fillOpacity="0.28" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
      );
    case "streak_14":
      return (
        <>
          <rect x="5" y="6.5" width="14" height="12.5" rx="2" fill={stroke} fillOpacity="0.16" stroke={stroke} strokeWidth="1.6" />
          <path d="M8.5 4.5v3M15.5 4.5v3M5 10.5h14M9.5 14.5l1.7 1.7 3.5-3.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "streak_30":
      return (
        <>
          <path d="M12 3.8c3.6 3.5 6.5 6.4 6.5 10.4a6.5 6.5 0 0 1-13 0c0-2.5 1.1-4.8 3-6.7.2 1.8 1.2 2.9 2.4 3.2-.6-2.4-.2-4.8 1.1-6.9Z" fill={stroke} fillOpacity="0.26" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M12 11.2c1.4 1.3 2.3 2.5 2.3 3.9a2.3 2.3 0 0 1-4.6 0c0-1.4.9-2.6 2.3-3.9Z" fill={stroke} />
        </>
      );
    case "streak_60":
      return (
        <>
          <path d="M12 4 18.5 8v8L12 20 5.5 16V8L12 4Z" fill={stroke} fillOpacity="0.2" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M9 12.2 11.2 14.4 15.5 9.8" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "streak_100":
      return (
        <>
          <circle cx="12" cy="12" r="7.5" fill={stroke} fillOpacity="0.2" stroke={stroke} strokeWidth="1.7" />
          <path d="M12 6.8v5.2l3.6 2.2M8.5 4.2l1.5 1.5M15.5 4.2L14 5.7" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "streak_365":
      return (
        <>
          <circle cx="12" cy="12" r="4.2" fill={stroke} fillOpacity="0.35" stroke={stroke} strokeWidth="1.7" />
          <path d="M12 3.5v2.4M12 18.1v2.4M3.5 12h2.4M18.1 12h2.4M6 6l1.7 1.7M16.3 16.3 18 18M18 6l-1.7 1.7M7.7 16.3 6 18" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
        </>
      );

    // ── 3. KOMUNITAS & SOSIAL ─────────────────────────────────
    case "comments_1":
      return (
        <path d="M5.5 6.5h13a1.5 1.5 0 0 1 1.5 1.5v7.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3v-3a1.5 1.5 0 0 1-1.5-1.5V8a1.5 1.5 0 0 1 1.5-1.5Z" fill={stroke} fillOpacity="0.18" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
      );
    case "comments_10":
      return (
        <>
          <path d="M5 7h11a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 16 16H9.5L6 18.5V16H5a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 5 7Z" fill={stroke} fillOpacity="0.18" stroke={stroke} strokeWidth="1.6" />
          <path d="M8 10.5h5M8 13h3.2" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case "comments_50":
      return (
        <>
          <path d="M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v7.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3v-3H5A1.5 1.5 0 0 1 3.5 15.5V8A1.5 1.5 0 0 1 5 6.5Z" fill={stroke} fillOpacity="0.2" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="8.5" cy="11.8" r="1.1" fill={stroke} />
          <circle cx="12" cy="11.8" r="1.1" fill={stroke} />
          <circle cx="15.5" cy="11.8" r="1.1" fill={stroke} />
        </>
      );
    case "comments_200":
      return (
        <>
          <path d="M4.5 10.5h3.5l7.5-4v11l-7.5-4H4.5v-3Z" fill={stroke} fillOpacity="0.24" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M18 9.2c1.2 1.2 1.2 4.4 0 5.6M8.5 13.5l1 4.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case "comments_500":
      return (
        <>
          <path d="M16.5 4.5 19.5 7.5 9.5 17.5 5 19l1.5-4.5L16.5 4.5Z" fill={stroke} fillOpacity="0.26" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M14 7l3 3M4.5 20h15" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case "posts_10":
      return (
        <>
          <rect x="5" y="5" width="14" height="14" rx="2.5" fill={stroke} fillOpacity="0.18" stroke={stroke} strokeWidth="1.6" />
          <path d="M12 8.5v7M8.5 12h7" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case "likes_100":
      return (
        <path d="M12 19.2s-6.8-4.2-6.8-9a3.8 3.8 0 0 1 6.8-2.3 3.8 3.8 0 0 1 6.8 2.3c0 4.8-6.8 9-6.8 9Z" fill={stroke} fillOpacity="0.28" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
      );
    case "followers_25":
      return (
        <>
          <circle cx="9.5" cy="9" r="3" fill={stroke} fillOpacity="0.25" stroke={stroke} strokeWidth="1.6" />
          <path d="M4.5 18c.4-2.8 2.4-4.5 5-4.5s4.6 1.7 5 4.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="16.5" cy="9.5" r="2.2" stroke={stroke} strokeWidth="1.5" />
          <path d="M16.5 13.8c1.8.3 3.1 1.6 3.5 3.7" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case "invite_1":
      return (
        <>
          <circle cx="9.5" cy="9" r="3" fill={stroke} fillOpacity="0.24" stroke={stroke} strokeWidth="1.6" />
          <path d="M4.5 18.2c.5-2.8 2.4-4.5 5-4.5s4.5 1.7 5 4.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M17.5 8.5v5M15 11h5" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case "invite_3":
      return (
        <>
          <circle cx="12" cy="7" r="2.3" fill={stroke} fillOpacity="0.26" stroke={stroke} strokeWidth="1.5" />
          <circle cx="6.8" cy="16.2" r="2.3" fill={stroke} fillOpacity="0.22" stroke={stroke} strokeWidth="1.5" />
          <circle cx="17.2" cy="16.2" r="2.3" fill={stroke} fillOpacity="0.22" stroke={stroke} strokeWidth="1.5" />
          <path d="M10.7 9.1 8 14M13.3 9.1 16 14M9.1 16.2h5.8" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case "invite_10":
      return (
        <>
          <circle cx="12" cy="9.5" r="4.8" fill={stroke} fillOpacity="0.22" stroke={stroke} strokeWidth="1.6" />
          <path d="M9.5 13.8 8.2 20l3.8-1.8L15.8 20l-1.3-6.2" fill={stroke} fillOpacity="0.18" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M12 7.2v4.6M9.7 9.5h4.6" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case "invite_25":
      return (
        <>
          <path d="M6.5 4.5h11v11.5L12 19.5 6.5 16V4.5Z" fill={stroke} fillOpacity="0.24" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9 9.5 12 12l3-2.5M9 13l3 2.5 3-2.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "invite_50":
      return (
        <>
          <path d="M5 10.5 7.5 6l4.5 3 4.5-3 2.5 4.5H5Z" fill={stroke} fillOpacity="0.3" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="12" cy="14" r="2.2" fill={stroke} fillOpacity="0.25" stroke={stroke} strokeWidth="1.5" />
          <path d="M7 19.2c.6-2 2.4-3 5-3s4.4 1 5 3" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    // ── 4. WAKTU & GAYA BACA ──────────────────────────────────
    case "night_owl":
      return (
        <>
          <path d="M17.5 14.8A6.8 6.8 0 0 1 9.2 6.5a6.8 6.8 0 1 0 8.3 8.3Z" fill={stroke} fillOpacity="0.26" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M16 5.5v2M15 6.5h2M18.8 9.2v1.6M18 10h1.6" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      );
    case "early_bird":
      return (
        <>
          <path d="M4.5 16.5h15M7 16.5a5 5 0 0 1 10 0" fill={stroke} fillOpacity="0.25" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
          <path d="M12 6.5v2.5M6.8 9.5l1.6 1.6M17.2 9.5l-1.6 1.6" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case "binge_20":
      return (
        <>
          <path d="M6 16.5a7 7 0 1 1 12 0" fill={stroke} fillOpacity="0.16" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
          <path d="M12 14l4-4" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="14" r="1.5" fill={stroke} />
        </>
      );
    case "binge_50":
      return (
        <>
          <path d="M12 4c3 2.2 4.5 5.4 4.5 9.2l-2.3 2.3H9.8L7.5 13.2C7.5 9.4 9 6.2 12 4Z" fill={stroke} fillOpacity="0.24" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="12" cy="10.2" r="1.5" fill={stroke} />
          <path d="M10 17.5 12 20l2-2.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "weekend_warrior":
      return (
        <>
          <path d="M6.5 9h9v5.5a4.5 4.5 0 0 1-9 0V9Z" fill={stroke} fillOpacity="0.2" stroke={stroke} strokeWidth="1.6" />
          <path d="M15.5 10.5h1.8a1.7 1.7 0 0 1 0 3.4h-1.8M5.5 19h11" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    // ── 5. KOLEKSI, TONTON & NOBAR ────────────────────────────
    case "bookmarks_10":
      return (
        <path d="M7 5h10v14.5l-5-3.2-5 3.2V5Z" fill={stroke} fillOpacity="0.2" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
      );
    case "bookmarks_50":
      return (
        <>
          <path d="M6 5.5h8.5v13l-4.25-2.8L6 18.5v-13Z" fill={stroke} fillOpacity="0.24" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M14.5 7.5H18v11.5l-3.5-2.2" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        </>
      );
    case "collection_public":
      return (
        <path d="M4.5 7.5a1.5 1.5 0 0 1 1.5-1.5h4l1.6 1.8H18a1.5 1.5 0 0 1 1.5 1.5v7.2A1.5 1.5 0 0 1 18 18H6a1.5 1.5 0 0 1-1.5-1.5v-9Z" fill={stroke} fillOpacity="0.18" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
      );
    case "watch_25":
      return (
        <>
          <rect x="4.5" y="6" width="15" height="10.5" rx="2" fill={stroke} fillOpacity="0.16" stroke={stroke} strokeWidth="1.6" />
          <polygon points="10.5,9.2 14.8,11.25 10.5,13.3" fill={stroke} />
          <path d="M9 19h6" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
        </>
      );
    case "nobar_host":
      return (
        <>
          <rect x="4.5" y="6.5" width="15" height="11" rx="2" fill={stroke} fillOpacity="0.2" stroke={stroke} strokeWidth="1.6" />
          <path d="M9 12h6M12 9v6" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="7.5" cy="9.2" r="1" fill={stroke} />
          <circle cx="16.5" cy="9.2" r="1" fill={stroke} />
        </>
      );

    // ── 6. EVENT, KOMPETISI & SPESIAL ─────────────────────────
    case "marathon_join":
      return (
        <path d="M7 5v14M7 6h10l-2 3.5 2 3.5H7" fill={stroke} fillOpacity="0.22" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      );
    case "marathon_top":
      return (
        <>
          <path d="M7.5 5.5h9v4.5a4.5 4.5 0 0 1-9 0V5.5Z" fill={stroke} fillOpacity="0.28" stroke={stroke} strokeWidth="1.6" />
          <path d="M7.5 7H5a2 2 0 0 0 2 3.2M16.5 7H19a2 2 0 0 1-2 3.2M12 14.5V18M9 18.5h6" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case "shards_1000":
      return (
        <>
          <polygon points="12,4 18.5,10 12,20 5.5,10" fill={stroke} fillOpacity="0.26" stroke={stroke} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M5.5 10h13M12 4l-2.5 6 2.5 10 2.5-10L12 4Z" stroke={stroke} strokeWidth="1.2" strokeLinejoin="round" />
        </>
      );
    case "supporter_tip":
      return (
        <>
          <rect x="5" y="10" width="14" height="9" rx="1.5" fill={stroke} fillOpacity="0.22" stroke={stroke} strokeWidth="1.6" />
          <path d="M4.5 10h15M12 10v9M12 10c-1.5-2.8-4.5-2.4-4.5-.6 0 1 1.2 1.6 4.5.6Zm0 0c1.5-2.8 4.5-2.4 4.5-.6 0 1-1.2 1.6-4.5.6Z" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
        </>
      );
    case "pioneer_2026":
    default:
      return (
        <>
          <path d="M12 3.5 14.2 9.8 20.5 12 14.2 14.2 12 20.5 9.8 14.2 3.5 12 9.8 9.8 12 3.5Z" fill={stroke} fillOpacity="0.3" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2.2" fill={stroke} />
        </>
      );
  }
}

/**
 * Satu ikon lencana pencapaian berbentuk Hex Crest dengan warna tier konsisten.
 */
export function AchievementHexEmblem({
  id,
  size = 22,
  locked = false,
  className = "",
}: {
  id: string;
  size?: number;
  locked?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const def = getAchievementDef(id);
  if (!def) return null;

  const meta = ACHIEVEMENT_TIER_META[def.tier];
  const stroke = locked ? "#64748b" : meta.stroke;
  const bgFrom = locked ? "#18181b" : meta.bgFrom;
  const bgTo = locked ? "#09090b" : meta.bgTo;
  const gradId = `hex-${id}-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${locked ? "opacity-55 grayscale" : ""} ${className}`}
    >
      <defs>
        <linearGradient id={gradId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={bgFrom} />
          <stop offset="100%" stopColor={bgTo} />
        </linearGradient>
      </defs>
      <polygon
        points="12,1.2 21.4,6.6 21.4,17.4 12,22.8 2.6,17.4 2.6,6.6"
        fill={`url(#${gradId})`}
        stroke={stroke}
        strokeWidth="1.35"
        strokeOpacity="0.95"
      />
      <polygon
        points="12,2.8 19.9,7.4 19.9,16.6 12,21.2 4.1,16.6 4.1,7.4"
        fill="none"
        stroke={stroke}
        strokeWidth="0.6"
        strokeOpacity="0.38"
      />
      <g transform="translate(4.2, 4.2) scale(0.65)">
        <EmblemGlyph id={def.id} stroke={stroke} />
      </g>
    </svg>
  );
}

/**
 * Baris ringkas lencana pencapaian (maks 5) untuk komentar, timeline, & profil publik.
 * Memakai CSS hover/focus tooltip tanpa state berat sehingga aman untuk ratusan kartu.
 */
export function AchievementEmblemRow({
  emblems,
  size = 20,
  showLabel = false,
  className = "",
}: {
  emblems?: string[] | null;
  size?: number;
  showLabel?: boolean;
  className?: string;
}) {
  const valid = sanitizeEquippedEmblems(emblems);
  if (valid.length === 0) return null;

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}
      aria-label="Lencana pencapaian"
    >
      {valid.map((id) => {
        const def = getAchievementDef(id);
        if (!def) return null;
        const meta = ACHIEVEMENT_TIER_META[def.tier];
        return (
          <span
            key={id}
            tabIndex={0}
            title={`${def.name} (${def.tier}) — ${def.description}`}
            className={`group/emb relative inline-flex items-center outline-none ${
              showLabel
                ? "gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1"
                : "cursor-pointer"
            }`}
          >
            <AchievementHexEmblem id={id} size={size} />
            {showLabel && (
              <span className="text-[11px] font-bold text-white/85">{def.name}</span>
            )}
            <span
              role="tooltip"
              className="pointer-events-none absolute bottom-[calc(100%+7px)] left-1/2 z-50 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-lg border border-white/15 bg-[#121216] px-2.5 py-1.5 text-left opacity-0 shadow-xl transition duration-150 group-hover/emb:translate-y-0 group-hover/emb:opacity-100 group-focus-visible/emb:translate-y-0 group-focus-visible/emb:opacity-100"
            >
              <span className="block text-[11px] font-black leading-tight" style={{ color: meta.stroke }}>
                {def.name}
              </span>
              <span className="mt-0.5 block text-[10px] text-white/65">
                {def.description} · {def.tier}
              </span>
            </span>
          </span>
        );
      })}
    </div>
  );
}
