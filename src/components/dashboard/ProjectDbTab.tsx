"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FiAlertCircle,
  FiDatabase,
  FiDownload,
  FiRefreshCw,
  FiShield,
} from "react-icons/fi";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashCardHeader,
  DashIconBtn,
  DashNotice,
  DashPageHeader,
  DashStat,
} from "./ui";

type Status = {
  database?: { database_size?: string };
  counts?: { mangas?: number; chapters?: number; views?: number };
  lastView?: string | null;
  backup?: {
    configured?: boolean;
    note?: string;
    latest?: { name: string; size: number; createdAt: string } | null;
    driveConfigured?: boolean;
  };
};

export default function ProjectDbTab({
  getAdminToken,
}: {
  getAdminToken: () => Promise<string>;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [guardEnabled, setGuardEnabled] = useState<boolean | null>(null);
  const [guardLoading, setGuardLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/project-db/status", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat status");
      setStatus(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat status");
    } finally {
      setLoading(false);
    }
  }, [getAdminToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadGuard = useCallback(async () => {
    setGuardLoading(true);
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/image-guard", {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat anti-hotlink");
      setGuardEnabled(Boolean(json.enabled));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat anti-hotlink");
    } finally {
      setGuardLoading(false);
    }
  }, [getAdminToken]);

  useEffect(() => {
    void loadGuard();
  }, [loadGuard]);

  const toggleGuard = async () => {
    if (guardEnabled === null || guardLoading) return;
    const next = !guardEnabled;
    if (
      !next &&
      !window.confirm(
        "Matikan anti-hotlink? Gambar chapter dapat dipasang langsung oleh situs lain.",
      )
    )
      return;
    setGuardLoading(true);
    setError("");
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/image-guard", {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ enabled: next }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal mengubah anti-hotlink");
      setGuardEnabled(Boolean(json.enabled));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengubah anti-hotlink");
    } finally {
      setGuardLoading(false);
    }
  };

  const download = async () => {
    setDownloading(true);
    setError("");
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/project-db/backup", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Backup belum tersedia");
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = status?.backup?.latest?.name || "ryukomik_project.dump";
      a.click();
      URL.revokeObjectURL(href);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mengunduh backup");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="space-y-4">
      <DashPageHeader
        eyebrow="Sistem · PostgreSQL Terpisah"
        title="Project Database"
        description="Status database Project, proteksi anti-hotlink Cloudflare, dan unduhan backup."
        actions={
          <DashIconBtn
            onClick={() => {
              void load();
              void loadGuard();
            }}
            disabled={loading || guardLoading}
            aria-label="Muat ulang"
          >
            <FiRefreshCw
              size={15}
              className={loading || guardLoading ? "animate-spin" : ""}
            />
          </DashIconBtn>
        }
      />

      {error && (
        <DashNotice tone="bad" className="flex items-center gap-2">
          <FiAlertCircle className="shrink-0" size={15} />
          <span>{error}</span>
        </DashNotice>
      )}

      {status && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <DashStat
            label="Ukuran Database"
            value={status.database?.database_size || "-"}
          />
          <DashStat
            label="Manga"
            value={(status.counts?.mangas ?? 0).toLocaleString("id-ID")}
          />
          <DashStat
            label="Chapter"
            value={(status.counts?.chapters ?? 0).toLocaleString("id-ID")}
          />
          <DashStat
            label="View Tercatat"
            value={(status.counts?.views ?? 0).toLocaleString("id-ID")}
          />
        </div>
      )}

      <DashCard className="p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <FiShield
                size={15}
                className={
                  guardEnabled === false ? "text-amber-300" : "text-emerald-300"
                }
              />
              <p className="text-[13.5px] font-bold text-[var(--foreground)]">
                Anti-hotlink Gambar
              </p>
              <DashBadge
                tone={
                  guardEnabled === null
                    ? "neutral"
                    : guardEnabled
                      ? "ok"
                      : "warn"
                }
              >
                {guardEnabled === null
                  ? "Memuat..."
                  : guardEnabled
                    ? "Aktif"
                    : "Nonaktif"}
              </DashBadge>
            </div>
            <p className="mt-1 text-[12px] text-[var(--muted-soft)]">
              {guardEnabled === null
                ? "Memuat status Cloudflare..."
                : guardEnabled
                  ? "Aktif — penggunaan gambar oleh situs lain diblokir."
                  : "Nonaktif — gambar chapter dapat diakses dari situs lain."}
            </p>
            <p className="mt-1 text-[11px] text-[var(--muted-soft)]">
              Perubahan tersebar ke seluruh edge maksimal sekitar 15 detik.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={guardEnabled === true}
            aria-label="Anti-hotlink gambar"
            onClick={() => void toggleGuard()}
            disabled={guardEnabled === null || guardLoading}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-40 ${
              guardEnabled ? "bg-emerald-500" : "bg-[var(--surface-3)]"
            }`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
                guardEnabled ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>
      </DashCard>

      {status && (
        <DashCard>
          <DashCardHeader
            icon={<FiDatabase size={15} />}
            title="Backup Harian Project DB"
            right={
              <DashBadge tone={status.backup?.configured ? "ok" : "warn"}>
                {status.backup?.note || "Belum dikonfigurasi"}
              </DashBadge>
            }
          />
          <div className="space-y-3 p-4">
            <p className="text-[12.5px] text-[var(--muted)]">
              Terbaru:{" "}
              <span className="font-mono text-[var(--foreground)]">
                {status.backup?.latest
                  ? `${status.backup.latest.name} (${(status.backup.latest.size / 1024 / 1024).toFixed(2)} MB)`
                  : "belum ada"}
              </span>
              . Google Drive:{" "}
              <span className="font-semibold text-[var(--foreground)]">
                {status.backup?.driveConfigured
                  ? "aktif"
                  : "belum dikonfigurasi"}
              </span>
              .
            </p>
            <DashBtn
              variant="primary"
              onClick={() => void download()}
              disabled={downloading || !status.backup?.latest}
            >
              <FiDownload size={14} />
              {downloading ? "Mengunduh..." : "Download Backup Terbaru"}
            </DashBtn>
          </div>
        </DashCard>
      )}
    </section>
  );
}
