import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import {
  FaChartBar,
  FaCrown,
  FaInfoCircle,
  FaLayerGroup,
  FaPalette,
  FaQuestionCircle,
  FaShieldAlt,
  FaSignInAlt,
  FaSignOutAlt,
  FaSync,
  FaUserCircle,
  FaCamera,
  FaEye,
  FaPen,
} from "react-icons/fa";
import { CiExport, CiImport } from "react-icons/ci";
import OnlineCounter from "@/components/OnlineCounter";
import VipBadge from "@/components/VipBadge";
import UserAvatar from "@/components/UserAvatar";
import UserBadges from "@/components/UserBadges";
import ShardIcon from "@/components/rewards/ShardIcon";
import { resolveMurimRank, resolveNameColor } from "@/lib/cosmetics";
import {
  formatAutoSyncStatus,
  formatDate,
  formatPremiumDaysLeft,
  XP_PER_LEVEL,
} from "./settingsUtils";
import { RowLeft, Section, StatCard, ThemePreview } from "./settingUi";
import PushNotifToggle from "@/components/PushNotifToggle";
import AdultFilterToggle from "@/components/setting/AdultFilterToggle";
import { ADULT_ENABLED } from "@/config/siteMode";

type Profile = {
  username?: string | null;
  avatar_url?: string | null;
  avatar_border?: string | null;
  name_color?: string | null;
  profile_title?: string | null;
  xp?: number;
  level?: number;
  total_reads?: number;
  is_premium?: boolean;
  created_at?: string | null;
  role?: string | null;
};

type PrivacySettings = Record<string, boolean | undefined>;

export function ProfileSection({
  isLogin,
  user,
  profile,
  onEditProfile,
}: {
  isLogin: boolean;
  user?: User | null;
  profile?: Profile | null;
  onEditProfile: () => void;
}) {
  const displayName = profile?.username || user?.user_metadata?.name || "User";
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url;
  const nameColor = resolveNameColor(profile?.name_color);
  const rankTier = resolveMurimRank(profile?.level);

  return (
    <div className="rk-card relative overflow-hidden rounded-2xl px-4 py-6 text-center sm:px-5 sm:py-7">
      {isLogin ? (
        <div className="relative mx-auto inline-flex items-center justify-center">
          <UserAvatar
            src={avatarUrl}
            name={displayName}
            size={88}
            shape="circle"
            border={profile?.avatar_border}
            ring="var(--accent-2)"
          />
          <button
            type="button"
            onClick={onEditProfile}
            className="absolute -bottom-0.5 -right-0.5 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line-strong)] bg-[var(--surface-1)] text-[var(--accent-2)] shadow-md transition hover:border-[var(--accent)] hover:bg-[var(--surface-2)]"
            aria-label="Edit foto profil"
            title="Edit foto profil"
          >
            <FaCamera className="text-xs" />
          </button>
        </div>
      ) : (
        <Image
          src="/icon.png"
          alt="App Logo"
          width={88}
          height={88}
          priority
          className="mx-auto rounded-full border border-[var(--line-soft)]"
        />
      )}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
        <h2
          className="max-w-[240px] truncate text-xl font-black text-[var(--foreground)]"
          style={isLogin && nameColor ? { color: nameColor } : undefined}
        >
          {isLogin ? displayName : "Guest"}
        </h2>
        {isLogin && (
          <button
            type="button"
            onClick={onEditProfile}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-white/10 hover:text-[var(--accent-2)]"
            aria-label="Edit profil"
            title="Edit profil"
          >
            <FaPen className="text-[11px]" />
          </button>
        )}
      </div>

      {isLogin && profile ? (
        <>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            <UserBadges user={profile} />
          </div>
          <Link
            href="/help#rank"
            className="mt-1.5 inline-block text-[11px] font-semibold text-[var(--muted-soft)] transition-colors hover:text-[var(--accent-2)]"
          >
            Lv.{profile.level || 1} · {rankTier.rank} ({rankTier.label}) →
          </Link>
        </>
      ) : (
        <p className="mt-1.5 text-xs text-[var(--muted-soft)]">
          Login untuk sinkronisasi riwayat, bookmark &amp; Shards
        </p>
      )}
    </div>
  );
}

