"use client";

import AuthStatusCard from "./AuthStatusCard";
import DashboardOnlineCounter from "./DashboardOnlineCounter";
import { Avatar } from "./dashboardUtils";
import {
  DashBadge,
  DashCard,
  DashCardHeader,
  DashIconBtn,
  DashPageHeader,
  DashStat,
} from "./ui";
import {
  FiActivity,
  FiArrowRight,
  FiAward,
  FiBookOpen,
  FiCheckSquare,
  FiDatabase,
  FiFlag,
  FiGift,
  FiKey,
  FiMessageCircle,
  FiPenTool,
  FiRefreshCw,
  FiSmartphone,
  FiUsers,
  FiVolume2,
  FiZap,
} from "react-icons/fi";
import { RiVipCrownLine } from "react-icons/ri";
import type { ReactNode } from "react";

type AdminUser = {
  username?: string | null;
  avatar_url?: string | null;
};

type DashboardStats = {
  totalUsers: number;
  premiumUsers: number;
  totalComments: number;
  commentsToday: number;
  readsToday: number;
  totalReads: number;
};

type ActivityToday = {
  topChapters: Array<{ slug: string; count: number }>;
  topUsers: Array<{
    userId: string;
    count: number;
    profile?: { username?: string | null } | null;
  }>;
};

type DashboardHomeTabProps = {
  adminUser?: AdminUser | null;
  getAdminToken: () => Promise<string>;
  stats: DashboardStats;
  activityToday: ActivityToday;
  activityLoading: boolean;
  fetchActivityToday: () => void;
  pendingCount: number;
  setPage: (page: string) => void;
  setFilter: (filter: string) => void;
};

function titleCaseFromSlug(text = "") {
  return text
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatChapterActivity(slug = "") {
  const cleanSlug = String(slug).split("?")[0].replace(/^\/+|\/+$/g, "");
  const lastPart = cleanSlug.split("/").filter(Boolean).pop() || cleanSlug;
  const match =
    lastPart.match(/(.+?)-chapter-([\w.]+)$/i) ||
    lastPart.match(/(.+?)\/chapter-([\w.]+)$/i);

  if (!match) {
    return {
      title: titleCaseFromSlug(lastPart) || "Chapter tidak diketahui",
      chapter: "",
    };
  }

  return {
    title: titleCaseFromSlug(match[1]),
    chapter: `Ch. ${match[2]}`,
  };
}

function ShortcutTile({
  icon,
  label,
  sub,
  badge,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  sub: string;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-[54px] min-w-0 items-center justify-between gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2.5 text-left transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)]"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] transition-colors group-hover:text-[var(--foreground)]">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-semibold text-[var(--foreground)]">
            {label}
          </p>
          <p className="truncate text-[10.5px] text-[var(--muted-soft)]">{sub}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {badge !== undefined && badge > 0 && (
          <DashBadge tone="warn">{badge}</DashBadge>
        )}
        <FiArrowRight
          size={13}
          className="hidden text-[var(--muted-soft)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--foreground)] sm:block"
        />
      </div>
    </button>
  );
}

