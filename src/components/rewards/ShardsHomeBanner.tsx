"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiGift, FiShoppingBag } from "react-icons/fi";
import { FaFire } from "react-icons/fa";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { getSession } from "@/lib/auth/getSession";
import ShardIcon from "./ShardIcon";
import { notifyRewardsUpdated } from "./ShardsBadge";
import { announceShardGain } from "./ShardsToastHost";

type HomeShardsSummary = {
  balance: number;
  streakDays: number;
  checkedInToday: boolean;
  checkinShards: number;
  checkinXp: number;
  nextMilestone: { day: number; bonus: number };
  claimableCount: number;
  isVip: boolean;
};

/**
 * Strip sorotan Shards di beranda — flat, ringkas, interaktif.
 * Menampilkan saldo, streak & target bonus streak berikutnya, tombol 1-klik Absen
 * (jika belum absen hari ini), atau pintasan klaim misi / Toko Kosmetik.
 */
export default function ShardsHomeBanner() {
  const { user, loading: authLoading } = useSupabaseUser();
  const [data, setData] = useState<HomeShardsSummary | null>(null);
  const [busy, setBusy] = useState(false);

  const loadSummary = useCallback(async () => {
    if (!user?.id) {
      setData(null);
      return;
    }
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token) return;
      const res = await fetch("/api/rewards/summary?lite=1", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        profile?: { is_vip?: boolean };
        wallet?: {
          balance?: number;
          streak_days?: number;
          checked_in_today?: boolean;
          checkin_reward_shards?: number;
          checkin_reward_xp?: number;
          next_milestone?: { day: number; bonus: number };
        };
        claimableCount?: number;
        quests?: Array<{ claimable?: boolean }>;
        achievements?: Array<{ claimable?: boolean }>;
      };
      const claimable =
        typeof json.claimableCount === "number"
          ? json.claimableCount
          : (json.quests?.filter((q) => q.claimable).length ?? 0) +
            (json.achievements?.filter((a) => a.claimable).length ?? 0);

      setData({
        balance: Number(json.wallet?.balance ?? 0),
        streakDays: Number(json.wallet?.streak_days ?? 0),
        checkedInToday: Boolean(json.wallet?.checked_in_today),
        checkinShards: Number(json.wallet?.checkin_reward_shards ?? 5),
        checkinXp: Number(json.wallet?.checkin_reward_xp ?? 10),
        nextMilestone: json.wallet?.next_milestone ?? { day: 7, bonus: 50 },
        claimableCount: claimable,
        isVip: Boolean(json.profile?.is_vip),
      });
    } catch {
      /* non-fatal */
    }
  }, [user?.id]);

  useEffect(() => {
    void loadSummary();
    const onUpdated = () => void loadSummary();
    window.addEventListener("rk-rewards-updated", onUpdated);
    return () => window.removeEventListener("rk-rewards-updated", onUpdated);
  }, [loadSummary]);

  async function handleQuickCheckin() {
    if (busy || !data || data.checkedInToday) return;
    setBusy(true);
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token) return;
      const res = await fetch("/api/rewards/checkin", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json().catch(() => null)) as {
        already_checked_in?: boolean;
        balance?: number;
        shards_awarded?: number;
        xp_awarded?: number;
        streak_bonus?: number;
        streak_days?: number;
      } | null;
      if (!res.ok || !json) return;

      if (!json.already_checked_in) {
        const shardsAwarded = Number(json.shards_awarded ?? data.checkinShards);
        const xpAwarded = Number(json.xp_awarded ?? data.checkinXp);
        announceShardGain({
          shards: shardsAwarded,
          xp: xpAwarded,
          title: json.streak_bonus ? `Bonus streak +${json.streak_bonus}` : "Absen harian",
        });
      }

      if (typeof json.balance === "number") {
        notifyRewardsUpdated(json.balance, data.claimableCount > 0);
      }
      await loadSummary();
    } finally {
      setBusy(false);
    }
  }

  // Tamu (belum login) — ajakan ringkas & jelas mengenal sistem Shards
  if (!authLoading && !user) {
    return (
      <div className="px-3 pt-2.5 sm:px-6">
        <div className="rk-card flex flex-wrap items-center justify-between gap-3 rounded-xl border-l-[3px] border-l-amber-400 px-3.5 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-amber-400">
              <ShardIcon size={17} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-black text-[var(--foreground)]">
                Kumpulkan Shards Harian
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">
                Absen, baca komik &amp; komentar — tukar frame, warna nama, gelembung &amp; gelar.
              </p>
            </div>
          </div>
          <Link
            href="/komunitas?tab=shards"
            className="rk-btn-primary inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-3 text-[11.5px] font-bold"
          >
            <span>Lihat Shards</span>
            <FiArrowRight size={12} />
          </Link>
        </div>
      </div>
    );
  }

  // Skeleton ringan selama memuat data login agar layout tidak lompat
  if (!data) {
    return (
      <div className="px-3 pt-2.5 sm:px-6">
        <div className="rk-card h-[66px] rounded-xl border-l-[3px] border-l-amber-400/50 px-3.5 py-3" />
      </div>
    );
  }

  const daysLeftToBonus = Math.max(1, data.nextMilestone.day - data.streakDays);

  return (
    <div className="px-3 pt-2.5 sm:px-6">
      <div className="rk-card rounded-xl border-l-[3px] border-l-amber-400 px-3.5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Kiri: Saldo Shards + status Streak / Bonus Streak */}
          <Link href="/komunitas?tab=shards" className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-amber-400">
              <ShardIcon size={17} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[14px] font-black leading-none tabular-nums text-[var(--foreground)]">
                  {data.balance.toLocaleString("id-ID")}
                </span>
                <span className="text-[11px] font-bold text-amber-400">Shards</span>
                {data.isVip && (
                  <span className="rounded bg-amber-400 px-1 py-px text-[9px] font-black uppercase text-black">
                    VIP ×2
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--muted-soft)] tabular-nums">
                  <FaFire size={10} className="text-orange-400" />
                  {data.streakDays}h
                </span>
              </div>

              <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-[var(--muted)]">
                {!data.checkedInToday ? (
                  <>
                    <FiGift size={11} className="shrink-0 text-amber-400" />
                    <span className="truncate">
                      Belum absen hari ini · {daysLeftToBonus} hari lagi bonus +{data.nextMilestone.bonus} Shards
                    </span>
                  </>
                ) : data.claimableCount > 0 ? (
                  <>
                    <FiGift size={11} className="shrink-0 text-amber-400" />
                    <span className="truncate font-semibold text-[var(--foreground)]">
                      {data.claimableCount} misi siap diklaim sekarang
                    </span>
                  </>
                ) : (
                  <span className="truncate">
                    Bonus streak hari ke-{data.nextMilestone.day}: +{data.nextMilestone.bonus} Shards · Tukar kosmetik di Toko
                  </span>
                )}
              </p>
            </div>
          </Link>

          {/* Kanan: Aksi utama sesuai status user */}
          <div className="flex shrink-0 items-center gap-1.5">
            {!data.checkedInToday ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleQuickCheckin()}
                className="rk-btn-primary inline-flex min-h-[34px] items-center gap-1 rounded-lg px-3 text-[11.5px] font-bold disabled:opacity-50"
              >
                {busy ? (
                  "…"
                ) : (
                  <>
                    <span>Absen +{data.checkinShards}</span>
                    <ShardIcon size={11} />
                  </>
                )}
              </button>
            ) : data.claimableCount > 0 ? (
              <Link
                href="/komunitas?tab=shards"
                className="rk-btn-primary inline-flex min-h-[34px] items-center gap-1 rounded-lg px-3 text-[11.5px] font-bold"
              >
                <span>Klaim ({data.claimableCount})</span>
                <FiArrowRight size={12} />
              </Link>
            ) : (
              <Link
                href="/komunitas?tab=shards&view=toko"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 text-[11.5px] font-bold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)]"
              >
                <FiShoppingBag size={12} className="text-amber-400" />
                <span>Toko</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
