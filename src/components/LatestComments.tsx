import Link from "next/link";
import { Suspense } from "react";
import { unstable_cache } from "next/cache";
import { socialQuery } from "@/lib/social/db";
import { ADULT_ENABLED } from "@/config/siteMode";
import { isAdultGroupSource } from "@/config/sources";
import { getAdultProjectSlugs } from "@/lib/adultProjectSlugs";
import { listAwardedTitleRushWinners } from "@/lib/social/titleRushStore";
import { getSocialProfiles } from "@/lib/social/profileLookup";
import { getXpLeadersCached, type XpLeaderRow } from "@/lib/profileServerCache";
import CosmeticCardSurface from "@/components/rewards/CosmeticCardSurface";
import { resolveNameColor, resolveVisualType } from "@/lib/cosmetics";
import UserBadges from "@/components/UserBadges";
import UserAvatar from "@/components/UserAvatar";
import ProfilePopover from "@/components/profile/ProfilePopover";
import {
  FiClock,
  FiMessageSquare,
  FiAlertTriangle,
  FiBookOpen,
  FiAward,
  FiChevronRight,
} from "react-icons/fi";

// ============================================
// CONSTANTS
// ============================================
import { VALID_SOURCE_IDS, DEFAULT_SOURCE } from "@/config/sources";

const SUPPORTED_SOURCES = Object.freeze(Array.from(VALID_SOURCE_IDS));
const ADULT_SOURCE_PREFIXES = Object.freeze(["doujindesu-", "sektedoujin-"]);
const SLUG_PREFIXES = Object.freeze(
  [...SUPPORTED_SOURCES, "sektedoujin"].map(s => `${s}-`)
);
const IMAGE_REGEX = /\.(jpg|jpeg|png|webp|gif)$/i;
const URL_REGEX = /^\[https?:\/\/[^\]]+\]$/;
const CHAPTER_REGEX_1 = /\/chapter-(.+)/;
const CHAPTER_REGEX_2 = /-chapter-(\d+)/;
const DEFAULT_PROFILE = Object.freeze({
  level: 1,
  role: "user",
  is_premium: false,
  is_scanlator: false,
  xp: 0,
  username: "",
  avatar_url: "",
  avatar_border: null,
  banner_url: null,
  banner_preset: null,
  name_color: null,
  comment_bubble: null,
  profile_title: null,
  total_comments: 0,
  total_reads: 0,
});
// Tag "comments" di-invalidasi setiap ada komentar baru, jadi TTL panjang aman
// untuk periode tanpa perubahan dan mengurangi pembacaan PostgREST berulang.
const LATEST_COMMENTS_TTL = 21600;
const COMMENT_SNIPPET_LIMIT = 220;

type CommentProfile = {
  level?: number;
  role?: string;
  is_premium?: boolean;
  is_scanlator?: boolean;
  xp?: number;
  username?: string;
  avatar_url?: string;
  avatar_border?: string | null;
  banner_url?: string | null;
  banner_preset?: string | null;
  name_color?: string | null;
  comment_bubble?: string | null;
  profile_title?: string | null;
  total_comments?: number;
  total_reads?: number | null;
};

type LatestComment = {
  id: string;
  user_id?: string | null;
  slug?: string | null;
  content?: string | null;
  created_at?: string | null;
  is_spoiler?: boolean;
  author_name?: string | null;
  avatar_url?: string | null;
  avatar_border?: string | null;
  profiles?: CommentProfile | null;
};

type TitleRushWinnerRow = {
  user_id: string;
  rank: number;
};

type CommentType = "admin" | "staff" | "premium" | "normal";
// ============================================
// PURE UTILITIES
// ============================================

export const parseSlug = (slug?: string | null) => {
  if (typeof slug !== "string") return { source: "komiku", realSlug: "" };
  const found = SUPPORTED_SOURCES.find((s) => slug.startsWith(s + "-"));
  if (found) return { source: found, realSlug: slug.slice(found.length + 1) };
  const adultPrefix = ADULT_SOURCE_PREFIXES.find((prefix) => slug.startsWith(prefix));
  if (adultPrefix) {
    return { source: "sekte", realSlug: slug.slice(adultPrefix.length) };
  }
  return { source: DEFAULT_SOURCE, realSlug: slug };
};

