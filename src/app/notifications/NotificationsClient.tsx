"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiAward, FiBell, FiCheck, FiMessageCircle, FiRefreshCw, FiSettings, FiUserPlus } from "react-icons/fi";
import { RiVipCrownLine } from "react-icons/ri";
import { socialFetch } from "@/lib/social/client";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { useSharedNotifications } from "@/hooks/useSharedNotifications";
import { getNotificationLink } from "@/utils/notificationLink";
import { describeNotification, isInfoNotification } from "@/utils/notificationPresentation";
import type { NotificationItem } from "@/types/content";
import ShardIcon from "@/components/rewards/ShardIcon";
import AnnouncementReaderModal from "@/components/notifications/AnnouncementReaderModal";

type FilterTab = "all" | "notif" | "info" | "unread";

function renderIcon(type?: string | null) {
  if (type === "announcement") return <FiBell size={15} className="text-[var(--accent-2)]" />;
  if (type === "shards_tip") return <ShardIcon size={14} className="text-amber-400" />;
  if (type === "vip_trial" || type === "premium_activated" || type === "premium_reward") {
    return <RiVipCrownLine size={16} className="text-amber-400" />;
  }
  if (type === "marathon_win") return <FiAward size={15} className="text-amber-400" />;
  if (type === "new_follower") return <FiUserPlus size={15} className="text-sky-400" />;
  return <FiMessageCircle size={14} className="text-[var(--muted)]" />;
}

