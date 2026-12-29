"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FiArrowRight,
  FiAward,
  FiCheck,
  FiGift,
  FiHelpCircle,
  FiLogIn,
  FiRefreshCw,
  FiShoppingBag,
} from "react-icons/fi";
import { FaFire } from "react-icons/fa";
import { getSession } from "@/lib/auth/getSession";
import { QUEST_DEFS } from "@/lib/rewards/quests";
import ShardIcon from "./ShardIcon";
import { notifyRewardsUpdated, type RewardsUpdatedDetail } from "./ShardsBadge";
import { announceShardGain } from "./ShardsToastHost";
import { fetchRewardsSummary } from "@/utils/rewardsSummaryClient";

type QuestTab = "daily" | "weekly" | "once";

type QuestItem = {
  slug: string;
  period: "daily" | "weekly" | "once";
  title: string;
  description: string;
  metric?: string;
  target: number;
  shards: number;
  vipDouble: boolean;
  periodKey: string;
  progress: number;
  claimed: boolean;
  claimable: boolean;
  effectiveShards: number;
};

type QuestSummary = {
  today: string;
  profile: {
    username: string;
    level: number;
    is_vip: boolean;
  };
  wallet: {
    balance: number;
    earned_today: number;
    streak_days: number;
    best_streak_days: number;
    checked_in_today: boolean;
    checkin_reward_shards: number;
    checkin_reward_xp: number;
    next_milestone: { day: number; bonus: number };
  };
  quests: QuestItem[];
  achievements: QuestItem[];
};

const TAB_META: Array<{ id: QuestTab; label: string }> = [
  { id: "daily", label: "Harian" },
  { id: "weekly", label: "Mingguan" },
  { id: "once", label: "Pencapaian" },
];

function quickActionForQuest(slug: string): { label: string; href: string } | null {
  if (slug.includes("read")) return { label: "Baca", href: "/terbaru" };
  if (slug.includes("comment") || slug.includes("like") || slug.includes("post")) {
    return { label: "Komunitas", href: "/komunitas" };
  }
  return null;
}

function sortQuests(items: QuestItem[]): QuestItem[] {
  return [...items].sort((a, b) => {
    const rank = (q: QuestItem) => (q.claimable ? 0 : !q.claimed ? 1 : 2);
    const diff = rank(a) - rank(b);
    if (diff !== 0) return diff;
    const pctA = a.target > 0 ? a.progress / a.target : 0;
    const pctB = b.target > 0 ? b.progress / b.target : 0;
    return pctB - pctA;
  });
}