export const getLink = (slug?: string | null) => {
  if (!slug) return "#";
  let { source, realSlug } = parseSlug(slug);

  // Some older project comments were stored as `ikiru-project-<slug>`
  // because project pages previously inherited the default source. Treat the
  // explicit project marker as authoritative so those links remain valid.
  if (realSlug.startsWith("project-")) {
    source = "project";
    realSlug = realSlug.slice("project-".length);
  }

  const isChapter =
    realSlug.includes("/chapter-") ||
    realSlug.includes("-chapter-") ||
    (source === "meionovels" && realSlug.includes("/"));
  if (source === "meionovels") {
    return isChapter ? `/novel/chapter/${realSlug}` : `/novel/${realSlug}`;
  }
  return isChapter
    ? `/chapter/${source}/${realSlug}`
    : `/komik/${source}/${realSlug}`;
};

export const getProfileLink = (username?: string | null) =>
  username ? `/u/${encodeURIComponent(username)}` : null;

export const formatTitle = (slug?: string | null) => {
  let str = String(slug || "");
  if (!str) return "Judul Kosong";
  let isNovel = false;
  for (const prefix of SLUG_PREFIXES) {
    if (str.startsWith(prefix)) {
      isNovel = prefix === "meionovels-";
      str = str.slice(prefix.length);
      break;
    }
  }
  const slashIdx = str.indexOf("/chapter-");
  const dashIdx = str.indexOf("-chapter-");
  if (slashIdx !== -1) str = str.slice(0, slashIdx);
  else if (dashIdx !== -1) str = str.slice(0, dashIdx);
  else if (isNovel && str.includes("/")) str = str.split("/")[0];
  return str.replace(/-/g, " ");
};

export const getChapter = (slug?: string | null) => {
  const str = String(slug || "");
  let m = CHAPTER_REGEX_1.exec(str);
  if (m) return `Ch. ${m[1]}`;
  m = CHAPTER_REGEX_2.exec(str);
  if (m) return `Ch. ${m[1]}`;
  if (str.startsWith("meionovels-") && str.includes("/")) {
    const tail = str.split("/").pop();
    if (tail && /^\d+(?:\.\d+)?$/.test(tail)) return `Ch. ${tail}`;
  }
  return "";
};

export const parseContent = (text?: string | null): { texts: string; images: string[] } => {
  if (!text) return { texts: "", images: [] };
  const parts = text.split(/(\[https?:\/\/[^\]]+\])/g);
  const texts: string[] = [];
  const images: string[] = [];
  for (const part of parts) {
    if (URL_REGEX.test(part)) {
      const url = part.slice(1, -1);
      if (IMAGE_REGEX.test(url)) images.push(url);
      else texts.push(part);
    } else {
      texts.push(part);
    }
  }
  return { texts: texts.join(" ").trim(), images };
};

export const formatTime = (date?: string | null) => {
  if (!date) return "";
  let ds = date;
  if (typeof ds === "string" && !ds.endsWith("Z") && !ds.includes("+")) {
    ds = ds.replace(" ", "T") + "Z";
  }
  const d = new Date(ds);
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return "Baru saja";
  if (diff < 3600) return `${Math.floor(diff / 60)}m lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}j lalu`;
  const days = Math.floor(diff / 86400);
  if (days < 7) return `${days}h lalu`;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
};

function compactContent(content?: string | null) {
  if (!content || content.length <= COMMENT_SNIPPET_LIMIT) return content || "";
  return `${content.slice(0, COMMENT_SNIPPET_LIMIT).trim()}...`;
}

// ============================================
// DATA FETCHING
// ============================================

/**
 * Komentar yang membahas chapter 18+ tidak boleh tampil di beranda mode SFW —
 * tautannya saja sudah membocorkan judul seri dewasa. `sekte`/`doujindesu`
 * dikenali dari prefix slug; seri Project dicek lewat daftar is_adult.
 */
