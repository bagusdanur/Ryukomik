"use client";

import { useCallback, useEffect, useState } from "react";
import { FiRefreshCw, FiSave, FiSliders } from "react-icons/fi";
import ShardIcon from "@/components/rewards/ShardIcon";
import { KIND_LABELS, type CosmeticKind } from "@/lib/cosmetics";
import {
  DashBtn,
  DashCard,
  DashCardHeader,
  DashIconBtn,
  DashInput,
  DashNotice,
  DashPageHeader,
  DashStat,
} from "./ui";

type Stats = {
  wallets: number;
  total_balance: number;
  total_earned: number;
  total_spent: number;
  purchases: number;
};

type Holder = {
  user_id: string;
  username: string | null;
  balance: number;
  lifetime_earned: number;
  lifetime_spent: number;
  streak_days: number;
};

type AdminShopItem = {
  slug: string;
  kind: string;
  label: string;
  price: number;
  rarity: string;
  min_level: number;
  premium_only: boolean;
  is_active: boolean;
  sort_order: number;
  sold: number;
};

export default function RewardsTab({
  getAdminToken,
}: {
  getAdminToken: () => Promise<string | null>;
}) {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);
  const [holders, setHolders] = useState<Holder[]>([]);
  const [items, setItems] = useState<AdminShopItem[]>([]);
  const [priceDraft, setPriceDraft] = useState<Record<string, string>>({});

  const [target, setTarget] = useState("");
  const [delta, setDelta] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = await getAdminToken();
      if (!token) {
        setError("Sesi admin tidak valid.");
        return;
      }
      const res = await fetch("/api/admin/rewards", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as {
        stats?: Stats;
        holders?: Holder[];
        items?: AdminShopItem[];
        error?: string;
      } | null;
      if (!res.ok) {
        setError(json?.error || "Gagal memuat data Shards.");
        return;
      }
      setStats(json?.stats ?? null);
      setHolders(json?.holders ?? []);
      setItems(json?.items ?? []);
      const drafts: Record<string, string> = {};
      for (const it of json?.items ?? []) drafts[it.slug] = String(it.price);
      setPriceDraft(drafts);
    } finally {
      setLoading(false);
    }
  }, [getAdminToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const token = await getAdminToken();
      if (!token) return;
      const res = await fetch("/api/admin/rewards", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ target, delta: Number(delta), note }),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        username?: string | null;
        balance?: number;
        error?: string;
      } | null;
      if (!res.ok || !json?.success) {
        setError(json?.error || "Gagal menyesuaikan Shards.");
        return;
      }
      setNotice(
        `Saldo ${json.username || target} sekarang ${Number(json.balance ?? 0).toLocaleString("id-ID")} Shards.`,
      );
      setTarget("");
      setDelta("");
      setNote("");
      await load();
    } finally {
      setBusy(false);
    }
  };

  const patchItem = async (slug: string, payload: Record<string, unknown>) => {
    setError("");
    setNotice("");
    try {
      const token = await getAdminToken();
      if (!token) return;
      const res = await fetch("/api/admin/rewards", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ slug, ...payload }),
      });
      const json = (await res.json().catch(() => null)) as {
        success?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !json?.success) {
        setError(json?.error || "Gagal memperbarui item.");
        return;
      }
      setNotice(`Item ${slug} diperbarui.`);
      await load();
    } catch {
      setError("Gagal memperbarui item.");
    }
  };

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="Monetisasi & Event"
        title={
          <span className="inline-flex items-center gap-2">
            <ShardIcon size={18} className="text-amber-300" />
            Shards &amp; Toko Kosmetik
          </span>
        }
        description="Pantau peredaran Shards, atur harga/status item, dan adjust manual."
        actions={
          <DashIconBtn
            onClick={() => void load()}
            disabled={loading}
            aria-label="Muat ulang data shards"
          >
            <FiRefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </DashIconBtn>
        }
      />

      {error && <DashNotice tone="bad">{error}</DashNotice>}
      {notice && <DashNotice tone="ok">{notice}</DashNotice>}

      {stats && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          <DashStat
            label="Wallet Aktif"
            value={stats.wallets.toLocaleString("id-ID")}
          />
          <DashStat
            label="Shards Beredar"
            value={stats.total_balance.toLocaleString("id-ID")}
            tone="warn"
          />
          <DashStat
            label="Total Masuk"
            value={stats.total_earned.toLocaleString("id-ID")}
          />
          <DashStat
            label="Total Belanja"
            value={stats.total_spent.toLocaleString("id-ID")}
          />
          <DashStat
            label="Item Terjual"
            value={stats.purchases.toLocaleString("id-ID")}
          />
        </div>
      )}

      <DashCard>
        <DashCardHeader
          icon={<FiSliders size={15} />}
          title="Adjust Saldo Manual (+/-)"
          description="Perubahan tercatat otomatis di ledger & audit"
        />
        <form
          onSubmit={submitAdjust}
          className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-4"
        >
          <DashInput
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            required
            placeholder="Username atau UUID user"
          />
          <DashInput
            value={delta}
            onChange={(e) => setDelta(e.target.value)}
            required
            type="number"
            placeholder="Nominal (mis. 100 / -50)"
          />
          <DashInput
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Alasan (tercatat di audit)"
          />
          <DashBtn type="submit" variant="primary" disabled={busy}>
            {busy ? "Menyimpan..." : "Terapkan"}
          </DashBtn>
        </form>
      </DashCard>

      <DashCard className="overflow-hidden">
        <DashCardHeader title="Top 25 Pemegang Shards" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead className="border-b border-[var(--line-soft)] bg-[var(--surface-0)] text-[11px] uppercase tracking-wider text-[var(--muted-soft)]">
              <tr>
                <th className="px-4 py-2.5">User</th>
                <th className="px-3 py-2.5 text-right">Saldo</th>
                <th className="px-3 py-2.5 text-right">Earned</th>
                <th className="px-3 py-2.5 text-right">Spent</th>
                <th className="px-4 py-2.5 text-right">Streak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line-soft)]">
              {holders.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-6 text-center text-[var(--muted-soft)]"
                  >
                    Belum ada wallet tercatat.
                  </td>
                </tr>
              ) : (
                holders.map((h) => (
                  <tr key={h.user_id}>
                    <td className="px-4 py-2.5 font-semibold text-[var(--foreground)]">
                      {h.username || h.user_id.slice(0, 8)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums text-amber-300">
                      {h.balance.toLocaleString("id-ID")}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--muted)]">
                      {h.lifetime_earned.toLocaleString("id-ID")}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--muted)]">
                      {h.lifetime_spent.toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-[var(--muted)]">
                      {h.streak_days}h
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </DashCard>

      <DashCard className="overflow-hidden">
        <DashCardHeader title={`Katalog Item Toko (${items.length})`} />
        <div className="divide-y divide-[var(--line-soft)]">
          {items.map((item) => (
            <div
              key={item.slug}
              className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-[var(--foreground)]">
                  {item.label}{" "}
                  <span className="font-normal text-[var(--muted-soft)]">
                    ({KIND_LABELS[item.kind as CosmeticKind] || item.kind} ·{" "}
                    {item.rarity} · terjual {item.sold})
                  </span>
                </p>
                <p className="font-mono text-[11px] text-[var(--muted-soft)]">
                  {item.slug}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={priceDraft[item.slug] ?? String(item.price)}
                  onChange={(e) =>
                    setPriceDraft((d) => ({ ...d, [item.slug]: e.target.value }))
                  }
                  className="min-h-[36px] w-24 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2.5 text-right text-[12.5px] font-semibold tabular-nums text-[var(--foreground)] outline-none focus:border-[var(--line-strong)]"
                />
                <DashBtn
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void patchItem(item.slug, {
                      price: Number(priceDraft[item.slug] || item.price),
                    })
                  }
                >
                  <FiSave size={12} /> Harga
                </DashBtn>
                <DashBtn
                  size="sm"
                  variant={item.is_active ? "ok" : "danger"}
                  onClick={() =>
                    void patchItem(item.slug, { is_active: !item.is_active })
                  }
                >
                  {item.is_active ? "Aktif" : "Nonaktif"}
                </DashBtn>
              </div>
            </div>
          ))}
        </div>
      </DashCard>
    </div>
  );
}
