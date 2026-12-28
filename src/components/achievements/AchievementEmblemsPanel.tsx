"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiCheck, FiLock, FiRefreshCw, FiX } from "react-icons/fi";
import { getSession } from "@/lib/auth/getSession";
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_TIER_META,
  MAX_EQUIPPED_EMBLEMS,
  type AchievementCategory,
  type AchievementTier,
} from "@/lib/achievements/catalog";
import { AchievementHexEmblem } from "./AchievementEmblem";

type AchievementItem = {
  id: string;
  category: AchievementCategory;
  name: string;
  description: string;
  tier: AchievementTier;
  target: number;
  progress: number;
  unlocked: boolean;
  unlockedAt: string | null;
  equipped: boolean;
};

type AchievementsResponse = {
  maxSlots: number;
  unlockedCount: number;
  totalCount: number;
  equipped: string[];
  newlyUnlocked: string[];
  items: AchievementItem[];
};

export default function AchievementEmblemsPanel({
  onCountLoaded,
  onEquippedChange,
}: {
  onCountLoaded?: (unlocked: number, total: number) => void;
  onEquippedChange?: (equipped: string[]) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AchievementsResponse | null>(null);
  const [cat, setCat] = useState<"all" | AchievementCategory>("all");
  const [tier, setTier] = useState<"all" | AchievementTier>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "unlocked" | "locked">("all");
  const [toast, setToast] = useState<string | null>(null);
  const onCountLoadedRef = useRef(onCountLoaded);
  const onEquippedChangeRef = useRef(onEquippedChange);
  onCountLoadedRef.current = onCountLoaded;
  onEquippedChangeRef.current = onEquippedChange;

  const loadAchievements = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setError("Masuk terlebih dahulu untuk melihat dan memasang lencana pencapaian.");
        setLoading(false);
        return;
      }

      const res = await fetch("/api/achievements", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = (await res.json().catch(() => ({}))) as AchievementsResponse & { error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);

      setData(json);
      onCountLoadedRef.current?.(json.unlockedCount, json.totalCount);
      onEquippedChangeRef.current?.(json.equipped);
      if (Array.isArray(json.newlyUnlocked) && json.newlyUnlocked.length > 0) {
        setToast(`${json.newlyUnlocked.length} lencana pencapaian baru terbuka!`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat daftar lencana.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAchievements(false);
  }, [loadAchievements]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const saveEquipped = async (nextEquipped: string[]) => {
    if (!data || saving) return;
    const prev = data.equipped;
    const nextSet = new Set(nextEquipped);

    // Optimistic update
    setData({
      ...data,
      equipped: nextEquipped,
      items: data.items.map((item) => ({ ...item, equipped: nextSet.has(item.id) })),
    });
    setSaving(true);

    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Sesi login berakhir.");

      const res = await fetch("/api/achievements/equip", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ emblems: nextEquipped }),
      });
      const json = (await res.json().catch(() => ({}))) as { equipped?: string[]; error?: string };
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);

      const confirmed = Array.isArray(json.equipped) ? json.equipped : nextEquipped;
      const confirmedSet = new Set(confirmed);
      setData((cur) =>
        cur
          ? {
              ...cur,
              equipped: confirmed,
              items: cur.items.map((item) => ({ ...item, equipped: confirmedSet.has(item.id) })),
            }
          : cur,
      );
      onEquippedChangeRef.current?.(confirmed);
      setToast("Lencana terpasang berhasil disimpan.");
    } catch (err) {
      const prevSet = new Set(prev);
      setData((cur) =>
        cur
          ? {
              ...cur,
              equipped: prev,
              items: cur.items.map((item) => ({ ...item, equipped: prevSet.has(item.id) })),
            }
          : cur,
      );
      setToast(err instanceof Error ? err.message : "Gagal menyimpan lencana.");
    } finally {
      setSaving(false);
    }
  };

  const toggleEmblem = (item: AchievementItem) => {
    if (!data || !item.unlocked || saving) return;
    const maxSlots = data.maxSlots || MAX_EQUIPPED_EMBLEMS;
    if (item.equipped) {
      void saveEquipped(data.equipped.filter((id) => id !== item.id));
    } else {
      const next =
        data.equipped.length >= maxSlots
          ? [...data.equipped.slice(1), item.id]
          : [...data.equipped, item.id];
      void saveEquipped(next);
    }
  };

  const filteredItems = useMemo(() => {
    if (!data) return [];
    return data.items.filter((item) => {
      if (cat !== "all" && item.category !== cat) return false;
      if (tier !== "all" && item.tier !== tier) return false;
      if (statusFilter === "unlocked" && !item.unlocked) return false;
      if (statusFilter === "locked" && item.unlocked) return false;
      return true;
    });
  }, [data, cat, tier, statusFilter]);

  const equippedItems = useMemo(() => {
    if (!data) return [];
    const byId = new Map(data.items.map((i) => [i.id, i]));
    return data.equipped.map((id) => byId.get(id)).filter((x): x is AchievementItem => Boolean(x));
  }, [data]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] py-12 text-xs text-[var(--muted)]">
        <FiRefreshCw className="animate-spin" size={14} /> Memeriksa 40 pencapaianmu…
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-5 text-center">
        <p className="text-xs text-[var(--muted)]">{error || "Data lencana tidak tersedia."}</p>
        <button
          type="button"
          onClick={() => void loadAchievements(false)}
          className="mt-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-bold text-[var(--foreground)] hover:border-[var(--line-strong)]"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Ringkasan & Slot Terpasang (maks 5) */}
      <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[13px] font-black text-[var(--foreground)]">
              Lencana Pencapaian (Hex Crest)
            </p>
            <p className="text-[11px] text-[var(--muted-soft)]">
              <strong className="text-[var(--foreground)] tabular-nums">{data.unlockedCount}</strong> / {data.totalCount} terbuka ·
              Pasang hingga <strong className="text-[var(--foreground)]">{data.maxSlots}</strong> lencana bersamaan di komentar, timeline, &amp; profil.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] px-2 py-1 text-[11px] font-bold tabular-nums text-[var(--foreground)]">
              {data.equipped.length}/{data.maxSlots} terpasang
            </span>
            <button
              type="button"
              onClick={() => void loadAchievements(true)}
              disabled={saving}
              title="Periksa ulang pencapaian"
              className="grid h-7 w-7 place-items-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
            >
              <FiRefreshCw size={12} className={saving ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Baris lencana sedang terpasang */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-2.5">
          {equippedItems.length > 0 ? (
            equippedItems.map((item) => {
              const meta = ACHIEVEMENT_TIER_META[item.tier];
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={saving}
                  onClick={() => toggleEmblem(item)}
                  title="Klik untuk lepas"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-bold text-[var(--foreground)] transition hover:border-rose-400/50 hover:bg-rose-500/10"
                >
                  <AchievementHexEmblem id={item.id} size={20} />
                  <span style={{ color: meta.stroke }}>{item.name}</span>
                  <FiX size={11} className="text-white/45" />
                </button>
              );
            })
          ) : (
            <span className="text-[11px] text-[var(--muted-soft)]">
              Belum ada lencana terpasang. Pilih lencana yang sudah terbuka di bawah.
            </span>
          )}
        </div>

        {/* Legenda warna tier konsisten */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {(["Common", "Rare", "Epic", "Legendary"] as AchievementTier[]).map((t) => {
            const meta = ACHIEVEMENT_TIER_META[t];
            const active = tier === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTier(active ? "all" : t)}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition ${
                  active
                    ? "border-white/35 bg-white/[0.08]"
                    : "border-[var(--line-soft)] bg-[var(--surface-0)]/70 hover:border-[var(--line-strong)]"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: meta.stroke }}
                />
                <span className="text-[11px] font-bold" style={{ color: meta.stroke }}>
                  {meta.label}
                </span>
                <span className="ml-auto text-[10px] text-[var(--muted-soft)]">{meta.colorName}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300">
          {toast}
        </div>
      )}

      {/* Filter kategori + status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {ACHIEVEMENT_CATEGORIES.map((c) => {
            const count =
              c.id === "all"
                ? data.items.length
                : data.items.filter((i) => i.category === c.id).length;
            const active = cat === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                className={`min-h-[30px] shrink-0 rounded-lg border px-2.5 text-[11px] font-bold transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
                }`}
              >
                {c.label}
                <span className={`ml-1 tabular-nums ${active ? "text-white/80" : "text-[var(--muted-soft)]"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] p-0.5 text-[10.5px] font-bold">
          {(
            [
              { key: "all", label: "Semua" },
              { key: "unlocked", label: "Terbuka" },
              { key: "locked", label: "Terkunci" },
            ] as const
          ).map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setStatusFilter(s.key)}
              className={`rounded-md px-2 py-1 transition ${
                statusFilter === s.key
                  ? "bg-[var(--surface-2)] text-[var(--foreground)]"
                  : "text-[var(--muted-soft)] hover:text-[var(--foreground)]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid 40 Lencana */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {filteredItems.map((item) => {
          const meta = ACHIEVEMENT_TIER_META[item.tier];
          const pct = Math.min(100, Math.round((item.progress / Math.max(1, item.target)) * 100));

          return (
            <div
              key={item.id}
              className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                item.equipped
                  ? "border-emerald-400/50 bg-[var(--surface-1)]"
                  : item.unlocked
                    ? "border-[var(--line-soft)] bg-[var(--surface-1)] hover:border-[var(--line-strong)]"
                    : "border-[var(--line-soft)]/70 bg-[var(--surface-0)]/70 opacity-80"
              }`}
            >
              <AchievementHexEmblem id={item.id} size={42} locked={!item.unlocked} />

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <p className="truncate text-[12.5px] font-black text-[var(--foreground)]">
                    {item.name}
                  </p>
                  <span
                    className="shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-bold"
                    style={{
                      color: meta.stroke,
                      backgroundColor: `${meta.stroke}22`,
                    }}
                  >
                    {meta.label}
                  </span>
                </div>

                <p className="mt-0.5 text-[11px] text-[var(--muted-soft)]">{item.description}</p>

                {item.unlocked ? (
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                      <FiCheck size={11} /> Terbuka
                    </span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => toggleEmblem(item)}
                      className={`rounded-md px-2.5 py-1 text-[10.5px] font-bold transition ${
                        item.equipped
                          ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-300 hover:bg-rose-500/15 hover:border-rose-400/40 hover:text-rose-300"
                          : "border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--foreground)] hover:border-[var(--line-strong)]"
                      }`}
                    >
                      {item.equipped ? "Terpasang" : "+ Pasang"}
                    </button>
                  </div>
                ) : (
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-[var(--muted-soft)]">
                      <span className="inline-flex items-center gap-1">
                        <FiLock size={10} /> Terkunci
                      </span>
                      <span className="tabular-nums font-bold">
                        {item.progress.toLocaleString("id-ID")} / {item.target.toLocaleString("id-ID")}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: meta.stroke }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