function isAdultComment(slug: string | null | undefined, adultSlugs: Set<string>): boolean {
  const raw = String(slug || "");
  if (!raw) return false;
  const { source, realSlug } = parseSlug(raw);
  if (isAdultGroupSource(source)) return true;
  if (source === "project") {
    const series = realSlug.replace(/^project-/, "").split("/")[0].replace(/-chapter-.*$/, "");
    return adultSlugs.has(series);
  }
  return false;
}

const getLatestCommentsCached = unstable_cache(
  async () => {
    // Komentar dibaca dari Postgres lokal (migrasi komentar). Ambil 20 agar
    // dipakai bersama oleh beranda (10) dan halaman /komentar (20) dari satu cache.
    const { rows: allRows } = await socialQuery<LatestComment>(
      `select id, user_id, slug, content, created_at, is_spoiler, author_name, avatar_url
         from comments
        where parent_id is null and deleted_at is null
        order by created_at desc
        limit 20`,
    );
    const adultSlugs = ADULT_ENABLED ? new Set<string>() : new Set(await getAdultProjectSlugs());
    const rows = ADULT_ENABLED ? allRows : allRows.filter((comment) => !isAdultComment(comment.slug, adultSlugs));
    // Identitas + seluruh kosmetik profil dari PostgreSQL lokal (satu query batch).
    const people = await getSocialProfiles(rows.map((comment) => comment.user_id));

    return rows.map((comment) => {
      const person = comment.user_id ? people.get(String(comment.user_id)) : undefined;
      return {
        ...comment,
        avatar_border: person?.avatar_border ?? null,
        profiles: person
          ? {
              level: person.level,
              xp: person.xp,
              role: person.role ?? undefined,
              is_premium: person.is_premium,
              is_scanlator: Boolean(person.is_scanlator),
              username: person.username,
              avatar_url: person.avatar_url ?? undefined,
              total_reads: person.total_reads,
              avatar_border: person.avatar_border,
              banner_url: person.banner_url ?? null,
              banner_preset: person.banner_preset ?? null,
              name_color: person.name_color ?? null,
              comment_bubble: person.comment_bubble ?? null,
              profile_title: person.profile_title ?? null,
            }
          : null,
        content: compactContent(comment.content),
      };
    });
  },
  ["latest-comments-v4"],
  { revalidate: LATEST_COMMENTS_TTL, tags: ["comments"] }
);

const getActiveTitleRushWinnersCached = unstable_cache(
  async () => {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    return (await listAwardedTitleRushWinners(since, undefined, 3)) as TitleRushWinnerRow[];
  },
  ["active-title-rush-winners"],
  { revalidate: 3600, tags: ["title-rush-winners"] },
);

export async function getLatestComments() {
  return getLatestCommentsCached();
}

// ============================================
// SUB-COMPONENTS
// ============================================

/**
 * GIF background — opacity sangat rendah (0.10) +
 * dark overlay tebal supaya teks tetap bersih.
 */
/** Accent bar kiri — netral, biar gak rebutan warna sama GIF background */
function AccentBar({ type }: { type: CommentType }) {
  return (
    <div
      className={`absolute left-0 top-3 bottom-3 w-[3px] rounded-full ${
        type === "normal" ? "bg-white/[0.12]" : "bg-white/25"
      }`}
    />
  );
}

/** Avatar — TANPA dot hijau */
function CommentAvatar({
  avatarUrl,
  authorName,
  avatarBorder,
  type,
}: {
  avatarUrl?: string | null;
  authorName?: string | null;
  avatarBorder?: string | null;
  type: CommentType;
}) {
  return (
    <UserAvatar
      src={avatarUrl}
      name={authorName}
      size={40}
      shape="circle"
      border={avatarBorder}
      ring={type === "normal" ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.2)"}
    />
  );
}

/** Badge role */
function RoleBadge({ user }: { user: import("@/components/UserBadges").BadgeUser }) {
  return <UserBadges user={user} />;
}

