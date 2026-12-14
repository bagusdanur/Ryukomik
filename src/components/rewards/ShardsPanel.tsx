"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FiCheck, FiChevronDown, FiChevronUp, FiGift, FiImage, FiLock, FiSlash, FiUnlock, FiZap } from "react-icons/fi";
import { FaCrown, FaFire, FaGem } from "react-icons/fa";
import { getSession } from "@/lib/auth/getSession";
import UserAvatar from "@/components/UserAvatar";
import ShardIcon from "@/components/rewards/ShardIcon";
import ProfileTitleBadge from "@/components/rewards/ProfileTitleBadge";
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

function reasonLabel(reason: string) {
  switch (reason) {
    case "checkin": return "Absen harian";
    case "streak": return "Bonus streak";
    case "quest": return "Klaim misi";
    case "achievement": return "Pencapaian";
    case "purchase": return "Beli item";
    case "admin_adjust": return "Penyesuaian admin";
    default: return reason;
  }
}

/**
 * Panel Shards orisinal Ryukomik — flat, mobile-first, menyatu di halaman Komunitas.
 * Hanya 2 mode bersih: "Misi" (absen + misi + pencapaian) dan "Toko" (katalog + filter Milikku).
 */
export default function ShardsPanel({ initialMode = "misi" }: { initialMode?: PanelMode }) {
  const [mode, setMode] = useState<PanelMode>(initialMode);
  const [filter, setFilter] = useState<ShopFilter>("all");
  const [loading, setLoading] = useState(true);
  const [needLogin, setNeedLogin] = useState(false);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [shop, setShop] = useState<ShopData | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [openAch, setOpenAch] = useState(false);
  const [openHistory, setOpenHistory] = useState(false);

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
      setError("Gagal memuat data Shards.");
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
        error?: string;
      } | null;
      if (!res.ok) { setError(json?.error || "Gagal absen harian."); return; }
      if (json?.already_checked_in) {
        setNotice("Kamu sudah absen hari ini.");
      } else {
        const extra = json?.streak_bonus ? ` (termasuk bonus streak +${json.streak_bonus})` : "";
        setNotice(`Absen sukses: +${json?.shards_awarded ?? 5} Shards & +${json?.xp_awarded ?? 10} XP${extra}.`);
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
      if (!res.ok || !json?.ok) { setError(json?.message || json?.error || "Gagal klaim."); return; }
      setNotice(json.message || "Berhasil diklaim.");
      await loadAll();
    } finally {
      setBusyKey(null);
    }
  };

  const handleBuy = async (item: ShopItem) => {
    if (!window.confirm(`Beli "${item.label}" seharga ${item.price.toLocaleString("id-ID")} Shards?`)) return;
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
      if (!res.ok || !json?.ok) { setError(json?.message || json?.error || "Gagal membeli item."); return; }
      setNotice(`${item.label} berhasil dibeli.`);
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
      if (!res.ok || !json?.ok) { setError(json?.message || json?.error || "Gagal memasang item."); return; }
      setNotice(equip ? `${item.label} dipasang.` : `${item.label} dilepas.`);
      await loadAll();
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
          <UserAvatar src={avatarUrl} name={username} size={48} border={borderId} />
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
            className="w-full truncate rounded-lg border px-2.5 py-1.5 text-center text-[11px] font-semibold text-[var(--foreground)]"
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
              ? { backgroundColor: preset.bg, backgroundImage: bannerPresetSvgDataUri(preset), backgroundSize: "36px 36px" }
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
      <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] py-12 text-center text-[12.5px] text-[var(--muted-soft)]">
        Memuat Shards…
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Bar Saldo + Absen Harian Ringkas (1 baris, orisinal Ryukomik) */}
      <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-4">
        {needLogin || !summary ? (
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-[13.5px] font-bold text-[var(--foreground)]">Shards Komunitas</p>
              <p className="mt-0.5 text-[12px] text-[var(--muted)]">
                Masuk untuk absen harian, klaim misi baca &amp; komunitas, lalu tukar kosmetik profil.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[var(--accent)] px-4 text-[12px] font-bold text-white"
            >
              Masuk
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] text-amber-400">
                  <ShardIcon size={20} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[20px] font-black leading-none tabular-nums text-[var(--foreground)]">
                      {summary.wallet.balance.toLocaleString("id-ID")}
                    </span>
                    <span className="text-[11.5px] font-bold text-[var(--muted-soft)]">Shards</span>
                    {summary.profile.is_vip && (
                      <span className="rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-black text-amber-400">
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
                className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-4 text-[12px] font-bold transition-opacity ${
                  summary.wallet.checked_in_today
                    ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                    : "bg-[var(--accent)] text-white hover:opacity-90 disabled:opacity-50"
                }`}
              >
                {summary.wallet.checked_in_today ? (
                  <>
                    <FiCheck size={14} /> Sudah absen hari ini
                  </>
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

            {/* Info Level & XP + Bonus Streak Berikutnya */}
            <div className="grid grid-cols-1 gap-2.5 border-t border-[var(--line-soft)] pt-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[var(--foreground)]">
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-[var(--accent)] px-1.5 text-[10px] font-black text-white tabular-nums">
                      {summary.profile.level}
                    </span>
                    <span className="truncate">
                      {resolveProfileTitle(summary.profile.profile_title)?.label || levelRankTitle(summary.profile.level)}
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
                  Total <strong className="font-semibold text-[var(--foreground)]">{summary.profile.xp.toLocaleString("id-ID")} XP</strong> · butuh{" "}
                  <strong className="font-semibold text-[var(--accent-2)]">{summary.profile.xpNextLevel - summary.profile.xpInLevel} XP</strong> ke Lv {summary.profile.level + 1}
                </p>
              </div>

              <div className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--foreground)]">
                    <FaFire size={13} className="shrink-0 text-orange-400" />
                    <span>Bonus Streak</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10.5px] font-bold text-amber-400 tabular-nums">
                    <FiGift size={11} /> Hari ke-{summary.wallet.next_milestone.day} → +{summary.wallet.next_milestone.bonus}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                  {[
                    { day: 7, bonus: summary.profile.is_vip ? 100 : 50, color: "text-emerald-400", border: "border-emerald-500/30 bg-emerald-500/10" },
                    { day: 14, bonus: summary.profile.is_vip ? 150 : 75, color: "text-cyan-400", border: "border-cyan-500/30 bg-cyan-500/10" },
                    { day: 30, bonus: summary.profile.is_vip ? 300 : 150, color: "text-amber-400", border: "border-amber-500/35 bg-amber-500/10" },
                  ].map((m) => {
                    const reached = summary.wallet.streak_days >= m.day;
                    const isNext = summary.wallet.next_milestone.day === m.day;
                    return (
                      <div
                        key={m.day}
                        className={`rounded-lg border px-2 py-1.5 text-center ${
                          isNext || reached ? m.border : "border-[var(--line-soft)] bg-[var(--surface-1)]"
                        }`}
                      >
                        <p className="text-[10px] font-bold uppercase text-[var(--muted-soft)]">Hari {m.day}</p>
                        <p className={`mt-0.5 inline-flex items-center justify-center gap-0.5 text-[11.5px] font-black tabular-nums ${m.color}`}>
                          +{m.bonus} <ShardIcon size={10} />
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Info Keuntungan VIP / Premium — ikon berwarna & scannable */}
            <div className="rounded-xl border border-amber-500/25 bg-[var(--surface-0)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase text-black">
                    <FaCrown size={10} /> VIP
                  </span>
                  <span className="text-[12.5px] font-bold text-[var(--foreground)]">Keuntungan VIP / Premium</span>
                </div>
                {summary.profile.is_vip ? (
                  <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400">
                    VIP Aktif ✓
                  </span>
                ) : (
                  <Link
                    href="/premium"
                    className="inline-flex min-h-[30px] items-center rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 text-[11px] font-bold text-amber-300 transition-colors hover:bg-amber-500/20"
                  >
                    Lihat VIP →
                  </Link>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-2 text-[11.5px] font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <FiZap size={12} className="shrink-0 text-amber-400" />
                  <span>XP <strong className="text-amber-400">×1.5</strong></span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <ShardIcon size={12} className="text-cyan-400" />
                  <span>Shards <strong className="text-cyan-400">×2</strong></span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <FiSlash size={12} className="shrink-0 text-rose-400" />
                  <span>Bebas iklan</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <FaCrown size={11} className="shrink-0 text-yellow-400" />
                  <span>Badge VIP</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <FaGem size={11} className="shrink-0 text-violet-400" />
                  <span>Frame eksklusif VIP</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--foreground)]">
                  <FiUnlock size={12} className="shrink-0 text-emerald-400" />
                  <span>Akses awal chapter</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-soft)] pt-2.5 text-[11px] text-[var(--muted-soft)]">
              <span>100% kosmetik — chapter tetap gratis dibaca semua member.</span>
              <Link href="/border" className="font-bold text-[var(--accent-2)] hover:underline">
                Galeri Border →
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* 2-Mode Flat Switcher: Misi | Toko Kosmetik */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-1">
        <button
          type="button"
          onClick={() => setMode("misi")}
          className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-[12px] font-bold transition-colors ${
            mode === "misi"
              ? "bg-[var(--surface-3)] text-[var(--foreground)]"
              : "text-[var(--muted-soft)] hover:text-[var(--foreground)]"
          }`}
        >
          <span>Misi &amp; Pencapaian</span>
          {claimableCount > 0 && (
            <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-black text-white tabular-nums">
              {claimableCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setMode("toko")}
          className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-[12px] font-bold transition-colors ${
            mode === "toko"
              ? "bg-[var(--surface-3)] text-[var(--foreground)]"
              : "text-[var(--muted-soft)] hover:text-[var(--foreground)]"
          }`}
        >
          <span>Toko Kosmetik</span>
          {summary && summary.ownedCount > 0 && (
            <span className="text-[11px] font-semibold text-[var(--muted-soft)] tabular-nums">
              ({summary.ownedCount})
            </span>
          )}
        </button>
      </div>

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

      {/* MODE 1: MISI & PENCAPAIAN */}
      {mode === "misi" && summary && (
        <div className="space-y-3.5">
          {(["daily", "weekly"] as const).map((period) => {
            const list = summary.quests.filter((q) => q.period === period);
            return (
              <div key={period} className="overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)]">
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
                              className={`h-full rounded-full ${q.claimed ? "bg-emerald-400" : "bg-[var(--accent)]"}`}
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
                              ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                              : q.claimable
                                ? "bg-[var(--accent)] text-white hover:opacity-90"
                                : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]"
                          }`}
                        >
                          {q.claimed ? (
                            "Selesai"
                          ) : busyKey === `claim:${q.slug}` ? (
                            "…"
                          ) : (
                            <>
                              +{q.effectiveShards} <ShardIcon size={11} className={q.claimable ? "text-white" : "text-amber-400"} />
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

          {/* Pencapaian Permanen (Collapsible agar mobile tetap ringkas) */}
          <div className="overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)]">
            <button
              type="button"
              onClick={() => setOpenAch((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[12.5px] font-bold text-[var(--foreground)]"
            >
              <span>
                Pencapaian Permanen ({summary.achievements.filter((a) => a.claimed).length}/{summary.achievements.length})
              </span>
              <span className="text-[var(--muted-soft)]">{openAch ? <FiChevronUp size={15} /> : <FiChevronDown size={15} />}</span>
            </button>
            {openAch && (
              <div className="divide-y divide-[var(--line-soft)] border-t border-[var(--line-soft)]">
                {summary.achievements.map((a) => (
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
                          ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                          : a.claimable
                            ? "bg-[var(--accent)] text-white hover:opacity-90"
                            : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]"
                      }`}
                    >
                      {a.claimed ? "Terklaim" : `+${a.effectiveShards}`}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Riwayat Shards (Collapsible) */}
          <div className="overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)]">
            <button
              type="button"
              onClick={() => setOpenHistory((v) => !v)}
              className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[12.5px] font-bold text-[var(--foreground)]"
            >
              <span>Riwayat Shards ({summary.recentLedger.length})</span>
              <span className="text-[var(--muted-soft)]">{openHistory ? <FiChevronUp size={15} /> : <FiChevronDown size={15} />}</span>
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
                          {new Date(r.created_at).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                      <span className={`shrink-0 font-bold tabular-nums ${r.delta >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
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

      {/* Tabel Aturan Transparan: Cara Mendapat XP & Shards (tampil di mode Misi) */}
      {mode === "misi" && (
        <div className="overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)]">
          <div className="border-b border-[var(--line-soft)] px-4 py-3">
            <p className="text-[13px] font-bold text-[var(--foreground)]">Cara Mendapat XP &amp; Shards</p>
            <p className="mt-0.5 text-[11px] text-[var(--muted-soft)]">
              Dibatasi keras per hari (maks. 55 Shards/hari normal · 110 VIP) supaya kosmetik tetap langka &amp; bernilai jangka panjang (7–30 hari menabung per item).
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
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-400">+5</td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-[var(--muted-soft)]">1×/hari</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--foreground)]">Baca chapter unik</p>
                    <p className="text-[10.5px] text-[var(--muted-soft)]">Chapter sama hanya dihitung sekali (klaim di Misi 5 &amp; 15 ch)</p>
                  </td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-[var(--foreground)]">+5</td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-400">+30</td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-[var(--muted-soft)]">Misi harian</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--foreground)]">Menulis komentar</p>
                    <p className="text-[10.5px] text-[var(--muted-soft)]">Minimal 10 karakter asli (tanpa @mention)</p>
                  </td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-[var(--foreground)]">+10</td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-400">+10</td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-[var(--muted-soft)]">2×/hari</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--foreground)]">Like post anggota lain</p>
                    <p className="text-[10.5px] text-[var(--muted-soft)]">Like post sendiri &amp; spam like-unlike tidak dihitung</p>
                  </td>
                  <td className="px-2.5 py-2.5 text-right text-[var(--muted-soft)]">—</td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-400">+5</td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-[var(--muted-soft)]">3×/hari</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--foreground)]">Postingan komunitas</p>
                    <p className="text-[10.5px] text-[var(--muted-soft)]">Buat postingan baru di timeline Komunitas</p>
                  </td>
                  <td className="px-2.5 py-2.5 text-right text-[var(--muted-soft)]">—</td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-400">+5</td>
                  <td className="px-4 py-2.5 text-right text-[11px] text-[var(--muted-soft)]">1×/hari</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-[var(--foreground)]">Bonus streak &amp; Misi mingguan</p>
                    <p className="text-[10.5px] text-[var(--muted-soft)]">Streak ke-7 (+50), ke-14 (+75), ke-30 (+150) · Mingguan (+100)</p>
                  </td>
                  <td className="px-2.5 py-2.5 text-right text-[var(--muted-soft)]">—</td>
                  <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-amber-400">+50–150</td>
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
                onClick={() => setFilter(f.id)}
                className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-[12px] font-semibold transition-colors ${
                  filter === f.id
                    ? "border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--foreground)]"
                    : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {visibleItems.length === 0 ? (
            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] py-10 text-center text-[12px] text-[var(--muted-soft)]">
              {filter === "owned" ? "Kamu belum membeli item kosmetik apa pun." : "Belum ada item di kategori ini."}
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
                    className="flex flex-col justify-between gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-3"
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
                        <p className="flex items-center gap-1 text-[10.5px] font-semibold text-amber-400">
                          <FiLock size={10} />
                          {vipLocked ? "Khusus VIP" : `Minimal Lv ${item.min_level}`}
                        </p>
                      )}

                      {item.owned ? (
                        item.slug === "banner:custom-upload" ? (
                          <Link
                            href="/social-settings"
                            className="inline-flex min-h-[36px] w-full items-center justify-center rounded-[10px] border border-emerald-500/30 bg-emerald-500/10 text-[11.5px] font-bold text-emerald-400"
                          >
                            Atur di Profil →
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled={busyKey === `equip:${item.slug}`}
                            onClick={() => void handleEquip(item, !item.equipped)}
                            className={`min-h-[36px] w-full rounded-[10px] text-[11.5px] font-bold ${
                              item.equipped
                                ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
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
                          className={`inline-flex min-h-[36px] w-full items-center justify-center gap-1 rounded-[10px] text-[11.5px] font-bold ${
                            canBuy
                              ? "bg-[var(--accent)] text-white hover:opacity-90"
                              : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]"
                          }`}
                        >
                          {busyKey === `buy:${item.slug}` ? (
                            "…"
                          ) : (
                            <>
                              <span>{item.price.toLocaleString("id-ID")}</span>
                              <ShardIcon size={11} className={canBuy ? "text-white" : "text-amber-400"} />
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
    </div>
  );
}