export default function DashboardHomeTab({
  adminUser,
  getAdminToken,
  stats,
  activityToday,
  activityLoading,
  fetchActivityToday,
  pendingCount,
  setPage,
  setFilter,
}: DashboardHomeTabProps) {
  const premiumRatio =
    stats.totalUsers > 0 ? (stats.premiumUsers / stats.totalUsers) * 100 : 0;

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="Ringkasan"
        title={`Halo, ${adminUser?.username ?? "Admin"}`}
        description="Pantau trafik, status login, antrean pembayaran, dan operasional harian."
        actions={
          <div className="hidden items-center gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2 sm:flex">
            <Avatar
              name={adminUser?.username || "Admin"}
              url={adminUser?.avatar_url || ""}
              size={30}
            />
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold leading-tight text-[var(--foreground)]">
                {adminUser?.username ?? "Admin"}
              </p>
              <p className="text-[10.5px] text-[var(--muted-soft)]">
                Administrator
              </p>
            </div>
          </div>
        }
      />

      {/* Alert antrean pending */}
      {pendingCount > 0 && (
        <button
          type="button"
          onClick={() => setPage("requests")}
          className="flex w-full items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-left transition-colors hover:bg-amber-500/15"
        >
          <div className="flex items-center gap-2.5">
            <FiCheckSquare size={16} className="shrink-0 text-amber-300" />
            <p className="text-[12.5px] font-semibold text-amber-200">
              Ada {pendingCount} permintaan bukti bayar menunggu verifikasi
            </p>
          </div>
          <span className="shrink-0 text-[12px] font-bold text-amber-200">
            Tinjau →
          </span>
        </button>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <DashboardOnlineCounter />
        <DashStat
          label="Total User"
          value={stats.totalUsers.toLocaleString("id-ID")}
          detail="Profil terdaftar"
          icon={<FiUsers size={15} />}
        />
        <DashStat
          label="User Premium"
          value={stats.premiumUsers.toLocaleString("id-ID")}
          detail={`${premiumRatio.toFixed(1)}% dari total user`}
          tone="warn"
          icon={<RiVipCrownLine size={15} />}
        />
        <DashStat
          label="Chapter Dibaca"
          value={stats.readsToday.toLocaleString("id-ID")}
          detail={`Total: ${stats.totalReads.toLocaleString("id-ID")}`}
          icon={<FiBookOpen size={15} />}
          badge={<DashBadge tone="neutral">Hari ini</DashBadge>}
        />
        <DashStat
          label="Komentar Hari Ini"
          value={stats.commentsToday.toLocaleString("id-ID")}
          detail={`Total: ${stats.totalComments.toLocaleString("id-ID")}`}
          icon={<FiMessageCircle size={15} />}
          badge={<DashBadge tone="neutral">Hari ini</DashBadge>}
        />
        <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11.5px] font-medium text-[var(--muted-soft)]">
              Rasio Premium
            </span>
            <span className="text-[12px] font-bold tabular-nums text-amber-300">
              {premiumRatio.toFixed(1)}%
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div
              className="h-full rounded-full bg-amber-400 transition-all duration-500"
              style={{ width: `${Math.min(100, premiumRatio)}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-[var(--muted-soft)]">
            {stats.premiumUsers.toLocaleString("id-ID")} dari{" "}
            {stats.totalUsers.toLocaleString("id-ID")} akun aktif premium
          </p>
        </div>
      </div>

      {/* Auth Status */}
      <AuthStatusCard getAdminToken={getAdminToken} />

      {/* Aktivitas Hari Ini */}
      <DashCard>
        <DashCardHeader
          icon={<FiActivity size={15} />}
          title="Aktivitas Hari Ini"
          description="Chapter paling banyak dibaca dan pembaca teraktif"
          right={
            <DashIconBtn
              onClick={fetchActivityToday}
              disabled={activityLoading}
              aria-label="Muat ulang aktivitas"
            >
              <FiRefreshCw
                size={14}
                className={activityLoading ? "animate-spin" : ""}
              />
            </DashIconBtn>
          }
        />

        <div className="grid min-w-0 gap-4 p-3.5 sm:p-4 md:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--muted-soft)]">
              Top Chapter
            </p>
            {activityToday.topChapters.length > 0 ? (
              <div className="min-w-0 divide-y divide-[var(--line-soft)] overflow-hidden rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]">
                {activityToday.topChapters.map((item, idx) => {
                  const chapter = formatChapterActivity(item.slug);
                  return (
                    <div
                      key={item.slug}
                      title={item.slug}
                      className="flex min-w-0 items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="w-4 shrink-0 text-[11px] font-bold tabular-nums text-[var(--muted-soft)]">
                          {idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-medium text-[var(--foreground)]">
                            {chapter.title}
                          </p>
                          {chapter.chapter && (
                            <p className="truncate text-[10.5px] text-[var(--muted-soft)]">
                              {chapter.chapter}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold tabular-nums text-[var(--muted)]">
                        {item.count} baca
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-4 text-[12px] text-[var(--muted-soft)]">
                Belum ada data hari ini.
              </p>
            )}
          </div>

          <div className="min-w-0 space-y-2">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--muted-soft)]">
              Pembaca Teraktif
            </p>
            {activityToday.topUsers.length > 0 ? (
              <div className="min-w-0 divide-y divide-[var(--line-soft)] overflow-hidden rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]">
                {activityToday.topUsers.map((item, idx) => (
                  <div
                    key={item.userId}
                    className="flex min-w-0 items-center justify-between gap-2 px-3 py-2.5"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="w-4 shrink-0 text-[11px] font-bold tabular-nums text-[var(--muted-soft)]">
                        {idx + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-[var(--foreground)]">
                        {item.profile?.username || "User"}
                      </span>
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold tabular-nums text-[var(--muted)]">
                      {item.count} baca
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-4 text-[12px] text-[var(--muted-soft)]">
                Belum ada data hari ini.
              </p>
            )}
          </div>
        </div>
      </DashCard>

      {/* Akses Cepat */}
      <div className="space-y-2">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-soft)]">
          Akses Cepat
        </p>
        <div className="grid min-w-0 grid-cols-2 gap-2 lg:grid-cols-3">
          <ShortcutTile
            icon={<FiBookOpen size={15} />}
            label="Project & R2"
            sub="Upload komik & storage"
            onClick={() => setPage("project")}
          />
          <ShortcutTile
            icon={<FiPenTool size={15} />}
            label="Scanlator"
            sub="Review tim & chapter"
            onClick={() => setPage("scanlator")}
          />
          <ShortcutTile
            icon={<FiCheckSquare size={15} />}
            label="Bukti Bayar"
            sub={pendingCount > 0 ? `${pendingCount} menunggu` : "Semua clear"}
            badge={pendingCount}
            onClick={() => setPage("requests")}
          />
          <ShortcutTile
            icon={<FiUsers size={15} />}
            label="Kelola User"
            sub={`${stats.totalUsers.toLocaleString("id-ID")} terdaftar`}
            onClick={() => {
              setPage("users");
              setFilter("all");
            }}
          />
          <ShortcutTile
            icon={<RiVipCrownLine size={15} />}
            label="User Premium"
            sub={`${stats.premiumUsers.toLocaleString("id-ID")} aktif`}
            onClick={() => {
              setPage("users");
              setFilter("premium");
            }}
          />
          <ShortcutTile
            icon={<FiKey size={15} />}
            label="Kode Premium"
            sub="Generate & kelola redeem"
            onClick={() => setPage("codes")}
          />
          <ShortcutTile
            icon={<FiVolume2 size={15} />}
            label="Pengumuman"
            sub="Banner & push notifikasi"
            onClick={() => setPage("announcements")}
          />
          <ShortcutTile
            icon={<FiFlag size={15} />}
            label="Sosial & Laporan"
            sub="Laporan user & live chat"
            onClick={() => setPage("social")}
          />
          <ShortcutTile
            icon={<FiMessageCircle size={15} />}
            label="Moderasi Komentar"
            sub="Diskusi & spoiler"
            onClick={() => setPage("comments")}
          />
          <ShortcutTile
            icon={<FiGift size={15} />}
            label="Shards & Toko"
            sub="Reward & katalog kosmetik"
            onClick={() => setPage("rewards")}
          />
          <ShortcutTile
            icon={<FiAward size={15} />}
            label="Marathon Reading"
            sub="Hadiah & pemenang"
            onClick={() => setPage("marathon")}
          />
          <ShortcutTile
            icon={<FiAward size={15} />}
            label="Title Rush"
            sub="Event mingguan"
            onClick={() => setPage("events")}
          />
          <ShortcutTile
            icon={<FiZap size={15} />}
            label="Quick Ads"
            sub="Kelola konfigurasi iklan"
            onClick={() => setPage("quick-ads")}
          />
          <ShortcutTile
            icon={<FiActivity size={15} />}
            label="Source Health"
            sub="Latency, cache & error"
            onClick={() => setPage("source-health")}
          />
          <ShortcutTile
            icon={<FiSmartphone size={15} />}
            label="Setting APK"
            sub="URL, versi & changelog"
            onClick={() => setPage("apk")}
          />
          <ShortcutTile
            icon={<FiDatabase size={15} />}
            label="Backup & DB"
            sub="Backup harian & offsite"
            onClick={() => setPage("backup")}
          />
        </div>
      </div>
    </div>
  );
}