export default function NotificationsClient() {
  const { user } = useSupabaseUser();
  const { items: sharedItems, unread, loading, nextCursor, markRead } = useSharedNotifications(user?.id);
  const [olderItems, setOlderItems] = useState<NotificationItem[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [filter, setFilter] = useState<FilterTab>("all");
  const [readingAnnouncement, setReadingAnnouncement] = useState<NotificationItem | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("tab");
    if (param === "info" || param === "notif" || param === "unread") {
      setFilter(param);
    }
  }, []);

  const items = useMemo(
    () => [...sharedItems, ...olderItems.filter((old) => !sharedItems.some((item) => item.id === old.id))],
    [olderItems, sharedItems],
  );
  const activeCursor = cursor === undefined ? nextCursor : cursor;

  const infoCount = useMemo(() => items.filter((i) => isInfoNotification(i) && !i.is_read).length, [items]);
  const notifCount = useMemo(() => items.filter((i) => !isInfoNotification(i) && !i.is_read).length, [items]);

  async function loadMore() {
    if (!activeCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const result = await socialFetch<{ items: NotificationItem[]; nextCursor?: string | null }>(
        `/api/social/notifications?cursor=${encodeURIComponent(activeCursor)}`,
      );
      setOlderItems((current) => [...current, ...(result.items || [])]);
      setCursor(result.nextCursor || null);
    } finally {
      setLoadingMore(false);
    }
  }

  async function markOne(id: string) {
    const item = items.find((entry) => entry.id === id);
    if (!item || item.is_read) return;
    await markRead([id]);
  }

  const visibleItems = useMemo(() => {
    if (filter === "unread") return items.filter((item) => !item.is_read);
    if (filter === "info") return items.filter((item) => isInfoNotification(item));
    if (filter === "notif") return items.filter((item) => !isInfoNotification(item));
    return items;
  }, [filter, items]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: "Semua", badge: 0 },
              { id: "notif", label: "Notif", badge: notifCount },
              { id: "info", label: "Info", badge: infoCount },
              { id: "unread", label: "Belum dibaca", badge: unread },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 text-[12px] font-bold transition-colors ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
                }`}
              >
                {tab.label}
                {tab.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-black tabular-nums ${
                      active ? "bg-white/20 text-white" : "bg-[var(--accent)]/20 text-[var(--accent-2)]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <Link
            href="/social-controls"
            className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
            aria-label="Pengaturan notifikasi"
          >
            <FiSettings size={15} />
          </Link>
          <button
            type="button"
            disabled={!unread}
            onClick={() => void markRead()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 text-[12px] font-bold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)] disabled:opacity-40"
          >
            <FiCheck size={13} /> Tandai semua
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {visibleItems.map((item) => {
          const desc = describeNotification(item);
          const timeText = new Date(item.created_at).toLocaleString("id-ID", {
            day: "numeric",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });

          if (desc.isAnnouncement) {
            return (
              <article
                key={item.id}
                className={`rk-card rounded-xl p-4 transition-colors ${
                  item.is_read
                    ? "opacity-75"
                    : "border-[color:color-mix(in_srgb,var(--accent)_40%,transparent)]"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[color:color-mix(in_srgb,var(--accent)_35%,transparent)] bg-[color:color-mix(in_srgb,var(--accent)_14%,transparent)]">
                    <FiBell size={15} className="text-[var(--accent-2)]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-[color:color-mix(in_srgb,var(--accent)_40%,transparent)] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[var(--accent-2)]">
                        Info Resmi
                      </span>
                      {!item.is_read && <span className="h-2 w-2 rounded-full bg-[var(--accent-2)]" />}
                      <time className="text-[10.5px] text-[var(--muted-soft)]">{timeText}</time>
                    </div>
                    <h3 className="mt-1.5 text-[14px] font-bold text-[var(--foreground)]">{desc.title}</h3>
                    <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed text-[var(--muted)]">
                      {desc.body}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void markOne(item.id);
                          setReadingAnnouncement(item);
                        }}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 text-[11.5px] font-bold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)]"
                      >
                        Baca penuh
                      </button>
                      {item.slug && item.slug.startsWith("/") && !item.slug.startsWith("//") && (
                        <Link
                          href={item.slug}
                          onClick={() => void markOne(item.id)}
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
            <Link
              key={item.id}
              href={getNotificationLink(item)}
              onClick={() => void markOne(item.id)}
              className={`rk-card flex items-start gap-3 rounded-xl p-3.5 transition-colors hover:border-[var(--line-strong)] ${
                item.is_read ? "opacity-70" : ""
              }`}
            >
              <div
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                  desc.tone === "amber"
                    ? "border-amber-500/30 bg-amber-500/10"
                    : "border-[var(--line-soft)] bg-[var(--surface-0)]"
                }`}
              >
                {renderIcon(item.type)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`text-[9px] font-black uppercase tracking-wider ${
                      desc.tone === "amber" ? "text-amber-400" : "text-[var(--muted-soft)]"
                    }`}
                  >
                    {desc.badge}
                  </span>
                  {!item.is_read && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />}
                  <time className="ml-auto text-[10px] text-[var(--muted-soft)]">{timeText}</time>
                </div>
                <p className="mt-0.5 text-[13px] font-bold text-[var(--foreground)]">{desc.title}</p>
                <p className="mt-0.5 text-[12px] leading-snug text-[var(--muted)]">{desc.body}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {loading && !items.length && (
        <p className="py-12 text-center text-[13px] text-[var(--muted-soft)]">
          <FiRefreshCw className="mx-auto mb-2 animate-spin" />
          Memuat notifikasi…
        </p>
      )}
      {!loading && !visibleItems.length && (
        <div className="rk-card rounded-xl py-12 text-center text-[12.5px] text-[var(--muted-soft)]">
          {filter === "info" ? "Belum ada pengumuman resmi." : "Tidak ada notifikasi pada filter ini."}
        </div>
      )}
      {activeCursor && (
        <button
          type="button"
          onClick={() => void loadMore()}
          disabled={loadingMore}
          className="w-full rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] py-3 text-[12.5px] font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)] disabled:opacity-50"
        >
          {loadingMore ? "Memuat…" : "Muat lainnya"}
        </button>
      )}

      <AnnouncementReaderModal
        item={readingAnnouncement}
        onClose={() => setReadingAnnouncement(null)}
      />
    </div>
  );
}