export function CosmeticsShortcutSection() {
  return (
    <Section label="Komunitas & Kosmetik">
      <Link
        href="/komunitas?tab=shards"
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-white/[0.06]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-white/75">
            <ShardIcon size={14} />
          </span>
          <div className="min-w-0">
            <span className="block text-sm font-semibold text-[var(--foreground)]">Shards &amp; Toko Kosmetik</span>
            <span className="block truncate text-[11px] text-[var(--muted-soft)]">
              Absen harian, misi, &amp; tukar kosmetik atau VIP Trial
            </span>
          </div>
        </div>
        <span className="shrink-0 text-xs font-semibold text-white/60">Buka</span>
      </Link>

      <Link
        href="/border"
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-white/[0.06]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-white/75">
            <FaLayerGroup className="text-xs" />
          </span>
          <div className="min-w-0">
            <span className="block text-sm font-semibold text-[var(--foreground)]">Inventaris Kosmetik</span>
            <span className="block truncate text-[11px] text-[var(--muted-soft)]">
              Pasang frame avatar, warna nama, gelembung &amp; banner
            </span>
          </div>
        </div>
        <span className="shrink-0 text-xs font-semibold text-white/60">Atur</span>
      </Link>

      <Link
        href="/social-settings"
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-white/[0.06]"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-white/75">
            <FaPen className="text-xs" />
          </span>
          <div className="min-w-0">
            <span className="block text-sm font-semibold text-[var(--foreground)]">Atur Profil Komunitas</span>
            <span className="block truncate text-[11px] text-[var(--muted-soft)]">
              Ubah bio &amp; pratinjau tampilan profil publik
            </span>
          </div>
        </div>
        <span className="shrink-0 text-xs font-semibold text-white/60">Edit</span>
      </Link>
    </Section>
  );
}

export function XpSection({ stats }: { stats: { xp: number; level: number } }) {
  const currentXP = stats.xp % XP_PER_LEVEL;
  const rankTier = resolveMurimRank(stats.level);

  return (
    <div className="rk-card mx-auto mt-4 w-full rounded-xl p-3.5 sm:p-4">
      <div className="mb-2 flex items-end justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-black tabular-nums text-[var(--accent-2)]">
            Lv.{stats.level}
          </span>
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
            {rankTier.label}
          </span>
        </div>
        <span className="text-[11px] font-semibold tabular-nums text-[var(--muted-soft)]">
          {currentXP} / {XP_PER_LEVEL} XP · Total {stats.xp.toLocaleString("id-ID")}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
        <div
          className="h-full rounded-full bg-[var(--accent)]"
          style={{ width: `${Math.min((currentXP / XP_PER_LEVEL) * 100, 100)}%` }}
        />
      </div>
      <p className="mt-2 text-center text-[10.5px] text-[var(--muted-soft)]">
        Dapatkan XP &amp; Shards dengan membaca chapter, absen harian, dan berkomentar.
      </p>
    </div>
  );
}

export function MyStatsSection({ stats }: { stats: Profile }) {
  return (
    <Section label="Statistik Saya">
      <div className="px-4 py-4 grid grid-cols-2 gap-3">
        <StatCard label="Chapter Dibaca" value={stats.total_reads ?? 0} />
        <StatCard label="Paket" value={stats.is_premium ? "Premium" : "Basic"} />
      </div>

      <div className="flex items-center justify-between px-4 py-3 border-t border-white/10">
        <div className="flex items-center gap-3">
          <FaInfoCircle className="text-white/70" />
          <span className="text-sm">Bergabung Sejak</span>
        </div>
        <span className="text-white/50 text-sm">
          {stats.created_at ? formatDate(stats.created_at) : "-"}
        </span>
      </div>

      <div className="flex items-center justify-between px-4 py-3 border-t border-white/10">
        <div className="flex items-center gap-3">
          <FaShieldAlt className="text-white/70" />
          <span className="text-sm">Role</span>
        </div>
        <span
          className={`text-xs font-semibold px-2 py-1 rounded-full ${
            stats.role === "admin"
              ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
              : stats.role === "staff"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                : "bg-white/10 text-white/55 border border-white/10"
          }`}
        >
          {stats.role === "admin"
            ? "Admin"
            : stats.role === "staff"
              ? "Staff"
              : "Member"}
        </span>
      </div>
    </Section>
  );
}

