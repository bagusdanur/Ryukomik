"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiBell, FiImage, FiX } from "react-icons/fi";
import type { NotificationItem } from "@/types/content";
import AnnouncementReaderModal from "@/components/notifications/AnnouncementReaderModal";

type HomeAnnouncement = {
  id: string;
  title: string;
  message: string;
  link: string | null;
  image_url: string | null;
  published_at: string;
};

const DISMISS_KEY = "rk_dismissed_home_announcements_v1";

function loadDismissed(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissed(ids: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DISMISS_KEY, JSON.stringify([...ids].slice(-30)));
  } catch {
    /* ignore */
  }
}

export default function HomeAnnouncementBanner() {
  const [items, setItems] = useState<HomeAnnouncement[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [reading, setReading] = useState<NotificationItem | null>(null);

  useEffect(() => {
    setDismissed(loadDismissed());
    let active = true;
    fetch("/api/announcements/home")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { items?: HomeAnnouncement[] } | null) => {
        if (active && Array.isArray(json?.items)) {
          setItems(json.items);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const visible = items.filter((item) => !dismissed.has(item.id));
  if (!visible.length && !reading) return null;

  function dismiss(id: string) {
    setDismissed((prev) => {
      const next = new Set(prev);
      next.add(id);
      saveDismissed(next);
      return next;
    });
  }

  function openReader(item: HomeAnnouncement) {
    setReading({
      id: item.id,
      type: "announcement",
      actor_name: "Ryukomik",
      slug: item.link || undefined,
      notification_title: item.title,
      notification_message: item.message,
      notification_image: item.image_url,
      is_read: true,
      created_at: item.published_at,
    });
  }

  return (
    <>
      {visible.length > 0 && (
        <div className="space-y-2 px-3 pb-1 pt-2.5 sm:px-6">
          {visible.map((item) => {
            const hasInternalLink = Boolean(
              item.link && item.link.startsWith("/") && !item.link.startsWith("//"),
            );
            return (
              <article
                key={item.id}
                className="rk-card relative overflow-hidden rounded-xl border border-[color:color-mix(in_srgb,var(--accent)_34%,var(--line-soft))] p-3 sm:p-3.5"
              >
                <div className="flex items-stretch gap-3">
                  {item.image_url && (
                    <button
                      type="button"
                      onClick={() => openReader(item)}
                      aria-label={`Lihat gambar ${item.title}`}
                      className="group relative h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-[var(--line-soft)] bg-black sm:h-32 sm:w-24"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image_url}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
                      />
                    </button>
                  )}

                  <div className="flex min-w-0 flex-1 flex-col justify-between pr-6">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-md border border-[color:color-mix(in_srgb,var(--accent)_42%,transparent)] bg-[color:color-mix(in_srgb,var(--accent)_14%,transparent)] px-1.5 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-[var(--accent-2)]">
                          <FiBell size={9} /> Pengumuman
                        </span>
                        <time className="text-[10px] text-[var(--muted-soft)]">
                          {new Date(item.published_at).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </time>
                      </div>
                      <h2 className="mt-1.5 line-clamp-1 text-[13.5px] font-extrabold text-[var(--foreground)] sm:text-[14.5px]">
                        {item.title}
                      </h2>
                      <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-[11.5px] leading-snug text-[var(--muted)] sm:text-[12px]">
                        {item.message}
                      </p>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openReader(item)}
                        className="rk-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition hover:opacity-90"
                      >
                        {item.image_url ? <FiImage size={12} /> : <FiBell size={11} />}
                        {item.image_url ? "Lihat Kartu Penuh" : "Baca Pengumuman"}
                      </button>
                      {hasInternalLink && item.link && (
                        <Link
                          href={item.link}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--foreground)] transition hover:border-[var(--line-strong)]"
                        >
                          Buka <FiArrowRight size={11} />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Tutup kartu pengumuman"
                  className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-lg border border-transparent text-[var(--muted-soft)] transition hover:border-[var(--line-soft)] hover:bg-[var(--surface-0)] hover:text-[var(--foreground)]"
                >
                  <FiX size={14} />
                </button>
              </article>
            );
          })}
        </div>
      )}

      <AnnouncementReaderModal item={reading} onClose={() => setReading(null)} />
    </>
  );
}
