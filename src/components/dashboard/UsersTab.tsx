"use client";

import {
  FiChevronLeft,
  FiChevronRight,
  FiExternalLink,
  FiPlus,
  FiRefreshCw,
  FiRotateCcw,
  FiSearch,
  FiShield,
  FiSlash,
  FiTrash2,
  FiUsers,
} from "react-icons/fi";
import { RiVipCrownLine } from "react-icons/ri";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getSession } from "@/lib/auth/getSession";
import { evaluateBan } from "@/lib/banPolicy";
import { Avatar } from "./dashboardUtils";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashCardHeader,
  DashEmpty,
  DashField,
  DashFilterBar,
  DashIconBtn,
  DashInput,
  DashModal,
  DashPageHeader,
} from "./ui";

const BAN_REASON_PRESETS = [
  "Spam / promosi berulang",
  "Komentar kasar / SARA",
  "Scam / tautan mencurigakan",
  "Multi-akun / penyalahgunaan",
];

function formatBanDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

type AuditEntry = {
  id: number;
  actor_name: string;
  event_type: string;
  entity_id?: string | null;
  entity_label?: string | null;
  created_at: string;
};

const AUDIT_LABELS: Record<string, string> = {
  "admin.role_change": "Ubah role",
  "admin.premium_grant": "Beri premium",
  "admin.premium_remove": "Hapus premium",
  "admin.ban": "Blokir akun",
  "admin.unban": "Buka blokir",
  "admin.code_generate": "Buat kode",
  "admin.code_delete": "Hapus kode",
};

type DashboardUser = {
  id: string;
  username?: string | null;
  avatar_url?: string | null;
  premium_until?: string | null;
  is_premium?: boolean;
  role?: string | null;
  level?: number | null;
  xp?: number | null;
  is_banned?: boolean | null;
  banned_until?: string | null;
  ban_reason?: string | null;
  banned_at?: string | null;
};

type UsersTabProps = {
  users: DashboardUser[];
  userTotal: number;
  userPage: number;
  totalPages: number;
  filter: string;
  search: string;
  usersLoading: boolean;
  fetchUsers: () => void;
  setFilter: (filter: string) => void;
  setSearch: (search: string) => void;
  setUserPage: (page: number | ((page: number) => number)) => void;
  givePremium: (userId: string, days?: number) => void;
  removePremium: (userId: string) => void;
  setUserRole: (userId: string, role: string | null) => void;
};

