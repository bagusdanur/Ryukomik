"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FiImage, FiLock, FiShoppingBag } from "react-icons/fi";
import { FaCrown } from "react-icons/fa";
import UserAvatar from "@/components/UserAvatar";
import AchievementEmblemsPanel from "@/components/achievements/AchievementEmblemsPanel";
import ProfileTitleBadge from "@/components/rewards/ProfileTitleBadge";
import CommentBubbleDecor from "@/components/rewards/CommentBubbleDecor";
import ShardIcon from "@/components/rewards/ShardIcon";
import { AVATAR_BORDERS, type AvatarBorder } from "@/lib/avatarBorders";
import {
  BANNER_PRESETS,
  COMMENT_BUBBLES,
  EXCLUSIVE_BANNERS,
  KIND_LABELS,
  NAME_COLORS,
  RARITY_META,
  bannerPresetSvgDataUri,
  defaultExclusiveBannerForRole,
  type BannerPresetId,
  type CommentBubbleId,
  type CosmeticKind,
  type CosmeticRarity,
  type ExclusiveBanner,
  type NameColorId,
  type ProfileTitleId,
} from "@/lib/cosmetics";
import { getSession } from "@/lib/auth/getSession";

export type InventoryCategory = "all" | CosmeticKind | "emblems";

