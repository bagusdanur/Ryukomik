"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import UserAvatar from "@/components/UserAvatar";
import ShardIcon from "@/components/rewards/ShardIcon";
import { notifyRewardsUpdated } from "@/components/rewards/ShardsBadge";
import { FaCrown } from "react-icons/fa";
import {
  AVATAR_BORDERS,
  borderGroup,
  isAdminOnlyBorder,
  type AvatarBorderGroup,
} from "@/lib/avatarBorders";
import { RARITY_META, type CosmeticRarity } from "@/lib/cosmetics";
import { getSession } from "@/lib/auth/getSession";

type GalleryTab = AvatarBorderGroup | "shards";

type ShopBorderItem = {
  slug: string;
  kind: string;
  label: string;
  price: number;
  rarity: CosmeticRarity;
  payload: Record<string, unknown>;
  min_level: number;
  premium_only: boolean;
  owned: boolean;
  equipped: boolean;
};

const TABS: Array<{ key: GalleryTab; label: string; hint: string }> = [
  { key: "dasar", label: "Warna", hint: "Ring warna sederhana, gratis untuk semua member." },
  { key: "klasik", label: "Klasik", hint: "Frame orisinal Ryukomik." },
  { key: "shards", label: "Toko Shards", hint: "Frame eksklusif yang bisa ditukar pakai Shards dari aktivitas Komunitas." },
  { key: "shop", label: "Premium", hint: "Frame khusus member premium — aktif otomatis selama langganan." },
  { key: "event", label: "Event", hint: "Hadiah event, contohnya Juara 1 Marathon mingguan." },
];

