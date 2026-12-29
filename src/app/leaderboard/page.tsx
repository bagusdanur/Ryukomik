"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import UserBadges from "@/components/UserBadges";
import UserAvatar from "@/components/UserAvatar";
import { resolveNameColor, resolveMurimRank } from "@/lib/cosmetics";
import { getSession } from "@/lib/auth/getSession";
import { RiFlashlightFill, RiTrophyFill } from "react-icons/ri";
import { FiArrowRight, FiBookOpen, FiHelpCircle, FiMessageCircle, FiUserPlus, FiZap } from "react-icons/fi";
import { FaCrown } from "react-icons/fa";

type LeaderboardUser = {
  id: string;
  username?: string | null;
  avatar_url?: string | null;
  avatar_border?: string | null;
  name_color?: string | null;
  profile_title?: string | null;
  is_premium?: boolean | null;
  role?: string | null;
  is_scanlator?: boolean;
  xp?: number | null;
  level?: number | null;
  total_reads?: number | null;
  total_comments?: number | null;
  total_referrals?: number | null;
  total_signups?: number | null;
  title_rush_rank?: number | null;
  rank?: number | null;
};

type LeaderboardData = {
  xp: LeaderboardUser[];
  reads: LeaderboardUser[];
  comments?: LeaderboardUser[];
  referrals?: LeaderboardUser[];
};

type MyLeaderboardStanding = LeaderboardUser & {
  ranks: { xp: number; reads: number; comments: number; referrals?: number | null };
};

type Kategori = "xp" | "reads" | "comments" | "referrals";

const KATEGORI: { key: Kategori; label: string; satuan: string }[] = [
  { key: "xp", label: "Total XP", satuan: "XP" },
  { key: "reads", label: "Chapter", satuan: "ch" },
  { key: "comments", label: "Komentar", satuan: "kom" },
  { key: "referrals", label: "Invite", satuan: "teman" },
];

const MEDAL_STYLE = [
  { ring: "#fbbf24", card: "rgba(251,191,36,0.06)", border: "rgba(251,191,36,0.30)" },
  { ring: "#cbd5e1", card: "rgba(203,213,225,0.04)", border: "rgba(203,213,225,0.22)" },
  { ring: "#f0883e", card: "rgba(240,136,62,0.04)", border: "rgba(240,136,62,0.22)" },
];

function nilaiMetrik(user: LeaderboardUser, kategori: Kategori) {
  if (kategori === "reads") return Math.max(0, Number(user.total_reads) || 0);
  if (kategori === "comments") return Math.max(0, Number(user.total_comments) || 0);
  if (kategori === "referrals") return Math.max(0, Number(user.total_referrals) || 0);
  return Math.max(0, Number(user.xp) || 0);
}

