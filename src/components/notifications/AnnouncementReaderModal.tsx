"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiBell, FiCheck, FiGift, FiLoader, FiX } from "react-icons/fi";
import type { NotificationItem } from "@/types/content";
import { getSession } from "@/lib/auth/getSession";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import ShardIcon from "@/components/rewards/ShardIcon";
import { notifyRewardsUpdated } from "@/components/rewards/ShardsBadge";
import { announceShardGain } from "@/components/rewards/ShardsToastHost";

/**
 * Modal baca penuh untuk Pengumuman / Info Admin agar pesan panjang & gambar tidak terpotong,
 * lengkap dengan tombol 1-klik Klaim Hadiah Shards bila tersedia.
 */
export default function AnnouncementReaderModal({
  item,
  onClose,
  onClaimed,
}: {
  item: NotificationItem | null;
  onClose: () => void;
  onClaimed?: (id: string) => void;
}) {
  const { user } = useSupabaseUser();
  const [claimed, setClaimed] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  useEffect(() => {
    setClaimed(Boolean(item?.reward_claimed));
    setClaiming(false);
    setClaimError(null);
  }, [item?.id, item?.reward_claimed]);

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
  const rewardShards = Number(item.reward_shards || 0);

  async function handleClaim() {
    if (!item || claiming || claimed || rewardShards <= 0) return;
    if (!user?.id) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `/api/auth/google/start?next=${next}`;
      return;
    }
    setClaiming(true);
    setClaimError(null);
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Sesi login tidak ditemukan. Silakan masuk ulang.");
      const res = await fetch("/api/announcements/claim", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ announcementId: item.id }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        alreadyClaimed?: boolean;
        awarded?: number;
        balance?: number;
        error?: string;
      };
      if (json.alreadyClaimed) {
        setClaimed(true);
        onClaimed?.(item.id);
        return;
      }
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Gagal mengklaim hadiah Shards.");
      }
      setClaimed(true);
      onClaimed?.(item.id);
      if (typeof json.balance === "number") notifyRewardsUpdated(json.balance);
      announceShardGain({
        shards: json.awarded || rewardShards,
        kicker: "HADIAH SPESIAL",
        title,
      });
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : "Gagal mengklaim hadiah.");
    } finally {
      setClaiming(false);
    }
  }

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

        <div className="max-h-[68vh] space-y-3.5 overflow-y-auto px-4 py-4">
          {item.notification_image && (
            <div className="overflow-hidden rounded-xl border border-[var(--line-soft)] bg-black/70">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.notification_image}
                alt={title}
                loading="lazy"
                className="mx-auto max-h-[54vh] w-auto max-w-full object-contain"
              />
            </div>
          )}

          {rewardShards > 0 && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/[0.08] p-3">
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
                    <FiGift size={12} /> Hadiah Spesial
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-sm font-black text-[var(--foreground)]">
                    <ShardIcon size={14} className="text-amber-400" />
                    +{rewardShards.toLocaleString("id-ID")} Shards Gratis
                  </p>
                </div>
                {claimed ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300">
                    <FiCheck size={13} /> Diklaim
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => void handleClaim()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-black text-zinc-950 transition hover:bg-amber-300 disabled:opacity-60"
                  >
                    {claiming ? <FiLoader size={13} className="animate-spin" /> : <FiGift size={13} />}
                    {user?.id ? "Klaim Shards" : "Login & Klaim"}
                  </button>
                )}
              </div>
              {claimError && <p className="mt-1.5 text-[11px] text-rose-300">{claimError}</p>}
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