export default function UsersTab({
  users,
  userTotal,
  userPage,
  totalPages,
  filter,
  search,
  usersLoading,
  fetchUsers,
  setFilter,
  setSearch,
  setUserPage,
  givePremium,
  removePremium,
  setUserRole,
}: UsersTabProps) {
  const [now] = useState(() => Date.now());
  const [premiumTarget, setPremiumTarget] = useState<DashboardUser | null>(null);
  const [customDays, setCustomDays] = useState(30);
  const [roleTarget, setRoleTarget] = useState<DashboardUser | null>(null);
  const [banTarget, setBanTarget] = useState<DashboardUser | null>(null);
  const [banDays, setBanDays] = useState<number | null>(30);
  const [banReason, setBanReason] = useState("");
  const [banBusy, setBanBusy] = useState(false);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [auditBusy, setAuditBusy] = useState(false);

  async function fetchAudit() {
    setAuditBusy(true);
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      const res = await fetch("/api/admin/audit-log?limit=20", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) return;
      const json = (await res.json()) as { entries?: AuditEntry[] };
      setAudit(json.entries || []);
    } finally {
      setAuditBusy(false);
    }
  }

  useEffect(() => {
    void fetchAudit();
  }, []);

  async function callUsersApi(payload: Record<string, unknown>) {
    const { data } = await getSession();
    const token = data.session?.access_token;
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) throw new Error(json?.error || "Gagal memproses permintaan.");
    return json;
  }

  function openBanModal(user: DashboardUser) {
    setBanTarget(user);
    setBanDays(30);
    setBanReason("");
  }

  function closeBanModal() {
    setBanTarget(null);
    setBanDays(30);
    setBanReason("");
  }

  async function submitBan() {
    if (!banTarget || banBusy) return;
    setBanBusy(true);
    try {
      await callUsersApi({
        userId: banTarget.id,
        action: "ban",
        days: banDays,
        reason: banReason,
      });
      closeBanModal();
      fetchUsers();
      void fetchAudit();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Gagal memblokir user.");
    } finally {
      setBanBusy(false);
    }
  }

  async function unbanUser(user: DashboardUser) {
    if (banBusy) return;
    if (!confirm(`Buka blokir ${user.username || "user"}?`)) return;
    setBanBusy(true);
    try {
      await callUsersApi({ userId: user.id, action: "unban" });
      fetchUsers();
      void fetchAudit();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Gagal membuka blokir.");
    } finally {
      setBanBusy(false);
    }
  }

  function openPremiumModal(user: DashboardUser, days = 30) {
    setCustomDays(days);
    setPremiumTarget(user);
  }

  function closePremiumModal() {
    setPremiumTarget(null);
    setCustomDays(30);
  }

  function submitPremiumDays() {
    if (!premiumTarget) return;
    givePremium(premiumTarget.id, customDays);
    closePremiumModal();
  }

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="User & Moderasi"
        title="Kelola User"
        description={`${userTotal.toLocaleString("id-ID")} akun ditemukan — atur role, premium, dan penangguhan akun.`}
        actions={
          <DashIconBtn
            onClick={fetchUsers}
            disabled={usersLoading}
            aria-label="Muat ulang daftar user"
          >
            <FiRefreshCw size={15} className={usersLoading ? "animate-spin" : ""} />
          </DashIconBtn>
        }
      />

      {/* Search & Filter */}
      <DashCard className="p-3.5 space-y-3">
        <div className="relative">
          <FiSearch
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted-soft)]"
          />
          <DashInput
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setUserPage(1);
            }}
            placeholder="Cari username..."
            className="pl-10"
          />
        </div>

        <DashFilterBar
          value={filter}
          onChange={(next) => {
            setFilter(next);
            setUserPage(1);
          }}
          options={[
            { id: "all", label: "Semua" },
            { id: "premium", label: "Premium" },
            { id: "reguler", label: "Reguler" },
            { id: "staff", label: "Staff" },
            { id: "admin", label: "Admin" },
            { id: "banned", label: "Diblokir" },
          ]}
        />
      </DashCard>

      {/* User list */}
      {usersLoading ? (
        <div className="flex items-center justify-center py-14">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
        </div>
      ) : users.length === 0 ? (
        <DashEmpty
          icon={<FiUsers size={20} />}
          title="Tidak ada user ditemukan"
          description="Ubah kata kunci pencarian atau pilih filter lain."
        />
      ) : (
        <div className="space-y-2.5">
          {users.map((user) => {
            const premiumUntilDate = user.premium_until
              ? new Date(user.premium_until)
              : null;
            const isActivePremium =
              user.is_premium &&
              premiumUntilDate &&
              premiumUntilDate.getTime() > now;
            const daysLeft = premiumUntilDate
              ? Math.ceil(
                  (premiumUntilDate.getTime() - now) / (1000 * 60 * 60 * 24),
                )
              : 0;
            const ban = evaluateBan(
              { is_banned: user.is_banned, banned_until: user.banned_until },
              now,
            );
            const banUntilLabel = !ban.permanent
              ? formatBanDate(ban.expiresAt)
              : null;
            const profileHref = user.username
              ? `/u/${encodeURIComponent(user.username)}`
              : null;

            return (
              <div
                key={user.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  ban.banned
                    ? "border-rose-500/30 bg-rose-500/[0.04]"
                    : "border-[var(--line-soft)] bg-[var(--surface-1)]"
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      name={user.username || ""}
                      url={user.avatar_url || ""}
                      size={40}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {profileHref ? (
                          <Link
                            href={profileHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="truncate text-[13.5px] font-semibold text-[var(--foreground)] hover:underline"
                          >
                            {user.username}
                          </Link>
                        ) : (
                          <p className="truncate text-[13.5px] font-semibold text-[var(--foreground)]">
                            -
                          </p>
                        )}
                        {user.role === "admin" && (
                          <DashBadge tone="bad">Admin</DashBadge>
                        )}
                        {user.role === "staff" && (
                          <DashBadge tone="ok">Staff</DashBadge>
                        )}
                        {user.is_premium && (
                          <DashBadge tone={isActivePremium ? "warn" : "neutral"}>
                            <RiVipCrownLine size={10} />
                            {isActivePremium
                              ? daysLeft > 0
                                ? `VIP · ${daysLeft}h`
                                : "VIP Aktif"
                              : "VIP Expired"}
                          </DashBadge>
                        )}
                        {ban.banned ? (
                          <DashBadge tone="bad">
                            {ban.permanent ? "Ditangguhkan" : "Suspend"}
                          </DashBadge>
                        ) : user.is_banned ? (
                          <DashBadge tone="neutral">Ban Berakhir</DashBadge>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[11.5px] tabular-nums text-[var(--muted-soft)]">
                        Lv {user.level ?? 0} · XP{" "}
                        {(user.xp ?? 0).toLocaleString("id-ID")}
                      </p>
                    </div>
                  </div>

                  {/* Mobile-friendly action bar */}
                  <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                    {!user.is_premium ? (
                      <DashBtn
                        size="sm"
                        variant="ghost"
                        onClick={() => openPremiumModal(user)}
                      >
                        <FiPlus size={13} />
                        Premium
                      </DashBtn>
                    ) : (
                      <>
                        <DashBtn
                          size="sm"
                          variant="ghost"
                          onClick={() => openPremiumModal(user, 7)}
                          title="Tambah hari premium"
                        >
                          <FiPlus size={13} />
                          +Hari
                        </DashBtn>
                        <DashBtn
                          size="sm"
                          variant="danger"
                          onClick={() => removePremium(user.id)}
                          title="Hapus premium"
                        >
                          <FiTrash2 size={13} />
                        </DashBtn>
                      </>
                    )}

                    {user.role !== "admin" && (
                      <DashBtn
                        size="sm"
                        variant="subtle"
                        onClick={() => setRoleTarget(user)}
                        title="Ubah role"
                      >
                        <FiShield size={13} />
                        Role
                      </DashBtn>
                    )}

                    {user.is_banned ? (
                      <DashBtn
                        size="sm"
                        variant="ok"
                        onClick={() => void unbanUser(user)}
                        disabled={banBusy}
                      >
                        <FiRotateCcw size={13} />
                        Buka Ban
                      </DashBtn>
                    ) : (
                      <DashBtn
                        size="sm"
                        variant="danger"
                        onClick={() => openBanModal(user)}
                      >
                        <FiSlash size={13} />
                        Ban
                      </DashBtn>
                    )}
                  </div>
                </div>

                {user.is_banned && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-soft)] pt-2.5 text-[11.5px]">
                    <div className="min-w-0 flex-1 text-[var(--muted)]">
                      <span className="font-semibold text-rose-300">
                        {ban.banned
                          ? ban.permanent
                            ? "Permanen"
                            : `s.d. ${banUntilLabel} WIB`
                          : "Masa blokir berakhir"}
                      </span>
                      {user.ban_reason && (
                        <span className="ml-1.5 text-[var(--muted-soft)]">
                          · {user.ban_reason}
                        </span>
                      )}
                    </div>
                    {profileHref && ban.banned && (
                      <Link
                        href={profileHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--foreground)] hover:border-[var(--line-strong)]"
                      >
                        <span>Lihat profil suspend</span>
                        <FiExternalLink size={11} />
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {!usersLoading && users.length > 0 && (
        <div className="flex items-center justify-between gap-3">
          <DashBtn
            size="sm"
            variant="ghost"
            onClick={() => setUserPage((page) => Math.max(1, page - 1))}
            disabled={userPage <= 1}
          >
            <FiChevronLeft size={14} /> Prev
          </DashBtn>
          <span className="text-[12px] font-medium tabular-nums text-[var(--muted-soft)]">
            Halaman {userPage} / {totalPages}
          </span>
          <DashBtn
            size="sm"
            variant="ghost"
            onClick={() => setUserPage((page) => Math.min(totalPages, page + 1))}
            disabled={userPage >= totalPages}
          >
            Next <FiChevronRight size={14} />
          </DashBtn>
        </div>
      )}

      {/* Audit log */}
      <DashCard>
        <DashCardHeader
          title="Aktivitas Admin Terbaru"
          description="20 tindakan moderasi & role terakhir"
          right={
            <DashBtn
              size="sm"
              variant="subtle"
              onClick={() => void fetchAudit()}
              disabled={auditBusy}
            >
              {auditBusy ? "Memuat..." : "Muat ulang"}
            </DashBtn>
          }
        />
        {audit.length === 0 ? (
          <p className="px-4 py-6 text-[12.5px] text-[var(--muted-soft)]">
            {auditBusy ? "Memuat..." : "Belum ada aktivitas tercatat."}
          </p>
        ) : (
          <ul className="divide-y divide-[var(--line-soft)]">
            {audit.map((entry) => (
              <li
                key={entry.id}
                className="flex items-start justify-between gap-3 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] text-[var(--muted)]">
                    <span className="font-semibold text-[var(--foreground)]">
                      {entry.actor_name}
                    </span>{" "}
                    {AUDIT_LABELS[entry.event_type] ||
                      entry.event_type.replace("admin.", "")}
                    {entry.entity_label ? ` — ${entry.entity_label}` : ""}
                  </p>
                  {entry.entity_id && (
                    <p className="truncate font-mono text-[10.5px] text-[var(--muted-soft)]">
                      {entry.entity_id}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-[11px] tabular-nums text-[var(--muted-soft)]">
                  {new Date(entry.created_at).toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </DashCard>

      {/* Ban Modal */}
      <DashModal
        open={Boolean(banTarget)}
        title="Tangguhkan Akun"
        subtitle={
          banTarget
            ? `@${banTarget.username || "user"} tidak bisa login/komentar & profil tampil sebagai ditangguhkan.`
            : undefined
        }
        onClose={closeBanModal}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <DashField label="Durasi">
            <div className="grid grid-cols-5 gap-1.5">
              {[
                { label: "1h", value: 1 },
                { label: "7h", value: 7 },
                { label: "30h", value: 30 },
                { label: "90h", value: 90 },
                { label: "Permanen", value: null as number | null },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setBanDays(item.value)}
                  className={`min-h-[38px] rounded-lg border text-[12px] font-semibold transition-colors ${
                    banDays === item.value
                      ? "border-rose-500/50 bg-rose-500/15 text-rose-200"
                      : "border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </DashField>

          <DashField label="Alasan" hint="opsional">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {BAN_REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setBanReason(preset)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                    banReason === preset
                      ? "border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--foreground)]"
                      : "border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted-soft)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <DashInput
              type="text"
              maxLength={300}
              value={banReason}
              onChange={(event) => setBanReason(event.target.value)}
              placeholder="Tulis alasan atau pilih preset di atas..."
            />
          </DashField>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <DashBtn variant="ghost" onClick={closeBanModal}>
              Batal
            </DashBtn>
            <DashBtn
              variant="danger"
              onClick={() => void submitBan()}
              disabled={banBusy}
            >
              {banBusy
                ? "Memproses..."
                : banDays === null
                  ? "Blokir Permanen"
                  : `Blokir ${banDays} hari`}
            </DashBtn>
          </div>
        </div>
      </DashModal>

      {/* Premium Modal */}
      <DashModal
        open={Boolean(premiumTarget)}
        title="Tambah Premium"
        subtitle={
          premiumTarget
            ? `${premiumTarget.username || "User"} akan mendapat tambahan hari premium.`
            : undefined
        }
        onClose={closePremiumModal}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {[3, 7, 30].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setCustomDays(days)}
                className={`min-h-[40px] rounded-lg border text-[12.5px] font-semibold transition-colors ${
                  customDays === days
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                +{days} hari
              </button>
            ))}
          </div>

          <DashField label="Custom hari">
            <DashInput
              type="number"
              min={1}
              max={3650}
              value={customDays}
              onChange={(event) => setCustomDays(Number(event.target.value))}
            />
          </DashField>

          <div className="grid grid-cols-2 gap-2">
            <DashBtn variant="ghost" onClick={closePremiumModal}>
              Batal
            </DashBtn>
            <DashBtn variant="primary" onClick={submitPremiumDays}>
              Tambahkan
            </DashBtn>
          </div>
        </div>
      </DashModal>

      {/* Role Modal */}
      <DashModal
        open={Boolean(roleTarget)}
        title="Ubah Role"
        subtitle={
          roleTarget
            ? `${roleTarget.username || "User"} · saat ini: ${
                roleTarget.role === "admin"
                  ? "Admin"
                  : roleTarget.role === "staff"
                    ? "Staff"
                    : "Member"
              }`
            : undefined
        }
        onClose={() => setRoleTarget(null)}
        maxWidth="max-w-sm"
      >
        {roleTarget && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: null, label: "Member" },
                { key: "staff", label: "Staff" },
                { key: "admin", label: "Admin" },
              ].map((item) => {
                const isActive =
                  roleTarget.role === item.key ||
                  (!roleTarget.role && !item.key);
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setUserRole(roleTarget.id, item.key);
                      setRoleTarget(null);
                    }}
                    className={`min-h-[42px] rounded-lg border text-[12.5px] font-semibold transition-colors ${
                      isActive
                        ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <DashBtn
              variant="ghost"
              className="w-full"
              onClick={() => setRoleTarget(null)}
            >
              Tutup
            </DashBtn>
          </div>
        )}
      </DashModal>
    </div>
  );
}