export default function BorderGallery() {
  const [tab, setTab] = useState<GalleryTab>("dasar");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [userLevel, setUserLevel] = useState(1);
  const [marathonRank, setMarathonRank] = useState(0);
  const [current, setCurrent] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [shardBalance, setShardBalance] = useState<number>(0);
  const [shopBorders, setShopBorders] = useState<ShopBorderItem[]>([]);

  const loadData = useCallback(async () => {
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      const headers: HeadersInit = token ? { authorization: `Bearer ${token}` } : {};

      const shopRes = await fetch("/api/rewards/shop", { cache: "no-store", headers });
      if (shopRes.ok) {
        const sj = (await shopRes.json()) as {
          balance?: number;
          level?: number;
          items?: ShopBorderItem[];
        };
        setShardBalance(Number(sj.balance ?? 0));
        if (sj.level) setUserLevel(Number(sj.level));
        setShopBorders((sj.items || []).filter((i) => i.kind === "border"));
      }

      if (!token) return;
      const res = await fetch("/api/social/me/profile", {
        cache: "no-store",
        headers,
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        is_admin?: boolean;
        marathon_rank?: number;
        profile?: { is_premium?: boolean; avatar_border?: string | null; level?: number } | null;
      };
      setIsAdmin(Boolean(data.is_admin));
      setIsPremium(Boolean(data.profile?.is_premium));
      if (data.profile?.level) setUserLevel(Number(data.profile.level));
      setMarathonRank(Number(data.marathon_rank) || 0);
      setCurrent(data.profile?.avatar_border ?? null);
    } catch {
      /* non-fatal */
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const visible = Object.values(AVATAR_BORDERS).filter(
    (border) => !border.hidden && (isAdmin || !isAdminOnlyBorder(border.id)),
  );
  const items = tab === "shards" ? [] : visible.filter((border) => borderGroup(border) === tab);

  async function apply(id: string | null) {
    setSaving(id ?? "default");
    setMessage("");
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) {
        setMessage("Login dulu untuk memakai border.");
        return;
      }
      const res = await fetch("/api/social/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ avatar_border: id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      setCurrent(id);
      setMessage("Border tersimpan.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal menyimpan border.");
    } finally {
      setSaving(null);
    }
  }

  async function buyShopBorder(item: ShopBorderItem) {
    if (!window.confirm(`Beli frame "${item.label}" seharga ${item.price.toLocaleString("id-ID")} Shards?`)) return;
    setSaving(item.slug);
    setMessage("");
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) {
        setMessage("Login dulu untuk membeli frame.");
        return;
      }
      const res = await fetch("/api/rewards/shop/buy", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ slug: item.slug }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; balance?: number; message?: string; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || json.error || `HTTP ${res.status}`);
      if (typeof json.balance === "number") notifyRewardsUpdated(json.balance);
      setMessage(`${item.label} berhasil dibeli! Sekarang bisa langsung dipakai.`);
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal membeli frame.");
    } finally {
      setSaving(null);
    }
  }

  async function equipShopBorder(item: ShopBorderItem) {
    setSaving(item.slug);
    setMessage("");
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) {
        setMessage("Login dulu untuk memakai frame.");
        return;
      }
      const res = await fetch("/api/rewards/inventory/equip", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ slug: item.slug, equip: true }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.message || json.error || `HTTP ${res.status}`);
      const borderId = String(item.payload?.borderId || item.slug.replace(/^border:/, ""));
      setCurrent(borderId);
      setMessage(`Frame ${item.label} dipakai.`);
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gagal memasang frame.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="pb-24">
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {TABS.map((t) => {
          const count =
            t.key === "shards"
              ? shopBorders.length
              : visible.filter((border) => borderGroup(border) === t.key).length;
          if (count === 0) return null;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold transition ${
                active
                  ? "border-cyan-300/60 bg-cyan-300/10 text-cyan-100"
                  : "border-white/[0.08] bg-white/[0.02] text-white/45 hover:text-white/70"
              }`}
            >
              {t.label} <span className="ml-1 text-white/30">{count}</span>
            </button>
          );
        })}

        {tab === "shards" && (
          <Link
            href="/files?tab=shards"
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[var(--surface-1)] px-2.5 py-1.5 text-[11px] font-bold text-amber-400"
          >
            <ShardIcon size={12} />
            <span className="tabular-nums">{shardBalance.toLocaleString("id-ID")} Shards</span>
          </Link>
        )}
      </div>

      <p className="mb-4 text-[11px] text-white/40">{TABS.find((t) => t.key === tab)?.hint}</p>

      {tab === "shards" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {shopBorders.map((item) => {
            const borderId = String(item.payload?.borderId || item.slug.replace(/^border:/, ""));
            const active = current === borderId;
            const rarity = RARITY_META[item.rarity] || RARITY_META.uncommon;
            const levelLocked = !isAdmin && item.min_level > 0 && userLevel < item.min_level;
            const canBuy = !item.owned && !levelLocked && shardBalance >= item.price;

            return (
              <div
                key={item.slug}
                className={`flex flex-col items-center gap-2 rounded-2xl border p-4 transition ${
                  active ? "border-cyan-300/50 bg-cyan-300/[.06]" : "border-white/[0.08] bg-white/[0.02]"
                }`}
              >
                <UserAvatar name="R" size={64} shape="circle" border={borderId} />
                <div className="text-center">
                  <p className="text-[11.5px] font-bold text-white/90">{item.label}</p>
                  <p className={`text-[9.5px] font-black uppercase ${rarity.textClass}`}>
                    {rarity.label}
                    {item.min_level > 0 ? ` · LV ${item.min_level}` : ""}
                  </p>
                </div>

                {item.owned || isAdmin ? (
                  <button
                    type="button"
                    onClick={() => (item.owned ? void equipShopBorder(item) : void apply(borderId))}
                    disabled={active || saving === item.slug || saving === borderId}
                    className={`w-full rounded-lg px-2 py-1.5 text-[10px] font-black uppercase transition ${
                      active
                        ? "cursor-default bg-white/[0.06] text-white/40"
                        : "bg-cyan-300/15 text-cyan-100 hover:bg-cyan-300/25 disabled:opacity-50"
                    }`}
                  >
                    {active ? "Dipakai" : saving === item.slug ? "Menyimpan..." : "Pakai"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void buyShopBorder(item)}
                    disabled={!canBuy || saving === item.slug}
                    className={`inline-flex w-full items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-black uppercase transition ${
                      canBuy
                        ? "bg-[var(--accent)] text-white hover:opacity-90"
                        : "bg-white/[0.05] text-white/35"
                    }`}
                  >
                    {saving === item.slug ? (
                      "Membeli..."
                    ) : levelLocked ? (
                      `Butuh Lv ${item.min_level}`
                    ) : (
                      <>
                        <span>{item.price.toLocaleString("id-ID")}</span>
                        <ShardIcon size={10} className={canBuy ? "text-white" : "text-amber-400"} />
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-white/[.03] p-4 text-xs text-white/40">
          Belum ada border di kelas ini.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((border) => {
            const active = (current || "default") === border.id;
            return (
              <div
                key={border.id}
                className={`flex flex-col items-center gap-2 rounded-2xl border p-4 transition ${
                  active ? "border-cyan-300/50 bg-cyan-300/[.06]" : "border-white/[0.08] bg-white/[0.02]"
                }`}
              >
                <UserAvatar
                  name="R"
                  size={64}
                  shape="circle"
                  border={border.id === "default" ? null : border.id}
                />
                <p className="flex items-center gap-1 text-[11px] font-bold text-white/80">
                  {border.label}
                  {border.premiumOnly ? (
                    <FaCrown size={10} className="text-amber-300" aria-label="Khusus premium" />
                  ) : null}
                  {border.rankOnly ? (
                    <span className="rounded bg-yellow-400/20 px-1 py-0.5 text-[8px] font-black text-yellow-300">
                      JUARA {border.rankOnly}
                    </span>
                  ) : null}
                </p>
                <button
                  type="button"
                  onClick={() => apply(border.id === "default" ? null : border.id)}
                  disabled={
                    active ||
                    saving === border.id ||
                    Boolean(border.premiumOnly && !isPremium && !isAdmin) ||
                    Boolean(border.rankOnly && marathonRank !== border.rankOnly && !isAdmin)
                  }
                  className={`w-full rounded-lg px-2 py-1.5 text-[10px] font-black uppercase transition ${
                    active
                      ? "cursor-default bg-white/[0.06] text-white/40"
                      : "bg-cyan-300/15 text-cyan-100 hover:bg-cyan-300/25 disabled:opacity-50"
                  }`}
                >
                  {active
                    ? "Dipakai"
                    : saving === border.id
                      ? "Menyimpan..."
                      : border.premiumOnly && !isPremium && !isAdmin
                        ? "Khusus Premium"
                        : border.rankOnly && marathonRank !== border.rankOnly && !isAdmin
                          ? `Khusus Juara ${border.rankOnly}`
                          : "Pakai"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {message && <p className="mt-4 text-[11px] font-semibold text-cyan-200">{message}</p>}

      <p className="mt-6 text-[11px] text-white/35">
        Border tampil di komentar, leaderboard, marathon, dan profil publik. Kumpulkan Shards di{" "}
        <Link href="/files?tab=shards" className="font-bold text-amber-300 hover:underline">
          Komunitas → Shards
        </Link>{" "}
        atau ubah dari{" "}
        <Link href="/social-settings" className="font-bold text-cyan-200 hover:text-cyan-100">
          pengaturan profil
        </Link>
        .
      </p>
    </div>
  );
}