/** Level + XP bar */
function LevelBadge({ level = 1, xp = 0 }: { level?: number; xp?: number }) {
  return (
    <div className="flex flex-shrink-0 flex-col items-end gap-1">
      <span className="text-[10px] font-bold leading-none text-[var(--accent-2)]">
        Lv.{level}
      </span>
      {typeof xp === "number" && (
        <div className="h-[3px] w-9 overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className="h-full rounded-full bg-[var(--accent)]"
            style={{ width: `${xp % 100}%` }}
          />
        </div>
      )}
    </div>
  );
}

/** Card komentar (lengkap, tajam rounded-lg) */
function CommentCard({
  comment,
  titleRushRank,
  xpRank,
}: {
  comment: LatestComment;
  titleRushRank?: number | null;
  xpRank?: number | null;
}) {
  const profile = comment.profiles || DEFAULT_PROFILE;
  const authorName = profile.username || comment.author_name;
  const avatarUrl = profile.avatar_url || comment.avatar_url;
  const profileLink = getProfileLink(profile.username);
  const { texts, images } = parseContent(comment.content);

  const type: CommentType = resolveVisualType(profile);
  const customNameColor = resolveNameColor(profile.name_color);
  const chLabel = getChapter(comment.slug);

  return (
    <CosmeticCardSurface
      as="article"
      variant="card"
      visualType={type}
      commentBubble={profile.comment_bubble}
      bannerUrl={profile.banner_url}
      bannerPreset={profile.banner_preset}
      className="group font-sans hover:border-[var(--line-strong)]"
    >
      <div className="relative z-[1] flex gap-3 px-3.5 py-3">
        {profileLink ? (
          <ProfilePopover profile={profile} href={profileLink}>
            <CommentAvatar
              avatarUrl={avatarUrl}
              authorName={authorName}
              avatarBorder={comment.avatar_border ?? profile.avatar_border}
              type={type}
            />
          </ProfilePopover>
        ) : (
          <CommentAvatar
            avatarUrl={avatarUrl}
            authorName={authorName}
            avatarBorder={comment.avatar_border ?? profile.avatar_border}
            type={type}
          />
        )}

        <div className="min-w-0 flex-1">
          {/* Baris nama + badge + Level/XP */}
          <div className="mb-0.5 flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
              {profileLink ? (
                <ProfilePopover profile={profile} href={profileLink}>
                  <span
                    className="max-w-[9rem] truncate text-[13px] font-black leading-none text-white/95 hover:text-[var(--accent-2)] sm:max-w-[14rem]"
                    style={customNameColor ? { color: customNameColor } : undefined}
                  >
                    {authorName}
                  </span>
                </ProfilePopover>
              ) : (
                <span
                  className="max-w-[9rem] truncate text-[13px] font-black leading-none text-white/95 sm:max-w-[14rem]"
                  style={customNameColor ? { color: customNameColor } : undefined}
                >
                  {authorName}
                </span>
              )}
              <RoleBadge
                user={{ ...profile, title_rush_rank: titleRushRank, xp_rank: xpRank }}
              />
            </div>
            <LevelBadge level={profile.level} xp={profile.xp} />
          </div>

          {/* Waktu */}
          <span
            className="mb-2 flex items-center gap-1 text-[11px] text-white/65"
          >
            <FiClock className="h-3 w-3 shrink-0" />
            {formatTime(comment.created_at)}
          </span>

          {/* Konten */}
          <Link prefetch={false} href={getLink(comment.slug)} className="block">
            {comment.is_spoiler ? (
              <div className="inline-flex items-center gap-1.5 rounded-md border border-orange-500/25 bg-orange-500/10 px-2.5 py-1.5">
                <FiAlertTriangle className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-400">
                  Spoiler Alert
                </span>
              </div>
            ) : (
              <>
                {texts && (
                  <p className="line-clamp-2 break-words text-[13px] leading-relaxed text-white/75">
                    {texts}
                  </p>
                )}
                {images.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {images.map((url, i) => (
                      <img
                        key={i}
                        src={url}
                        alt="stiker"
                        loading="lazy"
                        className="h-12 w-12 rounded-md border border-white/10 object-cover"
                      />
                    ))}
                  </div>
                )}
                {!texts && images.length === 0 && (
                  <p className="text-[12px] italic text-white/30">—</p>
                )}
              </>
            )}
          </Link>

          {/* Footer konteks komik + chapter */}
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
            <Link
              prefetch={false}
              href={getLink(comment.slug)}
              className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-[var(--accent-2)]/85 transition-colors hover:text-[var(--accent-2)]"
            >
              <FiBookOpen className="h-3 w-3 shrink-0" />
              <span className="truncate capitalize">{formatTitle(comment.slug)}</span>
            </Link>
            {chLabel && (
              <Link
                prefetch={false}
                href={getLink(comment.slug)}
                className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-bold text-white/65 hover:text-white"
              >
                {chLabel}
              </Link>
            )}
          </div>
        </div>
      </div>
    </CosmeticCardSurface>
  );
}

