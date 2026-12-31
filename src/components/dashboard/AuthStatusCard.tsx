"use client";

import { useCallback, useEffect, useState } from "react";
import { FiCheckCircle, FiKey, FiRefreshCw, FiShieldOff, FiUsers, FiXCircle } from "react-icons/fi";
import { DashBadge, DashCard, DashCardHeader, DashIconBtn } from "./ui";

type AuthStatus = {
  googleConfigured: boolean;
  authLocalEnabled: boolean;
  supabaseFallback: boolean;
  counts: {
    users: number;
    sessions_active: number;
    sessions_24h: number;
    logged_in_24h: number;
    last_login_at: string | null;
  } | null;
};

function relative(iso: string | null) {
  if (!iso) return "belum ada";
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes}m lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}j lalu`;
  const days = Math.floor(hours / 24);
  return `${days}h lalu`;
}

/** Kartu status auth lokal di dashboard: apakah login Google baru hidup. */
export default function AuthStatusCard({
  getAdminToken,
}: {
  getAdminToken: () => Promise<string>;
}) {
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      const response = await fetch("/api/admin/auth-status", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (response.ok) setStatus((await response.json()) as AuthStatus);
    } catch {
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, [getAdminToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const active = Boolean(status?.googleConfigured && status?.authLocalEnabled);
  const counts = status?.counts;

  return (
    <DashCard>
      <DashCardHeader
        icon={<FiKey size={15} className={active ? "text-emerald-300" : "text-rose-300"} />}
        title="Autentikasi Google (Auth Lokal)"
        description={
          active
            ? "Aktif — jalur login Google lokal berjalan normal"
            : "Belum aktif — kredensial atau flag belum lengkap"
        }
        right={
          <>
            <DashBadge tone={active ? "ok" : "bad"}>
              {active ? "Aktif" : "Nonaktif"}
            </DashBadge>
            <DashIconBtn
              onClick={() => void load()}
              aria-label="Muat ulang status auth"
              disabled={loading}
            >
              <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </DashIconBtn>
          </>
        }
      />

      <div className="p-4">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5">
            <p className="text-[10.5px] font-medium text-[var(--muted-soft)]">
              Akun Login
            </p>
            <p className="mt-1 text-[15px] font-bold tabular-nums text-[var(--foreground)]">
              {(counts?.users ?? 0).toLocaleString("id-ID")}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5">
            <p className="text-[10.5px] font-medium text-[var(--muted-soft)]">
              Sesi Aktif
            </p>
            <p className="mt-1 text-[15px] font-bold tabular-nums text-[var(--foreground)]">
              {(counts?.sessions_active ?? 0).toLocaleString("id-ID")}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5">
            <p className="text-[10.5px] font-medium text-[var(--muted-soft)]">
              Login 24 Jam
            </p>
            <p className="mt-1 text-[15px] font-bold tabular-nums text-[var(--foreground)]">
              {(counts?.logged_in_24h ?? 0).toLocaleString("id-ID")}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5">
            <p className="text-[10.5px] font-medium text-[var(--muted-soft)]">
              Login Terakhir
            </p>
            <p className="mt-1 text-[14px] font-bold text-[var(--foreground)]">
              {relative(counts?.last_login_at ?? null)}
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <DashBadge tone={status?.googleConfigured ? "ok" : "bad"}>
            {status?.googleConfigured ? (
              <FiCheckCircle size={11} />
            ) : (
              <FiXCircle size={11} />
            )}
            Kredensial Google
          </DashBadge>
          <DashBadge tone={status?.authLocalEnabled ? "ok" : "warn"}>
            {status?.authLocalEnabled ? (
              <FiCheckCircle size={11} />
            ) : (
              <FiShieldOff size={11} />
            )}
            AUTH_LOCAL
          </DashBadge>
          <DashBadge tone={status?.supabaseFallback ? "info" : "neutral"}>
            <FiUsers size={11} />
            {status?.supabaseFallback
              ? "Fallback Supabase aktif"
              : "Tanpa fallback Supabase"}
          </DashBadge>
        </div>
      </div>
    </DashCard>
  );
}
