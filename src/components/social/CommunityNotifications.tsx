"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiBell, FiCheck, FiExternalLink, FiLoader, FiX } from "react-icons/fi";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { useSharedNotifications } from "@/hooks/useSharedNotifications";
import { getNotificationLink } from "@/utils/notificationLink";
import { describeNotification, isInfoNotification } from "@/utils/notificationPresentation";
import type { NotificationItem } from "@/types/content";
import AnnouncementReaderModal from "@/components/notifications/AnnouncementReaderModal";

export default function CommunityNotifications() {
  const { user } = useSupabaseUser();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"notif" | "info">("notif");
  const [readingAnnouncement, setReadingAnnouncement] = useState<NotificationItem | null>(null);
  const { items, unread, loading, markRead } = useSharedNotifications(user?.id);

  const infoItems = useMemo(() => items.filter((i) => isInfoNotification(i)), [items]);
  const regularItems = useMemo(() => items.filter((i) => !isInfoNotification(i)), [items]);
  const infoUnread = useMemo(() => infoItems.filter((i) => !i.is_read).length, [infoItems]);
  const regularUnread = useMemo(() => regularItems.filter((i) => !i.is_read).length, [regularItems]);
  const activeItems = tab === "info" ? infoItems : regularItems;
  const activeUnreadIds = useMemo(
    () => activeItems.filter((i) => !i.is_read).map((i) => i.id),
    [activeItems],
  );

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && regularUnread === 0 && infoUnread > 0) {
      setTab("info");
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label="Buka notifikasi"
        aria-expanded={open}
        className="relative grid h-10 w-10 place-items-center rounded-full border border-white/10 text-white/60 transition hover:border-white/20 hover:bg-white/5 hover:text-white"
      >
        {open ? <FiX /> : <FiBell />}
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-[var(--accent-3)] px-1 text-[9px] font-black tabular-nums text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <section className="fixed inset-x-3 top-16 z-50 mx-auto max-h-[min(74vh,34rem)] max-w-md overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
            <header className="flex items-center justify-between border-b border-[var(--line-soft)] px-4 py-2.5">
              <div>
                <h2 className="text-[13px] font-bold text-[var(--foreground)]">Notifikasi</h2>
                <p className="text-[10px] text-[var(--muted-soft)]">
                  {unread ? `${unread} belum dibaca` : "Semua sudah dibaca"}
                </p>
              </div>
              <button
                type="button"
                disabled={!activeUnreadIds.length}
                onClick={() => void markRead(activeUnreadIds)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-[var(--accent-2)] transition-colors hover:bg-white/[.05] disabled:opacity-35"
              >
                <FiCheck size={12} /> Tandai dibaca
              </button>
            </header>

            <div className="grid grid-cols-2 gap-1.5 border-b border-[var(--line-soft)] p-2">
              {[
                { key: "notif" as const, label: "Notif", count: regularUnread },
                { key: "info" as const, label: "Info", count: infoUnread },
              ].map((t) => {
                const active = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={`flex h-8 items-center justify-center gap-1.5 rounded-lg border text-[11.5px] font-bold transition-colors ${
                      active
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    {t.label}
                    {t.count > 0 && (
                      <span
                        className={`inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-black tabular-nums ${
                          active ? "bg-white/20 text-white" : "bg-[var(--accent)]/20 text-[var(--accent-2)]"
                        }`}
                      >
                        {t.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="max-h-[calc(min(74vh,34rem)-8rem)] overflow-y-auto divide-y divide-[var(--line-soft)]">
              {loading && (
                <div className="grid place-items-center py-10 text-[var(--muted-soft)]">
                  <FiLoader className="animate-spin" />
                </div>
              )}
              {!loading &&
                activeItems.map((item) => {
                  const desc = describeNotification(item);
                  if (desc.isAnnouncement) {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (!item.is_read) void markRead([item.id]);
                          setOpen(false);
                          setReadingAnnouncement(item);
                        }}
                        className={`block w-full px-4 py-3 text-left transition-colors hover:bg-white/[0.04] ${
                          item.is_read ? "opacity-70" : "bg-[color:color-mix(in_srgb,var(--accent)_8%,transparent)]"
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="rounded border border-[color:color-mix(in_srgb,var(--accent)_35%,transparent)] px-1 py-0.5 text-[8.5px] font-black uppercase tracking-wider text-[var(--accent-2)]">
                            {desc.badge}
                          </span>
                          {!item.is_read && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />}
                          <time className="ml-auto text-[10px] text-[var(--muted-soft)]">
                            {new Date(item.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}
                          </time>
                        </div>
                        <p className="mt-1 text-[12.5px] font-bold text-[var(--foreground)]">{desc.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[var(--muted)]">{desc.body}</p>
                        <span className="mt-1.5 inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--accent-2)]">
                          Baca selengkapnya <FiArrowRight size={10} />
                        </span>
                      </button>
                    );
                  }

                  return (
                    <Link
                      key={item.id}
                      href={getNotificationLink(item)}
                      onClick={() => {
                        if (!item.is_read) void markRead([item.id]);
                        setOpen(false);
                      }}
                      className={`block px-4 py-3 transition-colors hover:bg-white/[0.04] ${
                        item.is_read ? "opacity-70" : "bg-[color:color-mix(in_srgb,var(--accent)_6%,transparent)]"
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[9px] font-black uppercase tracking-wider ${
                            desc.tone === "amber" ? "text-amber-400" : "text-[var(--muted-soft)]"
                          }`}
                        >
                          {desc.badge}
                        </span>
                        {!item.is_read && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />}
                        <time className="ml-auto text-[10px] text-[var(--muted-soft)]">
                          {new Date(item.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}
                        </time>
                      </div>
                      <p className="mt-0.5 text-[12.5px] font-bold text-[var(--foreground)]">{desc.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[var(--muted)]">{desc.body}</p>
                    </Link>
                  );
                })}
              {!loading && !activeItems.length && (
                <p className="px-4 py-10 text-center text-[12.5px] text-[var(--muted-soft)]">
                  {tab === "info" ? "Belum ada pengumuman resmi." : "Belum ada notifikasi."}
                </p>
              )}
            </div>

            <Link
              href={tab === "info" ? "/notifications?tab=info" : "/notifications"}
              onClick={() => setOpen(false)}
              className="flex items-center justify-center gap-1.5 border-t border-[var(--line-soft)] bg-[var(--surface-0)]/70 px-4 py-2.5 text-[12px] font-bold text-[var(--accent-2)]"
            >
              <FiExternalLink size={12} /> Lihat semua notifikasi
            </Link>
          </section>
        </>
      )}

      <AnnouncementReaderModal
        item={readingAnnouncement}
        onClose={() => setReadingAnnouncement(null)}
      />
    </div>
  );
}
