"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  FiArrowLeft,
  FiCheck,
  FiClock,
  FiPackage,
  FiRefreshCw,
  FiStar,
  FiVolume2,
  FiVolumeX,
} from "react-icons/fi";
import { getSession } from "@/lib/auth/getSession";
import ShardIcon from "@/components/rewards/ShardIcon";
import UserAvatar from "@/components/UserAvatar";
import ProfileTitleBadge from "@/components/rewards/ProfileTitleBadge";
import {
  KIND_LABELS,
  RARITY_META,
  bannerPresetSvgDataUri,
  resolveBannerPreset,
  resolveNameColor,
  type CosmeticKind,
  type CosmeticRarity,
  type ProfileTitleId,
} from "@/lib/cosmetics";

type GachaPoolItem = {
  slug: string;
  kind: CosmeticKind;
  label: string;
  description: string | null;
  price: number;
  rarity: CosmeticRarity;
  payload: Record<string, unknown>;
  owned: boolean;
};

type GachaSpinResultItem = {
  slug: string;
  kind: CosmeticKind;
  label: string;
  description: string | null;
  price: number;
  rarity: CosmeticRarity;
  payload: Record<string, unknown>;
  isDuplicate: boolean;
  refundShards: number;
  wasPity: boolean;
};

type GachaHistoryRow = {
  id: number;
  item_slug: string;
  item_label: string;
  item_kind: string;
  rarity: CosmeticRarity;
  cost_shards: number;
  is_duplicate: boolean;
  refund_shards: number;
  created_at: string;
};

type GachaStateResponse = {
  config: {
    singleCost: number;
    multiCost: number;
    multiCount: number;
    pityThreshold: number;
    duplicateRefundRatio: number;
    minDuplicateRefund: number;
    rates: Record<CosmeticRarity, number>;
  };
  authenticated: boolean;
  balance: number;
  pity: number;
  ownedCount: number;
  poolCount: number;
  pool: GachaPoolItem[];
  history: GachaHistoryRow[];
};

const RARITY_STYLE: Record<
  CosmeticRarity,
  { border: string; glow: string; badge: string; text: string; bg: string; hex: string }
> = {
  uncommon: {
    border: "border-emerald-400/45",
    glow: "shadow-[0_0_26px_rgba(52,211,153,0.28)]",
    badge: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40",
    text: "text-emerald-300",
    bg: "from-emerald-950/75 to-[#0e0e12]",
    hex: "#34d399",
  },
  rare: {
    border: "border-sky-400/55",
    glow: "shadow-[0_0_32px_rgba(56,189,248,0.34)]",
    badge: "bg-sky-500/20 text-sky-300 border-sky-400/40",
    text: "text-sky-300",
    bg: "from-sky-950/80 to-[#0e0e12]",
    hex: "#38bdf8",
  },
  epic: {
    border: "border-purple-400/70",
    glow: "shadow-[0_0_40px_rgba(192,132,252,0.45)]",
    badge: "bg-purple-500/25 text-purple-300 border-purple-400/50",
    text: "text-purple-300",
    bg: "from-purple-950/85 to-[#0e0e12]",
    hex: "#c084fc",
  },
  prestige: {
    border: "border-amber-400/85",
    glow: "shadow-[0_0_52px_rgba(251,191,36,0.55)]",
    badge: "bg-amber-500/25 text-amber-300 border-amber-400/60",
    text: "text-amber-300",
    bg: "from-amber-950/85 to-[#0e0e12]",
    hex: "#fbbf24",
  },
};

