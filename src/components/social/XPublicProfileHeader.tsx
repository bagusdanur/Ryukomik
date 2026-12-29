"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FiActivity,
  FiBell,
  FiCalendar,
  FiEdit3,
  FiFlag,
  FiGift,
  FiGrid,
  FiLayers,
  FiMessageCircle,
  FiMoreHorizontal,
  FiShare2,
  FiSlash,
  FiUserX,
  FiUsers,
  FiX,
} from "react-icons/fi";
import { supabase } from "@/lib/supabaseClient";
import { socialFetch } from "@/lib/social/client";
import ExclusiveCommentWallpaper from "@/components/ExclusiveCommentWallpaper";
import UserBadges from "@/components/UserBadges";
import { AchievementEmblemRow } from "@/components/achievements/AchievementEmblem";
import ScanlatorGroupCard from "@/components/social/ScanlatorGroupCard";
import UserAvatar from "@/components/UserAvatar";
import type { SuspendedProfileInfo } from "@/components/social/SuspendedProfileCard";
import { getSession } from "@/lib/auth/getSession";
import {
  bannerPresetSvgDataUri,
  resolveBannerPreset,
  resolveExclusiveBanner,
  resolveNameColor,
} from "@/lib/cosmetics";

type SocialProfile = {
  id: string;
  username: string;
  avatar_url?: string | null;
  avatar_border?: string | null;
  banner_url?: string | null;
  banner_preset?: string | null;
  name_color?: string | null;
  comment_bubble?: string | null;
  profile_title?: string | null;
  equipped_emblems?: string[] | null;
  achievements_unlocked?: number | null;
  bio?: string | null;
  level?: number;
  xp?: number | null;
  role?: string;
  is_scanlator?: boolean | null;
  is_premium?: boolean;
  premium_until?: string | null;
  total_reads?: number | null;
  total_comments?: number | null;
  created_at?: string;
  followers: number;
  following: number;
  collections: number;
};

function fallbackAvatar(name: string) {
  return name.slice(0, 1).toUpperCase();
}

function profileVisualType(profile: SocialProfile) {
  if (profile.role === "admin") return "admin";
  if (profile.role === "staff") return "staff";
  if (profile.is_premium) return "premium";
  return "normal";
}

type ProfileTab = "posts" | "collections" | "activity";

