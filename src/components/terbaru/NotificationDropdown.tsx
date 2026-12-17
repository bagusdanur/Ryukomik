"use client";

import Link from "next/link";
import { FaBell } from "react-icons/fa";
import { FiCheck, FiExternalLink } from "react-icons/fi";
import { formatDistanceToNow } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { useMemo, useState, startTransition, type Dispatch, type SetStateAction } from "react";
import type { User } from "@supabase/supabase-js";
import type { NotificationItem } from "@/types/content";
import { isInfoNotification } from "@/utils/notificationPresentation";
import AnnouncementReaderModal from "@/components/notifications/AnnouncementReaderModal";
import NotificationItemCard from "@/components/notifications/NotificationItemCard";

interface NotificationDropdownProps {
  user: User | null;
  notifications: NotificationItem[];
  unreadCount: number;
  showNotif: boolean;
  setShowNotif: Dispatch<SetStateAction<boolean>>;
  markAsRead: (tab?: "notif" | "info", ids?: string[]) => Promise<void>;
  refreshNotifications?: () => Promise<void>;
}

interface FormattedNotificationItem extends NotificationItem {
  formattedTime: string;
}

export default function NotificationDropdown({
  user,
  notifications,
  unreadCount,
  showNotif,
  setShowNotif,
  markAsRead,
  refreshNotifications,
}: NotificationDropdownProps) {
  const [activeTab, setActiveTab] = useState<"notif" | "info">("notif");
  const [readingAnnouncement, setReadingAnnouncement] = useState<NotificationItem | null>(null);

  const formattedNotifications = useMemo<FormattedNotificationItem[]>(() => {
    return notifications.map((notification) => {
      let formattedTime = "";
      try {
        formattedTime = formatDistanceToNow(new Date(notification.created_at), {
          addSuffix: true,
          locale: idLocale,
        });
      } catch {
        formattedTime = "";
      }
      return { ...notification, formattedTime };
    });
  }, [notifications]);

  const infoNotifications = useMemo(
    () => formattedNotifications.filter((n) => isInfoNotification(n)),
    [formattedNotifications],
  );
  const regularNotifications = useMemo(
    () => formattedNotifications.filter((n) => !isInfoNotification(n)),
    [formattedNotifications],
  );
  const infoUnreadCount = infoNotifications.filter((n) => !n.is_read).length;
  const regularUnreadCount = regularNotifications.filter((n) => !n.is_read).length;
  const activeNotifications = activeTab === "info" ? infoNotifications : regularNotifications;
  const activeUnreadCount = activeTab === "info" ? infoUnreadCount : regularUnreadCount;

  if (!user) return null;

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          const next = !showNotif;
          startTransition(() => {
            setShowNotif(next);
            if (next && regularUnreadCount === 0 && infoUnreadCount > 0) {
              setActiveTab("info");
            }
          });
          if (next) void refreshNotifications?.();
        }}
        className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 transition hover:bg-white/10"
        aria-label="Buka notifikasi"
      >
        <FaBell className={unreadCount > 0 ? "text-[var(--accent-2)]" : "text-white/70"} size={18} />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border border-[var(--surface-0)] bg-[var(--accent-3)] px-1 text-[9px] font-black tabular-nums text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {showNotif && (
        <div className="fixed left-1/2 top-14 z-50 w-[min(21rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-3 sm:translate-x-0">
          <div className="flex items-center justify-between border-b border-[var(--line-soft)] px-3.5 py-2.5">
            <span className="text-[12.5px] font-bold text-[var(--foreground)]">Notifikasi</span>
            <button
              type="button"
              disabled={activeUnreadCount === 0}
              onClick={() => void markAsRead(activeTab)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-bold text-[var(--accent-2)] transition-colors hover:bg-white/[.05] disabled:cursor-default disabled:opacity-35"
            >
              <FiCheck size={11} />
              Tandai dibaca
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 border-b border-[var(--line-soft)] p-2">
            {[
              { key: "notif" as const, label: "Notif", count: regularUnreadCount },
              { key: "info" as const, label: "Info", count: infoUnreadCount },
            ].map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => startTransition(() => setActiveTab(tab.key))}
                  className={`flex h-8 items-center justify-center gap-1.5 rounded-lg border text-[11.5px] font-bold transition-colors ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {tab.label}
                  {tab.count > 0 && (
                    <span
                      className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-black tabular-nums ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-[color:color-mix(in_srgb,var(--accent)_22%,transparent)] text-[var(--accent-2)]"
                      }`}
                    >
                      {tab.count > 99 ? "99+" : tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[var(--line-soft)]">
            {activeNotifications.length === 0 ? (
              <div className="p-7 text-center text-[12px] text-[var(--muted-soft)]">
                {activeTab === "info" ? "Belum ada pengumuman resmi." : "Belum ada notifikasi."}
              </div>
            ) : (
              activeNotifications.map((notification) => (
                <NotificationItemCard
                  key={notification.id}
                  item={notification}
                  timeText={notification.formattedTime}
                  variant="dropdown"
                  onReadAnnouncement={(item) => {
                    if (!item.is_read) void markAsRead("info", [item.id]);
                    setShowNotif(false);
                    setReadingAnnouncement(item);
                  }}
                  onNavigate={(item) => {
                    if (!item.is_read) void markAsRead("notif", [item.id]);
                    setShowNotif(false);
                  }}
                />
              ))
            )}
          </div>

          <Link
            href={activeTab === "info" ? "/notifications?tab=info" : "/notifications"}
            onClick={() => setShowNotif(false)}
            className="flex items-center justify-center gap-1.5 border-t border-[var(--line-soft)] bg-[var(--surface-0)]/70 py-2.5 text-[11.5px] font-bold text-[var(--accent-2)] transition-colors hover:bg-white/[0.04]"
          >
            <FiExternalLink size={12} />
            Lihat semua notifikasi
          </Link>
        </div>
      )}

      <AnnouncementReaderModal item={readingAnnouncement} onClose={() => setReadingAnnouncement(null)} />
    </div>
  );
}