function CosmeticMiniPreview({
  item,
}: {
  item: Pick<GachaPoolItem, "slug" | "kind" | "label" | "payload">;
}) {
  if (item.kind === "border") {
    const borderId = String(item.payload?.borderId || item.slug.replace(/^border:/, ""));
    return <UserAvatar src={null} name="RK" size={44} border={borderId} />;
  }
  if (item.kind === "banner") {
    const bannerId = String(item.payload?.bannerId || item.slug.replace(/^banner:/, ""));
    const preset = resolveBannerPreset(bannerId);
    if (preset) {
      return (
        <div
          className="h-11 w-20 rounded-lg border border-white/15"
          style={{
            backgroundColor: preset.bg,
            backgroundImage: bannerPresetSvgDataUri(preset),
            backgroundSize: "32px 32px",
          }}
        />
      );
    }
    return (
      <div className="grid h-11 w-20 place-items-center rounded-lg border border-purple-400/40 bg-gradient-to-br from-purple-950 to-zinc-900 text-[10px] font-black text-purple-300">
        CUSTOM
      </div>
    );
  }
  if (item.kind === "title") {
    const titleId = String(item.payload?.titleId || item.slug.replace(/^title:/, "")) as ProfileTitleId;
    return <ProfileTitleBadge titleId={titleId} />;
  }
  if (item.kind === "name_color") {
    const colorId = String(item.payload?.colorId || item.slug.replace(/^name:/, ""));
    const color = resolveNameColor(colorId) || "#ffffff";
    return (
      <span
        className="rounded-lg border border-white/10 bg-black/50 px-2.5 py-1 text-xs font-black"
        style={{ color }}
      >
        Ryukomik
      </span>
    );
  }
  return (
    <span className="rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-[10px] font-bold text-white/85">
      {KIND_LABELS[item.kind] || item.kind}
    </span>
  );
}

