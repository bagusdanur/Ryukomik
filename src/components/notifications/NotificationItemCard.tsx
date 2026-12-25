"use client";

import Link from "next/link";
import { FiArrowRight, FiAward, FiBell, FiMessageCircle, FiUserPlus } from "react-icons/fi";
import { RiVipCrownLine } from "react-icons/ri";
import type { NotificationItem } from "@/types/content";
import { describeNotification } from "@/utils/notificationPresentation";
import { getNotificationLink } from "@/utils/notificationLink";
import ShardIcon from "@/components/rewards/ShardIcon";

export function NotificationTypeIcon({ type, size = "sm" }: { type?: string | null; size?: "sm" | "md" }) {
  const iconSize = size === "md" ? 15 : 14;
  if (type === "announcement") return <FiBell size={iconSize} className="text-[var(--accent-2)]" />;
  if (type === "shards_tip") return <ShardIcon size={iconSize - 1} className="text-amber-400" />;
  if (type === "vip_trial" || type === "premium_activated" || type === "premium_reward") {
    return <RiVipCrownLine size={iconSize + 1} className="text-amber-400" />;
  }
  if (type === "marathon_win") return <FiAward size={iconSize} className="text-amber-400" />;
  if (type === "new_follower") return <FiUserPlus size={iconSize} className="text-sky-400" />;
  return <FiMessageCircle size={iconSize - 1} className="text-[var(--muted)]" />;
}

type NotificationItemCardProps = {
  item: NotificationItem;
  timeText: string;
  variant?: "dropdown" | "page";
  onReadAnnouncement: (item: NotificationItem) => void;
  onNavigate?: (item: NotificationItem) => void;
};

/**
 * Satu sumber tampilan kartu notifikasi (dipakai bersama oleh lonceng Navbar,
 * lonceng Komunitas, dan halaman penuh /notifications).
 */
