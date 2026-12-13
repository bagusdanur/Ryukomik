"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FiAward,
  FiCheck,
  FiChevronRight,
  FiClock,
  FiGift,
  FiImage,
  FiLock,
  FiPackage,
  FiShoppingBag,
  FiStar,
  FiZap,
} from "react-icons/fi";
import { getSession } from "@/lib/auth/getSession";
import UserAvatar from "@/components/UserAvatar";
import ShardIcon from "@/components/rewards/ShardIcon";
import { notifyRewardsUpdated } from "@/components/rewards/ShardsBadge";
import {
  BANNER_PRESETS,
  COMMENT_BUBBLES,
  KIND_LABELS,
  NAME_COLORS,
  PROFILE_TITLES,
  RARITY_META,
  bannerPresetSvgDataUri,
  levelRankTitle,
  resolveProfileTitle,
  type BannerPresetId,
  type CommentBubbleId,
  type CosmeticKind,
  type CosmeticRarity,
  type NameColorId,
  type ProfileTitleId,
} from "@/lib/cosmetics";

type TabId = "summary" | "quest" | "achievement" | "shop" | "inventory";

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
    avatar_border: string | null;
    banner_url: string | null;
    banner_preset: string | null;
    name_color: string | null;
    comment_bubble: string | null;
    profile_title: string | null;
    level: number;
    xp: number;
    xpInLevel: number;
    xpNextLevel: number;
    is_vip: boolean;
    is_admin: boolean;
  };
  wallet: {
    balance: number;
    lifetime_earned: number;
    lifetime_spent: number;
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
  acquired_at: string | null;
};

type ShopData = {
  balance: number;
  level: number;
  isVip: boolean;
  isAdmin: boolean;
  items: ShopItem[];
};

const TABS: Array<{ id: TabId; label: string }> = [
  { id: "summary", label: "Ringkasan" },
  { id: "quest", label: "Quest" },
  { id: "achievement", label: "Achievement" },
  { id: "shop", label: "Toko" },
  { id: "inventory", label: "Inventaris" },
];

const KIND_FILTERS: Array<{ id: "all" | CosmeticKind; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "border", label: "Frame Avatar" },
  { id: "name_color", label: "Warna Nama" },
  { id: "comment_bubble", label: "Gelembung" },
  { id: "banner", label: "Banner" },
  { id: "title", label: "Gelar" },
];

function reasonLabel(reason: string) {
  switch (reason) {
    case "checkin": return "Check-in harian";
    case "streak": return "Bonus streak";
    case "quest": return "Klaim quest";
    case "achievement": return "Achievement";
    case "purchase": return "Pembelian toko";
    case "admin_adjust": return "Penyesuaian admin";
    default: return reason;
  }
}

