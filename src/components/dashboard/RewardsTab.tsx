"use client";

import { useCallback, useEffect, useState } from "react";
import { FiRefreshCw, FiSave, FiSliders } from "react-icons/fi";
import ShardIcon from "@/components/rewards/ShardIcon";
import { KIND_LABELS, type CosmeticKind } from "@/lib/cosmetics";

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

export default function RewardsTab({ getAdminToken }: { getAdminToken: () => Promise<string | null> }) {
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
      if (!token) { setError("Sesi admin tidak valid."); return; }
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
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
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
      setNotice(`Saldo ${json.username || target} sekarang ${Number(json.balance ?? 0).toLocaleString("id-ID")} Shards.`);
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
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ slug, ...payload }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-black text-white">
            <ShardIcon size={16} className="text-amber-400" /> Shards &amp; Toko Kosmetik
          </h2>
          <p className="text-xs text-white/45">Pantau peredaran Shards, atur harga/status item, dan adjust manual.</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/[.04] px-3 text-xs font-bold text-white/80 hover:bg-white/[.08]"
        >
          <FiRefreshCw size={12} className={loading ? "animate-spin" : ""} /> Muat ulang
        </button>
      </div>

      {(notice || error) && (
        <p
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            error
              ? "border-rose-500/25 bg-rose-500/10 text-rose-300"
              : "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
          }`}
        >
          {error || notice}
        </p>
      )}

      {/* Ekonomi Overview */}
      {stats && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {[
            ["Wallet aktif", stats.wallets.toLocaleString("id-ID")],
            ["Beredar", stats.total_balance.toLocaleString("id-ID")],
            ["Total masuk", stats.total_earned.toLocaleString("id-ID")],
            ["Total belanja", stats.total_spent.toLocaleString("id-ID")],
            ["Item terjual", stats.purchases.toLocaleString("id-ID")],
          ].map(([label, val]) => (
            <div key={label} className="rounded-xl border border-white/[.08] bg-[var(--surface-1)] p-3">
              <p className="text-[11px] text-white/45">{label}</p>
              <p className="mt-1 text-base font-black tabular-nums text-white">{val}</p>
            </div>
          ))}
        </div>
      )}

      {/* Manual Adjust Form */}
      <form
        onSubmit={submitAdjust}
        className="rounded-xl border border-white/[.08] bg-[var(--surface-1)] p-4 space-y-3"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <FiSliders size={13} className="text-[var(--accent-2)]" /> Adjust Saldo Manual (+/-)
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
          <input
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            required
            placeholder="Username atau UUID user"
            className="min-h-[40px] rounded-lg border border-white/10 bg-[var(--surface-0)] px-3 text-xs text-white placeholder:text-white/30 outline-none focus:border-[var(--accent)]"
          />
          <input
            value={delta}
            onChange={(e) => setDelta(e.target.value)}
            required
            type="number"
            placeholder="Nominal (mis. 100 atau -50)"
            className="min-h-[40px] rounded-lg border border-white/10 bg-[var(--surface-0)] px-3 text-xs text-white placeholder:text-white/30 outline-none focus:border-[var(--accent)]"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Alasan (tercatat di audit)"
            className="min-h-[40px] rounded-lg border border-white/10 bg-[var(--surface-0)] px-3 text-xs text-white placeholder:text-white/30 outline-none focus:border-[var(--accent)]"
          />
          <button
            type="submit"
            disabled={busy}
            className="min-h-[40px] rounded-lg bg-[var(--accent)] px-4 text-xs font-bold text-white hover:opacity-90 disabled:opacity-40"
          >
            {busy ? "Menyimpan…" : "Terapkan"}
          </button>
        </div>
      </form>

      {/* Top Holders */}
      <div className="overflow-hidden rounded-xl border border-white/[.08] bg-[var(--surface-1)]">
        <div className="border-b border-white/[.07] px-4 py-3 text-xs font-bold text-white">
          Top 25 Pemegang Shards
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/[.06] text-[11px] text-white/40">
              <tr>
                <th className="px-4 py-2">User</th>
                <th className="px-3 py-2 text-right">Saldo</th>
                <th className="px-3 py-2 text-right">Earned</th>
                <th className="px-3 py-2 text-right">Spent</th>
                <th className="px-4 py-2 text-right">Streak</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[.05]">
              {holders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-white/35">
                    Belum ada wallet tercatat.
                  </td>
                </tr>
              ) : (
                holders.map((h) => (
                  <tr key={h.user_id}>
                    <td className="px-4 py-2.5 font-semibold text-white/90">{h.username || h.user_id.slice(0, 8)}</td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums text-amber-400">
                      {h.balance.toLocaleString("id-ID")}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-white/60">
                      {h.lifetime_earned.toLocaleString("id-ID")}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-white/60">
                      {h.lifetime_spent.toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-white/60">{h.streak_days} hri</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Shop Catalog Management */}
      <div className="overflow-hidden rounded-xl border border-white/[.08] bg-[var(--surface-1)]">
        <div className="border-b border-white/[.07] px-4 py-3 text-xs font-bold text-white">
          Katalog Item Toko ({items.length})
        </div>
        <div className="divide-y divide-white/[.05]">
          {items.map((item) => (
            <div key={item.slug} className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 text-xs">
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-white/90">
                  {item.label}{" "}
                  <span className="font-normal text-white/40">
                    ({KIND_LABELS[item.kind as CosmeticKind] || item.kind} · {item.rarity} · terjual {item.sold})
                  </span>
                </p>
                <p className="text-[11px] font-mono text-white/35">{item.slug}</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={priceDraft[item.slug] ?? String(item.price)}
                  onChange={(e) => setPriceDraft((d) => ({ ...d, [item.slug]: e.target.value }))}
                  className="h-8 w-20 rounded-md border border-white/10 bg-[var(--surface-0)] px-2 text-right text-xs tabular-nums text-white outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="button"
                  onClick={() => void patchItem(item.slug, { price: Number(priceDraft[item.slug] || item.price) })}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-white/10 bg-white/[.05] px-2.5 text-[11px] font-bold text-white/80 hover:bg-white/[.1]"
                >
                  <FiSave size={11} /> Harga
                </button>
                <button
                  type="button"
                  onClick={() => void patchItem(item.slug, { is_active: !item.is_active })}
                  className={`h-8 rounded-md border px-2.5 text-[11px] font-bold ${
                    item.is_active
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                      : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                  }`}
                >
                  {item.is_active ? "Aktif" : "Nonaktif"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