export default function NotificationItemCard({
  item,
  timeText,
  variant = "dropdown",
  onReadAnnouncement,
  onNavigate,
}: NotificationItemCardProps) {
  const desc = describeNotification(item);
  const isPage = variant === "page";
  const hasInternalLink = Boolean(item.slug && item.slug.startsWith("/") && !item.slug.startsWith("//"));

  const iconBoxClass =
    desc.isAnnouncement
      ? "border-[color:color-mix(in_srgb,var(--accent)_35%,transparent)] bg-[color:color-mix(in_srgb,var(--accent)_14%,transparent)]"
      : desc.tone === "amber"
        ? "border-amber-500/30 bg-amber-500/10"
        : "border-[var(--line-soft)] bg-[var(--surface-0)]";

  const unreadBg = !item.is_read
    ? desc.tone === "amber"
      ? "bg-amber-500/[0.06]"
      : "bg-[color:color-mix(in_srgb,var(--accent)_8%,transparent)]"
    : "";

  if (desc.isAnnouncement) {
    if (isPage) {
      return (
        <article
          className={`rk-card rounded-xl p-4 transition-colors ${
            item.is_read
              ? "opacity-75"
              : "border-[color:color-mix(in_srgb,var(--accent)_40%,transparent)]"
          }`}
        >
          <div className="flex items-start gap-3">
            <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${iconBoxClass}`}>
              <NotificationTypeIcon type={item.type} size="md" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-[color:color-mix(in_srgb,var(--accent)_40%,transparent)] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[var(--accent-2)]">
                  Info Resmi
                </span>
                {Number(item.reward_shards || 0) > 0 && (
                  <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                    {item.reward_claimed ? "Hadiah Diklaim ✓" : `🎁 +${item.reward_shards} Shards`}
                  </span>
                )}
                {!item.is_read && <span className="h-2 w-2 rounded-full bg-[var(--accent-2)]" />}
                <time className="text-[10.5px] text-[var(--muted-soft)]">{timeText}</time>
              </div>
              <h3 className="mt-1.5 text-[14px] font-bold text-[var(--foreground)]">{desc.title}</h3>
              {item.notification_image && (
                <button
                  type="button"
                  onClick={() => onReadAnnouncement(item)}
                  className="mt-2.5 block overflow-hidden rounded-lg border border-[var(--line-soft)] bg-black/60 transition hover:border-[var(--line-strong)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.notification_image}
                    alt={desc.title}
                    loading="lazy"
                    className="max-h-56 w-auto max-w-full object-contain"
                  />
                </button>
              )}
              <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-relaxed text-[var(--muted)]">
                {desc.body}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onReadAnnouncement(item)}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 text-[11.5px] font-bold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)]"
                >
                  Baca penuh
                </button>
                {hasInternalLink && item.slug && (
                  <Link
                    href={item.slug}
                    onClick={() => onNavigate?.(item)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[var(--accent)] px-3 text-[11.5px] font-bold text-white hover:opacity-90"
                  >
                    Buka halaman <FiArrowRight size={11} />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </article>
      );
    }

    return (
      <button
        type="button"
        onClick={() => onReadAnnouncement(item)}
        className={`block w-full p-3 text-left transition-colors hover:bg-white/[0.04] ${unreadBg} ${
          item.is_read ? "opacity-70" : ""
        }`}
      >
        <div className="flex items-start gap-2.5">
          <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${iconBoxClass}`}>
            <NotificationTypeIcon type={item.type} size="sm" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="rounded border border-[color:color-mix(in_srgb,var(--accent)_35%,transparent)] px-1 py-0.5 text-[8.5px] font-black uppercase tracking-wider text-[var(--accent-2)]">
                {desc.badge}
              </span>
              {Number(item.reward_shards || 0) > 0 && (
                <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1 py-0.5 text-[8.5px] font-black text-amber-300">
                  {item.reward_claimed ? "Diklaim ✓" : `+${item.reward_shards} Shards`}
                </span>
              )}
              {!item.is_read && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />}
              <span className="ml-auto text-[9.5px] text-[var(--muted-soft)]">{timeText}</span>
            </div>
            <p className="mt-1 line-clamp-1 text-[12px] font-bold text-[var(--foreground)]">{desc.title}</p>
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[var(--muted)]">{desc.body}</p>
            <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[var(--accent-2)]">
              {item.notification_image ? "Lihat gambar & info" : "Baca selengkapnya"} <FiArrowRight size={10} />
            </span>
          </div>
          {item.notification_image && (
            <div className="mt-0.5 h-14 w-12 shrink-0 overflow-hidden rounded-lg border border-[var(--line-soft)] bg-black/70">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.notification_image}
                alt={desc.title}
                loading="lazy"
                className="h-full w-full object-cover object-center"
              />
            </div>
          )}
        </div>
      </button>
    );
  }

  return (
    <Link
      prefetch={false}
      href={getNotificationLink(item)}
      onClick={() => onNavigate?.(item)}
      className={
        isPage
          ? `rk-card flex items-start gap-3 rounded-xl p-3.5 transition-colors hover:border-[var(--line-strong)] ${
              item.is_read ? "opacity-70" : ""
            }`
          : `flex items-start gap-2.5 p-3 transition-colors hover:bg-white/[0.04] ${unreadBg} ${
              item.is_read ? "opacity-70" : ""
            }`
      }
    >
      <div
        className={`mt-0.5 flex shrink-0 items-center justify-center rounded-lg border ${
          isPage ? "h-9 w-9" : "h-8 w-8"
        } ${iconBoxClass}`}
      >
        <NotificationTypeIcon type={item.type} size={isPage ? "md" : "sm"} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-black uppercase tracking-wider ${isPage ? "text-[9px]" : "text-[8.5px]"} ${
              desc.tone === "amber" ? "text-amber-400" : "text-[var(--muted-soft)]"
            }`}
          >
            {desc.badge}
          </span>
          {!item.is_read && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />}
          <span className={`ml-auto text-[var(--muted-soft)] ${isPage ? "text-[10px]" : "text-[9.5px]"}`}>
            {timeText}
          </span>
        </div>
        <p className={`mt-0.5 font-bold leading-snug text-[var(--foreground)] ${isPage ? "text-[13px]" : "text-[12px]"}`}>
          {desc.title}
        </p>
        <p className={`mt-0.5 leading-snug text-[var(--muted)] ${isPage ? "text-[12px]" : "line-clamp-2 text-[11px]"}`}>
          {desc.body}
        </p>
      </div>
    </Link>
  );
}
