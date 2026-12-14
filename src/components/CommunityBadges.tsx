/**
 * Badge Rank Level Murim bertingkat — murni CSS + SVG inline (0 byte network).
 *
 * Menggantikan badge lama RAJIN / VETERAN dengan struktur 8 tingkat alam murim
 * berdasarkan level user:
 *   Rank I   Initiate     (Lv 1–4, tanpa badge di komentar agar bersih)
 *   Rank II  Disciple     (Lv 5+)
 *   Rank III Warrior      (Lv 15+)
 *   Rank IV  Master       (Lv 30+)
 *   Rank V   Grandmaster  (Lv 55+)
 *   Rank VI  Transcender  (Lv 90+)
 *   Rank VII Sovereign    (Lv 150+)
 *   Rank VIII Immortal    (Lv 250+)
 *
 * Tetap menggunakan desain "tier chip" khas Ryukomik (bingkai metalik vertikal
 * membungkus inti gelap) dan berbagi 1 slot gelar dengan Gelar Toko Shards.
 */

import type { ReactNode } from "react";
import { MURIM_RANK_TIERS, resolveMurimRank, type MurimRankTier } from "@/lib/cosmetics";

export const BADGE_TIERS = MURIM_RANK_TIERS;
export type BadgeTier = MurimRankTier;

/** Tier Rank Murim untuk level tertentu, atau null bila belum mencapai Rank II (Lv 5). */
export function communityTier(level?: number | null): MurimRankTier | null {
  const tier = resolveMurimRank(level);
  return tier.showBadge ? tier : null;
}

/** Ikon SVG inline khusus tiap tingkatan Murim. */
function TierIcon({ tier }: { tier: MurimRankTier }) {
  switch (tier.key) {
    case "immortal":
      // Bintang 8-sudut / aura abadi
      return (
        <svg viewBox="0 0 12 12" width="8" height="8" aria-hidden focusable="false">
          <path d="M6 0.8L7.4 4.6L11.2 6L7.4 7.4L6 11.2L4.6 7.4L0.8 6L4.6 4.6Z" fill="currentColor" />
        </svg>
      );
    case "sovereign":
      // Mahkota penguasa
      return (
        <svg viewBox="0 0 12 12" width="8" height="8" aria-hidden focusable="false">
          <path d="M1 9.4L2 3.6L4.2 5.8L6 2.4L7.8 5.8L10 3.6L11 9.4Z" fill="currentColor" />
        </svg>
      );
    case "transcender":
      // Sayap/panah naik melampaui batas
      return (
        <svg viewBox="0 0 12 12" width="8" height="8" aria-hidden focusable="false">
          <path d="M6 1.5L10.5 6.2L8.6 7.2L6 4.5L3.4 7.2L1.5 6.2Z" fill="currentColor" />
          <path d="M6 5.6L9.2 9L7.6 10L6 8.3L4.4 10L2.8 9Z" fill="currentColor" />
        </svg>
      );
    case "grandmaster":
      // Berlian inti ganda
      return (
        <svg viewBox="0 0 12 12" width="8" height="8" aria-hidden focusable="false">
          <path d="M6 1.2L10.8 6L6 10.8L1.2 6Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="6" cy="6" r="1.8" fill="currentColor" />
        </svg>
      );
    case "master":
      // Berlian solid tajam
      return (
        <svg viewBox="0 0 12 12" width="8" height="8" aria-hidden focusable="false">
          <path d="M6 1.5L10.2 6L6 10.5L1.8 6Z" fill="currentColor" />
        </svg>
      );
    case "warrior":
      // Mata pedang / chevron ganda
      return (
        <svg viewBox="0 0 12 12" width="8" height="8" aria-hidden focusable="false">
          <path d="M6 2L10 6.5L8.4 7.7L6 5L3.6 7.7L2 6.5Z" fill="currentColor" />
          <rect x="5.1" y="6.8" width="1.8" height="3.5" fill="currentColor" />
        </svg>
      );
    default:
      // Disciple — chevron naik sederhana
      return (
        <svg viewBox="0 0 12 12" width="8" height="8" aria-hidden focusable="false">
          <path d="M6 2.5L10 7.2H7.4V10H4.6V7.2H2Z" fill="currentColor" />
        </svg>
      );
  }
}

export default function CommunityBadges({
  level,
  totalReads,
  className = "",
}: {
  level?: number | null;
  /** Disimpan untuk kompatibilitas pemanggil lama yang belum mengoper level. */
  totalReads?: number | null;
  className?: string;
}): ReactNode {
  const effectiveLevel =
    typeof level === "number" && Number.isFinite(level)
      ? level
      : typeof totalReads === "number" && totalReads > 0
        ? Math.floor((totalReads * 5) / 100) + 1
        : 1;
  const tier = communityTier(effectiveLevel);
  if (!tier) return null;

  const niceLabel = tier.label.charAt(0) + tier.label.slice(1).toLowerCase();

  return (
    <span
      title={`${tier.rank} · ${niceLabel} (Lv ${tier.minLevel}+)`}
      className={`inline-flex rounded-[7px] p-[1.5px] ${className}`}
      style={{
        background: `linear-gradient(to top, ${tier.edgeFrom}, ${tier.edgeTo})`,
        boxShadow: `0 1px 5px ${tier.ring}`,
      }}
    >
      <span
        className="inline-flex items-center gap-[3px] rounded-[5.5px] px-[5px] py-[2.5px] text-[8px] font-black uppercase leading-none tracking-[0.08em]"
        style={{
          background: `linear-gradient(to bottom, rgba(255,255,255,0.07), rgba(255,255,255,0)), ${tier.core}`,
          color: tier.text,
        }}
      >
        <TierIcon tier={tier} />
        {tier.label}
      </span>
    </span>
  );
}