export default function QuestWindowPanel({
  onActionCountChange,
  onClose,
}: {
  onActionCountChange?: (count: number) => void;
  onClose?: () => void;
}) {
  const [tab, setTab] = useState<QuestTab>("daily");
  const [loading, setLoading] = useState(true);
  const [needLogin, setNeedLogin] = useState(false);
  const [summary, setSummary] = useState<QuestSummary | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  const showNotice = useCallback((text: string, isError = false) => {
    setNotice({ text, isError });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const computeActionCount = useCallback((data: QuestSummary | null): number => {
    if (!data) return 0;
    const checkinNeeded = data.wallet.checked_in_today ? 0 : 1;
    const claimableQuests = data.quests.filter((q) => q.claimable).length;
    const claimableAch = data.achievements.filter((a) => a.claimable).length;
    return checkinNeeded + claimableQuests + claimableAch;
  }, []);

  const loadSummary = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const { data } = await getSession();
        const token = data.session?.access_token;
        const userId = data.session?.user?.id;
        if (!token || !userId) {
          setNeedLogin(true);
          setSummary(null);
          onActionCountChange?.(0);
          return;
        }
        const { data: fetched, unauthorized } = await fetchRewardsSummary(userId, {
          lite: false,
          force: silent,
          token,
        });
        if (unauthorized) {
          setNeedLogin(true);
          setSummary(null);
          onActionCountChange?.(0);
          return;
        }
        if (!fetched) return;
        const json = fetched as unknown as QuestSummary;
        setNeedLogin(false);
        setSummary(json);
        const count = computeActionCount(json);
        onActionCountChange?.(count);
        notifyRewardsUpdated(json.wallet.balance, count > 0, { silentSync: true });
      } catch {
        /* non-fatal */
      } finally {
        setLoading(false);
      }
    },
    [computeActionCount, onActionCountChange],
  );

  useEffect(() => {
    void loadSummary(false);
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<RewardsUpdatedDetail>).detail;
      if (detail?.mutated === false) return;
      void loadSummary(true);
    };
    window.addEventListener("rk-rewards-updated", onUpdated);
    return () => window.removeEventListener("rk-rewards-updated", onUpdated);
  }, [loadSummary]);

  const dailyQuests = useMemo(
    () => sortQuests((summary?.quests || []).filter((q) => q.period === "daily")),
    [summary],
  );
  const weeklyQuests = useMemo(
    () => sortQuests((summary?.quests || []).filter((q) => q.period === "weekly")),
    [summary],
  );
  const achQuests = useMemo(() => sortQuests(summary?.achievements || []), [summary]);

  const tabBuckets: Record<QuestTab, QuestItem[]> = useMemo(
    () => ({
      daily: dailyQuests,
      weekly: weeklyQuests,
      once: achQuests,
    }),
    [dailyQuests, weeklyQuests, achQuests],
  );

  const allClaimable = useMemo(
    () => [...dailyQuests, ...weeklyQuests, ...achQuests].filter((q) => q.claimable),
    [dailyQuests, weeklyQuests, achQuests],
  );

  const totalClaimableShards = useMemo(
    () => allClaimable.reduce((acc, q) => acc + q.effectiveShards, 0),
    [allClaimable],
  );

  const handleLogin = () => {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/api/auth/google/start?next=${next}`;
  };

  const handleCheckin = async () => {
    if (busyKey || !summary || summary.wallet.checked_in_today) return;
    setBusyKey("checkin");
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) {
        setNeedLogin(true);
        return;
      }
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
        message?: string;
      } | null;
      if (!res.ok || !json) {
        showNotice("Gagal melakukan absen harian.", true);
        return;
      }
      if (!json.already_checked_in) {
        const shards = Number(json.shards_awarded ?? summary.wallet.checkin_reward_shards);
        const xp = Number(json.xp_awarded ?? summary.wallet.checkin_reward_xp);
        announceShardGain({
          shards,
          xp,
          kicker: "ABSEN HARIAN",
          title: json.streak_bonus ? `Bonus streak +${json.streak_bonus}` : "Absen harian tercatat",
        });
        showNotice(`+${shards} Shards & +${xp} XP diterima!`);
      } else {
        showNotice("Kamu sudah absen hari ini.");
      }
      await loadSummary(true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimOne = async (quest: QuestItem) => {
    if (busyKey || !quest.claimable) return;
    setBusyKey(`claim:${quest.slug}`);
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) {
        setNeedLogin(true);
        return;
      }
      const res = await fetch("/api/rewards/quest/claim", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ slug: quest.slug }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        awarded?: number;
        balance?: number;
        message?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        showNotice(json?.message || "Gagal mengklaim misi.", true);
        return;
      }
      const awarded = Number(json.awarded ?? quest.effectiveShards);
      announceShardGain({
        shards: awarded,
        kicker: quest.period === "once" ? "PENCAPAIAN" : "MISI SELESAI",
        title: quest.title,
      });
      showNotice(`+${awarded} Shards dari "${quest.title}"`);
      await loadSummary(true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimAll = async () => {
    if (busyKey || allClaimable.length === 0) return;
    setBusyKey("claim-all");
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) {
        setNeedLogin(true);
        return;
      }
      let totalAwarded = 0;
      let claimedCount = 0;
      for (const quest of allClaimable) {
        const res = await fetch("/api/rewards/quest/claim", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ slug: quest.slug }),
        });
        const json = (await res.json().catch(() => null)) as { ok?: boolean; awarded?: number } | null;
        if (res.ok && json?.ok) {
          totalAwarded += Number(json.awarded ?? quest.effectiveShards);
          claimedCount += 1;
        }
      }
      if (claimedCount > 0) {
        announceShardGain({
          shards: totalAwarded,
          kicker: `${claimedCount} MISI DIKLAIM`,
          title: `Total +${totalAwarded} Shards masuk ke saldo`,
        });
        showNotice(`${claimedCount} misi diklaim (+${totalAwarded} Shards)!`);
      } else {
        showNotice("Tidak ada misi yang bisa diklaim.", true);
      }
      await loadSummary(true);
    } finally {
      setBusyKey(null);
    }
  };

  const guestPreviewItems = useMemo(
    () => QUEST_DEFS.filter((q) => q.period === tab),
    [tab],
  );

  const activeItems = tabBuckets[tab];

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--background)] text-[var(--foreground)]">
      {/* Wallet & Absen Harian Strip */}
      <div className="shrink-0 border-b border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2.5">
        {needLogin ? (
          <div className="flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--foreground)]">
                <ShardIcon size={14} className="text-amber-500" />
                <span>Misi &amp; Shards Ryukomik</span>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-[var(--muted)]">
                Baca chapter &amp; aktif di komunitas untuk kumpulkan Shards, kosmetik profil, dan VIP Trial.
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogin}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-2 text-xs font-bold transition active:scale-95"
              style={{
                background: "var(--accent)",
                color: "var(--accent-fg, #ffffff)",
              }}
            >
              <FiLogIn size={13} />
              <span>Masuk</span>
            </button>
          </div>
        ) : loading && !summary ? (
          <div className="flex items-center justify-between gap-2 py-1">
            <div className="h-9 w-36 animate-pulse rounded-md bg-[var(--surface-2)]" />
            <div className="h-9 w-24 animate-pulse rounded-md bg-[var(--surface-2)]" />
          </div>
        ) : summary ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] text-amber-500">
                  <ShardIcon size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-base font-black leading-none tabular-nums text-[var(--foreground)]">
                      {summary.wallet.balance.toLocaleString("id-ID")}
                    </span>
                    <span className="text-[11px] font-bold text-[var(--muted)]">Shards</span>
                    {summary.profile.is_vip && (
                      <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-[1px] text-[10px] font-black text-amber-500">
                        2× VIP
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <FaFire className="text-amber-500" size={10} />
                      <span>Streak {summary.wallet.streak_days} hr</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Target hr {summary.wallet.next_milestone.day} (+{summary.wallet.next_milestone.bonus})
                    </span>
                  </div>
                </div>
              </div>

              {summary.wallet.checked_in_today ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-500">
                  <FiCheck size={12} />
                  <span>Absen</span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={handleCheckin}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition active:scale-95 disabled:opacity-60"
                  style={{
                    background: "var(--accent)",
                    color: "var(--accent-fg, #ffffff)",
                  }}
                >
                  <FiGift size={12} />
                  <span>
                    {busyKey === "checkin"
                      ? "..."
                      : `Absen +${summary.wallet.checkin_reward_shards}`}
                  </span>
                </button>
              )}
            </div>

            {/* Banner Klaim Semua jika ada >= 2 quest siap klaim */}
            {allClaimable.length >= 2 && (
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={handleClaimAll}
                className="flex w-full items-center justify-between rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-bold text-amber-500 transition hover:bg-amber-500/15 active:scale-[0.99] disabled:opacity-60"
              >
                <span className="inline-flex items-center gap-1.5">
                  <FiAward size={13} />
                  <span>{allClaimable.length} misi selesai siap diklaim</span>
                </span>
                <span className="inline-flex items-center gap-1 font-black tabular-nums">
                  {busyKey === "claim-all" ? "Mengklaim..." : `Klaim Semua (+${totalClaimableShards})`}
                </span>
              </button>
            )}
          </div>
        ) : null}

        {notice && (
          <p
            className={`mt-2 rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
              notice.isError
                ? "border-rose-500/35 bg-rose-500/10 text-rose-400"
                : "border-emerald-500/35 bg-emerald-500/10 text-emerald-400"
            }`}
          >
            {notice.text}
          </p>
        )}
      </div>

      {/* Sub-Tab Selector */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2">
        <div className="flex flex-1 items-center gap-1 rounded-md border border-[var(--line-soft)] bg-[var(--surface-1)] p-0.5">
          {TAB_META.map((item) => {
            const list = tabBuckets[item.id];
            const claimable = list.filter((q) => q.claimable).length;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative flex flex-1 items-center justify-center gap-1 rounded px-2 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-fg,#ffffff)]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                <span>{item.label}</span>
                {!needLogin && claimable > 0 && (
                  <span
                    className={`rounded px-1 text-[10px] font-black leading-tight ${
                      active
                        ? "bg-black/20 text-[var(--accent-fg,#ffffff)]"
                        : "bg-rose-500 text-white"
                    }`}
                  >
                    {claimable}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {!needLogin && (
          <button
            type="button"
            onClick={() => void loadSummary(false)}
            disabled={loading}
            aria-label="Muat ulang progres misi"
            title="Muat ulang progres"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--foreground)] disabled:opacity-50"
          >
            <FiRefreshCw size={13} className={loading ? "animate-spin" : ""} />
          </button>
        )}
      </div>

      {/* Quest List */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-2.5">
        {needLogin ? (
          guestPreviewItems.map((q) => (
            <div
              key={q.slug}
              className="rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] p-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--foreground)]">{q.title}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--muted)]">
                    {q.description}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--line-soft)] bg-[var(--surface-1)] px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums text-amber-500">
                  <ShardIcon size={11} />
                  +{q.shards}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] text-[var(--muted)]">
                <span>Target: {q.target}</span>
                {q.vipDouble && <span className="font-semibold text-amber-500">2× untuk VIP</span>}
              </div>
            </div>
          ))
        ) : loading && !summary ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[74px] animate-pulse rounded-md border border-[var(--line-soft)] bg-[var(--surface-1)]"
            />
          ))
        ) : activeItems.length === 0 ? (
          <div className="rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-6 text-center text-xs text-[var(--muted)]">
            Belum ada misi di kategori ini.
          </div>
        ) : (
          activeItems.map((q) => {
            const pct = q.target > 0 ? Math.min(100, Math.round((q.progress / q.target) * 100)) : 0;
            const isBusy = busyKey === `claim:${q.slug}` || busyKey === "claim-all";
            const quickLink = !q.claimable && !q.claimed ? quickActionForQuest(q.slug) : null;

            return (
              <div
                key={q.slug}
                className={`rounded-md border p-2.5 transition ${
                  q.claimable
                    ? "border-amber-500/45 bg-[var(--surface-1)]"
                    : q.claimed
                      ? "border-[var(--line-soft)] bg-[var(--surface-0)] opacity-70"
                      : "border-[var(--line-soft)] bg-[var(--surface-0)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-bold leading-snug text-[var(--foreground)]">
                        {q.title}
                      </p>
                      <span className="inline-flex items-center gap-0.5 rounded border border-[var(--line-soft)] bg-[var(--surface-1)] px-1.5 py-[1px] text-[10px] font-black tabular-nums text-amber-500">
                        <ShardIcon size={10} />+{q.effectiveShards}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-[var(--muted)]">
                      {q.description}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {q.claimable ? (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void handleClaimOne(q)}
                        className="inline-flex h-7 items-center justify-center rounded-md px-2.5 text-[11px] font-bold transition active:scale-95 disabled:opacity-60"
                        style={{
                          background: "var(--accent)",
                          color: "var(--accent-fg, #ffffff)",
                        }}
                      >
                        {isBusy ? "..." : "Klaim"}
                      </button>
                    ) : q.claimed ? (
                      <span className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 text-[11px] font-bold text-emerald-500">
                        <FiCheck size={11} />
                        <span>Selesai</span>
                      </span>
                    ) : quickLink ? (
                      <Link
                        href={quickLink.href}
                        onClick={() => onClose?.()}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--line-soft)] bg-[var(--surface-1)] px-2 text-[11px] font-semibold text-[var(--foreground)] transition hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)]"
                      >
                        <span>{quickLink.label}</span>
                        <FiArrowRight size={11} />
                      </Link>
                    ) : null}
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        q.claimed
                          ? "bg-emerald-500"
                          : q.claimable
                            ? "bg-amber-500"
                            : "bg-[var(--accent)]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-[10px] font-bold tabular-nums text-[var(--muted)]">
                    {q.progress}/{q.target}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Pintasan Toko & Panduan */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2">
        <Link
          href="/rewards?view=toko"
          onClick={() => onClose?.()}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--foreground)] transition hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)]"
        >
          <FiShoppingBag size={12} className="text-amber-500" />
          <span>Toko Shards &amp; VIP</span>
        </Link>

        <Link
          href="/help"
          onClick={() => onClose?.()}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold text-[var(--muted)] transition hover:text-[var(--foreground)]"
        >
          <FiHelpCircle size={12} />
          <span>Panduan</span>
        </Link>
      </div>
    </div>
  );
}