/** Efek suara sintetis ringan tanpa file audio eksternal (Web Audio API). */
function createGachaSoundEngine() {
  let ctx: AudioContext | null = null;
  const getCtx = () => {
    if (typeof window === "undefined") return null;
    if (!ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  };

  return {
    tick(pitch = 680) {
      try {
        const c = getCtx();
        if (!c) return;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(pitch, c.currentTime);
        gain.gain.setValueAtTime(0.06, c.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.045);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start();
        osc.stop(c.currentTime + 0.05);
      } catch {
        /* ignore */
      }
    },
    win(rarity: CosmeticRarity) {
      try {
        const c = getCtx();
        if (!c) return;
        const notes =
          rarity === "prestige"
            ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
            : rarity === "epic"
              ? [440, 554.37, 659.25, 880]
              : rarity === "rare"
                ? [440, 554.37, 659.25]
                : [392, 523.25];
        notes.forEach((freq, i) => {
          const t = c.currentTime + i * 0.085;
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = rarity === "prestige" || rarity === "epic" ? "sine" : "triangle";
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.11, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
          osc.connect(gain);
          gain.connect(c.destination);
          osc.start(t);
          osc.stop(t + 0.34);
        });
      } catch {
        /* ignore */
      }
    },
  };
}

const CARD_WIDTH = 132;
const CARD_GAP = 10;
const CARD_STEP = CARD_WIDTH + CARD_GAP;
const WIN_INDEX = 40;
const REEL_LENGTH = 50;
const SPIN_DURATION_MS = 3500;

export default function GachaClient() {
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<GachaStateResponse | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [landedWin, setLandedWin] = useState<CosmeticRarity | null>(null);
  const [reelItems, setReelItems] = useState<GachaPoolItem[]>([]);
  const [reelOffset, setReelOffset] = useState(0);
  const [reelAnimated, setReelAnimated] = useState(false);
  const [results, setResults] = useState<GachaSpinResultItem[] | null>(null);
  const [lastSummary, setLastSummary] = useState<{ cost: number; totalRefund: number } | null>(null);
  const [poolRarity, setPoolRarity] = useState<"all" | CosmeticRarity>("all");
  const [equippingSlug, setEquippingSlug] = useState<string | null>(null);
  const [equippedSlugs, setEquippedSlugs] = useState<Set<string>>(new Set());
  const [soundOn, setSoundOn] = useState(true);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const reelWrapRef = useRef<HTMLDivElement>(null);
  const reelTrackRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const reelInitializedRef = useRef(false);
  const soundRef = useRef<ReturnType<typeof createGachaSoundEngine> | null>(null);
  const tickTimersRef = useRef<number[]>([]);

  useEffect(() => {
    soundRef.current = createGachaSoundEngine();
    return () => {
      tickTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const showToast = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  const loadState = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const { data: sessionData } = await getSession();
        const token = sessionData.session?.access_token;
        const res = await fetch("/api/rewards/gacha", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as GachaStateResponse;
        setState(json);
        if (json.pool.length > 0 && !reelInitializedRef.current) {
          reelInitializedRef.current = true;
          const previewStrip: GachaPoolItem[] = [];
          for (let i = 0; i < 18; i++) {
            previewStrip.push(json.pool[i % json.pool.length]);
          }
          setReelItems(previewStrip);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Gagal memuat Gacha.", true);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    void loadState(false);
  }, [loadState]);

  const scheduleTickSounds = (durationMs: number) => {
    tickTimersRef.current.forEach((id) => window.clearTimeout(id));
    tickTimersRef.current = [];
    if (!soundOn) return;

    // 26 bunyi klik yang melambat mengikuti kurva decelerasi roulette
    const totalTicks = 26;
    for (let i = 0; i < totalTicks; i++) {
      const progress = i / totalTicks;
      const delayMs = Math.round(Math.pow(progress, 2.25) * (durationMs - 140));
      const pitch = 520 + Math.round((1 - progress) * 280);
      const id = window.setTimeout(() => {
        soundRef.current?.tick(pitch);
      }, delayMs);
      tickTimersRef.current.push(id);
    }
  };

  const handleSpin = async (count: 1 | 5) => {
    if (!state || spinning) return;
    setInlineError(null);
    const cost = count === 5 ? state.config.multiCost : state.config.singleCost;

    if (!state.authenticated) {
      const msg = "Masuk terlebih dahulu untuk memutar Gacha Shards.";
      setInlineError(msg);
      showToast(msg, true);
      return;
    }
    if (state.balance < cost) {
      const msg = `Shards tidak cukup. Butuh ${cost.toLocaleString("id-ID")} Shards (saldo kamu ${state.balance.toLocaleString("id-ID")}).`;
      setInlineError(msg);
      showToast(msg, true);
      return;
    }

    setSpinning(true);
    setLandedWin(null);
    setResults(null);
    setLastSummary(null);

    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Sesi login berakhir. Silakan login ulang.");

      const res = await fetch("/api/rewards/gacha/spin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ count }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        balance?: number;
        pity?: number;
        cost?: number;
        totalRefund?: number;
        results?: GachaSpinResultItem[];
      };
      if (!res.ok || !json.ok || !Array.isArray(json.results) || json.results.length === 0) {
        throw new Error(json.error || `Gagal memutar gacha (HTTP ${res.status}).`);
      }

      // Pilih hadiah tertinggi dari batch ini sebagai pusat henti roulette
      const rankWeight: Record<CosmeticRarity, number> = {
        prestige: 4,
        epic: 3,
        rare: 2,
        uncommon: 1,
      };
      const highlight = [...json.results].sort(
        (a, b) => rankWeight[b.rarity] - rankWeight[a.rarity],
      )[0];

      // Susun 50 kartu roulette acak dengan item pemenang tepat di WIN_INDEX
      const strip: GachaPoolItem[] = [];
      for (let i = 0; i < REEL_LENGTH; i++) {
        if (i === WIN_INDEX) {
          strip.push({ ...highlight, owned: false });
        } else {
          strip.push(state.pool[Math.floor(Math.random() * state.pool.length)]);
        }
      }

      // Step 1: reset posisi ke 0 tanpa transisi
      setReelAnimated(false);
      setReelOffset(0);
      setReelItems(strip);

      // Step 2: tunggu paint + paksa reflow agar animasi CSS DIJAMIN selalu berputar mulus
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          void reelTrackRef.current?.offsetWidth;
          requestAnimationFrame(() => {
            const wrapWidth = reelWrapRef.current?.clientWidth || 640;
            // Padding kiri track = 12px (px-3)
            const cardCenter = 12 + WIN_INDEX * CARD_STEP + CARD_WIDTH / 2;
            const jitter = Math.floor((Math.random() - 0.5) * 32);
            const targetOffset = Math.max(0, cardCenter - wrapWidth / 2 + jitter);
            setReelAnimated(true);
            setReelOffset(targetOffset);
            scheduleTickSounds(SPIN_DURATION_MS);
            resolve();
          });
        });
      });

      await new Promise((r) => setTimeout(r, SPIN_DURATION_MS + 120));

      setLandedWin(highlight.rarity);
      if (soundOn) soundRef.current?.win(highlight.rarity);

      setResults(json.results);
      setLastSummary({ cost: json.cost || cost, totalRefund: json.totalRefund || 0 });
      setState((prev) =>
        prev
          ? {
              ...prev,
              balance: Number(json.balance ?? prev.balance),
              pity: Number(json.pity ?? prev.pity),
            }
          : prev,
      );
      void loadState(true);

      // Scroll halus ke panel hasil
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 150);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal memutar Gacha.";
      setInlineError(msg);
      showToast(msg, true);
    } finally {
      setSpinning(false);
    }
  };

  const handleEquipNow = async (item: GachaSpinResultItem) => {
    if (equippingSlug) return;
    setEquippingSlug(item.slug);
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Sesi login berakhir.");

      const res = await fetch("/api/rewards/inventory/equip", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ slug: item.slug, equip: true }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) throw new Error(json.error || json.message || `HTTP ${res.status}`);

      setEquippedSlugs((prev) => new Set(prev).add(item.slug));
      showToast(`${item.label} langsung terpasang di profilmu!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal memasang item.", true);
    } finally {
      setEquippingSlug(null);
    }
  };

  const filteredPool = useMemo(() => {
    if (!state) return [];
    if (poolRarity === "all") return state.pool;
    return state.pool.filter((i) => i.rarity === poolRarity);
  }, [state, poolRarity]);

  const pityPct = state
    ? Math.min(100, Math.round((state.pity / Math.max(1, state.config.pityThreshold)) * 100))
    : 0;

  const winStyle = landedWin ? RARITY_STYLE[landedWin] : null;

  return (
    <main className="rk-page mx-auto max-w-4xl px-4 pb-28 pt-20 text-white">
      {/* Header Navigasi */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/komunitas?tab=shards"
            className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] text-white/75 transition hover:border-[var(--line-strong)] hover:text-white"
            aria-label="Kembali ke Shards"
          >
            <FiArrowLeft size={16} />
          </Link>
          <div>
            <h1 className="text-lg font-black tracking-tight sm:text-xl">
              Gacha Kosmetik Shards
            </h1>
            <p className="text-[11.5px] text-[var(--muted-soft)]">
              Putar &amp; menangkan kosmetik langka dari {state?.poolCount ?? 41} koleksi eksklusif Ryukomik.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] text-white/70 transition hover:border-[var(--line-strong)] hover:text-white"
            title={soundOn ? "Matikan efek suara" : "Nyalakan efek suara"}
            aria-label={soundOn ? "Matikan efek suara" : "Nyalakan efek suara"}
          >
            {soundOn ? <FiVolume2 size={15} /> : <FiVolumeX size={15} />}
          </button>
          <div className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 text-xs font-black tabular-nums text-amber-400">
            <ShardIcon size={13} />
            {state ? state.balance.toLocaleString("id-ID") : "—"} Shards
          </div>
          <Link
            href="/border"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 text-xs font-bold text-white/85 transition hover:border-[var(--line-strong)] hover:text-white"
          >
            <FiPackage size={13} /> Inventaris
          </Link>
        </div>
      </div>

      {loading || !state ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--line-soft)] bg-[var(--surface-1)] py-16 text-xs text-[var(--muted)]">
          <FiRefreshCw className="animate-spin" size={14} /> Memuat mesin Gacha…
        </div>
      ) : (
        <div className="space-y-5">
          {/* ── STAGE MESIN ROULETTE ── */}
          <section
            className={`space-y-4 overflow-hidden rounded-2xl border bg-gradient-to-b from-[#161420] via-[#101015] to-[#0b0b0f] p-4 transition-all duration-500 sm:p-5 ${
              spinning
                ? "border-amber-400/55 shadow-[0_0_45px_rgba(251,191,36,0.18)]"
                : winStyle
                  ? `${winStyle.border} ${winStyle.glow}`
                  : "border-white/[0.10]"
            }`}
          >
            {/* Pity & Koleksi Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md border border-purple-400/40 bg-purple-500/15 px-2 py-0.5 text-[10.5px] font-black text-purple-300">
                  <FiStar size={11} /> Pity {state.pity}/{state.config.pityThreshold}
                </span>
                <span className="text-[11px] text-white/55">
                  Pull ke-{state.config.pityThreshold} dijamin{" "}
                  <strong className="text-purple-300">Epic</strong> atau{" "}
                  <strong className="text-amber-300">Prestige</strong>!
                </span>
              </div>
              <span className="text-[11px] font-bold tabular-nums text-white/55">
                Terkoleksi {state.ownedCount}/{state.poolCount}
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 via-purple-400 to-amber-400 transition-all duration-500"
                style={{ width: `${pityPct}%` }}
              />
            </div>

            {/* Viewport Roulette */}
            <div
              ref={reelWrapRef}
              className={`relative overflow-hidden rounded-xl border bg-[#08080b] py-5 transition-colors duration-300 ${
                spinning ? "border-amber-400/45" : "border-white/[0.10]"
              }`}
            >
              {/* Aura pendaran saat berputar / menang */}
              {spinning && (
                <div className="pointer-events-none absolute inset-0 z-10 animate-pulse bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.14),transparent_65%)]" />
              )}
              {!spinning && winStyle && (
                <div
                  className="pointer-events-none absolute inset-0 z-10"
                  style={{
                    background: `radial-gradient(circle at center, ${winStyle.hex}26, transparent 62%)`,
                  }}
                />
              )}

              {/* Jarum Penunjuk Tengah */}
              <div
                className={`pointer-events-none absolute inset-y-0 left-1/2 z-20 w-[2.5px] -translate-x-1/2 bg-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.95)] ${
                  spinning ? "animate-pulse" : ""
                }`}
              />
              <div className="pointer-events-none absolute left-1/2 top-0 z-20 -translate-x-1/2 border-x-[8px] border-t-[10px] border-x-transparent border-t-amber-400 drop-shadow-[0_2px_6px_rgba(251,191,36,0.8)]" />
              <div className="pointer-events-none absolute bottom-0 left-1/2 z-20 -translate-x-1/2 border-x-[8px] border-b-[10px] border-x-transparent border-b-amber-400 drop-shadow-[0_-2px_6px_rgba(251,191,36,0.8)]" />

              {/* Vignette kiri & kanan */}
              <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#08080b] to-transparent" />
              <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#08080b] to-transparent" />

              <div
                ref={reelTrackRef}
                className="flex items-center px-3 will-change-transform"
                style={{
                  gap: `${CARD_GAP}px`,
                  transform: `translate3d(-${reelOffset}px, 0, 0)`,
                  transition: reelAnimated
                    ? `transform ${SPIN_DURATION_MS}ms cubic-bezier(0.08, 0.85, 0.14, 1)`
                    : "none",
                }}
              >
                {reelItems.map((item, idx) => {
                  const style = RARITY_STYLE[item.rarity] || RARITY_STYLE.uncommon;
                  const isLandedWinner = !spinning && landedWin !== null && idx === WIN_INDEX;
                  return (
                    <div
                      key={`${item.slug}-${idx}`}
                      style={{ width: `${CARD_WIDTH}px` }}
                      className={`flex h-[142px] shrink-0 flex-col items-center justify-between rounded-xl border bg-gradient-to-b p-2.5 text-center transition-transform duration-300 ${
                        style.border
                      } ${style.bg} ${
                        isLandedWinner ? `scale-[1.06] ring-2 ring-amber-300/90 ${style.glow}` : ""
                      }`}
                    >
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-black uppercase ${style.badge}`}
                      >
                        {RARITY_META[item.rarity]?.label || item.rarity}
                      </span>
                      <div className="flex h-12 items-center justify-center">
                        <CosmeticMiniPreview item={item} />
                      </div>
                      <p className="w-full truncate text-[11px] font-bold text-white/95">
                        {item.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Inline Error Banner (selalu terlihat jelas) */}
            {inlineError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-3.5 py-2.5 text-xs font-bold text-rose-200">
                {inlineError}
              </div>
            )}

            {/* Tombol Putar 1x & 5x */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={spinning}
                onClick={() => void handleSpin(1)}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm font-black text-white transition hover:border-white/35 hover:bg-white/[0.11] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {spinning && <FiRefreshCw className="animate-spin text-amber-300" size={14} />}
                <span>{spinning ? "Memutar…" : "Putar 1×"}</span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-black/45 px-2 py-0.5 text-xs tabular-nums text-amber-400">
                  <ShardIcon size={12} /> {state.config.singleCost}
                </span>
              </button>

              <button
                type="button"
                disabled={spinning}
                onClick={() => void handleSpin(5)}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-amber-400/55 bg-gradient-to-r from-amber-500/25 via-purple-500/25 to-amber-500/25 px-4 py-2.5 text-sm font-black text-white transition hover:brightness-115 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {spinning && <FiRefreshCw className="animate-spin text-amber-300" size={14} />}
                <span>{spinning ? "Memutar…" : "Putar 5× (Hemat 100)"}</span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-black/50 px-2 py-0.5 text-xs tabular-nums text-amber-300">
                  <ShardIcon size={12} /> {state.config.multiCost}
                </span>
              </button>
            </div>

            {/* Info Drop Rate & Duplikat */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-[11px] text-white/55">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <strong className="text-amber-300">Prestige</strong> {state.config.rates.prestige}%
                </span>
                <span>
                  <strong className="text-purple-300">Epic</strong> {state.config.rates.epic}%
                </span>
                <span>
                  <strong className="text-sky-300">Rare</strong> {state.config.rates.rare}%
                </span>
                <span>
                  <strong className="text-emerald-300">Uncommon</strong> {state.config.rates.uncommon}%
                </span>
              </div>
              <span>Duplikat otomatis refund 40% harga item (min 60 Shards).</span>
            </div>
          </section>

          {/* ── HASIL SPIN ── */}
          {results && results.length > 0 && (
            <section
              ref={resultsRef}
              className="space-y-3 rounded-2xl border border-amber-400/40 bg-[var(--surface-1)] p-4 shadow-[0_0_32px_rgba(251,191,36,0.12)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-black text-white">
                  Hasil Gacha ({results.length}×)
                </h2>
                {lastSummary && lastSummary.totalRefund > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-300">
                    Refund Duplikat +{lastSummary.totalRefund} Shards
                  </span>
                )}
              </div>

              <div
                className={`grid gap-2.5 ${
                  results.length === 1
                    ? "mx-auto max-w-sm grid-cols-1"
                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                }`}
              >
                {results.map((item, i) => {
                  const style = RARITY_STYLE[item.rarity] || RARITY_STYLE.uncommon;
                  const isEquipped = equippedSlugs.has(item.slug);
                  return (
                    <div
                      key={`${item.slug}-${i}`}
                      className={`flex flex-col items-center justify-between gap-2.5 rounded-xl border bg-gradient-to-b p-3.5 text-center ${style.border} ${style.glow} ${style.bg}`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[9.5px] font-black uppercase ${style.badge}`}
                        >
                          {RARITY_META[item.rarity]?.label || item.rarity}
                        </span>
                        {item.wasPity ? (
                          <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-black">
                            PITY!
                          </span>
                        ) : item.isDuplicate ? (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-300">
                            Duplikat +{item.refundShards}
                          </span>
                        ) : (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9.5px] font-black text-emerald-300">
                            BARU!
                          </span>
                        )}
                      </div>

                      <div className="py-1">
                        <CosmeticMiniPreview item={item} />
                      </div>

                      <div>
                        <p className="text-xs font-black text-white">{item.label}</p>
                        <p className="text-[10.5px] text-white/55">
                          {KIND_LABELS[item.kind] || item.kind} · Nilai{" "}
                          {item.price.toLocaleString("id-ID")} Shards
                        </p>
                      </div>

                      {!item.isDuplicate && (
                        <button
                          type="button"
                          disabled={equippingSlug === item.slug || isEquipped}
                          onClick={() => void handleEquipNow(item)}
                          className={`w-full rounded-lg py-1.5 text-[11px] font-bold transition ${
                            isEquipped
                              ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                              : "border border-white/15 bg-white/10 text-white hover:bg-white/20"
                          }`}
                        >
                          {isEquipped
                            ? "✓ Terpasang"
                            : equippingSlug === item.slug
                              ? "Memasang…"
                              : "Pasang Sekarang"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ── DAFTAR POOL 41 ITEM ── */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black text-white">
                Daftar Hadiah Pool ({state.poolCount} Kosmetik)
              </h2>
              <div className="flex flex-wrap items-center gap-1">
                {(["all", "prestige", "epic", "rare", "uncommon"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPoolRarity(r)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                      poolRarity === r
                        ? "border-amber-400/60 bg-amber-400/20 text-amber-200"
                        : "border-[var(--line-soft)] bg-[var(--surface-1)] text-white/65 hover:text-white"
                    }`}
                  >
                    {r === "all" ? "Semua" : RARITY_META[r]?.label || r}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {filteredPool.map((item) => {
                const style = RARITY_STYLE[item.rarity] || RARITY_STYLE.uncommon;
                return (
                  <div
                    key={item.slug}
                    className={`flex flex-col items-center justify-between gap-2 rounded-xl border bg-gradient-to-b p-3 text-center ${style.border} ${style.bg}`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[9px] font-black uppercase ${style.badge}`}
                      >
                        {RARITY_META[item.rarity]?.label || item.rarity}
                      </span>
                      {item.owned && (
                        <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-emerald-400">
                          <FiCheck size={10} /> Milikmu
                        </span>
                      )}
                    </div>
                    <div className="flex h-12 items-center justify-center">
                      <CosmeticMiniPreview item={item} />
                    </div>
                    <div className="w-full">
                      <p className="truncate text-[11.5px] font-bold text-white">{item.label}</p>
                      <p className="text-[10px] text-white/50">
                        {KIND_LABELS[item.kind]} · {item.price} Shards
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ── RIWAYAT PULL ── */}
          {state.history.length > 0 && (
            <section className="space-y-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-4">
              <div className="flex items-center gap-2 text-xs font-black text-white">
                <FiClock size={13} className="text-white/55" /> Riwayat Gacha Terakhir
              </div>
              <div className="divide-y divide-white/[0.06]">
                {state.history.map((row) => {
                  const style = RARITY_STYLE[row.rarity] || RARITY_STYLE.uncommon;
                  return (
                    <div key={row.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <div className="min-w-0">
                        <span className={`mr-1.5 font-black ${style.text}`}>
                          [{(RARITY_META[row.rarity]?.label || row.rarity).toUpperCase()}]
                        </span>
                        <span className="font-bold text-white">{row.item_label}</span>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-white/55">
                        {row.is_duplicate ? `Duplikat (+${row.refund_shards} Shards)` : "Baru"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-4 py-2 text-xs font-bold shadow-xl sm:bottom-6 ${
            toast.isError
              ? "border-rose-500/40 bg-[#1a1014] text-rose-300"
              : "border-emerald-400/40 bg-[#101a16] text-emerald-300"
          }`}
        >
          {toast.text}
        </div>
      )}
    </main>
  );
}