export function AccountSection({
  isLogin,
  isPremium,
  loading,
  premiumUntil,
  username,
  user,
  onLogin,
  onPremium,
}: {
  isLogin: boolean;
  isPremium: boolean;
  loading: boolean;
  premiumUntil?: string | null;
  username?: string | null;
  user?: User | null;
  onLogin: () => void;
  onPremium: () => void;
}) {
  return (
    <Section label="Akun">
      <button
        onClick={() => {
          if (!isLogin) onLogin();
        }}
        disabled={isLogin}
        className={`w-full flex items-center justify-between px-4 py-4 transition ${
          isLogin ? "cursor-not-allowed" : "hover:bg-white/[0.06]"
        }`}
      >
        <RowLeft icon={<FaSignInAlt className="text-white/70" />} label="Login" />
        <span className="text-white/40 text-sm">
          {isLogin ? user.user_metadata?.name || "User" : "Guest"}
        </span>
      </button>

      <button
        onClick={onPremium}
        className="w-full flex items-center justify-between px-4 py-4 hover:bg-white/[0.06] transition"
      >
        <RowLeft icon={<FaCrown className="text-white/70" />} label="Premium" />
        <span className="text-white/40 text-sm">
          {loading
            ? "..."
            : isPremium
              ? `${formatPremiumDaysLeft(premiumUntil)}`
              : "Free"}
          </span>
      </button>

      {isLogin && (
        <Link
          href="/statistik"
          className="flex w-full items-center justify-between px-4 py-4 transition hover:bg-white/[0.06]"
        >
          <RowLeft icon={<FaChartBar className="text-white/70" />} label="Statistik" />
          <span className="text-white/40 text-sm">Lihat</span>
        </Link>
      )}

      {isLogin && username && (
        <Link
          href={`/u/${encodeURIComponent(username)}`}
          className="flex w-full items-center justify-between px-4 py-4 transition hover:bg-white/[0.06]"
        >
          <RowLeft
            icon={<FaUserCircle className="text-white/70" />}
            label="Profil Publik"
          />
          <span className="text-white/40 text-sm">Lihat</span>
        </Link>
      )}

      <Link
        href="/scanlator"
        className="flex w-full items-center justify-between border-t border-white/[0.06] px-4 py-4 transition hover:bg-white/[0.06]"
      >
        <RowLeft icon={<FaPen className="text-white/70" />} label="Studio Scanlator" />
        <span className="text-white/40 text-sm">Beta</span>
      </Link>
    </Section>
  );
}

export function AppearanceSection({
  themeColor,
  onOpenTheme,
}: {
  themeColor?: string;
  onOpenTheme: () => void;
}) {
  return (
    <Section label="Tampilan">
      <button
        type="button"
        onClick={onOpenTheme}
        className="flex w-full items-center justify-between px-4 py-4 hover:bg-white/[0.06]"
      >
        <RowLeft icon={<FaPalette className="text-white/70" />} label="Tema Website" />
        <ThemePreview themeKey={themeColor} />
      </button>
    </Section>
  );
}

export function ContentFilterSection() {
  // Mode SFW tidak menyediakan konten dewasa, jadi sakelar filter tidak relevan.
  if (!ADULT_ENABLED) return null;
  return (
    <Section label="Konten">
      <AdultFilterToggle />
    </Section>
  );
}

export function PushNotificationSection() {
  return (
    <Section label="Notifikasi">
      <PushNotifToggle />
    </Section>
  );
}

export function PrivacySection({
  privacy,
  savingField,
  onToggle,
}: {
  privacy: PrivacySettings;
  savingField?: string | null;
  onToggle: (key: string) => void;
}) {
  const items = [
    {
      key: "show_public_reads",
      label: "Total Chapter Dibaca",
      desc: "Tampilkan jumlah chapter dibaca di profil publik",
    },
    {
      key: "show_public_comments",
      label: "Komentar Terbaru",
      desc: "Tampilkan jumlah dan daftar komentar di profil publik",
    },
    {
      key: "show_public_join_date",
      label: "Tanggal Bergabung",
      desc: "Tampilkan kapan akun kamu bergabung",
    },
  ];

  return (
    <Section label="Privacy">
      {items.map((item) => {
        const active = privacy[item.key] !== false;
        return (
          <button
            key={item.key}
            type="button"
            disabled={savingField === item.key}
            onClick={() => onToggle(item.key)}
            className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition hover:bg-white/[0.06] disabled:cursor-wait disabled:opacity-70"
          >
            <div className="flex min-w-0 items-start gap-3">
              <FaEye className="mt-0.5 shrink-0 text-white/70" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white/85">{item.label}</p>
                <p className="mt-1 text-xs text-white/55">{item.desc}</p>
              </div>
            </div>
            <span
              className={`relative h-6 w-11 shrink-0 rounded-full border transition ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)]"
                  : "border-white/10 bg-white/10"
              }`}
            >
              <span
                className={`absolute top-1 h-4 w-4 rounded-full transition ${
                  active ? "left-6 bg-[var(--accent-fg,#ffffff)]" : "left-1 bg-white"
                }`}
              />
            </span>
          </button>
        );
      })}
    </Section>
  );
}

