"use client";

import { useEffect } from "react";
import Link from "next/link";
import { FiArrowRight, FiBell, FiX } from "react-icons/fi";
import type { NotificationItem } from "@/types/content";

/**
 * Modal baca penuh untuk Pengumuman / Info Admin agar pesan panjang tidak terpotong.
 */
export default function AnnouncementReaderModal({
  item,
  onClose,
}: {
  item: NotificationItem | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onClose]);

  if (!item) return null;

  const hasInternalLink = Boolean(item.slug && item.slug.startsWith("/") && !item.slug.startsWith("//"));
  const title = item.notification_title?.trim() || "Pengumuman Ryukomik";
  const body = item.notification_message?.trim() || "Tidak ada detail tambahan.";

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 p-3 backdrop-blur-[2px] sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line-soft)] px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-md border border-[color:color-mix(in_srgb,var(--accent)_45%,transparent)] bg-[color:color-mix(in_srgb,var(--accent)_14%,transparent)] px-1.5 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-[var(--accent-2)]">
                <FiBell size={9} /> Info Resmi
              </span>
              <time className="text-[10.5px] text-[var(--muted-soft)]">
                {new Date(item.created_at).toLocaleString("id-ID", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
            </div>
            <h3 className="mt-1.5 text-[15px] font-bold leading-snug text-[var(--foreground)]">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengumuman"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[var(--line-soft)] text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
          >
            <FiX size={15} />
          </button>
        </div>

        <div className="max-h-[68vh] overflow-y-auto px-4 py-4 space-y-3.5">
          {item.notification_image && (
            <div className="overflow-hidden rounded-xl border border-[var(--line-soft)] bg-black/70">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.notification_image}
                alt={title}
                loading="lazy"
                className="mx-auto max-h-[58vh] w-auto max-w-full object-contain"
              />
            </div>
          )}
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--foreground)]/90">
            {body}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--line-soft)] bg-[var(--surface-0)]/60 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] rounded-xl border border-[var(--line-soft)] px-3.5 text-[12px] font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
          >
            Tutup
          </button>
          {hasInternalLink && item.slug && (
            <Link
              href={item.slug}
              onClick={onClose}
              className="rk-btn-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-4 text-[12px] font-bold hover:opacity-90"
            >
              Buka halaman <FiArrowRight size={12} />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