type ShopCosmeticItem = {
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

export type EquippedCosmeticsSnapshot = {
  avatar_border?: string | null;
  name_color?: string | null;
  comment_bubble?: string | null;
  banner_preset?: string | null;
  profile_title?: string | null;
  equipped_emblems?: string[];
};

const CATEGORIES: Array<{ key: InventoryCategory; label: string }> = [
  { key: "all", label: "Semua" },
  { key: "emblems", label: "Lencana" },
  { key: "border", label: "Frame" },
  { key: "name_color", label: "Warna Nama" },
  { key: "comment_bubble", label: "Gelembung" },
  { key: "banner", label: "Banner" },
  { key: "title", label: "Gelar" },
];

function isValidCategory(value: string | null): value is InventoryCategory {
  return (
    value === "all" ||
    value === "emblems" ||
    value === "border" ||
    value === "name_color" ||
    value === "comment_bubble" ||
    value === "banner" ||
    value === "title"
  );
}

export default function BorderGallery({
  embedded = false,
  onEquippedChange,
}: {
  /** Jika true, dipakai di dalam /social-settings (tanpa footer & tanpa ubah URL). */
  embedded?: boolean;
  /** Callback live ketika user memasang/melepas kosmetik agar pratinjau profil ikut update instan. */
  onEquippedChange?: (patch: EquippedCosmeticsSnapshot) => void;
}) {
  const [cat, setCat] = useState<InventoryCategory>("all");
  const [loading, setLoading] = useState(true);
  const [needLogin, setNeedLogin] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [marathonRank, setMarathonRank] = useState(0);
  const [shardBalance, setShardBalance] = useState(0);
  const [username, setUsername] = useState("Member");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [activeBorder, setActiveBorder] = useState<string | null>(null);
  const [activeBannerPreset, setActiveBannerPreset] = useState<string | null>(null);
  const [activeBannerUrl, setActiveBannerUrl] = useState<string | null>(null);
  const [shopItems, setShopItems] = useState<ShopCosmeticItem[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [emblemCounts, setEmblemCounts] = useState<{ unlocked: number; total: number } | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  // Baca kategori terakhir dari URL bila standalone (/border?cat=...)
  useEffect(() => {
    if (embedded || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const initial = params.get("cat");
    if (isValidCategory(initial)) setCat(initial);
  }, [embedded]);

  const selectCategory = (next: InventoryCategory) => {
    setCat(next);
    if (!embedded && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "all") url.searchParams.delete("cat");
      else url.searchParams.set("cat", next);
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  };

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setNeedLogin(true);
        setLoading(false);
        return;
      }

      const headers: HeadersInit = { Authorization: `Bearer ${token}` };
      const [shopRes, profileRes] = await Promise.all([
        fetch("/api/rewards/shop", { cache: "no-store", headers }),
        fetch("/api/social/me/profile", { cache: "no-store", headers }),
      ]);

      if (shopRes.ok) {
        const sj = (await shopRes.json()) as {
          balance?: number;
          isAdmin?: boolean;
          isVip?: boolean;
          items?: ShopCosmeticItem[];
        };
        setShardBalance(Number(sj.balance ?? 0));
        setShopItems(sj.items || []);
        if (typeof sj.isAdmin === "boolean") setIsAdmin(sj.isAdmin);
        if (typeof sj.isVip === "boolean") setIsPremium(sj.isVip);
      }

      if (profileRes.status === 401) {
        setNeedLogin(true);
        return;
      }

      if (profileRes.ok) {
        const data = (await profileRes.json()) as {
          is_admin?: boolean;
          is_staff?: boolean;
          marathon_rank?: number;
          profile?: {
            username?: string;
            avatar_url?: string | null;
            role?: string | null;
            is_premium?: boolean;
            avatar_border?: string | null;
            banner_preset?: string | null;
            banner_url?: string | null;
          } | null;
        };
        setNeedLogin(false);
        setIsAdmin(Boolean(data.is_admin));
        setIsStaff(Boolean(data.is_staff));
        setIsPremium(Boolean(data.profile?.is_premium));
        setUserRole(data.profile?.role ?? null);
        setMarathonRank(Number(data.marathon_rank) || 0);
        setUsername(data.profile?.username || "Member");
        setAvatarUrl(data.profile?.avatar_url ?? null);
        setActiveBorder(data.profile?.avatar_border ?? null);
        setActiveBannerPreset(data.profile?.banner_preset ?? null);
        setActiveBannerUrl(data.profile?.banner_url ?? null);
      }
    } catch {
      /* non-fatal */
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  // Daftar item Shards yang dimiliki user
  const ownedShopItems = useMemo(() => shopItems.filter((item) => item.owned), [shopItems]);

  // Frame spesial non-shop: Premium (VIP) & Juara Marathon
  const specialBorders = useMemo<AvatarBorder[]>(() => {
    return Object.values(AVATAR_BORDERS).filter((b) => !b.hidden && (b.premiumOnly || b.rankOnly));
  }, []);

  const accessibleSpecialBorders = useMemo(() => {
    return specialBorders.filter((b) => {
      if (b.premiumOnly) return isPremium || isAdmin;
      if (b.rankOnly) return marathonRank === b.rankOnly || isAdmin;
      return false;
    });
  }, [specialBorders, isPremium, isAdmin, marathonRank]);

  const lockedPremiumBorders = useMemo(() => {
    if (isPremium || isAdmin) return [];
    return specialBorders.filter((b) => b.premiumOnly);
  }, [specialBorders, isPremium, isAdmin]);

  // Banner spesial non-shop: VIP, Staff, Admin (selalu tampil di Inventaris bagi pemilik hak akses)
  const accessibleExclusiveBanners = useMemo<ExclusiveBanner[]>(() => {
    return Object.values(EXCLUSIVE_BANNERS).filter((b) => {
      if (b.roleOnly === "admin") return isAdmin;
      if (b.roleOnly === "staff") return isStaff || isAdmin;
      if (b.premiumOnly) return isPremium || isAdmin;
      return false;
    });
  }, [isAdmin, isStaff, isPremium]);

  const lockedVipBanner = useMemo(() => {
    if (isPremium || isAdmin) return null;
    return EXCLUSIVE_BANNERS["exclusive-vip"];
  }, [isPremium, isAdmin]);

  // Banner eksklusif mana yang sedang aktif tampil (termasuk fallback default VIP/Staff/Admin)
  const effectiveActiveExclusiveBannerId = useMemo(() => {
    if (activeBannerPreset && Object.hasOwn(EXCLUSIVE_BANNERS, activeBannerPreset)) {
      return activeBannerPreset;
    }
    if (!activeBannerPreset && !activeBannerUrl) {
      return defaultExclusiveBannerForRole({
        role: isAdmin ? "admin" : isStaff ? "staff" : userRole,
        is_premium: isPremium,
      });
    }
    return null;
  }, [activeBannerPreset, activeBannerUrl, isAdmin, isStaff, userRole, isPremium]);

  const isPlainDefaultBannerActive =
    activeBannerPreset === "none" || (!activeBannerPreset && !activeBannerUrl && !effectiveActiveExclusiveBannerId);

  const countForCategory = useCallback(
    (key: InventoryCategory) => {
      if (key === "emblems") {
        return emblemCounts ? `${emblemCounts.unlocked}/${emblemCounts.total}` : 40;
      }
      if (key === "all") {
        return ownedShopItems.length + accessibleSpecialBorders.length + accessibleExclusiveBanners.length;
      }
      if (key === "border") {
        return ownedShopItems.filter((i) => i.kind === "border").length + accessibleSpecialBorders.length;
      }
      if (key === "banner") {
        return ownedShopItems.filter((i) => i.kind === "banner").length + accessibleExclusiveBanners.length;
      }
      return ownedShopItems.filter((i) => i.kind === key).length;
    },
    [ownedShopItems, accessibleSpecialBorders, accessibleExclusiveBanners, emblemCounts],
  );

  const visibleOwnedItems = useMemo(() => {
    if (cat === "all") return ownedShopItems;
    return ownedShopItems.filter((i) => i.kind === cat);
  }, [ownedShopItems, cat]);

  const showBorderExtras = cat === "all" || cat === "border";
  const showBannerExtras =
    (cat === "all" && accessibleExclusiveBanners.length > 0) || cat === "banner";

  // Pasang/lepas border spesial (default, VIP, Marathon) via /api/social/me/profile
  async function applySpecialBorder(borderId: string | null, label: string) {
    const key = `special:${borderId ?? "default"}`;
    setBusyKey(key);
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) {
        setNeedLogin(true);
        return;
      }

      setActiveBorder(borderId);
      setShopItems((prev) => prev.map((i) => (i.kind === "border" ? { ...i, equipped: false } : i)));
      onEquippedChange?.({ avatar_border: borderId });

      const res = await fetch("/api/social/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ avatar_border: borderId }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);

      showToast(borderId ? `Frame ${label} dipasang.` : "Frame avatar dilepas.");
      void loadData(true);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal menyimpan frame.", true);
      void loadData(true);
    } finally {
      setBusyKey(null);
    }
  }

  // Pasang/lepas banner eksklusif VIP/Staff/Admin atau default polos via /api/social/me/profile
  async function applySpecialBanner(presetValue: string, label: string) {
    const key = `banner:${presetValue}`;
    setBusyKey(key);
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) {
        setNeedLogin(true);
        return;
      }

      setActiveBannerPreset(presetValue);
      setShopItems((prev) => prev.map((i) => (i.kind === "banner" ? { ...i, equipped: false } : i)));
      onEquippedChange?.({ banner_preset: presetValue });

      const res = await fetch("/api/social/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ banner_preset: presetValue }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);

      showToast(presetValue === "none" ? "Banner dikembalikan ke polos." : `${label} dipasang.`);
      void loadData(true);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal menyimpan banner.", true);
      void loadData(true);
    } finally {
      setBusyKey(null);
    }
  }

  // Pasang/lepas kosmetik milik user via /api/rewards/inventory/equip
  async function toggleCosmetic(item: ShopCosmeticItem, equip: boolean) {
    setBusyKey(item.slug);
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) {
        setNeedLogin(true);
        return;
      }

      setShopItems((prev) =>
        prev.map((it) => {
          if (it.kind !== item.kind) return it;
          if (it.slug === item.slug) return { ...it, equipped: equip };
          return { ...it, equipped: false };
        }),
      );

      const p = item.payload || {};
      const patch: EquippedCosmeticsSnapshot = {};
      if (item.kind === "border") {
        const nextId = equip ? String(p.borderId || item.slug.replace(/^border:/, "")) : null;
        setActiveBorder(nextId);
        patch.avatar_border = nextId;
      } else if (item.kind === "name_color") {
        patch.name_color = equip ? String(p.colorId || item.slug.replace(/^name:/, "")) : null;
      } else if (item.kind === "comment_bubble") {
        patch.comment_bubble = equip ? String(p.bubbleId || item.slug.replace(/^bubble:/, "")) : null;
      } else if (item.kind === "banner" && item.slug !== "banner:custom-upload") {
        const nextBanner = equip ? String(p.bannerId || item.slug.replace(/^banner:/, "")) : null;
        setActiveBannerPreset(nextBanner);
        patch.banner_preset = nextBanner;
      } else if (item.kind === "title") {
        patch.profile_title = equip ? String(p.titleId || item.slug.replace(/^title:/, "")) : null;
      }
      onEquippedChange?.(patch);

      const res = await fetch("/api/rewards/inventory/equip", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ slug: item.slug, equip }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || json.error || `HTTP ${res.status}`);

      showToast(equip ? `${item.label} dipasang.` : `${item.label} dilepas.`);
      void loadData(true);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal mengubah kosmetik.", true);
      void loadData(true);
    } finally {
      setBusyKey(null);
    }
  }

  const renderCosmeticPreview = (item: ShopCosmeticItem) => {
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
        if (activeBannerUrl && activeBannerUrl.startsWith("https://")) {
          return (
            <div className="relative h-20 overflow-hidden rounded-lg border border-[var(--line-strong)] bg-[var(--surface-0)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeBannerUrl}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover opacity-75"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
              <span className="absolute bottom-1 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9.5px] font-bold text-white/90">
                Profil · Komentar · Sosial
              </span>
            </div>
          );
        }
        return (
          <div className="flex h-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--line-strong)] bg-[var(--surface-0)] px-2 text-center text-[var(--muted)]">
            <FiImage size={15} />
            <span className="text-[10px] font-semibold leading-tight">Link Gambar / GIF Sendiri</span>
            <span className="text-[9px] text-[var(--muted-soft)]">Profil · Komentar · Sosial</span>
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
      <div className="rk-card rounded-xl py-10 text-center text-[12.5px] text-[var(--muted-soft)]">
        Memuat Inventaris…
      </div>
    );
  }

  if (needLogin) {
    return (
      <div className="rk-card flex flex-col items-center gap-3 rounded-xl p-6 text-center">
        <p className="text-[13.5px] font-bold text-[var(--foreground)]">Masuk untuk membuka Inventaris</p>
        <p className="text-[12px] text-[var(--muted)]">
          Semua frame avatar, warna nama, gelembung komentar, banner, dan gelar milikmu tersimpan di sini.
        </p>
        <Link
          href="/komunitas?tab=shards&view=toko"
          className="rk-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] px-4 text-[12px] font-bold"
        >
          <FiShoppingBag size={13} /> Lihat Toko Shards
        </Link>
      </div>
    );
  }

  const totalOwned = ownedShopItems.length + accessibleSpecialBorders.length + accessibleExclusiveBanners.length;

  return (
    <div className="space-y-4">
      {/* Ringkasan Inventaris (standalone) */}
      {!embedded && (
        <div className="rk-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5">
          <div className="flex items-center gap-3">
            <UserAvatar src={avatarUrl} name={username} size={44} border={activeBorder} />
            <div>
              <p className="text-[13px] font-bold text-[var(--foreground)]">{totalOwned} kosmetik siap pakai</p>
              <p className="text-[11px] text-[var(--muted-soft)]">
                {isPremium ? "Akses VIP aktif · " : ""}
                Saldo{" "}
                <span className="font-bold text-amber-500 tabular-nums">
                  {shardBalance.toLocaleString("id-ID")} Shards
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/komunitas?tab=shards&view=toko"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 text-[11.5px] font-bold text-amber-500 transition-colors hover:border-[var(--line-strong)]"
            >
              <ShardIcon size={12} />
              <span className="tabular-nums">{shardBalance.toLocaleString("id-ID")}</span>
            </Link>
            <Link
              href="/social-settings"
              className="inline-flex min-h-[34px] items-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 text-[11.5px] font-bold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)]"
            >
              Atur Profil
            </Link>
          </div>
        </div>
      )}

      {/* Filter kategori */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        {CATEGORIES.map((c) => {
          const count = countForCategory(c.key);
          const active = cat === c.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => selectCategory(c.key)}
              className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-[11.5px] font-bold transition-colors ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
              }`}
            >
              {c.label}
              <span className={`ml-1.5 tabular-nums ${active ? "text-white/80" : "text-[var(--muted-soft)]"}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bagian Frame Khusus (Default + VIP + Juara Marathon) */}
      {showBorderExtras && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-soft)]">
              Frame Dasar &amp; Eksklusif
            </p>
            {activeBorder && (
              <button
                type="button"
                disabled={busyKey === "special:default"}
                onClick={() => void applySpecialBorder(null, "Default")}
                className="text-[11px] font-bold text-[var(--muted)] underline-offset-2 hover:text-[var(--foreground)] hover:underline"
              >
                Lepas frame aktif
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {/* Opsi Default (Tanpa Frame) */}
            <div
              className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition-colors ${
                !activeBorder
                  ? "border-[var(--line-strong)] bg-[var(--surface-1)]"
                  : "border-[var(--line-soft)] bg-[var(--surface-1)]"
              }`}
            >
              <div className="space-y-2">
                <div className="flex h-20 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]">
                  <UserAvatar src={avatarUrl} name={username} size={46} border={null} />
                </div>
                <div>
                  <p className="truncate text-[12px] font-bold text-[var(--foreground)]">Default</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-soft)]">
                    Gratis · Frame
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={!activeBorder || busyKey === "special:default"}
                onClick={() => void applySpecialBorder(null, "Default")}
                className={`min-h-[34px] w-full rounded-[10px] text-[11.5px] font-bold transition-colors ${
                  !activeBorder
                    ? "cursor-default border border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--muted)]"
                    : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--foreground)] hover:border-[var(--line-strong)]"
                }`}
              >
                {!activeBorder ? "Terpasang" : busyKey === "special:default" ? "…" : "Pakai Default"}
              </button>
            </div>

            {/* Frame VIP & Marathon yang terbuka untuk user */}
            {accessibleSpecialBorders.map((border) => {
              const equipped = activeBorder === border.id;
              const isBusy = busyKey === `special:${border.id}`;
              return (
                <div
                  key={border.id}
                  className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition-colors ${
                    equipped
                      ? "border-[var(--line-strong)] bg-[var(--surface-1)]"
                      : "border-[var(--line-soft)] bg-[var(--surface-1)]"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex h-20 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]">
                      <UserAvatar src={avatarUrl} name={username} size={46} border={border.id} />
                    </div>
                    <div>
                      <p className="flex items-center gap-1 truncate text-[12px] font-bold text-[var(--foreground)]">
                        <span className="truncate">{border.label}</span>
                        {border.premiumOnly && <FaCrown size={10} className="shrink-0 text-amber-500" />}
                      </p>
                      <p className="text-[10px] font-black uppercase tracking-wide text-amber-500">
                        {border.premiumOnly ? "Eksklusif VIP" : `Juara ${border.rankOnly} Marathon`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void applySpecialBorder(equipped ? null : border.id, border.label)}
                    className={`min-h-[34px] w-full rounded-[10px] text-[11.5px] font-bold transition-colors ${
                      equipped
                        ? "border border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--muted)] hover:text-[var(--foreground)]"
                        : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--foreground)] hover:border-[var(--line-strong)]"
                    }`}
                  >
                    {isBusy ? "…" : equipped ? "Terpasang" : "Pasang"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bagian Banner Eksklusif (VIP / Staff / Admin + Default Polos) */}
      {showBannerExtras && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-soft)]">
              Banner Dasar &amp; Eksklusif
            </p>
            {!isPlainDefaultBannerActive && (
              <button
                type="button"
                disabled={busyKey === "banner:none"}
                onClick={() => void applySpecialBanner("none", "Polos")}
                className="text-[11px] font-bold text-[var(--muted)] underline-offset-2 hover:text-[var(--foreground)] hover:underline"
              >
                Lepas banner aktif
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {/* Banner Default Polos */}
            {cat === "banner" && (
              <div
                className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition-colors ${
                  isPlainDefaultBannerActive
                    ? "border-[var(--line-strong)] bg-[var(--surface-1)]"
                    : "border-[var(--line-soft)] bg-[var(--surface-1)]"
                }`}
              >
                <div className="space-y-2">
                  <div className="h-20 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)]" />
                  <div>
                    <p className="truncate text-[12px] font-bold text-[var(--foreground)]">Banner Polos</p>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted-soft)]">
                      Default · Banner
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isPlainDefaultBannerActive || busyKey === "banner:none"}
                  onClick={() => void applySpecialBanner("none", "Banner Polos")}
                  className={`min-h-[34px] w-full rounded-[10px] text-[11.5px] font-bold transition-colors ${
                    isPlainDefaultBannerActive
                      ? "cursor-default border border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--muted)]"
                      : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--foreground)] hover:border-[var(--line-strong)]"
                  }`}
                >
                  {isPlainDefaultBannerActive ? "Terpasang" : busyKey === "banner:none" ? "…" : "Pakai Polos"}
                </button>
              </div>
            )}

            {/* Banner Eksklusif VIP / Staff / Admin */}
            {accessibleExclusiveBanners.map((banner) => {
              const equipped = effectiveActiveExclusiveBannerId === banner.id;
              const isBusy = busyKey === `banner:${banner.id}`;
              return (
                <div
                  key={banner.id}
                  className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition-colors ${
                    equipped
                      ? "border-[var(--line-strong)] bg-[var(--surface-1)]"
                      : "border-[var(--line-soft)] bg-[var(--surface-1)]"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="relative h-20 overflow-hidden rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={banner.previewUrl}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover opacity-55"
                      />
                      <div className={`absolute inset-0 ${banner.overlayClass}`} />
                    </div>
                    <div>
                      <p className="flex items-center gap-1 truncate text-[12px] font-bold text-[var(--foreground)]">
                        <span className="truncate">{banner.label}</span>
                        {banner.premiumOnly && <FaCrown size={10} className="shrink-0 text-amber-500" />}
                      </p>
                      <p className="text-[10px] font-black uppercase tracking-wide text-amber-500">
                        {banner.badge}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      void applySpecialBanner(equipped ? "none" : banner.id, banner.label)
                    }
                    className={`min-h-[34px] w-full rounded-[10px] text-[11.5px] font-bold transition-colors ${
                      equipped
                        ? "border border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--muted)] hover:text-[var(--foreground)]"
                        : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--foreground)] hover:border-[var(--line-strong)]"
                    }`}
                  >
                    {isBusy ? "…" : equipped ? "Terpasang" : "Pasang"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Panel 40 Lencana Pencapaian (Hex Crest) */}
      {cat === "emblems" && (
        <AchievementEmblemsPanel
          onCountLoaded={(unlocked, total) =>
            setEmblemCounts((prev) =>
              prev && prev.unlocked === unlocked && prev.total === total ? prev : { unlocked, total },
            )
          }
          onEquippedChange={(equipped) => onEquippedChange?.({ equipped_emblems: equipped })}
        />
      )}

      {/* Kosmetik milik user dari Toko Shards */}
      {cat !== "emblems" && (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted-soft)]">
            {cat === "all" ? "Koleksi Kosmetik Milikmu" : `${CATEGORIES.find((c) => c.key === cat)?.label} Milikmu`}
          </p>
          <Link
            href={cat === "all" ? "/komunitas?tab=shards&view=toko" : `/komunitas?tab=shards&view=toko&cat=${cat}`}
            className="text-[11px] font-bold text-[var(--accent-2)] hover:underline"
          >
            Cari di Toko →
          </Link>
        </div>

        {visibleOwnedItems.length === 0 ? (
          <div className="rk-card flex flex-col items-center gap-2.5 rounded-xl px-4 py-8 text-center">
            <p className="text-[12.5px] font-semibold text-[var(--muted)]">
              Belum ada kosmetik di kategori ini.
            </p>
            <Link
              href={cat === "all" ? "/komunitas?tab=shards&view=toko" : `/komunitas?tab=shards&view=toko&cat=${cat}`}
              className="rk-btn-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] px-4 text-[12px] font-bold"
            >
              <FiShoppingBag size={13} /> Buka Toko Shards
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {visibleOwnedItems.map((item) => {
              const rarity = RARITY_META[item.rarity] || RARITY_META.uncommon;
              const borderId =
                item.kind === "border"
                  ? String(item.payload?.borderId || item.slug.replace(/^border:/, ""))
                  : null;
              const bannerId =
                item.kind === "banner" && item.slug !== "banner:custom-upload"
                  ? String(item.payload?.bannerId || item.slug.replace(/^banner:/, ""))
                  : null;
              const isEquipped =
                item.kind === "border"
                  ? activeBorder === borderId
                  : bannerId
                    ? activeBannerPreset === bannerId
                    : item.equipped;
              const isBusy = busyKey === item.slug;

              return (
                <div
                  key={item.slug}
                  className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition-colors ${
                    isEquipped
                      ? "border-[var(--line-strong)] bg-[var(--surface-1)]"
                      : "border-[var(--line-soft)] bg-[var(--surface-1)]"
                  }`}
                >
                  <div className="space-y-2">
                    {renderCosmeticPreview(item)}
                    <div>
                      <p className="truncate text-[12px] font-bold text-[var(--foreground)]">{item.label}</p>
                      <p className="mt-0.5 text-[10px] font-black uppercase tracking-wide">
                        <span className={rarity.textClass}>{rarity.label}</span>
                        <span className="mx-1 text-[var(--muted-soft)]">·</span>
                        <span className="text-[var(--muted-soft)]">{KIND_LABELS[item.kind] || item.kind}</span>
                      </p>
                    </div>
                  </div>

                  {item.slug === "banner:custom-upload" ? (
                    embedded ? (
                      <button
                        type="button"
                        onClick={() => {
                          document.getElementById("custom-banner-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
                          (document.getElementById("custom-banner-url-input") as HTMLInputElement | null)?.focus();
                        }}
                        className="inline-flex min-h-[34px] w-full items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[var(--surface-2)] text-[11px] font-bold text-[var(--foreground)] hover:bg-[var(--surface-3)]"
                      >
                        {activeBannerUrl && !activeBannerPreset ? "Terpasang · Ganti URL" : "Pasang URL Banner"}
                      </button>
                    ) : (
                      <Link
                        href="/social-settings#custom-banner-form"
                        className="inline-flex min-h-[34px] w-full items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[11.5px] font-bold text-[var(--foreground)] hover:border-[var(--line-strong)]"
                      >
                        {activeBannerUrl && !activeBannerPreset ? "Terpasang · Ganti URL →" : "Pasang URL Banner →"}
                      </Link>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void toggleCosmetic(item, !isEquipped)}
                      className={`min-h-[34px] w-full rounded-[10px] text-[11.5px] font-bold transition-colors ${
                        isEquipped
                          ? "border border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--muted)] hover:text-[var(--foreground)]"
                          : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--foreground)] hover:border-[var(--line-strong)]"
                      }`}
                    >
                      {isBusy ? "…" : isEquipped ? "Terpasang" : "Pasang"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* Info Frame Eksklusif VIP untuk member non-VIP di kategori Frame */}
      {cat === "border" && lockedPremiumBorders.length > 0 && (
        <div className="rk-card space-y-3 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black uppercase text-black">
                <FaCrown size={10} /> VIP
              </span>
              <p className="text-[12.5px] font-bold text-[var(--foreground)]">
                Frame Eksklusif Premium ({lockedPremiumBorders.length})
              </p>
            </div>
            <Link
              href="/premium"
              className="inline-flex min-h-[30px] items-center rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 text-[11px] font-bold text-amber-500"
            >
              Lihat VIP →
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {lockedPremiumBorders.map((border) => (
              <div
                key={border.id}
                className="flex flex-col items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-2.5 text-center"
              >
                <UserAvatar src={avatarUrl} name={username} size={40} border={border.id} />
                <p className="w-full truncate text-[10.5px] font-bold text-[var(--muted)]">{border.label}</p>
                <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-amber-500">
                  <FiLock size={9} /> VIP
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Info Banner Eksklusif VIP untuk member non-VIP di kategori Banner */}
      {cat === "banner" && lockedVipBanner && (
        <div className="rk-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lockedVipBanner.previewUrl}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover opacity-55"
              />
              <div className={`absolute inset-0 ${lockedVipBanner.overlayClass}`} />
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--foreground)]">
                <span>{lockedVipBanner.label}</span>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-black uppercase text-amber-500">
                  <FiLock size={9} /> VIP
                </span>
              </p>
              <p className="text-[11px] text-[var(--muted-soft)]">
                Banner animasi eksklusif terbuka otomatis selama langganan VIP aktif.
              </p>
            </div>
          </div>
          <Link
            href="/premium"
            className="inline-flex min-h-[32px] items-center rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 text-[11px] font-bold text-amber-500"
          >
            Lihat VIP →
          </Link>
        </div>
      )}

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

      {!embedded && (
        <p className="pt-2 text-[11.5px] text-[var(--muted-soft)]">
          Semua kosmetik tampil di komentar, timeline komunitas, dan profil publik. Beli item baru dengan Shards di{" "}
          <Link href="/komunitas?tab=shards&view=toko" className="font-bold text-amber-500 hover:underline">
            Komunitas → Toko Shards
          </Link>
          .
        </p>
      )}
    </div>
  );
}
