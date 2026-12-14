"use client";

import { FaBolt, FaDragon, FaFire, FaMoon } from "react-icons/fa";
import { resolveProfileTitle, type ProfileTitleId } from "@/lib/cosmetics";

const TITLE_ICONS: Record<ProfileTitleId, typeof FaMoon> = {
  "night-owl": FaMoon,
  "murim-wanderer": FaFire,
  "raw-hunter": FaBolt,
  "sky-dragon": FaDragon,
};

/**
 * Badge gelar profil — mengikuti persis desain badge Ryukomik di BadgeList & TitleRushWinnerBadge:
 * pill tinggi 18px, teks 9px font-black uppercase tracking-wide, latar tint 14%, ikon 8px.
 */
export default function ProfileTitleBadge({
  titleId,
  className = "",
}: {
  titleId?: string | null;
  className?: string;
}) {
  const meta = resolveProfileTitle(titleId);
  if (!meta) return null;
  const Icon = TITLE_ICONS[meta.id] || FaDragon;

  return (
    <span
      className={`inline-flex h-[18px] items-center justify-center gap-1 rounded-full px-2 text-[9px] font-black uppercase leading-none tracking-wide ${className}`}
      style={{
        backgroundColor: `color-mix(in srgb, ${meta.accent} 14%, transparent)`,
        color: meta.accent,
      }}
      title={`Gelar: ${meta.label}`}
    >
      <Icon size={8} className="shrink-0" />
      {meta.label}
    </span>
  );
}
