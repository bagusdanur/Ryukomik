"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FiCheck, FiRefreshCw, FiSettings } from "react-icons/fi";
import { socialFetch } from "@/lib/social/client";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { useSharedNotifications } from "@/hooks/useSharedNotifications";
import { isInfoNotification } from "@/utils/notificationPresentation";
import type { NotificationItem } from "@/types/content";
import AnnouncementReaderModal from "@/components/notifications/AnnouncementReaderModal";
import NotificationItemCard from "@/components/notifications/NotificationItemCard";

type FilterTab = "all" | "notif" | "info" | "unread";

export default function NotificationsClient() {
  const { user } = useSupabaseUser();
  const { items: sharedItems, unread, loading, nextCursor, markRead } = useSharedNotifications(user?.id);
  const [olderItems, setOlderItems] = useState<NotificationItem[]>([]);
  const [infoItems, setInfoItems] = useState<NotificationItem[]>([]);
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

  // Pastikan seluruh pengumuman aktif selalu termuat penuh di halaman notifikasi.
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    socialFetch<{ items: NotificationItem[] }>("/api/social/notifications?tab=info")
      .then((res) => {
        if (active) setInfoItems(res.items || []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user?.id]);

  const items = useMemo(() => {
    const byId = new Map<string, NotificationItem>();
    for (const item of infoItems) byId.set(item.id, item);
    for (const item of olderItems) byId.set(item.id, item);
    // sharedItems menang supaya status is_read terbaru selalu sinkron
    for (const item of sharedItems) byId.set(item.id, item);
    return [...byId.values()].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }, [infoItems, olderItems, sharedItems]);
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
    setInfoItems((prev) => prev.map((entry) => (entry.id === id ? { ...entry, is_read: true } : entry)));
    setOlderItems((prev) => prev.map((entry) => (entry.id === id ? { ...entry, is_read: true } : entry)));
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
            onClick={() => {
              setInfoItems((prev) => prev.map((entry) => ({ ...entry, is_read: true })));
              setOlderItems((prev) => prev.map((entry) => ({ ...entry, is_read: true })));
              void markRead();
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 text-[12px] font-bold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)] disabled:opacity-40"
          >
            <FiCheck size={13} /> Tandai semua
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {visibleItems.map((item) => (
          <NotificationItemCard
            key={item.id}
            item={item}
            timeText={new Date(item.created_at).toLocaleString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
            variant="page"
            onReadAnnouncement={(entry) => {
              void markOne(entry.id);
              setReadingAnnouncement(entry);
            }}
            onNavigate={(entry) => void markOne(entry.id)}
          />
        ))}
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
      {activeCursor && filter !== "info" && (
        <button
          type="button"
          onClick={() => void loadMore()}
          disabled={loadingMore}
          className="w-full rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] py-3 text-[12.5px] font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)] disabled:opacity-50"
        >
          {loadingMore ? "Memuat…" : "Muat lainnya"}
        </button>
      )}

      <AnnouncementReaderModal item={readingAnnouncement} onClose={() => setReadingAnnouncement(null)} />
    </div>
  );
}