export function StorageSection({
  coreCacheSize,
  onClearCache,
  onResetData,
}: {
  coreCacheSize: string | number;
  onClearCache: () => void;
  onResetData: () => void;
}) {
  return (
    <Section label="Storage & Cache">
      <button
        onClick={onClearCache}
        className="w-full flex items-center justify-between px-4 py-4 hover:bg-white/[0.06] transition"
      >
        <RowLeft icon={<FaShieldAlt className="text-white/70" />} label="Hapus Cache" />
        <span className="text-white/40 text-sm">{coreCacheSize} MB</span>
      </button>
      <button
        onClick={onResetData}
        className="w-full flex items-center justify-between px-4 py-4 hover:bg-white/[0.06] transition"
      >
        <RowLeft icon={<FaSync className="text-white/70" />} label="Reset Data" />
        <span className="text-white/40 text-sm">Reload</span>
      </button>
    </Section>
  );
}

export function BackupCloudSection({
  autoSyncBackup,
  lastAutoBackup,
  onBackup,
  onRestore,
  onToggleAutoSync,
}: {
  autoSyncBackup: boolean;
  lastAutoBackup?: string | number | Date | null;
  onBackup: () => void;
  onRestore: () => void;
  onToggleAutoSync: () => void;
}) {
  return (
    <Section label="Backup & Cloud">
      <button
        onClick={onToggleAutoSync}
        className="w-full flex items-center justify-between px-4 py-4 hover:bg-white/[0.06]"
      >
        <div>
          <RowLeft
            icon={<FaSync className="text-white/70" />}
            label={
              <span className="inline-flex items-center gap-2">
                Auto Sync Backup
                <VipBadge />
              </span>
            }
          />
          <p className="ml-8 mt-1 text-left text-[11px] text-white/55">
            {formatAutoSyncStatus(autoSyncBackup, lastAutoBackup)}
          </p>
        </div>
        <span
          className={`rounded-md px-2.5 py-1 text-xs font-bold ${
            autoSyncBackup
              ? "bg-[var(--accent-2)]/15 text-[var(--accent-2)]"
              : "bg-white/10 text-white/60"
          }`}
        >
          {autoSyncBackup ? "ON" : "OFF"}
        </span>
      </button>

      <button
        onClick={onBackup}
        className="w-full flex items-center justify-between px-4 py-4 hover:bg-white/[0.06]"
      >
        <RowLeft icon={<CiExport className="text-xl text-white/75" />} label="Create Backup Data" />
        <span className="text-white/60 text-xs font-semibold">Cloud</span>
      </button>

      <button
        onClick={onRestore}
        className="w-full flex items-center justify-between px-4 py-4 hover:bg-white/[0.06] transition"
      >
        <RowLeft icon={<CiImport className="text-xl text-white/75" />} label="Restore Backup Data" />
        <span className="text-white/60 text-xs font-semibold">Sync</span>
      </button>

    </Section>
  );
}

export function SupportInfoSection() {
  const links = [
    { href: "/help", icon: <FaQuestionCircle className="text-white/75" />, label: "Panduan Rank, Shards & Bantuan" },
    { href: "/about", icon: <FaInfoCircle className="text-white/75" />, label: "Tentang Ryukomik" },
    {
      href: "/privacy-policy",
      icon: <FaShieldAlt className="text-white/75" />,
      label: "Kebijakan Privasi",
    },
    {
      href: "/dmca",
      icon: <FaShieldAlt className="text-white/75" />,
      label: "Hak Cipta & DMCA",
    },
    {
      href: "/terms-of-service",
      icon: <FaShieldAlt className="text-white/75" />,
      label: "Syarat & Ketentuan",
    },
  ];

  return (
    <Section label="Support & Info">
      {links.map(({ href, icon, label }) => (
        <Link
          key={href}
          href={href}
          className="flex items-center gap-3 px-4 py-4 hover:bg-white/[0.06] transition"
        >
          {icon}
          <span>{label}</span>
        </Link>
      ))}
    </Section>
  );
}

export function VisitorStatsSection() {
  return (
    <Section label="Statistik Pengunjung">
      <OnlineCounter />
      <div className="flex items-center justify-between px-4 py-4">
        <RowLeft icon={<FaChartBar className="text-white/70" />} label="Histats" />
        <div id="histats_counter" />
      </div>
    </Section>
  );
}

export function LogoutButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="mt-10 w-full flex items-center gap-3 text-rose-300 py-4 border-t border-white/10 hover:bg-white/[0.05] transition"
    >
      <FaSignOutAlt />
      Logout
    </button>
  );
}