/** Sistem level Ryukomik: 100 XP per level (selaras dengan DB & ShardsPanel). */
function XpBar({ xp }: { xp: number }) {
  const pct = Math.min(100, Math.max(4, Math.floor(Math.max(0, xp) % 100)));
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.07]">
      <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${pct}%` }} />
    </div>
  );
}

function getProfileHref(username?: string | null): string | null {
  if (!username || username.startsWith("user-")) return null;
  return `/u/${encodeURIComponent(username)}`;
}

function SelfTag() {
  return (
    <span className="rounded-md border border-[color:color-mix(in_srgb,var(--accent)_40%,transparent)] bg-[color:color-mix(in_srgb,var(--accent)_16%,transparent)] px-1.5 py-0.5 text-[8.5px] font-black uppercase leading-none tracking-wider text-[var(--accent-2)]">
      Kamu
    </span>
  );
}

/* ─── Podium Card (Top 3) ─── */
function PodiumCard({
  user,
  index,
  isSelf,
  kategori,
}: {
  user: LeaderboardUser;
  index: number;
  isSelf: boolean;
  kategori: Kategori;
}) {
  const name = user.username || `User_${user.id?.slice(0, 4)}`;
  const medal = MEDAL_STYLE[index] ?? MEDAL_STYLE[2];
  const href = getProfileHref(user.username);
  const nameColor = resolveNameColor(user.name_color);
  const rankTier = resolveMurimRank(user.level);

  const avatarEl = (
    <UserAvatar
      src={user.avatar_url}
      name={name}
      size={index === 0 ? 52 : 44}
      border={user.avatar_border}
      ring={isSelf ? "var(--accent-2)" : medal.ring}
    />
  );

  return (
    <div
      className={`relative flex min-w-0 flex-col items-center gap-1.5 rounded-xl px-1.5 pb-3 pt-4 sm:px-2.5 ${
        index === 0 ? "pb-4 pt-5" : ""
      }`}
      style={{
        background: isSelf ? "color-mix(in srgb, var(--accent) 10%, var(--surface-1))" : medal.card,
        border: `1px solid ${isSelf ? "color-mix(in srgb, var(--accent) 45%, transparent)" : medal.border}`,
      }}
    >
      {index === 0 && (
        <FaCrown
          size={14}
          className="absolute -top-2 left-1/2 -translate-x-1/2"
          style={{ color: medal.ring }}
        />
      )}

      <span
        className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-black text-zinc-950"
        style={{ background: medal.ring }}
      >
        {index + 1}
      </span>

      {href ? (
        <Link href={href} className="shrink-0 rounded-full" aria-label={`Buka profil ${name}`}>
          {avatarEl}
        </Link>
      ) : (
        avatarEl
      )}

      {href ? (
        <Link
          href={href}
          className="w-full truncate text-center text-[11px] font-bold leading-tight text-[var(--foreground)] transition-colors hover:text-[var(--accent-2)] sm:text-[12px]"
          style={nameColor ? { color: nameColor } : undefined}
        >
          {name}
        </Link>
      ) : (
        <span
          className="w-full truncate text-center text-[11px] font-bold leading-tight text-[var(--foreground)] sm:text-[12px]"
          style={nameColor ? { color: nameColor } : undefined}
        >
          {name}
        </span>
      )}

      <div className="flex flex-wrap items-center justify-center gap-1">
        <UserBadges
          user={{ ...user, xp_rank: kategori === "xp" ? user.rank || index + 1 : null }}
          className="text-[8px]"
        />
        {isSelf && <SelfTag />}
      </div>

      <div className="w-full px-1">
        <XpBar xp={user.xp || 0} />
      </div>

      <div className="mt-0.5 flex items-baseline gap-0.5">
        <span className="text-[14px] font-black leading-none tabular-nums text-[var(--foreground)]">
          {nilaiMetrik(user, kategori).toLocaleString("id-ID")}
        </span>
        <span className="text-[9px] font-bold text-[var(--muted-soft)]">
          {KATEGORI.find((k) => k.key === kategori)?.satuan}
        </span>
      </div>

      <span className="truncate text-[9px] font-bold text-[var(--muted-soft)]">
        Lv.{user.level || 1} · {rankTier.label}
      </span>
    </div>
  );
}

/* ─── Rank Row (4+) ─── */
function RankRow({
  user,
  index,
  isSelf,
  kategori,
}: {
  user: LeaderboardUser;
  index: number;
  isSelf: boolean;
  kategori: Kategori;
}) {
  const name = user.username || `User_${user.id?.slice(0, 4)}`;
  const href = getProfileHref(user.username);
  const nameColor = resolveNameColor(user.name_color);
  const rankTier = resolveMurimRank(user.level);

  const avatarEl = (
    <UserAvatar
      src={user.avatar_url}
      name={name}
      size={38}
      border={user.avatar_border}
      ring={isSelf ? "var(--accent-2)" : "rgba(255,255,255,0.12)"}
    />
  );

  return (
    <div
      className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2.5 sm:px-3 ${
        isSelf
          ? "border-[color:color-mix(in_srgb,var(--accent)_40%,transparent)] bg-[color:color-mix(in_srgb,var(--accent)_10%,transparent)]"
          : "border-[var(--line-soft)] bg-[var(--surface-1)]"
      }`}
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-black tabular-nums ${
          isSelf
            ? "bg-[color:color-mix(in_srgb,var(--accent)_20%,transparent)] text-[var(--accent-2)]"
            : "bg-[var(--surface-0)] text-[var(--muted-soft)]"
        }`}
      >
        {index + 1}
      </span>

      {href ? (
        <Link href={href} className="shrink-0 rounded-full" aria-label={`Buka profil ${name}`}>
          {avatarEl}
        </Link>
      ) : (
        avatarEl
      )}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          {href ? (
            <Link
              href={href}
              className="block max-w-[140px] truncate text-[12.5px] font-bold text-[var(--foreground)] transition-colors hover:text-[var(--accent-2)] sm:max-w-[260px]"
              style={nameColor ? { color: nameColor } : undefined}
            >
              {name}
            </Link>
          ) : (
            <span
              className="block max-w-[140px] truncate text-[12.5px] font-bold text-[var(--foreground)] sm:max-w-[260px]"
              style={nameColor ? { color: nameColor } : undefined}
            >
              {name}
            </span>
          )}
          {isSelf && <SelfTag />}
          <UserBadges
            user={{ ...user, xp_rank: kategori === "xp" ? user.rank || index + 1 : null }}
            className="text-[8px]"
          />
        </div>

        <div className="mt-1.5 flex items-center gap-2">
          <div className="flex-1">
            <XpBar xp={user.xp || 0} />
          </div>
          <span className="shrink-0 text-[9.5px] font-bold tabular-nums text-[var(--muted-soft)]">
            Lv.{user.level || 1} · {rankTier.label}
          </span>
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p className="text-[13px] font-black leading-none tabular-nums text-[var(--foreground)]">
          {nilaiMetrik(user, kategori).toLocaleString("id-ID")}
        </p>
        <p className="mt-0.5 text-[8.5px] font-bold uppercase tracking-wider text-[var(--muted-soft)]">
          {KATEGORI.find((k) => k.key === kategori)?.satuan}
        </p>
      </div>
    </div>
  );
}

/* ─── Page ─── */
export default function LeaderboardPage() {
  const [data, setData] = useState<LeaderboardData | null>(null);
  const [me, setMe] = useState<MyLeaderboardStanding | null>(null);
  const [kategori, setKategori] = useState<Kategori>("xp");
  const [loading, setLoading] = useState(true);
  const { user } = useSupabaseUser();
  const currentUserId = user?.id || null;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "referrals" || tab === "invite") {
        setKategori("referrals");
      } else if (tab === "reads" || tab === "comments" || tab === "xp") {
        setKategori(tab);
      }
    }
    fetch("/api/leaderboard")
      .then((r) => r.json())
      .then((d: LeaderboardData) => {
        setData(d && typeof d === "object" && Array.isArray(d.xp) ? d : null);
      })
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!currentUserId) {
      setMe(null);
      return;
    }
    let alive = true;
    (async () => {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      if (!token || !alive) return;
      const res = await fetch("/api/leaderboard?me=1", {
        headers: { authorization: `Bearer ${token}` },
      });
      if (!res.ok || !alive) return;
      const json = (await res.json()) as { me?: MyLeaderboardStanding | null };
      if (alive) setMe(json.me ?? null);
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [currentUserId]);

  const users = data?.[kategori] || [];
  const top3 = users.slice(0, 3);
  const rest = users.slice(3);
  const myRank = me?.ranks?.[kategori] ?? null;
  const myValue = me ? nilaiMetrik(me, kategori) : 0;
  const tenthValue = users.length >= 10 ? nilaiMetrik(users[9], kategori) : null;
  const gapToTop10 =
    myRank && myRank > 10 && tenthValue !== null ? Math.max(1, tenthValue - myValue + 1) : null;
  const activeUnit = KATEGORI.find((k) => k.key === kategori)?.satuan || "";

  return (
    <main className="rk-page px-3 pb-28 pt-20 text-[var(--foreground)] sm:px-5">
      <div className="rk-shell max-w-2xl space-y-4">
        {/* Header */}
        <section className="rk-card rounded-xl p-4 text-center sm:p-5">
          <p className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[9.5px] font-black uppercase tracking-[.14em] text-amber-400">
            <RiTrophyFill size={10} /> Peringkat Global
          </p>
          <h1 className="mt-2 text-xl font-black text-[var(--foreground)]">Leaderboard Ryukomik</h1>
          <p className="mx-auto mt-1 max-w-md text-[12px] leading-relaxed text-[var(--muted)]">
            Pembaca paling aktif berdasarkan total XP, chapter dibaca, komentar, dan undang teman.
          </p>
          <div className="mt-3 flex justify-center">
            <Link
              href="/help#rank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-1.5 text-[11px] font-bold text-[var(--accent-2)] transition hover:border-[var(--line-strong)]"
            >
              <FiHelpCircle size={12} /> Panduan Tingkatan Rank &amp; XP <FiArrowRight size={11} />
            </Link>
          </div>
        </section>

        {/* Promo Marathon */}
        <Link
          href="/marathon"
          className="rk-card flex items-center gap-3 rounded-xl border-l-[3px] border-l-amber-400 px-3.5 py-3 transition hover:border-[var(--line-strong)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/12 text-amber-400">
            <RiFlashlightFill size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-bold text-[var(--foreground)]">Marathon Baca</span>
            <span className="block truncate text-[11px] text-[var(--muted)]">
              Leaderboard mingguan &amp; bulanan — juara 1–3 dapat VIP + bonus Shards
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-bold text-amber-400">
            Ikuti <FiArrowRight size={12} />
          </span>
        </Link>

        {/* Pilihan kategori */}
        <div className="grid grid-cols-4 gap-1 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-1 sm:gap-1.5">
          {KATEGORI.map((k) => {
            const aktif = k.key === kategori;
            return (
              <button
                key={k.key}
                type="button"
                onClick={() => setKategori(k.key)}
                className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg px-1.5 text-[10px] font-bold uppercase tracking-[0.04em] transition-colors sm:gap-1.5 sm:text-[11.5px] ${
                  aktif
                    ? "bg-[var(--accent)] text-zinc-950"
                    : "text-[var(--muted)] hover:bg-[var(--surface-0)] hover:text-[var(--foreground)]"
                }`}
              >
                {k.key === "xp" ? (
                  <FiZap size={12} />
                ) : k.key === "reads" ? (
                  <FiBookOpen size={12} />
                ) : k.key === "comments" ? (
                  <FiMessageCircle size={12} />
                ) : (
                  <FiUserPlus size={12} />
                )}
                {k.label}
              </button>
            );
          })}
        </div>

        {kategori === "referrals" && (
          <Link
            href="/komunitas?tab=shards"
            className="rk-card flex items-center gap-3 rounded-xl border-l-[3px] border-l-emerald-400 px-3.5 py-3 transition hover:border-[var(--line-strong)]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <FiUserPlus size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-bold text-[var(--foreground)]">
                Undang Teman &amp; Dapatkan +100 Shards
              </span>
              <span className="block truncate text-[11px] text-[var(--muted)]">
                Bagikan link undanganmu — teman daftar &amp; baca 1 chapter, keduanya dapat bonus Shards!
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-bold text-emerald-400">
              Link Saya <FiArrowRight size={12} />
            </span>
          </Link>
        )}

        {loading ? (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-44 animate-pulse rounded-xl bg-[var(--surface-1)]" />
              ))}
            </div>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-[var(--surface-1)]" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="rk-card rounded-xl px-4 py-12 text-center text-[12.5px] text-[var(--muted-soft)]">
            {kategori === "referrals" ? (
              <div className="space-y-2">
                <p className="font-bold text-[var(--foreground)]">
                  Belum ada pengundang di papan peringkat!
                </p>
                <p className="mx-auto max-w-sm text-xs text-[var(--muted)]">
                  Jadilah #1 di Leaderboard Invite — bagikan link undanganmu di halaman Shards dan
                  dapatkan +100 Shards setiap teman membaca 1 chapter.
                </p>
                <Link
                  href="/komunitas?tab=shards"
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-black text-zinc-950 transition hover:bg-emerald-400"
                >
                  Ambil Link Undangan <FiArrowRight size={12} />
                </Link>
              </div>
            ) : (
              "Belum ada data leaderboard."
            )}
          </div>
        ) : (
          <>
            {top3.length > 0 && (
              <div className="grid grid-cols-3 items-end gap-1.5 sm:gap-2.5">
                {top3.map((u, i) => (
                  <PodiumCard
                    key={u.id}
                    user={u}
                    index={i}
                    isSelf={u.id === currentUserId}
                    kategori={kategori}
                  />
                ))}
              </div>
            )}

            {rest.length > 0 && (
              <>
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-[var(--line-soft)]" />
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--muted-soft)]">
                    Peringkat lainnya
                  </span>
                  <div className="h-px flex-1 bg-[var(--line-soft)]" />
                </div>
                <div className="flex flex-col gap-1.5">
                  {rest.map((u, i) => (
                    <RankRow
                      key={u.id}
                      user={u}
                      index={i + 3}
                      isSelf={u.id === currentUserId}
                      kategori={kategori}
                    />
                  ))}
                </div>
              </>
            )}
            {me && myRank !== null && (
              <section className="rk-card rounded-xl border-[var(--accent)]/35 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--accent-2)]">
                    Peringkatmu Saat Ini
                  </span>
                  {gapToTop10 !== null ? (
                    <span className="text-[10.5px] font-semibold text-[var(--muted)]">
                      +{gapToTop10.toLocaleString("id-ID")} {activeUnit} lagi ke Top 10
                    </span>
                  ) : (
                    <span className="text-[10.5px] font-bold text-emerald-400">
                      Masuk Top 10!
                    </span>
                  )}
                </div>
                <RankRow
                  user={{ ...me, rank: myRank }}
                  index={myRank - 1}
                  isSelf
                  kategori={kategori}
                />
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