export default function RewardsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab") as TabId | null;
  const [tab, setTab] = useState<TabId>(TABS.some((t) => t.id === rawTab) ? (rawTab as TabId) : "summary");
  const [kindFilter, setKindFilter] = useState<"all" | CosmeticKind>("all");

  const [loading, setLoading] = useState(true);
  const [needLogin, setNeedLogin] = useState(false);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [shop, setShop] = useState<ShopData | null>(null);

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [showLedger, setShowLedger] = useState(false);

  useEffect(() => {
    if (rawTab && TABS.some((t) => t.id === rawTab)) setTab(rawTab);
  }, [rawTab]);

  const switchTab = (next: TabId) => {
    setTab(next);
    setNotice("");
    setError("");
    router.replace(next === "summary" ? "/rewards" : `/rewards?tab=${next}`, { scroll: false });
  };

  const getToken = async () => (await getSession()).data.session?.access_token || "";

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

      const shopRes = await fetch("/api/rewards/shop", { headers, cache: "no-store" });
      if (shopRes.ok) setShop((await shopRes.json()) as ShopData);

      if (!token) {
        setNeedLogin(true);
        setSummary(null);
        return;
      }

      const sumRes = await fetch("/api/rewards/summary", { headers, cache: "no-store" });
      if (sumRes.status === 401) {
        setNeedLogin(true);
        setSummary(null);
        return;
      }
      if (sumRes.ok) {
        const data = (await sumRes.json()) as SummaryData;
        setSummary(data);
        setNeedLogin(false);
        const hasAction =
          !data.wallet.checked_in_today ||
          data.quests.some((q) => q.claimable) ||
          data.achievements.some((a) => a.claimable);
        notifyRewardsUpdated(data.wallet.balance, hasAction);
      }
    } catch {
      setError("Gagal memuat data hadiah.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCheckin = async () => {
    setBusyKey("checkin");
    setError("");
    setNotice("");
    try {
      const token = await getToken();
      if (!token) { setNeedLogin(true); return; }
      const res = await fetch("/api/rewards/checkin", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json().catch(() => null)) as {
        already_checked_in?: boolean;
        shards_awarded?: number;
        xp_awarded?: number;
        streak_bonus?: number;
        streak_days?: number;
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error || "Check-in gagal.");
        return;
      }
      if (json?.already_checked_in) {
        setNotice("Kamu sudah check-in hari ini.");
      } else {
        const bonusTxt = json?.streak_bonus ? ` (termasuk bonus streak +${json.streak_bonus})` : "";
        setNotice(`Check-in berhasil! +${json?.xp_awarded ?? 10} XP dan +${json?.shards_awarded ?? 5} Shards${bonusTxt}.`);
      }
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaim = async (slug: string) => {
    setBusyKey(`claim:${slug}`);
    setError("");
    setNotice("");
    try {
      const token = await getToken();
      if (!token) { setNeedLogin(true); return; }
      const res = await fetch("/api/rewards/quest/claim", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; message?: string; error?: string } | null;
      if (!res.ok || !json?.ok) {
        setError(json?.message || json?.error || "Gagal mengklaim hadiah.");
        return;
      }
      setNotice(json.message || "Hadiah berhasil diklaim!");
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  };

  const handleBuy = async (item: ShopItem) => {
    if (!window.confirm(`Beli "${item.label}" seharga ${item.price.toLocaleString("id-ID")} Shards? Pembelian bersifat permanen.`)) {
      return;
    }
    setBusyKey(`buy:${item.slug}`);
    setError("");
    setNotice("");
    try {
      const token = await getToken();
      if (!token) { setNeedLogin(true); return; }
      const res = await fetch("/api/rewards/shop/buy", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ slug: item.slug }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; message?: string; error?: string } | null;
      if (!res.ok || !json?.ok) {
        setError(json?.message || json?.error || "Gagal membeli item.");
        return;
      }
      setNotice(`${item.label} berhasil dibeli! Kamu bisa langsung memasangnya.`);
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  };

  const handleEquip = async (item: ShopItem, equip: boolean) => {
    setBusyKey(`equip:${item.slug}`);
    setError("");
    setNotice("");
    try {
      const token = await getToken();
      if (!token) { setNeedLogin(true); return; }
      const res = await fetch("/api/rewards/inventory/equip", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ slug: item.slug, equip }),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean; message?: string; error?: string } | null;
      if (!res.ok || !json?.ok) {
        setError(json?.message || json?.error || "Gagal mengubah item terpasang.");
        return;
      }
      setNotice(equip ? `${item.label} dipasang ke profilmu.` : `${item.label} dilepas.`);
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  };

  const claimableQuests = useMemo(() => (summary?.quests || []).filter((q) => q.claimable).length, [summary]);
  const claimableAch = useMemo(() => (summary?.achievements || []).filter((a) => a.claimable).length, [summary]);

  const filteredShopItems = useMemo(() => {
    const items = shop?.items || [];
    return kindFilter === "all" ? items : items.filter((i) => i.kind === kindFilter);
  }, [shop, kindFilter]);

  const ownedItems = useMemo(() => (shop?.items || []).filter((i) => i.owned), [shop]);

  const previewUsername = summary?.profile.username || "Member";
  const previewAvatar = summary?.profile.avatar_url || null;

  const renderItemPreview = (item: ShopItem) => {
    const p = item.payload || {};
    if (item.kind === "border") {
      const borderId = String(p.borderId || item.slug.replace(/^border:/, ""));
      return (
        <div className="flex h-24 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]">
          <UserAvatar src={previewAvatar} name={previewUsername} size={52} border={borderId} />
        </div>
      );
    }
    if (item.kind === "name_color") {
      const colorId = String(p.colorId || item.slug.replace(/^name:/, "")) as NameColorId;
      const color = NAME_COLORS[colorId]?.color || "var(--foreground)";
      return (
        <div className="flex h-24 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3">
          <span className="truncate text-[16px] font-black tracking-tight" style={{ color }}>
            {previewUsername}
          </span>
        </div>
      );
    }
    if (item.kind === "comment_bubble") {
      const bubbleId = String(p.bubbleId || item.slug.replace(/^bubble:/, "")) as CommentBubbleId;
      const bubble = COMMENT_BUBBLES[bubbleId];
      return (
        <div className="flex h-24 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3">
          <div
            className="w-full max-w-[190px] rounded-lg border px-3 py-2 text-center text-[11.5px] font-semibold text-[var(--foreground)]"
            style={
              bubble
                ? { backgroundColor: bubble.bg, borderColor: bubble.border, borderLeftWidth: 3, borderLeftColor: bubble.accentLeft }
                : undefined
            }
          >
            Seru banget chapter ini!
          </div>
        </div>
      );
    }
    if (item.kind === "banner") {
      const bannerId = String(p.bannerId || item.slug.replace(/^banner:/, ""));
      if (bannerId === "custom-upload") {
        return (
          <div className="flex h-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--line-strong)] bg-[var(--surface-0)] text-[var(--muted)]">
            <FiImage size={18} />
            <span className="text-[11px] font-semibold">URL Banner Kustom</span>
          </div>
        );
      }
      const preset = BANNER_PRESETS[bannerId as BannerPresetId];
      return (
        <div
          className="h-24 rounded-lg border border-[var(--line-soft)]"
          style={
            preset
              ? { backgroundColor: preset.bg, backgroundImage: bannerPresetSvgDataUri(preset), backgroundSize: "40px 40px" }
              : { backgroundColor: "var(--surface-2)" }
          }
        />
      );
    }
    const titleId = String(p.titleId || item.slug.replace(/^title:/, "")) as ProfileTitleId;
    const titleMeta = PROFILE_TITLES[titleId];
    return (
      <div className="flex h-24 flex-col items-center justify-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3">
        <span className="truncate text-[12px] font-bold text-[var(--muted)]">{previewUsername}</span>
        <span
          className="rounded-md border px-2.5 py-0.5 text-[11px] font-bold"
          style={{
            color: titleMeta?.accent || "var(--accent-2)",
            borderColor: titleMeta?.accent || "var(--line-strong)",
            backgroundColor: "var(--surface-1)",
          }}
        >
          {titleMeta?.label || item.label}
        </span>
      </div>
    );
  };

  return (
    <main className="min-h-screen bg-[var(--surface-0)] px-4 pb-24 pt-16 text-[var(--foreground)] sm:pt-20">
      <div className="mx-auto w-full max-w-4xl">
        {/* Header Ringkas */}
        <header className="flex items-center justify-between gap-3 pb-3">
          <div className="min-w-0">
            <h1 className="text-[18px] font-black leading-tight text-[var(--foreground)]">Hadiah &amp; Toko Shards</h1>
            <p className="mt-0.5 text-[12px] text-[var(--muted-soft)]">
              Kumpulkan Shards dari aktivitas membaca &amp; komunitas — 100% kosmetik, chapter tetap gratis.
            </p>
          </div>
          {summary && (
            <div className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2 text-[13px] font-black tabular-nums">
              <ShardIcon size={15} className="text-amber-400" />
              <span>{summary.wallet.balance.toLocaleString("id-ID")}</span>
            </div>
          )}
        </header>

        {/* 5-Tab Navigation Bar (Flat, Mobile-First) */}
        <nav className="-mx-4 border-b border-[var(--line-soft)] px-4 sm:mx-0 sm:px-0">
          <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
            {TABS.map((t) => {
              const active = tab === t.id;
              const badge =
                t.id === "quest" && claimableQuests > 0
                  ? claimableQuests
                  : t.id === "achievement" && claimableAch > 0
                    ? claimableAch
                    : t.id === "inventory" && ownedItems.length > 0
                      ? ownedItems.length
                      : null;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchTab(t.id)}
                  className={`-mb-px inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 text-[12.5px] font-bold transition-colors ${
                    active
                      ? "border-[var(--accent)] text-[var(--foreground)]"
                      : "border-transparent text-[var(--muted-soft)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <span>{t.label}</span>
                  {badge !== null && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                        t.id === "inventory"
                          ? "bg-[var(--surface-2)] text-[var(--muted)]"
                          : "bg-[var(--accent)] text-white"
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Notices */}
        <div className="mt-4 space-y-3.5">
          {(notice || error) && (
            <p
              className={`rounded-xl border px-3.5 py-2.5 text-[12px] font-semibold ${
                error
                  ? "border-rose-500/25 bg-rose-500/10 text-rose-300"
                  : "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
              }`}
            >
              {error || notice}
            </p>
          )}

          {loading ? (
            <p className="py-16 text-center text-[13px] text-[var(--muted-soft)]">Memuat…</p>
          ) : (
            <>
              {/* Guest Notice for Account-Dependent Tabs */}
              {needLogin && tab !== "shop" && (
                <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-6 text-center">
                  <p className="text-[13.5px] font-bold text-[var(--foreground)]">Masuk untuk mulai mengumpulkan Shards</p>
                  <p className="mt-1 text-[12px] text-[var(--muted)]">
                    Check-in harian, klaim quest, dan koleksi kosmetik profil tersimpan di akunmu.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Link
                      href="/"
                      className="inline-flex min-h-[40px] items-center rounded-[10px] bg-[var(--accent)] px-4 text-[12px] font-bold text-white"
                    >
                      Masuk dari Beranda
                    </Link>
                    <button
                      type="button"
                      onClick={() => switchTab("shop")}
                      className="inline-flex min-h-[40px] items-center rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-4 text-[12px] font-bold text-[var(--foreground)]"
                    >
                      Lihat Katalog Toko
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 1: RINGKASAN */}
              {tab === "summary" && summary && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
                    {/* Level + Shards + Streak Card */}
                    <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-4 lg:col-span-7">
                      <div className="flex items-center gap-3.5">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] text-[18px] font-black tabular-nums">
                          {summary.profile.level}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted-soft)]">
                            Level Saat Ini
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--line-soft)] bg-[var(--surface-2)] px-2 py-0.5 text-[11.5px] font-bold text-[var(--foreground)]">
                              Lv {summary.profile.level} ·{" "}
                              {resolveProfileTitle(summary.profile.profile_title)?.label ||
                                levelRankTitle(summary.profile.level)}
                            </span>
                            {summary.profile.is_vip && (
                              <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10.5px] font-black text-amber-400">
                                VIP ×2
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-center justify-between text-[11.5px]">
                          <span className="text-[var(--muted)] tabular-nums">
                            Total {summary.profile.xp.toLocaleString("id-ID")} XP
                          </span>
                          <span className="font-semibold tabular-nums text-[var(--muted-soft)]">
                            {summary.profile.xpInLevel} / {summary.profile.xpNextLevel} XP
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
                          <div
                            className="h-full rounded-full bg-[var(--accent)]"
                            style={{ width: `${Math.max(2, summary.profile.xpInLevel)}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-[var(--muted-soft)]">
                          Butuh {summary.profile.xpNextLevel - summary.profile.xpInLevel} XP lagi ke Level {summary.profile.level + 1}
                        </p>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2.5">
                        <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3">
                          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted-soft)]">
                            Shards
                          </p>
                          <p className="mt-1 flex items-center gap-1.5 text-[20px] font-black leading-none tabular-nums text-amber-400">
                            <span>{summary.wallet.balance.toLocaleString("id-ID")}</span>
                            <ShardIcon size={16} />
                          </p>
                          <button
                            type="button"
                            onClick={() => switchTab("shop")}
                            className="mt-2 inline-flex items-center gap-0.5 text-[11.5px] font-bold text-[var(--accent-2)] hover:underline"
                          >
                            Belanja di Toko <FiChevronRight size={12} />
                          </button>
                        </div>

                        <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3">
                          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted-soft)]">
                            Streak
                          </p>
                          <p className="mt-1 flex items-center gap-1.5 text-[20px] font-black leading-none tabular-nums text-[var(--foreground)]">
                            <FiZap size={16} className="text-amber-400" />
                            <span>{summary.wallet.streak_days} hari</span>
                          </p>
                          <p className="mt-2 text-[11px] text-[var(--muted-soft)] tabular-nums">
                            Terbaik: {summary.wallet.best_streak_days} hari
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Check-in Harian Card */}
                    <div className="flex flex-col justify-between rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-4 lg:col-span-5">
                      <div>
                        <p className="text-[15px] font-black text-[var(--foreground)]">Check-in harian</p>
                        <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
                          Dapatkan{" "}
                          <strong className="text-[var(--foreground)]">+{summary.wallet.checkin_reward_xp} XP</strong>{" "}
                          dan{" "}
                          <strong className="text-amber-400">+{summary.wallet.checkin_reward_shards} Shards</strong>{" "}
                          setiap hari (reset 00:00 WIB). Check-in berturut-turut untuk bonus streak.
                        </p>

                        <div className="mt-3.5 flex items-center gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5 text-[12px]">
                          <FiGift size={14} className="shrink-0 text-amber-400" />
                          <span className="text-[var(--muted)]">
                            Bonus berikutnya: hari ke-{summary.wallet.next_milestone.day} →{" "}
                            <strong className="text-amber-400">+{summary.wallet.next_milestone.bonus} Shards</strong>
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={summary.wallet.checked_in_today || busyKey === "checkin"}
                        onClick={() => void handleCheckin()}
                        className={`mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] px-4 text-[13px] font-bold transition-opacity ${
                          summary.wallet.checked_in_today
                            ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                            : "bg-[var(--accent)] text-white hover:opacity-90 disabled:opacity-50"
                        }`}
                      >
                        {summary.wallet.checked_in_today ? (
                          <>
                            <FiCheck size={15} /> Sudah check-in hari ini
                          </>
                        ) : busyKey === "checkin" ? (
                          "Memproses…"
                        ) : (
                          "Check-in sekarang"
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Strip Keuntungan VIP / Premium */}
                  <div className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-4 sm:flex-row sm:items-center">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-black">
                          VIP
                        </span>
                        <p className="text-[13px] font-bold text-[var(--foreground)]">Keuntungan VIP / Premium</p>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[var(--muted)]">
                        <span>⚡ XP ×1.5 check-in</span>
                        <span>◈ Shards ×2 check-in &amp; quest</span>
                        <span>✓ Bebas iklan</span>
                        <span>★ Badge VIP &amp; frame eksklusif</span>
                      </div>
                    </div>
                    {summary.profile.is_vip ? (
                      <span className="shrink-0 self-start rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11.5px] font-bold text-emerald-400 sm:self-center">
                        VIP Aktif
                      </span>
                    ) : (
                      <Link
                        href="/setting"
                        className="inline-flex min-h-[38px] shrink-0 items-center self-start rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-3.5 text-[12px] font-bold text-[var(--foreground)] hover:border-[var(--line-strong)] sm:self-center"
                      >
                        Info Premium
                      </Link>
                    )}
                  </div>

                  {/* Quick Summary + Collapsible Ledger */}
                  <div className="overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)]">
                    <button
                      type="button"
                      onClick={() => setShowLedger((v) => !v)}
                      className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[12.5px] font-bold text-[var(--foreground)]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <FiClock size={14} className="text-[var(--muted-soft)]" />
                        Riwayat Shards terbaru ({summary.recentLedger.length})
                      </span>
                      <span className="text-[11.5px] font-semibold text-[var(--muted-soft)]">
                        {showLedger ? "Tutup" : "Lihat"}
                      </span>
                    </button>
                    {showLedger && (
                      <div className="border-t border-[var(--line-soft)]">
                        {summary.recentLedger.length === 0 ? (
                          <p className="py-6 text-center text-[12px] text-[var(--muted-soft)]">Belum ada riwayat transaksi.</p>
                        ) : (
                          <ul className="divide-y divide-[var(--line-soft)]">
                            {summary.recentLedger.map((entry) => (
                              <li key={entry.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[12px]">
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-[var(--foreground)]">{reasonLabel(entry.reason)}</p>
                                  <p className="text-[10.5px] text-[var(--muted-soft)]">
                                    {new Date(entry.created_at).toLocaleString("id-ID", {
                                      day: "numeric",
                                      month: "short",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </p>
                                </div>
                                <span
                                  className={`shrink-0 font-bold tabular-nums ${
                                    entry.delta >= 0 ? "text-emerald-400" : "text-rose-400"
                                  }`}
                                >
                                  {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} Shards
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: QUEST */}
              {tab === "quest" && summary && (
                <div className="space-y-4">
                  {(["daily", "weekly"] as const).map((period) => {
                    const list = summary.quests.filter((q) => q.period === period);
                    return (
                      <section key={period} className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h2 className="text-[13px] font-bold text-[var(--foreground)]">
                            {period === "daily" ? "Quest Harian" : "Quest Mingguan"}
                          </h2>
                          <span className="text-[11px] text-[var(--muted-soft)]">
                            {period === "daily" ? "Reset 00:00 WIB" : "Reset tiap Senin 00:00 WIB"}
                          </span>
                        </div>

                        <div className="divide-y divide-[var(--line-soft)] overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)]">
                          {list.map((q) => {
                            const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                            return (
                              <div key={q.slug} className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-[13px] font-bold text-[var(--foreground)]">{q.title}</p>
                                    <span className="inline-flex items-center gap-1 rounded-md border border-[var(--line-soft)] bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-amber-400">
                                      +{q.effectiveShards} <ShardIcon size={11} />
                                    </span>
                                  </div>
                                  <p className="text-[12px] text-[var(--muted)]">{q.description}</p>
                                  <div className="flex items-center gap-2.5 pt-0.5">
                                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-3)]">
                                      <div
                                        className={`h-full rounded-full ${q.claimed ? "bg-emerald-400" : "bg-[var(--accent)]"}`}
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                    <span className="shrink-0 text-[11px] font-semibold tabular-nums text-[var(--muted-soft)]">
                                      {q.progress}/{q.target}
                                    </span>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  disabled={!q.claimable || busyKey === `claim:${q.slug}`}
                                  onClick={() => void handleClaim(q.slug)}
                                  className={`min-h-[38px] shrink-0 rounded-[10px] px-4 text-[12px] font-bold sm:w-28 ${
                                    q.claimed
                                      ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                      : q.claimable
                                        ? "bg-[var(--accent)] text-white hover:opacity-90"
                                        : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]"
                                  }`}
                                >
                                  {q.claimed ? "Terklaim" : busyKey === `claim:${q.slug}` ? "…" : q.claimable ? "Klaim" : "Berjalan"}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}

              {/* TAB 3: ACHIEVEMENT */}
              {tab === "achievement" && summary && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {summary.achievements.map((a) => {
                    const pct = Math.min(100, Math.round((a.progress / Math.max(1, a.target)) * 100));
                    return (
                      <div
                        key={a.slug}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-4"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <FiAward size={15} className={a.claimed ? "text-emerald-400" : "text-amber-400"} />
                              <p className="text-[13px] font-bold text-[var(--foreground)]">{a.title}</p>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--line-soft)] bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-amber-400">
                              +{a.effectiveShards} <ShardIcon size={11} />
                            </span>
                          </div>
                          <p className="text-[12px] text-[var(--muted)]">{a.description}</p>
                          <div className="flex items-center gap-2.5 pt-1">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-3)]">
                              <div
                                className={`h-full rounded-full ${a.claimed ? "bg-emerald-400" : "bg-[var(--accent)]"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-semibold tabular-nums text-[var(--muted-soft)]">
                              {a.progress.toLocaleString("id-ID")}/{a.target.toLocaleString("id-ID")}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!a.claimable || busyKey === `claim:${a.slug}`}
                          onClick={() => void handleClaim(a.slug)}
                          className={`min-h-[38px] w-full rounded-[10px] text-[12px] font-bold ${
                            a.claimed
                              ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                              : a.claimable
                                ? "bg-[var(--accent)] text-white hover:opacity-90"
                                : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]"
                          }`}
                        >
                          {a.claimed ? "Terklaim" : busyKey === `claim:${a.slug}` ? "…" : a.claimable ? "Klaim Hadiah" : "Belum tercapai"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 4: TOKO */}
              {tab === "shop" && (
                <div className="space-y-3.5">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                    {KIND_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setKindFilter(f.id)}
                        className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-[12px] font-semibold transition-colors ${
                          kindFilter === f.id
                            ? "border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--foreground)]"
                            : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:text-[var(--foreground)]"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {filteredShopItems.length === 0 ? (
                    <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] py-12 text-center text-[12.5px] text-[var(--muted-soft)]">
                      Belum ada item di kategori ini.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                      {filteredShopItems.map((item) => {
                        const rarity = RARITY_META[item.rarity] || RARITY_META.uncommon;
                        const balance = shop?.balance ?? summary?.wallet.balance ?? 0;
                        const userLevel = shop?.level ?? summary?.profile.level ?? 1;
                        const isVip = shop?.isVip ?? summary?.profile.is_vip ?? false;
                        const isAdmin = shop?.isAdmin ?? summary?.profile.is_admin ?? false;

                        const levelLocked = !isAdmin && item.min_level > 0 && userLevel < item.min_level;
                        const vipLocked = !isAdmin && item.premium_only && !isVip;
                        const poor = !needLogin && balance < item.price;
                        const canBuy = !needLogin && !item.owned && !levelLocked && !vipLocked && !poor;

                        return (
                          <div
                            key={item.slug}
                            className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-3"
                          >
                            <div className="space-y-2.5">
                              {renderItemPreview(item)}

                              <div>
                                <p className="truncate text-[13px] font-bold text-[var(--foreground)]">{item.label}</p>
                                <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-black uppercase tracking-wide">
                                  <span className={rarity.textClass}>{rarity.label}</span>
                                  <span className="text-[var(--muted-soft)]">·</span>
                                  <span className="text-[var(--muted-soft)]">{KIND_LABELS[item.kind] || item.kind}</span>
                                </p>
                                {item.description && (
                                  <p className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-[var(--muted)]">
                                    {item.description}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              {(levelLocked || vipLocked) && !item.owned && (
                                <p className="flex items-center gap-1 text-[10.5px] font-semibold text-amber-400">
                                  <FiLock size={10} />
                                  {vipLocked ? "Khusus VIP/Premium" : `Minimal Level ${item.min_level}`}
                                </p>
                              )}

                              {item.owned ? (
                                item.slug === "banner:custom-upload" ? (
                                  <Link
                                    href="/social-settings"
                                    className="inline-flex min-h-[38px] w-full items-center justify-center rounded-[10px] border border-emerald-500/30 bg-emerald-500/10 text-[12px] font-bold text-emerald-400"
                                  >
                                    Atur di Profil →
                                  </Link>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busyKey === `equip:${item.slug}`}
                                    onClick={() => void handleEquip(item, !item.equipped)}
                                    className={`min-h-[38px] w-full rounded-[10px] text-[12px] font-bold transition-colors ${
                                      item.equipped
                                        ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/15"
                                        : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--foreground)] hover:border-[var(--line-strong)]"
                                    }`}
                                  >
                                    {busyKey === `equip:${item.slug}` ? "…" : item.equipped ? "Terpasang ✓" : "Pasang"}
                                  </button>
                                )
                              ) : (
                                <button
                                  type="button"
                                  disabled={!canBuy || busyKey === `buy:${item.slug}`}
                                  onClick={() => void handleBuy(item)}
                                  className={`inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-[10px] text-[12px] font-bold transition-opacity ${
                                    canBuy
                                      ? "bg-[var(--accent)] text-white hover:opacity-90"
                                      : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]"
                                  }`}
                                >
                                  {busyKey === `buy:${item.slug}` ? (
                                    "Membeli…"
                                  ) : needLogin ? (
                                    <>
                                      <span>{item.price.toLocaleString("id-ID")}</span>
                                      <ShardIcon size={12} className="text-amber-400" />
                                    </>
                                  ) : (
                                    <>
                                      <span>Beli · {item.price.toLocaleString("id-ID")}</span>
                                      <ShardIcon size={12} className={canBuy ? "text-white" : "text-amber-400"} />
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

              {/* TAB 5: INVENTARIS */}
              {tab === "inventory" && summary && (
                <div className="space-y-3.5">
                  {ownedItems.length === 0 ? (
                    <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] px-4 py-12 text-center">
                      <FiPackage size={24} className="mx-auto text-[var(--muted-soft)]" />
                      <p className="mt-2.5 text-[13.5px] font-bold text-[var(--foreground)]">Inventaris masih kosong</p>
                      <p className="mt-1 text-[12px] text-[var(--muted)]">
                        Kumpulkan Shards dari check-in dan quest lalu tukarkan kosmetik di Toko.
                      </p>
                      <button
                        type="button"
                        onClick={() => switchTab("shop")}
                        className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-4 text-[12px] font-bold text-white"
                      >
                        <FiShoppingBag size={13} /> Buka Toko
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                      {ownedItems.map((item) => {
                        const rarity = RARITY_META[item.rarity] || RARITY_META.uncommon;
                        return (
                          <div
                            key={item.slug}
                            className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-3"
                          >
                            <div className="space-y-2.5">
                              {renderItemPreview(item)}
                              <div>
                                <p className="truncate text-[13px] font-bold text-[var(--foreground)]">{item.label}</p>
                                <p className="mt-0.5 text-[10px] font-black uppercase tracking-wide">
                                  <span className={rarity.textClass}>{rarity.label}</span>
                                  <span className="mx-1 text-[var(--muted-soft)]">·</span>
                                  <span className="text-[var(--muted-soft)]">{KIND_LABELS[item.kind] || item.kind}</span>
                                </p>
                              </div>
                            </div>

                            {item.slug === "banner:custom-upload" ? (
                              <Link
                                href="/social-settings"
                                className="inline-flex min-h-[38px] w-full items-center justify-center rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] text-[12px] font-bold text-[var(--foreground)]"
                              >
                                Atur Banner di Profil →
                              </Link>
                            ) : (
                              <button
                                type="button"
                                disabled={busyKey === `equip:${item.slug}`}
                                onClick={() => void handleEquip(item, !item.equipped)}
                                className={`min-h-[38px] w-full rounded-[10px] text-[12px] font-bold transition-colors ${
                                  item.equipped
                                    ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/15"
                                    : "bg-[var(--accent)] text-white hover:opacity-90"
                                }`}
                              >
                                {busyKey === `equip:${item.slug}` ? "…" : item.equipped ? "Lepas" : "Pasang"}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
