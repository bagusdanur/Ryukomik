import BadgeList from "@/components/BadgeList";

/** Satu bentuk data user untuk semua badge — cukup oper objek user sekali. */
export type BadgeUser = {
  role?: string | null;
  is_scanlator?: boolean | null;
  is_premium?: boolean | null;
  level?: number | null;
  total_reads?: number | null;
  title_rush_rank?: number | null;
  xp_rank?: number | null;
  marathon?: { rank: number; period: "weekly" | "monthly" } | null;
  profile_title?: string | null;
};

/**
 * Wrapper badge. Bisa dipakai dua cara:
 *  - `<UserBadges user={author} />`  ← disarankan, satu objek user
 *  - `<UserBadges role="admin" isPremium />` ← kompatibel dengan pemakaian lama
 */
export default function UserBadges({
  user,
  role,
  isScanlator,
  isPremium,
  level,
  titleRushRank,
  xpRank,
  totalReads,
  marathon,
  profileTitle,
  max,
  className = "",
}: {
  user?: BadgeUser | null;
  role?: string | null;
  isScanlator?: boolean | null;
  isPremium?: boolean | null;
  level?: number | null;
  titleRushRank?: number | null;
  xpRank?: number | null;
  totalReads?: number | null;
  marathon?: { rank: number; period: "weekly" | "monthly" } | null;
  profileTitle?: string | null;
  max?: number;
  className?: string;
}) {
  const ctx = {
    role: role ?? user?.role,
    isScanlator: isScanlator ?? user?.is_scanlator,
    isPremium: isPremium ?? user?.is_premium,
    level: level ?? user?.level,
    titleRushRank: titleRushRank ?? user?.title_rush_rank,
    xpRank: xpRank ?? user?.xp_rank,
    totalReads: totalReads ?? user?.total_reads,
    marathon: marathon ?? user?.marathon,
    profileTitle: profileTitle ?? user?.profile_title,
  };

  return <BadgeList ctx={ctx} max={max} className={className} />;
}