/** Skeleton */
function CommentsSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-3.5 py-3">
          <div className="flex gap-3">
            <div className="h-10 w-10 shrink-0 rounded-full bg-white/5" />
            <div className="flex-1 space-y-2 pt-0.5">
              <div className="h-3 w-1/3 rounded bg-white/5" />
              <div className="h-2.5 w-3/4 rounded bg-white/5" />
              <div className="h-2.5 w-1/2 rounded bg-white/5" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Error */
function CommentsError() {
  return (
    <div className="text-center py-10">
      <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-red-500/10 flex items-center justify-center">
        <FiAlertTriangle className="w-6 h-6 text-red-500" />
      </div>
      <p className="text-red-400 text-sm font-medium">Gagal memuat komentar</p>
      <p className="text-gray-600 text-xs mt-1">Coba refresh halaman</p>
    </div>
  );
}

// ============================================
// MAIN COMPONENT
// ============================================

export default async function LatestComments({
  limit = 10,
  standalone = false,
}: {
  limit?: number;
  standalone?: boolean;
} = {}) {
  let comments: LatestComment[] = [];
  let titleRushWinners: TitleRushWinnerRow[] = [];
  let xpLeaders: XpLeaderRow[] = [];
  let hasError = false;

  try {
    const [allComments, winners, leaders] = await Promise.all([
      getLatestComments(),
      getActiveTitleRushWinnersCached(),
      getXpLeadersCached(),
    ]);
    comments = allComments.slice(0, limit);
    titleRushWinners = winners;
    xpLeaders = leaders;
  } catch (err) {
    console.error("[LatestComments] Render error:", err);
    hasError = true;
  }
  const titleRushRankByUser = new Map(
    titleRushWinners.map((winner) => [winner.user_id, winner.rank]),
  );
  const xpRankByUser = new Map(
    xpLeaders.map((leader, index) => [leader.id, index + 1]),
  );

  return (
    <div className={standalone ? "mx-auto max-w-2xl px-4 pb-24 pt-20" : "mx-auto mt-5 max-w-2xl p-4"}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
         
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted-soft)]">
              Community
            </p>
            <h2 className="text-xl font-black text-white tracking-tight">
            Komentar Terbaru
            </h2>
          </div>
  
        </div>
        <Link
          prefetch={false}
          href="/leaderboard"
          className="group inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-1.5 text-[11.5px] font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
        >
          <FiAward className="w-3.5 h-3.5" />
          Leaderboard
          <FiChevronRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
        </Link>
      </div>

      <Suspense fallback={<CommentsSkeleton />}>
        {hasError ? (
          <CommentsError />
        ) : comments.length === 0 ? (
          <div className="text-center py-10">
            <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-white/5 flex items-center justify-center">
              <FiMessageSquare className="w-6 h-6 text-gray-600" />
            </div>
            <p className="text-gray-500 text-sm">Belum ada komentar</p>
            <p className="text-gray-600 text-xs mt-1">
              Jadilah yang pertama berkomentar
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {comments.map((comment) => (
              <CommentCard
                key={comment.id}
                comment={comment}
                titleRushRank={titleRushRankByUser.get(comment.user_id || "")}
                xpRank={xpRankByUser.get(comment.user_id || "")}
              />
            ))}
          </div>
        )}
      </Suspense>
    </div>
  );
}