export default function XPublicProfileHeader({
  username,
  activeTab = "posts",
  onTabChange,
  onSuspended,
}: {
  username: string;
  activeTab?: ProfileTab;
  onTabChange?: (tab: ProfileTab) => void;
  onSuspended?: (info: SuspendedProfileInfo) => void;
}) {
  const [profile, setProfile] = useState<SocialProfile | null>(null);
  const [following, setFollowing] = useState(false);
  const [ownProfile, setOwnProfile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);
  const [modalAction, setModalAction] = useState<"mute" | "block" | "report" | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [modalBusy, setModalBusy] = useState(false);

  const showToast = (text: string, isError = false) => {
    setToast({ text, isError });
    window.setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 3200);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      const response = await fetch(
        `/api/social/profile/${encodeURIComponent(username)}`,
        { headers: token ? { authorization: `Bearer ${token}` } : undefined },
      );
      if (!response.ok || !active) return;
      const result = (await response.json()) as {
        suspended?: boolean;
        viewerIsStaff?: boolean;
        profile: SocialProfile & {
          is_suspended?: boolean;
          permanent_ban?: boolean;
          banned_until?: string | null;
          banned_at?: string | null;
          ban_reason?: string | null;
        };
        viewerFollowing: boolean;
      };
      if (result.suspended || result.profile?.is_suspended) {
        onSuspended?.({
          username: result.profile?.username || username,
          permanent: Boolean(result.profile?.permanent_ban),
          bannedUntil: result.profile?.banned_until ?? null,
          bannedAt: result.profile?.banned_at ?? null,
          banReason: result.profile?.ban_reason ?? null,
          viewerIsStaff: Boolean(result.viewerIsStaff),
        });
        return;
      }
      setProfile(result.profile);
      setFollowing(result.viewerFollowing);
      setOwnProfile(sessionData.session?.user.id === result.profile.id);
    })().catch(() => undefined);
    return () => {
      active = false;
    };
  }, [username, onSuspended]);

  async function toggleFollow() {
    if (!profile || loading) return;
    setLoading(true);
    try {
      await socialFetch("/api/social/follow", {
        method: following ? "DELETE" : "POST",
        body: JSON.stringify({ targetUserId: profile.id }),
      });
      setFollowing((value) => !value);
      setProfile((value) =>
        value
          ? {
              ...value,
              followers: Math.max(0, value.followers + (following ? -1 : 1)),
            }
          : value,
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal memproses follow.", true);
    } finally {
      setLoading(false);
    }
  }

  async function submitModalAction() {
    if (!profile || !modalAction || modalBusy) return;
    setModalBusy(true);
    try {
      if (modalAction === "mute" || modalAction === "block") {
        await socialFetch("/api/social/relationship", {
          method: "POST",
          body: JSON.stringify({ targetUserId: profile.id, kind: modalAction }),
        });
        setModalAction(null);
        setMenuOpen(false);
        if (modalAction === "block") {
          window.location.href = "/komunitas";
          return;
        }
        showToast(`Aktivitas @${profile.username} sudah dibisukan.`);
        return;
      }

      const reason = reportReason.trim();
      if (!reason) {
        showToast("Tuliskan alasan laporan terlebih dahulu.", true);
        return;
      }
      await socialFetch("/api/social/reports", {
        method: "POST",
        body: JSON.stringify({
          targetType: "profile",
          targetId: profile.id,
          reason,
        }),
      });
      setReportReason("");
      setModalAction(null);
      setMenuOpen(false);
      showToast("Laporan profil berhasil dikirim.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Aksi gagal diproses.", true);
    } finally {
      setModalBusy(false);
    }
  }

  if (!profile) {
    return (
      <div className="mx-auto h-[420px] max-w-2xl animate-pulse border-x border-white/[0.08] bg-white/[0.025]" />
    );
  }

  const joined = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      })
    : null;

  const menuItem =
    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-semibold text-white/75 transition hover:bg-white/[0.06] hover:text-white";

  // Prioritas banner: jangan pernah menimpa banner pilihan user dengan wallpaper VIP/Admin.
  // 1) Exclusive banner eksplisit (`exclusive-admin` / `exclusive-staff` / `exclusive-vip`)
  // 2) Shop banner preset (`midnight-grid`, dll.)
  // 3) Custom `banner_url`
  // 4) `banner_preset === "none"` -> polos default
  // 5) Fallback default VIP/Staff/Admin (jika belum pasang banner lain)
  const explicitExclusive = resolveExclusiveBanner(profile.banner_preset);
  const bannerPreset = !explicitExclusive ? resolveBannerPreset(profile.banner_preset) : null;
  const showCustomBannerUrl = !explicitExclusive && !bannerPreset && Boolean(profile.banner_url);
  const effectiveExclusiveType = explicitExclusive
    ? explicitExclusive.wallpaperType
    : !bannerPreset && !showCustomBannerUrl && profile.banner_preset !== "none"
      ? profileVisualType(profile)
      : null;
  const nameColor = resolveNameColor(profile.name_color);
  const xpProgress = typeof profile.xp === "number" ? Math.min(100, Math.max(0, profile.xp % 100)) : 0;

  return (
    <header className="mx-auto max-w-2xl overflow-visible border-x border-b border-white/[0.08] bg-[var(--surface-0)] text-white">
      <div
        className="relative h-32 overflow-hidden bg-[var(--surface-2)] sm:h-44"
        style={
          bannerPreset
            ? {
                backgroundColor: bannerPreset.bg,
                backgroundImage: bannerPresetSvgDataUri(bannerPreset),
                backgroundSize: "48px 48px",
              }
            : undefined
        }
      >
        {showCustomBannerUrl && profile.banner_url && (
          <img
            src={profile.banner_url}
            alt=""
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
          />
        )}
        {effectiveExclusiveType && effectiveExclusiveType !== "normal" && (
          <ExclusiveCommentWallpaper type={effectiveExclusiveType} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10" />
      </div>

      <div className="relative px-4 pb-3.5">
        <div className="flex min-h-12 items-start justify-between gap-2">
          <div className="-mt-11 shrink-0">
            <UserAvatar
              src={profile.avatar_url}
              name={profile.username}
              size={84}
              shape="circle"
              showRing={false}
              border={profile.avatar_border}
              className="border-4 border-[var(--surface-0)] text-2xl"
            />
          </div>

          <div className="relative flex min-w-0 items-center gap-1.5 pt-2.5">
            <button
              type="button"
              onClick={() => {
                const url = window.location.href;
                if (navigator.share) {
                  navigator.share({ title: profile.username, url }).catch(() => undefined);
                } else {
                  navigator.clipboard?.writeText(url);
                  showToast("Tautan profil disalin.");
                }
              }}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/12 text-white/65 transition hover:bg-white/[0.06] hover:text-white"
              aria-label="Bagikan profil"
              title="Bagikan profil"
            >
              <FiShare2 size={14} />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((value) => !value)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/12 text-white/65 transition hover:bg-white/[0.06] hover:text-white"
              aria-label="Buka menu profil"
              aria-expanded={menuOpen}
            >
              {menuOpen ? <FiX size={15} /> : <FiMoreHorizontal size={15} />}
            </button>

            {!ownProfile && (
              <button
                disabled={loading}
                onClick={toggleFollow}
                className={`h-8 shrink-0 rounded-lg px-3.5 text-xs font-bold transition disabled:opacity-50 ${
                  following
                    ? "border border-white/20 bg-transparent text-white hover:bg-white/[0.06]"
                    : "rk-btn-primary"
                }`}
              >
                {loading ? "..." : following ? "Mengikuti" : "Ikuti"}
              </button>
            )}

            {ownProfile && (
              <Link
                href="/social-settings"
                className="grid h-8 shrink-0 place-items-center rounded-lg border border-white/15 bg-[var(--surface-1)] px-3 text-xs font-bold text-white/90 transition hover:border-white/30 hover:bg-[var(--surface-2)]"
              >
                Edit profil
              </Link>
            )}

            {menuOpen && (
              <>
                <button
                  className="fixed inset-0 z-40 cursor-default"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Tutup menu"
                />
                <div className="absolute right-0 top-12 z-50 w-[min(16rem,calc(100vw-2rem))] rounded-xl border border-white/12 bg-[var(--surface-1)] p-1.5 shadow-2xl">
                  {ownProfile ? (
                    <>
                      <Link href="/social-settings" className={menuItem} onClick={() => setMenuOpen(false)}>
                        <FiEdit3 size={14} /> Edit profil &amp; banner
                      </Link>
                      <Link href="/komunitas?tab=shards" className={menuItem} onClick={() => setMenuOpen(false)}>
                        <FiGift size={14} className="text-amber-400" /> Shards &amp; Toko
                      </Link>
                      <Link href="/border" className={menuItem} onClick={() => setMenuOpen(false)}>
                        <FiLayers size={14} /> Inventaris kosmetik
                      </Link>
                      <div className="my-1 border-t border-white/[0.07]" />
                      <Link href="/connections" className={menuItem} onClick={() => setMenuOpen(false)}>
                        <FiUsers size={14} /> Pengikut &amp; mengikuti
                      </Link>
                      <Link href="/notifications" className={menuItem} onClick={() => setMenuOpen(false)}>
                        <FiBell size={14} /> Notifikasi
                      </Link>
                      <Link href="/social-collections" className={menuItem} onClick={() => setMenuOpen(false)}>
                        <FiGrid size={14} /> Kelola koleksi
                      </Link>
                      <Link href="/social-controls" className={menuItem} onClick={() => setMenuOpen(false)}>
                        <FiSlash size={14} /> Kontrol sosial
                      </Link>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => { setMenuOpen(false); setModalAction("mute"); }}
                        className={menuItem}
                      >
                        <FiSlash size={14} /> Bisukan aktivitas
                      </button>
                      <button
                        type="button"
                        onClick={() => { setMenuOpen(false); setModalAction("block"); }}
                        className={`${menuItem} text-rose-400 hover:text-rose-300`}
                      >
                        <FiUserX size={14} /> Blokir pengguna
                      </button>
                      <button
                        type="button"
                        onClick={() => { setMenuOpen(false); setReportReason(""); setModalAction("report"); }}
                        className={menuItem}
                      >
                        <FiFlag size={14} /> Laporkan profil
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <h1
            className="break-words text-lg font-black leading-tight sm:text-xl"
            style={nameColor ? { color: nameColor } : undefined}
          >
            {profile.username}
          </h1>
          <UserBadges user={profile} />
        </div>
        <p className="mt-0.5 break-all text-xs text-white/40">
          @{profile.username.toLowerCase().replace(/\s+/g, "_")}
        </p>

        {Array.isArray(profile.equipped_emblems) && profile.equipped_emblems.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <AchievementEmblemRow emblems={profile.equipped_emblems} size={22} />
            {typeof profile.achievements_unlocked === "number" && profile.achievements_unlocked > 0 && (
              <span className="text-[11px] font-semibold text-white/40">
                {profile.achievements_unlocked}/40 lencana
              </span>
            )}
          </div>
        )}

        {profile.bio ? (
          <p className="mt-2.5 whitespace-pre-line break-words text-[13.5px] leading-relaxed text-white/85">
            {profile.bio}
          </p>
        ) : null}

        {/* Meta ringkas: Level + bar XP mini + Tanggal bergabung */}
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] text-white/45">
          <span className="inline-flex items-center gap-2">
            <span className="font-bold text-white/75">Lv.{profile.level || 1}</span>
            {typeof profile.xp === "number" && (
              <>
                <span className="inline-block h-1 w-14 overflow-hidden rounded-full bg-white/10">
                  <span
                    className="block h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${xpProgress}%` }}
                  />
                </span>
                <span className="tabular-nums text-[11px] text-white/45">
                  {profile.xp.toLocaleString("id-ID")} XP
                </span>
              </>
            )}
          </span>
          {joined && (
            <span className="inline-flex items-center gap-1 text-[11px]">
              <FiCalendar size={11} /> {joined}
            </span>
          )}
        </div>

        {/* Statistik satu baris ringkas & clean */}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px]">
          <Link href={`/connections?tab=following&userId=${encodeURIComponent(profile.id)}`} className="hover:underline">
            <strong className="tabular-nums text-white">{profile.following}</strong>{" "}
            <span className="text-white/45">Mengikuti</span>
          </Link>
          <Link href={`/connections?tab=followers&userId=${encodeURIComponent(profile.id)}`} className="hover:underline">
            <strong className="tabular-nums text-white">{profile.followers}</strong>{" "}
            <span className="text-white/45">Pengikut</span>
          </Link>
          {typeof profile.total_reads === "number" && (
            <span>
              <strong className="tabular-nums text-white">{profile.total_reads.toLocaleString("id-ID")}</strong>{" "}
              <span className="text-white/45">Chapter</span>
            </span>
          )}
          {typeof profile.total_comments === "number" && (
            <span>
              <strong className="tabular-nums text-white">{profile.total_comments.toLocaleString("id-ID")}</strong>{" "}
              <span className="text-white/45">Komentar</span>
            </span>
          )}
          {profile.collections > 0 && (
            <button
              type="button"
              onClick={() => onTabChange?.("collections")}
              className="hover:underline"
            >
              <strong className="tabular-nums text-white">{profile.collections}</strong>{" "}
              <span className="text-white/45">Koleksi</span>
            </button>
          )}
        </div>
      </div>

      <ScanlatorGroupCard username={profile.username} />

      <nav className="grid grid-cols-3 overflow-hidden border-t border-white/[0.08]" aria-label="Navigasi profil">
        {([
          { key: "posts" as const, label: "Postingan", icon: <FiMessageCircle size={13} className="shrink-0" /> },
          { key: "collections" as const, label: "Koleksi", icon: <FiGrid size={13} className="shrink-0" /> },
          { key: "activity" as const, label: "Aktivitas", icon: <FiActivity size={13} className="shrink-0" /> },
        ]).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onTabChange?.(item.key)}
            aria-current={activeTab === item.key ? "page" : undefined}
            className={`relative flex h-11 min-w-0 items-center justify-center gap-1.5 px-1 text-xs font-bold transition hover:bg-white/[0.03] sm:text-[13px] ${activeTab === item.key ? "text-white" : "text-white/45"}`}
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
            {activeTab === item.key && <span className="absolute bottom-0 h-[2px] w-12 bg-[var(--accent)] sm:w-14" />}
          </button>
        ))}
      </nav>
      {modalAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 p-3 backdrop-blur-[2px] sm:items-center"
          onClick={() => { if (!modalBusy) setModalAction(null); }}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-4 shadow-2xl sm:p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[15px] font-bold text-[var(--foreground)]">
              {modalAction === "block"
                ? `Blokir @${profile.username}?`
                : modalAction === "mute"
                  ? `Bisukan @${profile.username}?`
                  : `Laporkan @${profile.username}`}
            </h3>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
              {modalAction === "block"
                ? "Kamu tidak akan melihat postingan maupun komentar pengguna ini lagi."
                : modalAction === "mute"
                  ? "Aktivitas pengguna ini tidak akan muncul di lini masamu."
                  : "Jelaskan secara singkat alasan laporan agar moderator bisa menindaklanjuti."}
            </p>

            {modalAction === "report" && (
              <textarea
                rows={3}
                maxLength={300}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Contoh: Spam, pelecehan, atau konten melanggar aturan…"
                className="mt-3 w-full resize-none rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3 text-[12.5px] text-[var(--foreground)] placeholder:text-[var(--muted-soft)] focus:border-[var(--accent)] focus:outline-none"
              />
            )}

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={modalBusy}
                onClick={() => setModalAction(null)}
                className="min-h-[38px] rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] text-[12px] font-bold text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)] disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={modalBusy}
                onClick={() => void submitModalAction()}
                className={`min-h-[38px] rounded-xl text-[12px] font-bold transition-colors disabled:opacity-50 ${
                  modalAction === "block"
                    ? "bg-rose-500 text-white hover:bg-rose-400"
                    : "rk-btn-primary hover:opacity-90"
                }`}
              >
                {modalBusy
                  ? "Memproses…"
                  : modalAction === "block"
                    ? "Blokir"
                    : modalAction === "mute"
                      ? "Bisukan"
                      : "Kirim Laporan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 left-1/2 z-[85] -translate-x-1/2 rounded-xl border px-4 py-2 text-[12px] font-bold shadow-lg sm:bottom-6 ${
            toast.isError
              ? "border-rose-500/40 bg-[var(--surface-2)] text-rose-400"
              : "border-[var(--line-strong)] bg-[var(--surface-2)] text-[var(--foreground)]"
          }`}
        >
          {toast.text}
        </div>
      )}
    </header>
  );
}
