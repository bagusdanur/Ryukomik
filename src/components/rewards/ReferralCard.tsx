"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowRight, FiCheck, FiCopy, FiGift, FiShare2, FiUserPlus } from "react-icons/fi";
import { RiTrophyFill } from "react-icons/ri";
import { getSession } from "@/lib/auth/getSession";
import UserAvatar from "@/components/UserAvatar";
import ShardIcon from "./ShardIcon";

type ReferralLeaderRow = {
  id: string;
  username: string;
  avatar_url: string | null;
  avatar_border: string | null;
  total_referrals: number;
  total_signups: number;
  total_shards: number;
  rank: number;
};

type ReferralInvitee = {
  id: string;
  username: string;
  avatar_url: string | null;
  rewarded: boolean;
  rewarded_at: string | null;
  joined_at: string | null;
};

type ReferralSummary = {
  code: string;
  inviteUrl: string;
  inviterShards: number;
  inviteeShards: number;
  canApplyCode: boolean;
  referredBy: {
    username: string;
    rewarded: boolean;
    rewardedAt: string | null;
  } | null;
  stats: {
    totalInvited: number;
    totalRewarded: number;
    totalShardsEarned: number;
  };
  invitees: ReferralInvitee[];
};

export default function ReferralCard({ onRewarded }: { onRewarded?: () => void }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ReferralSummary | null>(null);
  const [leaders, setLeaders] = useState<ReferralLeaderRow[]>([]);
  const [copied, setCopied] = useState(false);
  const [inputCode, setInputCode] = useState("");
  const [applying, setApplying] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const loadReferral = useCallback(async () => {
    setLoading(true);
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setData(null);
        setLoading(false);
        return;
      }
      const [res, lbRes] = await Promise.all([
        fetch("/api/referral", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }),
        fetch("/api/referral/leaderboard?limit=5", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }).catch(() => null),
      ]);
      if (res.ok) {
        const json = (await res.json()) as ReferralSummary;
        setData(json);
      }
      if (lbRes && lbRes.ok) {
        const lbJson = (await lbRes.json()) as { items?: ReferralLeaderRow[] };
        setLeaders(Array.isArray(lbJson.items) ? lbJson.items : []);
      }
    } catch {
      /* non-fatal */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReferral();
  }, [loadReferral]);

  const copyLink = async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const shareWhatsApp = () => {
    if (!data) return;
    const msg = `Baca komik & anime sub Indo gratis di Ryukomik! Daftar lewat link-ku lalu baca 1 chapter, kita berdua langsung dapat bonus Shards gratis 🔥\n${data.inviteUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  const handleApplyCode = async () => {
    const clean = inputCode.trim().toUpperCase();
    if (!clean || applying) return;
    setApplying(true);
    setFeedback(null);
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Masuk terlebih dahulu.");

      const res = await fetch("/api/referral/apply", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code: clean }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        rewarded?: boolean;
      };
      if (!res.ok || !json.ok) {
        setFeedback({ text: json.message || "Kode undangan gagal dipakai.", ok: false });
      } else {
        setFeedback({ text: json.message || "Kode undangan berhasil dipasang!", ok: true });
        setInputCode("");
        await loadReferral();
        if (json.rewarded) onRewarded?.();
      }
    } catch (err) {
      setFeedback({ text: err instanceof Error ? err.message : "Gagal memproses kode.", ok: false });
    } finally {
      setApplying(false);
    }
  };

  if (loading || !data) return null;

  return (
    <div className="rk-card rounded-xl p-4 space-y-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-400">
            <FiUserPlus size={16} />
          </div>
          <div>
            <p className="text-[13.5px] font-black text-[var(--foreground)]">
              Undang Teman · Bonus Shards Berdua
            </p>
            <p className="mt-0.5 text-[11.5px] text-[var(--muted-soft)]">
              Teman daftar lewat link-mu lalu baca <strong className="text-[var(--foreground)]">1 chapter</strong> → kamu dapat{" "}
              <strong className="text-amber-400">+{data.inviterShards} Shards</strong> &amp; temanmu dapat{" "}
              <strong className="text-emerald-400">+{data.inviteeShards} Shards</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* Link & Kode Undangan */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2">
          <span className="truncate font-mono text-[11.5px] text-[var(--foreground)]">
            {data.inviteUrl}
          </span>
          <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-400">
            {data.code}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 text-[11.5px] font-bold text-[var(--foreground)] transition hover:border-[var(--line-strong)]"
          >
            {copied ? <FiCheck size={13} className="text-emerald-400" /> : <FiCopy size={13} />}
            {copied ? "Tersalin" : "Salin Link"}
          </button>
          <button
            type="button"
            onClick={shareWhatsApp}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 text-[11.5px] font-bold text-emerald-300 transition hover:bg-emerald-500/25"
          >
            <FiShare2 size={13} /> Bagikan
          </button>
        </div>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2 text-center">
          <p className="text-[15px] font-black tabular-nums text-[var(--foreground)]">
            {data.stats.totalInvited}
          </p>
          <p className="text-[10px] text-[var(--muted-soft)]">Teman Daftar</p>
        </div>
        <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2 text-center">
          <p className="text-[15px] font-black tabular-nums text-emerald-400">
            {data.stats.totalRewarded}
          </p>
          <p className="text-[10px] text-[var(--muted-soft)]">Selesai Baca</p>
        </div>
        <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2 text-center">
          <p className="inline-flex items-center justify-center gap-1 text-[15px] font-black tabular-nums text-amber-400">
            <ShardIcon size={12} /> {data.stats.totalShardsEarned.toLocaleString("id-ID")}
          </p>
          <p className="text-[10px] text-[var(--muted-soft)]">Shards Didapat</p>
        </div>
      </div>

      {/* Status Undangan Masuk / Input Kode Manual */}
      {data.referredBy ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2 text-[11.5px]">
          <span className="text-[var(--muted)]">
            Diundang oleh <strong className="text-[var(--foreground)]">{data.referredBy.username}</strong>
          </span>
          {data.referredBy.rewarded ? (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
              <FiCheck size={11} /> Bonus +{data.inviteeShards} Shards Cair
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              <FiGift size={11} /> Baca 1 chapter untuk klaim +{data.inviteeShards}
            </span>
          )}
        </div>
      ) : data.canApplyCode ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value.toUpperCase())}
              placeholder="Punya kode undangan teman? (mis. RK8A2X9M)"
              maxLength={16}
              className="min-h-[36px] flex-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 font-mono text-xs text-[var(--foreground)] placeholder:font-sans placeholder:text-[var(--muted-soft)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              disabled={applying || inputCode.trim().length < 4}
              onClick={handleApplyCode}
              className="rk-btn-primary min-h-[36px] shrink-0 rounded-lg px-3.5 text-xs font-bold disabled:opacity-45"
            >
              {applying ? "Memproses…" : "Pakai Kode"}
            </button>
          </div>
          {feedback && (
            <p className={`text-[11px] font-semibold ${feedback.ok ? "text-emerald-400" : "text-rose-400"}`}>
              {feedback.text}
            </p>
          )}
        </div>
      ) : null}

      {/* Daftar teman terakhir yang diundang */}
      {data.invitees.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted-soft)]">
            Riwayat Undangan ({data.invitees.length})
          </p>
          <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
            {data.invitees.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line-soft)]/70 bg-[var(--surface-0)]/70 px-2.5 py-1.5 text-[11.5px]"
              >
                <span className="truncate font-bold text-[var(--foreground)]">{inv.username}</span>
                {inv.rewarded ? (
                  <span className="shrink-0 text-[10.5px] font-bold text-emerald-400">
                    ✓ +{data.inviterShards} Shards
                  </span>
                ) : (
                  <span className="shrink-0 text-[10.5px] text-[var(--muted-soft)]">
                    Belum baca 1 ch
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Mini Leaderboard Top Pengundang */}
      <div className="space-y-2 border-t border-[var(--line-soft)] pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-400">
            <RiTrophyFill size={12} /> Top Pengundang
          </span>
          <Link
            href="/leaderboard?tab=referrals"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent-2)] transition hover:underline"
          >
            Lihat Leaderboard <FiArrowRight size={11} />
          </Link>
        </div>

        {leaders.length === 0 ? (
          <p className="rounded-lg border border-[var(--line-soft)]/70 bg-[var(--surface-0)]/60 px-3 py-2 text-[11px] text-[var(--muted-soft)]">
            Belum ada di papan peringkat — jadilah pengundang #1 pertama dengan membagikan link di atas!
          </p>
        ) : (
          <div className="space-y-1">
            {leaders.map((row) => {
              const medalColor =
                row.rank === 1
                  ? "bg-amber-400 text-zinc-950"
                  : row.rank === 2
                    ? "bg-slate-300 text-zinc-950"
                    : row.rank === 3
                      ? "bg-orange-400 text-zinc-950"
                      : "bg-white/[0.08] text-white/70";
              return (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line-soft)]/70 bg-[var(--surface-0)]/70 px-2.5 py-1.5 text-[11.5px]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`grid h-5 w-5 shrink-0 place-items-center rounded-md text-[10px] font-black ${medalColor}`}
                    >
                      {row.rank}
                    </span>
                    <UserAvatar
                      src={row.avatar_url}
                      name={row.username}
                      size={22}
                      border={row.avatar_border}
                    />
                    <span className="truncate font-bold text-[var(--foreground)]">
                      {row.username}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-[10.5px]">
                    <span className="font-black text-emerald-400 tabular-nums">
                      {row.total_referrals} teman
                    </span>
                    <span className="hidden items-center gap-0.5 font-bold text-amber-400 tabular-nums sm:inline-flex">
                      <ShardIcon size={10} /> {row.total_shards.toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
