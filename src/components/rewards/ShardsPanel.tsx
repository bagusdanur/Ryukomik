"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FiAward,
  FiChevronDown,
  FiChevronUp,
  FiGift,
  FiHelpCircle,
  FiImage,
  FiLock,
  FiPackage,
  FiShoppingBag,
  FiSlash,
  FiUnlock,
  FiZap,
} from "react-icons/fi";
import { FaCrown, FaFire, FaGem } from "react-icons/fa";
import { getSession } from "@/lib/auth/getSession";
import UserAvatar from "@/components/UserAvatar";
import ReferralCard from "@/components/rewards/ReferralCard";
import ShardIcon from "@/components/rewards/ShardIcon";
import ProfileTitleBadge from "@/components/rewards/ProfileTitleBadge";
import CommentBubbleDecor from "@/components/rewards/CommentBubbleDecor";
import { notifyRewardsUpdated } from "@/components/rewards/ShardsBadge";
import { announceShardGain } from "@/components/rewards/ShardsToastHost";
import { fetchRewardsSummary } from "@/utils/rewardsSummaryClient";
import {
  BANNER_PRESETS,
  COMMENT_BUBBLES,
  KIND_LABELS,
  NAME_COLORS,
  RARITY_META,
  bannerPresetSvgDataUri,
  levelRankTitle,
  nextMurimRank,
  resolveProfileTitle,
  type BannerPresetId,
  type CommentBubbleId,
  type CosmeticKind,
  type CosmeticRarity,
  type NameColorId,
  type ProfileTitleId,
} from "@/lib/cosmetics";

type PanelMode = "misi" | "toko";
type ShopFilter = "all" | "owned" | CosmeticKind;

type QuestItem = {
  slug: string;
  period: "daily" | "weekly" | "once";
  title: string;
  description: string;
  target: number;
  shards: number;
  vipDouble: boolean;
  periodKey: string;
  progress: number;
  claimed: boolean;
  claimable: boolean;
  effectiveShards: number;
};

type SummaryData = {
  today: string;
  profile: {
    username: string;
    avatar_url: string | null;
    profile_title: string | null;
    level: number;
    xp: number;
    xpInLevel: number;
    xpNextLevel: number;
    is_vip: boolean;
    is_admin: boolean;
  };
  vipTrial?: {
    costShards: number;
    days: number;
    minLevel: number;
    cooldownDays: number;
    lastRedeemedAt: string | null;
    nextAvailableAt: string | null;
    inCooldown: boolean;
    blockedByVip: boolean;
    blockedByLevel: boolean;
    canRedeem: boolean;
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
  ownedCount: number;
  recentLedger: Array<{ id: string; delta: number; reason: string; ref_id: string | null; created_at: string }>;
};

type ShopItem = {
  slug: string;
  kind: CosmeticKind;
  label: string;
  description: string | null;
  price: number;
  rarity: CosmeticRarity;
  payload: Record<string, unknown>;
  min_level: number;
  premium_only: boolean;
  owned: boolean;
  equipped: boolean;
};

type ShopData = {
  balance: number;
  level: number;
  isVip: boolean;
  isAdmin: boolean;
  items: ShopItem[];
};

const SHOP_FILTERS: Array<{ id: ShopFilter; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "owned", label: "Milikku" },
  { id: "border", label: "Frame" },
  { id: "name_color", label: "Warna Nama" },
  { id: "comment_bubble", label: "Gelembung" },
  { id: "banner", label: "Banner" },
  { id: "title", label: "Gelar" },
];

function isValidFilter(value: string | null): value is ShopFilter {
  return (
    value === "all" ||
    value === "owned" ||
    value === "border" ||
    value === "name_color" ||
    value === "comment_bubble" ||
    value === "banner" ||
    value === "title"
  );
}

function reasonLabel(reason: string) {
  switch (reason) {
    case "checkin":
      return "Absen harian";
    case "streak":
      return "Bonus streak";
    case "quest":
      return "Klaim misi";
    case "achievement":
      return "Pencapaian";
    case "comment":
      return "Komentar";
    case "read":
      return "Baca chapter";
    case "like":
      return "Like postingan";
    case "post":
      return "Postingan baru";
    case "purchase":
      return "Beli item";
    case "vip_trial":
      return "Tukar VIP Trial";
    case "marathon_reward":
      return "Hadiah Marathon";
    case "arena_arcade":
      return "Ryukomik Arena (AI)";
    case "arena_pvp":
      return "Ryukomik Arena (PVP)";
    case "announcement_gift":
      return "Hadiah Pengumuman";
    case "referral_inviter":
      return "Bonus Undang Teman";
    case "referral_invitee":
      return "Bonus Undangan Baru";
    case "gacha_spin":
      return "Gacha Kosmetik";
    case "gacha_duplicate_refund":
      return "Refund Duplikat Gacha";
    case "tip_sent":
      return "Dukungan Scanlator";
    case "tip_received":
      return "Dukungan Pembaca";
    case "admin_adjust":
      return "Penyesuaian admin";
    default:
      return reason;
  }
}

/**
 * Panel Shards orisinal Ryukomik — flat, mobile-first, selaras dengan token globals.css.
 * Mode & kategori tersinkron ke URL agar refresh tetap di posisi terakhir tanpa melompat.
 */
