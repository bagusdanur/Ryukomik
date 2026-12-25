"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiBell, FiCheck, FiGift, FiImage, FiLoader, FiX } from "react-icons/fi";
import type { NotificationItem } from "@/types/content";
import { getSession } from "@/lib/auth/getSession";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import ShardIcon from "@/components/rewards/ShardIcon";
import { notifyRewardsUpdated } from "@/components/rewards/ShardsBadge";
import { announceShardGain } from "@/components/rewards/ShardsToastHost";
import AnnouncementReaderModal from "@/components/notifications/AnnouncementReaderModal";

type HomeAnnouncement = {
  id: string;
  title: string;
  message: string;
  link: string | null;
  image_url: string | null;
  reward_shards: number;
  reward_claimed: boolean;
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
  const { user } = useSupabaseUser();
  const [items, setItems] = useState<HomeAnnouncement[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set());
  const [reading, setReading] = useState<NotificationItem | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<{ id: string; text: string } | null>(null);

  useEffect(() => {
    setDismissed(loadDismissed());
    let active = true;
    (async () => {
      const headers: Record<string, string> = {};
      if (user?.id) {
        const { data } = await getSession().catch(() => ({ data: { session: null } }));
        if (data.session?.access_token) {
          headers.Authorization = `Bearer ${data.session.access_token}`;
        }
      }
      const res = await fetch("/api/announcements/home", { headers }).catch(() => null);
      if (!res || !res.ok) return;
      const json = (await res.json().catch(() => null)) as { items?: HomeAnnouncement[] } | null;
      if (active && Array.isArray(json?.items)) {
        setItems(json.items);
      }
    })();
    return () => {
      active = false;
    };
  }, [user?.id]);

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

  function markClaimedLocal(id: string) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, reward_claimed: true } : it)));
    setReading((prev) => (prev && prev.id === id ? { ...prev, reward_claimed: true } : prev));
  }

  async function quickClaim(item: HomeAnnouncement) {
    if (claimingId || item.reward_claimed || item.reward_shards <= 0) return;
    if (!user?.id) {
      window.location.href = `/api/auth/google/start?next=${encodeURIComponent("/")}`;
      return;
    }
    setClaimingId(item.id);
    setClaimError(null);
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Sesi login tidak ditemukan.");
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
        markClaimedLocal(item.id);
        return;
      }
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Gagal mengklaim hadiah Shards.");
      }
      markClaimedLocal(item.id);
      if (typeof json.balance === "number") notifyRewardsUpdated(json.balance);
      announceShardGain({
        shards: json.awarded || item.reward_shards,
        kicker: "HADIAH NATAL & SPESIAL",
        title: item.title,
      });
    } catch (err) {
      setClaimError({
        id: item.id,
        text: err instanceof Error ? err.message : "Gagal mengklaim hadiah.",
      });
    } finally {
      setClaimingId(null);
    }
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
      reward_shards: item.reward_shards,
      reward_claimed: item.reward_claimed,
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
            const hasGift = Number(item.reward_shards || 0) > 0;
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
                        {hasGift && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-black text-amber-300">
                            <ShardIcon size={10} className="text-amber-400" />
                            +{item.reward_shards.toLocaleString("id-ID")} Shards
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1.5 line-clamp-1 text-[13.5px] font-extrabold text-[var(--foreground)] sm:text-[14.5px]">
                        {item.title}
                      </h2>
                      <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-[11.5px] leading-snug text-[var(--muted)] sm:text-[12px]">
                        {item.message}
                      </p>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {hasGift &&
                        (item.reward_claimed ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300">
                            <FiCheck size={12} /> Hadiah Diklaim
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={claimingId === item.id}
                            onClick={() => void quickClaim(item)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-black text-zinc-950 transition hover:bg-amber-300 disabled:opacity-60"
                          >
                            {claimingId === item.id ? (
                              <FiLoader size={12} className="animate-spin" />
                            ) : (
                              <FiGift size={12} />
                            )}
                            {user?.id
                              ? `Klaim +${item.reward_shards} Shards`
                              : `Login & Klaim +${item.reward_shards}`}
                          </button>
                        ))}

                      <button
                        type="button"
                        onClick={() => openReader(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--foreground)] transition hover:border-[var(--line-strong)]"
                      >
                        {item.image_url ? <FiImage size={12} /> : <FiBell size={11} />}
                        {item.image_url ? "Lihat Kartu" : "Baca"}
                      </button>

                      {hasInternalLink && item.link && !hasGift && (
                        <Link
                          href={item.link}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--foreground)] transition hover:border-[var(--line-strong)]"
                        >
                          Buka <FiArrowRight size={11} />
                        </Link>
                      )}
                    </div>

                    {claimError?.id === item.id && (
                      <p className="mt-1.5 text-[11px] text-rose-300">{claimError.text}</p>
                    )}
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

      <AnnouncementReaderModal
        item={reading}
        onClose={() => setReading(null)}
        onClaimed={markClaimedLocal}
      />
    </>
  );
}