export default function ShardsPanel({ initialMode = "misi" }: { initialMode?: PanelMode }) {
  const [mode, setMode] = useState<PanelMode>(initialMode);
  const [filter, setFilter] = useState<ShopFilter>("all");
  const [loading, setLoading] = useState(true);
  const [needLogin, setNeedLogin] = useState(false);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [shop, setShop] = useState<ShopData | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);
  const [openAch, setOpenAch] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    | { kind: "buy"; item: ShopItem }
    | { kind: "vip_trial"; cost: number; days: number; cooldownDays: number }
    | null
  >(null);

  useEffect(() => {
    if (!confirmAction) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyKey) setConfirmAction(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmAction, busyKey]);
  const [openHistory, setOpenHistory] = useState(false);

  // Pulihkan posisi view (misi/toko) dan kategori toko dari query string saat refresh
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const v = params.get("view");
    const c = params.get("cat");
    if (v === "toko" || v === "shop") setMode("toko");
    else if (v === "misi") setMode("misi");
    if (isValidFilter(c)) {
      setFilter(c);
      if (!v) setMode("toko");
    }
  }, []);

  const syncUrlState = useCallback((nextMode: PanelMode, nextFilter: ShopFilter) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextMode === "toko") {
      url.searchParams.set("view", "toko");
      if (nextFilter === "all") url.searchParams.delete("cat");
      else url.searchParams.set("cat", nextFilter);
    } else {
      url.searchParams.delete("view");
      url.searchParams.delete("cat");
    }
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }, []);

  const changeMode = (nextMode: PanelMode) => {
    setMode(nextMode);
    syncUrlState(nextMode, filter);
  };

  const changeFilter = (nextFilter: ShopFilter) => {
    setFilter(nextFilter);
    syncUrlState("toko", nextFilter);
  };

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const getToken = async () => (await getSession()).data.session?.access_token || "";

  // silent=true saat refresh pasca-aksi agar DOM tidak unmount dan posisi scroll tidak pernah loncat
  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token || "";
      const userId = sessionData.session?.user?.id || "";
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

      const shopRes = await fetch("/api/rewards/shop", { headers, cache: "no-store" });
      if (shopRes.ok) setShop((await shopRes.json()) as ShopData);

      if (!token || !userId) {
        setNeedLogin(true);
        setSummary(null);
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
        return;
      }
      if (fetched) {
        const data = fetched as unknown as SummaryData;
        setSummary(data);
        setNeedLogin(false);
        if (!silent && data.achievements.some((a) => a.claimable)) {
          setOpenAch(true);
        }
        const hasAction =
          !data.wallet.checked_in_today ||
          data.quests.some((q) => q.claimable) ||
          data.achievements.some((a) => a.claimable);
        notifyRewardsUpdated(data.wallet.balance, hasAction, { silentSync: true });
      }
    } catch {
      if (!silent) showToast("Gagal memuat data Shards.", true);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  const handleCheckin = async () => {
    setBusyKey("checkin");
    try {
      const token = await getToken();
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
        shards_awarded?: number;
        xp_awarded?: number;
        streak_bonus?: number;
        error?: string;
      } | null;
      if (!res.ok) {
        showToast(json?.error || "Gagal absen harian.", true);
        return;
      }
      if (json?.already_checked_in) {
        showToast("Kamu sudah absen hari ini.");
      } else {
        const shardsAwarded = Number(json?.shards_awarded ?? 5);
        const xpAwarded = Number(json?.xp_awarded ?? 10);
        const bonus = Number(json?.streak_bonus ?? 0);
        announceShardGain({
          shards: shardsAwarded,
          xp: xpAwarded,
          kicker: bonus > 0 ? "ABSEN & BONUS STREAK" : "ABSEN HARIAN",
          title: bonus > 0 ? `Bonus streak +${bonus} Shards` : "Absen harian selesai",
        });
      }
      await loadAll(true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaim = async (slug: string) => {
    setBusyKey(`claim:${slug}`);
    try {
      const token = await getToken();
      if (!token) {
        setNeedLogin(true);
        return;
      }
      const res = await fetch("/api/rewards/quest/claim", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        awarded?: number;
        message?: string;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        showToast(json?.message || json?.error || "Gagal klaim.", true);
        return;
      }
      const questMeta =
        summary?.quests.find((q) => q.slug === slug) ||
        summary?.achievements.find((a) => a.slug === slug);
      const awarded = Number(json.awarded ?? questMeta?.effectiveShards ?? 0);
      if (awarded > 0) {
        announceShardGain({
          shards: awarded,
          kicker: questMeta?.period === "once" ? "PENCAPAIAN TERCAPAI" : "MISI SELESAI",
          title: questMeta?.title || "Hadiah misi diklaim",
        });
      } else {
        showToast(json.message || "Hadiah berhasil diklaim.");
      }
      await loadAll(true);
    } finally {
      setBusyKey(null);
    }
  };

  const executeBuy = async (item: ShopItem) => {
    setBusyKey(`buy:${item.slug}`);
    try {
      const token = await getToken();
      if (!token) {
        setConfirmAction(null);
        setNeedLogin(true);
        return;
      }
      const res = await fetch("/api/rewards/shop/buy", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ slug: item.slug }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        balance?: number;
        message?: string;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        showToast(json?.message || json?.error || "Gagal membeli item.", true);
        return;
      }

      // Optimistic update saldo & status dimiliki tanpa flicker
      setShop((prev) =>
        prev
          ? {
              ...prev,
              balance: typeof json.balance === "number" ? json.balance : Math.max(0, prev.balance - item.price),
              items: prev.items.map((it) => (it.slug === item.slug ? { ...it, owned: true } : it)),
            }
          : prev,
      );
      setConfirmAction(null);
      showToast(`${item.label} berhasil dibeli.`);
      await loadAll(true);
    } finally {
      setBusyKey(null);
    }
  };

  const executeRedeemVipTrial = async (cost: number, days: number) => {
    setBusyKey("redeem:vip-trial");
    try {
      const token = await getToken();
      if (!token) {
        setConfirmAction(null);
        setNeedLogin(true);
        return;
      }
      const res = await fetch("/api/rewards/redeem/vip-trial", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        balance?: number;
        message?: string;
        error?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        showToast(json?.message || json?.error || "Gagal menukar VIP Trial.", true);
        return;
      }
      setShop((prev) =>
        prev
          ? {
              ...prev,
              balance: typeof json.balance === "number" ? json.balance : Math.max(0, prev.balance - cost),
              isVip: true,
            }
          : prev,
      );
      setConfirmAction(null);
      showToast(json.message || `VIP Trial ${days} hari aktif!`);
      await loadAll(true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleBuy = (item: ShopItem) => {
    setConfirmAction({ kind: "buy", item });
  };

  const handleRedeemVipTrial = () => {
    setConfirmAction({
      kind: "vip_trial",
      cost: summary?.vipTrial?.costShards ?? 2000,
      days: summary?.vipTrial?.days ?? 3,
      cooldownDays: summary?.vipTrial?.cooldownDays ?? 30,
    });
  };

  const handleEquip = async (item: ShopItem, equip: boolean) => {
    setBusyKey(`equip:${item.slug}`);
    // Optimistic update: langsung berubah di tempat tanpa refresh / pindah posisi scroll
    setShop((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((it) => {
              if (it.kind !== item.kind) return it;
              if (it.slug === item.slug) return { ...it, equipped: equip };
              return { ...it, equipped: false };
            }),
          }
        : prev,
    );

    try {
      const token = await getToken();
      if (!token) {
        setNeedLogin(true);
        return;
      }
      const res = await fetch("/api/rewards/inventory/equip", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ slug: item.slug, equip }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; message?: string; error?: string } | null;
      if (!res.ok || !json?.ok) {
        showToast(json?.message || json?.error || "Gagal memasang item.", true);
        void loadAll(true);
        return;
      }
      showToast(equip ? `${item.label} dipasang.` : `${item.label} dilepas.`);
      void loadAll(true);
    } finally {
      setBusyKey(null);
    }
  };

  const claimableCount = useMemo(
    () =>
      (summary?.quests.filter((q) => q.claimable).length ?? 0) +
      (summary?.achievements.filter((a) => a.claimable).length ?? 0),
    [summary],
  );

  const visibleItems = useMemo(() => {
    const items = shop?.items || [];
    if (filter === "all") return items;
    if (filter === "owned") return items.filter((i) => i.owned);
    return items.filter((i) => i.kind === filter);
  }, [shop, filter]);

  const username = summary?.profile.username || "Member";
  const avatarUrl = summary?.profile.avatar_url || null;

  const renderPreview = (item: ShopItem) => {
    const p = item.payload || {};
    if (item.kind === "border") {
      const borderId = String(p.borderId || item.slug.replace(/^border:/, ""));
      return (
        <div className="flex h-20 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]">
          <UserAvatar src={avatarUrl} name={username} size={46} border={borderId} />
        </div>
      );
    }
    if (item.kind === "name_color") {
      const colorId = String(p.colorId || item.slug.replace(/^name:/, "")) as NameColorId;
      return (
        <div className="flex h-20 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2">
          <span className="truncate text-[14px] font-black" style={{ color: NAME_COLORS[colorId]?.color }}>
            {username}
          </span>
        </div>
      );
    }
    if (item.kind === "comment_bubble") {
      const bubbleId = String(p.bubbleId || item.slug.replace(/^bubble:/, "")) as CommentBubbleId;
      const bubble = COMMENT_BUBBLES[bubbleId];
      return (
        <div className="flex h-20 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2.5">
          <div
            className="relative w-full overflow-hidden rounded-lg border px-2.5 py-2.5 text-left"
            style={
              bubble
                ? {
                    backgroundColor: bubble.bg,
                    borderColor: bubble.border,
                    borderLeftWidth: 3,
                    borderLeftColor: bubble.accentLeft,
                  }
                : undefined
            }
          >
            <CommentBubbleDecor bubble={bubble || null} roundedClass="rounded-lg" compact />
            <p className="relative z-[1] truncate text-[11px] font-semibold text-[var(--foreground)]">
              Seru banget chapter ini!
            </p>
          </div>
        </div>
      );
    }
    if (item.kind === "banner") {
      const bannerId = String(p.bannerId || item.slug.replace(/^banner:/, ""));
      if (bannerId === "custom-upload") {
        return (
          <div className="flex h-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--line-strong)] bg-[var(--surface-0)] text-[var(--muted)]">
            <FiImage size={16} />
            <span className="text-[10.5px] font-semibold">URL Banner Kustom</span>
          </div>
        );
      }
      const preset = BANNER_PRESETS[bannerId as BannerPresetId];
      return (
        <div
          className="h-20 rounded-lg border border-[var(--line-soft)]"
          style={
            preset
              ? {
                  backgroundColor: preset.bg,
                  backgroundImage: bannerPresetSvgDataUri(preset),
                  backgroundSize: "36px 36px",
                }
              : { backgroundColor: "var(--surface-2)" }
          }
        />
      );
    }
    const titleId = String(p.titleId || item.slug.replace(/^title:/, "")) as ProfileTitleId;
    return (
      <div className="flex h-20 flex-col items-center justify-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2">
        <span className="truncate text-[12px] font-bold text-[var(--muted)]">{username}</span>
        <ProfileTitleBadge titleId={titleId} />
      </div>
    );
  };

  if (loading) {
    return (
      <div className="rk-card rounded-xl py-12 text-center text-[12.5px] text-[var(--muted-soft)]">
        Memuat Shards…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Navigasi Utama di Paling Atas — Misi & Toko Kosmetik langsung terlihat tanpa scroll */}
      <div className="rk-card grid grid-cols-2 gap-1.5 rounded-xl p-1.5">
        <button
          type="button"
          onClick={() => changeMode("misi")}
          className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[10px] text-[12.5px] font-bold transition-colors ${
            mode === "misi"
              ? "bg-[var(--accent)] text-white"
              : "bg-[var(--surface-0)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
          }`}
        >
          <FiAward size={14} className="shrink-0" />
          <span>Misi &amp; Absen</span>
          {claimableCount > 0 && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                mode === "misi" ? "bg-white/20 text-white" : "bg-[var(--accent)] text-white"
              }`}
            >
              {claimableCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => changeMode("toko")}
          className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[10px] text-[12.5px] font-bold transition-colors ${
            mode === "toko"
              ? "bg-[var(--accent)] text-white"
              : "bg-[var(--surface-0)] text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
          }`}
        >
          <FiShoppingBag size={14} className="shrink-0" />
          <span>Toko Kosmetik</span>
          {shop?.items && shop.items.length > 0 && (
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                mode === "toko" ? "bg-white/20 text-white" : "bg-[var(--surface-2)] text-[var(--muted-soft)]"
              }`}
            >
              {shop.items.length}
            </span>
          )}
        </button>
      </div>

      {/* Ringkasan Saldo Ringkas saat di mode Toko agar katalog langsung tampil di layar pertama */}
      {mode === "toko" && (
        <div className="rk-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-amber-500">
              <ShardIcon size={16} />
            </div>
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted-soft)]">
                Saldo Shards
              </p>
              <p className="text-[16px] font-black leading-tight tabular-nums text-[var(--foreground)]">
                {(shop?.balance ?? summary?.wallet.balance ?? 0).toLocaleString("id-ID")}{" "}
                <span className="text-[11px] font-semibold text-[var(--muted-soft)]">
                  · {summary?.ownedCount ?? shop?.items.filter((i) => i.owned).length ?? 0} dimiliki
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/help#shards"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2.5 text-[11.5px] font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
            >
              <FiHelpCircle size={12} /> Panduan
            </Link>
            <Link
              href="/gacha"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-3 text-[11.5px] font-bold text-amber-300 transition-colors hover:border-amber-400/75 hover:bg-amber-500/25"
            >
              Gacha
            </Link>
            <Link
              href="/border?cat=emblems"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-purple-400/35 bg-purple-500/10 px-3 text-[11.5px] font-bold text-purple-300 transition-colors hover:border-purple-400/60 hover:bg-purple-500/20"
            >
              Lencana (40)
            </Link>
            <Link
              href="/border"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 text-[11.5px] font-bold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)]"
            >
              <FiPackage size={12} /> Inventaris
            </Link>
          </div>
        </div>
      )}

      {/* Ringkasan Lengkap Saldo, Absen Harian, Level & Bonus Streak (tampil di mode Misi) */}
      {mode === "misi" && (
      <div className="rk-card rounded-xl p-4">
        {needLogin || !summary ? (
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-[14px] font-bold text-[var(--foreground)]">Shards Komunitas</p>
              <p className="mt-0.5 text-[12px] text-[var(--muted)]">
                Masuk untuk absen harian, klaim misi baca &amp; komunitas, lalu tukar kosmetik profil.
              </p>
            </div>
            <Link
              href="/"
              className="rk-btn-primary inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-[10px] px-4 text-[12px] font-bold"
            >
              Masuk
            </Link>
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Baris Utama: Saldo & Tombol Absen */}
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] text-amber-500">
                  <ShardIcon size={20} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[22px] font-black leading-none tabular-nums text-[var(--foreground)]">
                      {summary.wallet.balance.toLocaleString("id-ID")}
                    </span>
                    <span className="text-[11.5px] font-bold text-[var(--muted-soft)]">Shards</span>
                    {summary.profile.is_vip && (
                      <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase text-black">
                        VIP ×2
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11.5px] text-[var(--muted-soft)] tabular-nums">
                    Streak {summary.wallet.streak_days} hari (terbaik {summary.wallet.best_streak_days}) · Reset 00:00 WIB
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={summary.wallet.checked_in_today || busyKey === "checkin"}
                onClick={() => void handleCheckin()}
                className={`inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-4 text-[12px] font-bold transition-opacity ${
                  summary.wallet.checked_in_today
                    ? "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted)]"
                    : "rk-btn-primary hover:opacity-90 disabled:opacity-50"
                }`}
              >
                {summary.wallet.checked_in_today ? (
                  "Sudah absen hari ini"
                ) : busyKey === "checkin" ? (
                  "Memproses…"
                ) : (
                  <>
                    Absen +{summary.wallet.checkin_reward_xp} XP &amp; +{summary.wallet.checkin_reward_shards}{" "}
                    <ShardIcon size={12} />
                  </>
                )}
              </button>
            </div>

            {/* Grid 2 Kolom: Level & XP | Bonus Streak */}
            <div className="grid grid-cols-1 gap-2.5 border-t border-[var(--line-soft)] pt-3.5 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-bold text-[var(--foreground)]">
                    <span className="inline-flex h-5 min-w-[22px] shrink-0 items-center justify-center rounded-md bg-[var(--accent)] px-1.5 text-[10px] font-black text-white tabular-nums">
                      {summary.profile.level}
                    </span>
                    <span className="truncate">
                      {resolveProfileTitle(summary.profile.profile_title)?.label ||
                        levelRankTitle(summary.profile.level)}
                    </span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-[var(--accent-2)]">
                    {summary.profile.xpInLevel}/{summary.profile.xpNextLevel} XP
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${Math.max(2, summary.profile.xpInLevel)}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-[var(--muted-soft)] tabular-nums">
                  Total{" "}
                  <strong className="font-semibold text-[var(--foreground)]">
                    {summary.profile.xp.toLocaleString("id-ID")} XP
                  </strong>{" "}
                  · butuh{" "}
                  <strong className="font-semibold text-[var(--foreground)]">
                    {summary.profile.xpNextLevel - summary.profile.xpInLevel} XP
                  </strong>{" "}
                  ke Lv {summary.profile.level + 1}
                  {(() => {
                    const nextRank = nextMurimRank(summary.profile.level);
                    if (!nextRank) return " · Puncak Rank VIII";
                    const nice = nextRank.label.charAt(0) + nextRank.label.slice(1).toLowerCase();
                    return ` · ${nextRank.rank} ${nice} di Lv ${nextRank.minLevel}`;
                  })()}
                </p>
                <Link
                  href="/help#rank"
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent-2)] hover:underline"
                >
                  <FiHelpCircle size={11} /> Lihat panduan 8 Tingkatan Rank &amp; Shards →
                </Link>
              </div>

              <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--foreground)]">
                    <FaFire size={12} className="shrink-0 text-orange-500" />
                    <span>Bonus Streak</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-[var(--line-soft)] bg-[var(--surface-1)] px-2 py-0.5 text-[10.5px] font-bold text-amber-500 tabular-nums">
                    <FiGift size={11} /> Hari ke-{summary.wallet.next_milestone.day} → +
                    {summary.wallet.next_milestone.bonus}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { day: 7, bonus: summary.profile.is_vip ? 100 : 50, accent: "text-[var(--accent-2)]" },
                    { day: 14, bonus: summary.profile.is_vip ? 150 : 75, accent: "text-sky-400" },
                    { day: 30, bonus: summary.profile.is_vip ? 300 : 150, accent: "text-amber-500" },
                  ].map((m) => {
                    const reached = summary.wallet.streak_days >= m.day;
                    const isNext = summary.wallet.next_milestone.day === m.day;
                    return (
                      <div
                        key={m.day}
                        className={`rounded-lg border px-2 py-1.5 text-center ${
                          reached || isNext
                            ? "border-[var(--line-strong)] bg-[var(--surface-2)]"
                            : "border-[var(--line-soft)] bg-[var(--surface-1)]"
                        }`}
                      >
                        <p className="text-[10px] font-bold uppercase text-[var(--muted-soft)]">Hari {m.day}</p>
                        <p
                          className={`mt-0.5 inline-flex items-center justify-center gap-0.5 text-[11.5px] font-black tabular-nums ${m.accent}`}
                        >
                          +{m.bonus} <ShardIcon size={10} />
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Keuntungan VIP / Premium */}
            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase text-black">
                    <FaCrown size={10} /> VIP
                  </span>
                  <span className="text-[12.5px] font-bold text-[var(--foreground)]">Keuntungan VIP / Premium</span>
                </div>
                {summary.profile.is_vip ? (
                  <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-500">
                    VIP Aktif
                  </span>
                ) : (
                  <Link
                    href="/premium"
                    className="inline-flex min-h-[28px] items-center rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 text-[11px] font-bold text-amber-500 transition-colors hover:bg-amber-500/20"
                  >
                    Lihat VIP →
                  </Link>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-2 text-[11.5px] font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <FiZap size={12} className="shrink-0 text-amber-500" />
                  <span>
                    XP <strong className="text-amber-500">×1.5</strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <ShardIcon size={12} className="text-sky-500" />
                  <span>
                    Shards <strong className="text-sky-500">×2</strong>
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <FiSlash size={12} className="shrink-0 text-rose-500" />
                  <span>Bebas iklan</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <FaCrown size={11} className="shrink-0 text-amber-500" />
                  <span>Badge VIP</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <FaGem size={11} className="shrink-0 text-violet-500" />
                  <span>Frame eksklusif VIP</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <FiUnlock size={12} className="shrink-0 text-sky-400" />
                  <span>Akses awal chapter</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-soft)] pt-2.5 text-[11px] text-[var(--muted-soft)]">
              <span>100% kosmetik — chapter tetap gratis dibaca semua member.</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => changeMode("toko")}
                  className="inline-flex items-center gap-1 font-bold text-amber-500 hover:underline"
                >
                  <FiShoppingBag size={12} /> Toko Kosmetik →
                </button>
                <Link
                  href="/border"
                  className="inline-flex items-center gap-1 font-bold text-[var(--accent-2)] hover:underline"
                >
                  <FiPackage size={12} /> Inventaris →
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* MODE 1: MISI & PENCAPAIAN */}
      {mode === "misi" && summary && (
        <div className="space-y-3.5">
          {/* Undang Teman (Referral) */}
          <ReferralCard onRewarded={() => void loadAll(true)} />

          {(["daily", "weekly"] as const).map((period) => {
            const list = summary.quests.filter((q) => q.period === period);
            return (
              <div key={period} className="rk-card overflow-hidden rounded-xl">
                <div className="flex items-center justify-between border-b border-[var(--line-soft)] px-4 py-2.5">
                  <p className="text-[12.5px] font-bold text-[var(--foreground)]">
                    {period === "daily" ? "Misi Hari Ini" : "Misi Minggu Ini"}
                  </p>
                  <span className="text-[11px] text-[var(--muted-soft)]">
                    {period === "daily" ? "Reset 00:00 WIB" : "Senin–Minggu WIB"}
                  </span>
                </div>
                <div className="divide-y divide-[var(--line-soft)]">
                  {list.map((q) => {
                    const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                    return (
                      <div key={q.slug} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-[12.5px] font-bold text-[var(--foreground)]">{q.title}</p>
                            <span className="shrink-0 text-[11px] font-bold tabular-nums text-[var(--muted-soft)]">
                              {q.progress}/{q.target}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11.5px] text-[var(--muted)]">{q.description}</p>
                          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
                            <div
                              className="h-full rounded-full bg-[var(--accent)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!q.claimable || busyKey === `claim:${q.slug}`}
                          onClick={() => void handleClaim(q.slug)}
                          className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-[10px] px-3 text-[11.5px] font-bold tabular-nums ${
                            q.claimed
                              ? "border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted-soft)]"
                              : q.claimable
                                ? "rk-btn-primary hover:opacity-90"
                                : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]"
                          }`}
                        >
                          {q.claimed ? (
                            "Selesai"
                          ) : busyKey === `claim:${q.slug}` ? (
                            "…"
                          ) : (
                            <>
                              {q.claimable ? "Klaim " : ""}+{q.effectiveShards}{" "}
                              <ShardIcon size={11} className={q.claimable ? "text-white" : "text-amber-500"} />
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Pencapaian Permanen (otomatis terbuka bila ada yang siap diklaim) */}
          {(() => {
            const achClaimable = summary.achievements.filter((a) => a.claimable).length;
            const sortedAch = [...summary.achievements].sort((a, b) => Number(b.claimable) - Number(a.claimable));
            return (
              <div className="rk-card overflow-hidden rounded-xl">
                <button
                  type="button"
                  onClick={() => setOpenAch((v) => !v)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 text-left text-[12.5px] font-bold text-[var(--foreground)]"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span>
                      Pencapaian Permanen ({summary.achievements.filter((a) => a.claimed).length}/
                      {summary.achievements.length})
                    </span>
                    {achClaimable > 0 && (
                      <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-black text-white tabular-nums">
                        {achClaimable} siap diklaim
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-[var(--muted-soft)]">
                    {openAch ? <FiChevronUp size={15} /> : <FiChevronDown size={15} />}
                  </span>
                </button>
                {openAch && (
                  <div className="divide-y divide-[var(--line-soft)] border-t border-[var(--line-soft)]">
                    {sortedAch.map((a) => (
                      <div key={a.slug} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-bold text-[var(--foreground)]">{a.title}</p>
                          <p className="mt-0.5 text-[11.5px] text-[var(--muted)]">
                            {a.description} ·{" "}
                            <span className="tabular-nums text-[var(--muted-soft)]">
                              {a.progress.toLocaleString("id-ID")}/{a.target.toLocaleString("id-ID")}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!a.claimable || busyKey === `claim:${a.slug}`}
                          onClick={() => void handleClaim(a.slug)}
                          className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-[10px] px-3 text-[11.5px] font-bold tabular-nums ${
                            a.claimed
                              ? "border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted-soft)]"
                              : a.claimable
                                ? "rk-btn-primary hover:opacity-90"
                                : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]"
                          }`}
                        >
                          {a.claimed ? (
                            "Terklaim"
                          ) : busyKey === `claim:${a.slug}` ? (
                            "…"
                          ) : (
                            <>
                              {a.claimable ? "Klaim " : ""}+{a.effectiveShards}{" "}
                              <ShardIcon size={11} className={a.claimable ? "text-white" : "text-amber-500"} />
                            </>
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Riwayat Shards */}
          <div className="rk-card overflow-hidden rounded-xl">
            <button
              type="button"
              onClick={() => setOpenHistory((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[12.5px] font-bold text-[var(--foreground)]"
            >
              <span>Riwayat Shards ({summary.recentLedger.length})</span>
              <span className="text-[var(--muted-soft)]">
                {openHistory ? <FiChevronUp size={15} /> : <FiChevronDown size={15} />}
              </span>
            </button>
            {openHistory && (
              <div className="divide-y divide-[var(--line-soft)] border-t border-[var(--line-soft)]">
                {summary.recentLedger.length === 0 ? (
                  <p className="py-6 text-center text-[12px] text-[var(--muted-soft)]">Belum ada riwayat.</p>
                ) : (
                  summary.recentLedger.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-[12px]">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[var(--foreground)]">{reasonLabel(r.reason)}</p>
                        <p className="text-[10.5px] text-[var(--muted-soft)]">
                          {new Date(r.created_at).toLocaleString("id-ID", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-bold tabular-nums ${
                          r.delta >= 0 ? "text-amber-500" : "text-rose-500"
                        }`}
                      >
                        {r.delta >= 0 ? `+${r.delta}` : r.delta}
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tabel Aturan Transparan: Cara Mendapat XP & Shards */}
      {mode === "misi" && (
        <div className="rk-card overflow-hidden rounded-xl">
          <div className="border-b border-[var(--line-soft)] px-4 py-3">
            <p className="text-[13px] font-bold text-[var(--foreground)]">Cara Mendapat XP &amp; Shards</p>
            <p className="mt-0.5 text-[11px] text-[var(--muted-soft)]">
              Pembaca aktif bisa menabung lebih banyak lewat baca chapter unik (maks. 40 ch/hari), tetap dibatasi harian agar item langka &amp; prestige bernilai jangka panjang.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="border-b border-[var(--line-soft)] text-[10.5px] uppercase tracking-wider text-[var(--muted-soft)]">
                <tr>
                  <th className="px-4 py-2 font-bold">Aktivitas</th>
                  <th className="px-2.5 py-2 text-right font-bold">XP</th>
                  <th className="px-2.5 py-2 text-right font-bold">Shards</th>
                  <th className="px-4 py-2 text-right font-bold">Batas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line-soft)]">
                <tr>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--foreground)]">Absen harian</p>
                    <p className="text-[10.5px] text-[var(--muted-soft)]">Reset pukul 00:00 WIB</p>
                  </td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-[var(--foreground)]">+10</td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-500">+5</td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-[var(--muted-soft)]">1×/hari</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--foreground)]">Baca chapter unik</p>
                    <p className="text-[10.5px] text-[var(--muted-soft)]">
                      Chapter sama hanya dihitung sekali (+ bonus Misi 5 &amp; 15 ch)
                    </p>
                  </td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-[var(--foreground)]">+5</td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-500">+1/ch</td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-[var(--muted-soft)]">40×/hari</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--foreground)]">Menulis komentar</p>
                    <p className="text-[10.5px] text-[var(--muted-soft)]">Minimal 10 karakter asli (+ bonus Misi 2 komentar)</p>
                  </td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-[var(--foreground)]">+10</td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-500">+2</td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-[var(--muted-soft)]">2×/hari</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--foreground)]">Like post anggota lain</p>
                    <p className="text-[10.5px] text-[var(--muted-soft)]">
                      Like post sendiri &amp; spam like-unlike tidak dihitung
                    </p>
                  </td>
                  <td className="px-2.5 py-2.5 text-right text-[var(--muted-soft)]">—</td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-500">+1</td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-[var(--muted-soft)]">3×/hari</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--foreground)]">Postingan komunitas</p>
                    <p className="text-[10.5px] text-[var(--muted-soft)]">Buat postingan baru di timeline Komunitas</p>
                  </td>
                  <td className="px-2.5 py-2.5 text-right text-[var(--muted-soft)]">—</td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-500">+3</td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-[var(--muted-soft)]">1×/hari</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--foreground)]">Bonus streak &amp; Misi mingguan</p>
                    <p className="text-[10.5px] text-[var(--muted-soft)]">
                      Streak ke-7 (+50), ke-14 (+75), ke-30 (+150) · Mingguan (+100)
                    </p>
                  </td>
                  <td className="px-2.5 py-2.5 text-right text-[var(--muted-soft)]">—</td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-500">+50–150</td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-[var(--muted-soft)]">Berkala</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODE 2: TOKO KOSMETIK (+ Filter Milikku terpadu) */}
      {mode === "toko" && (
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {SHOP_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => changeFilter(f.id)}
                className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-[12px] font-bold transition-colors ${
                  filter === f.id
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filter === "all" && (
            <div className="rk-card rounded-xl p-3.5 sm:p-4">
              {(() => {
                const vt = summary?.vipTrial;
                const cost = vt?.costShards ?? 2000;
                const days = vt?.days ?? 3;
                const minLevel = vt?.minLevel ?? 5;
                const cooldownDays = vt?.cooldownDays ?? 30;
                const balance = shop?.balance ?? summary?.wallet.balance ?? 0;
                const isRedeeming = busyKey === "redeem:vip-trial";
                const canRedeem = !needLogin && Boolean(vt?.canRedeem);
                const nextDateText = vt?.nextAvailableAt
                  ? new Date(vt.nextAvailableAt).toLocaleDateString("id-ID", { day: "numeric", month: "short" })
                  : null;

                let btnLabel = `Tukar ${cost.toLocaleString("id-ID")}`;
                if (isRedeeming) btnLabel = "Memproses…";
                else if (needLogin) btnLabel = "Masuk dulu";
                else if (vt?.blockedByVip) btnLabel = "VIP Aktif";
                else if (vt?.inCooldown) btnLabel = nextDateText ? `Cooldown s.d. ${nextDateText}` : "Cooldown";
                else if (vt?.blockedByLevel) btnLabel = `Min. Lv.${minLevel}`;
                else if (balance < cost) btnLabel = "Shards Kurang";

                return (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded-md border border-amber-500/35 bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-amber-400">
                          VIP {days} Hari
                        </span>
                        <h3 className="text-[13.5px] font-bold text-[var(--foreground)]">
                          Tukar Shards ke VIP Trial
                        </h3>
                      </div>
                      <p className="text-[11.5px] leading-relaxed text-[var(--muted)]">
                        Bebas iklan &amp; Shards ×2 selama {days} hari. Syarat: minimal Lv.{minLevel}, cooldown {cooldownDays} hari, khusus Non-VIP (atau sisa VIP &lt; 24 jam).
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!canRedeem || isRedeeming}
                      onClick={() => void handleRedeemVipTrial()}
                      className={`inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3.5 text-[12px] font-bold tabular-nums transition-colors ${
                        canRedeem
                          ? "border-amber-500/50 bg-amber-500 text-zinc-950 hover:bg-amber-400"
                          : "cursor-not-allowed border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted-soft)]"
                      }`}
                    >
                      {btnLabel}
                      {canRedeem && !isRedeeming && <ShardIcon size={12} />}
                    </button>
                  </div>
                );
              })()}
            </div>
          )}

          {filter === "border" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] px-3.5 py-2.5 text-[11.5px] text-[var(--muted)]">
              <span>Semua border warna, klasik, dan eksklusif kini menyatu di Toko Shards. Frame VIP &amp; Juara Marathon tetap eksklusif di Inventaris.</span>
              <Link href="/border?cat=border" className="shrink-0 font-bold text-[var(--accent-2)] hover:underline">
                Inventaris →
              </Link>
            </div>
          )}

          {visibleItems.length === 0 ? (
            <div className="rk-card rounded-xl py-10 text-center text-[12px] text-[var(--muted-soft)]">
              {filter === "owned" ? "Kamu belum memiliki item kosmetik apa pun." : "Belum ada item di kategori ini."}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {visibleItems.map((item) => {
                const rarity = RARITY_META[item.rarity] || RARITY_META.uncommon;
                const balance = shop?.balance ?? summary?.wallet.balance ?? 0;
                const userLevel = shop?.level ?? summary?.profile.level ?? 1;
                const isVip = shop?.isVip ?? summary?.profile.is_vip ?? false;
                const isAdmin = shop?.isAdmin ?? summary?.profile.is_admin ?? false;
                const levelLocked = !isAdmin && item.min_level > 0 && userLevel < item.min_level;
                const vipLocked = !isAdmin && item.premium_only && !isVip;
                const canBuy = !needLogin && !item.owned && !levelLocked && !vipLocked && balance >= item.price;

                return (
                  <div
                    key={item.slug}
                    className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition-colors ${
                      item.equipped
                        ? "border-[var(--line-strong)] bg-[var(--surface-1)]"
                        : "border-[var(--line-soft)] bg-[var(--surface-1)]"
                    }`}
                  >
                    <div className="space-y-2">
                      {renderPreview(item)}
                      <div>
                        <p className="truncate text-[12.5px] font-bold text-[var(--foreground)]">{item.label}</p>
                        <p className="mt-0.5 text-[10px] font-black uppercase tracking-wide">
                          <span className={rarity.textClass}>{rarity.label}</span>
                          <span className="mx-1 text-[var(--muted-soft)]">·</span>
                          <span className="text-[var(--muted-soft)]">{KIND_LABELS[item.kind] || item.kind}</span>
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {(levelLocked || vipLocked) && !item.owned && (
                        <p className="flex items-center gap-1 text-[10.5px] font-semibold text-amber-500">
                          <FiLock size={10} />
                          {vipLocked ? "Khusus VIP" : `Minimal Lv ${item.min_level}`}
                        </p>
                      )}

                      {item.owned ? (
                        item.slug === "banner:custom-upload" ? (
                          <Link
                            href="/social-settings"
                            className="inline-flex min-h-[36px] w-full items-center justify-center rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] text-[11.5px] font-bold text-[var(--foreground)] hover:border-[var(--line-strong)]"
                          >
                            Atur di Profil →
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled={busyKey === `equip:${item.slug}`}
                            onClick={() => void handleEquip(item, !item.equipped)}
                            className={`min-h-[36px] w-full rounded-[10px] text-[11.5px] font-bold transition-colors ${
                              item.equipped
                                ? "border border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--muted)] hover:text-[var(--foreground)]"
                                : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--foreground)] hover:border-[var(--line-strong)]"
                            }`}
                          >
                            {busyKey === `equip:${item.slug}` ? "…" : item.equipped ? "Terpasang" : "Pasang"}
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={!canBuy || busyKey === `buy:${item.slug}`}
                          onClick={() => void handleBuy(item)}
                          className={`inline-flex min-h-[36px] w-full items-center justify-center gap-1 rounded-[10px] text-[11.5px] font-bold ${
                            canBuy
                              ? "rk-btn-primary hover:opacity-90"
                              : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]"
                          }`}
                        >
                          {busyKey === `buy:${item.slug}` ? (
                            "…"
                          ) : (
                            <>
                              <span>{item.price.toLocaleString("id-ID")}</span>
                              <ShardIcon size={11} className={canBuy ? "text-white" : "text-amber-500"} />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal konfirmasi custom flat (pengganti window.confirm) */}
      {confirmAction && (() => {
        const currentBal = shop?.balance ?? summary?.wallet.balance ?? 0;
        const price = confirmAction.kind === "buy" ? confirmAction.item.price : confirmAction.cost;
        const remaining = Math.max(0, currentBal - price);
        const isBusy =
          confirmAction.kind === "buy"
            ? busyKey === `buy:${confirmAction.item.slug}`
            : busyKey === "redeem:vip-trial";

        return (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-3 backdrop-blur-[2px] sm:items-center"
            onClick={() => { if (!isBusy) setConfirmAction(null); }}
          >
            <div
              className="w-full max-w-sm rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-4 shadow-2xl sm:p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-1">
                <p className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                  {confirmAction.kind === "buy" ? "Konfirmasi Pembelian" : "Konfirmasi VIP Trial"}
                </p>
                <h3 className="text-[15px] font-bold text-[var(--foreground)]">
                  {confirmAction.kind === "buy"
                    ? confirmAction.item.label
                    : `VIP Trial ${confirmAction.days} Hari`}
                </h3>
                <p className="text-[12px] leading-relaxed text-[var(--muted)]">
                  {confirmAction.kind === "buy"
                    ? confirmAction.item.description || `${KIND_LABELS[confirmAction.item.kind] || confirmAction.item.kind} permanen di Inventaris.`
                    : `Akses bebas iklan & bonus Shards ×2 selama ${confirmAction.days} hari. Penukaran berikutnya tersedia setelah cooldown ${confirmAction.cooldownDays} hari.`}
                </p>
              </div>

              {confirmAction.kind === "buy" && (
                <div className="mt-3">{renderPreview(confirmAction.item)}</div>
              )}

              <div className="mt-3.5 space-y-1.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3 text-[12px]">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted)]">Saldo saat ini</span>
                  <span className="inline-flex items-center gap-1 font-bold tabular-nums text-[var(--foreground)]">
                    {currentBal.toLocaleString("id-ID")} <ShardIcon size={11} />
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted)]">Biaya</span>
                  <span className="inline-flex items-center gap-1 font-bold tabular-nums text-amber-400">
                    -{price.toLocaleString("id-ID")} <ShardIcon size={11} />
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[var(--line-soft)] pt-1.5">
                  <span className="font-semibold text-[var(--foreground)]">Sisa saldo</span>
                  <span className="inline-flex items-center gap-1 font-black tabular-nums text-[var(--foreground)]">
                    {remaining.toLocaleString("id-ID")} <ShardIcon size={11} />
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setConfirmAction(null)}
                  className="min-h-[40px] rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] text-[12.5px] font-bold text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)] disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    if (confirmAction.kind === "buy") void executeBuy(confirmAction.item);
                    else void executeRedeemVipTrial(confirmAction.cost, confirmAction.days);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-bold transition-colors disabled:opacity-50 ${
                    confirmAction.kind === "vip_trial"
                      ? "bg-amber-500 text-zinc-950 hover:bg-amber-400"
                      : "rk-btn-primary hover:opacity-90"
                  }`}
                >
                  {isBusy
                    ? "Memproses…"
                    : confirmAction.kind === "buy"
                      ? "Beli Sekarang"
                      : "Aktifkan VIP"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Floating toast netral — zero layout shift & zero scroll jump */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-4 py-2 text-[12px] font-bold shadow-lg sm:bottom-6 ${
            toast.isError
              ? "border-rose-500/40 bg-[var(--surface-2)] text-rose-400"
              : "border-[var(--line-strong)] bg-[var(--surface-2)] text-[var(--foreground)]"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
