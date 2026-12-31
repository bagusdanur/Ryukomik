"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FiCheckCircle,
  FiClock,
  FiDatabase,
  FiDownload,
  FiRefreshCw,
  FiShield,
  FiUploadCloud,
  FiXCircle,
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

type BackupFile = { name: string; size: number; mtime: string };
type OffsiteStatus = { ok?: boolean; at?: string | null; detail?: string };
type RestoreStatus = {
  ok?: boolean;
  at?: string | null;
  file?: string;
  profiles?: number;
  auth_users?: number;
  comments?: number;
  user_backup?: number;
  detail?: string;
};
type BackupData = {
  success: boolean;
  retentionDays: number;
  schedule: string;
  latest: { name: string; size: number; mtime: string } | null;
  totalFiles: number;
  totalBytes: number;
  files: BackupFile[];
  offsite: OffsiteStatus;
  restoreTest: RestoreStatus;
  db: {
    sizePretty: string | null;
    sizeBytes: number | null;
    counts: {
      profiles: number;
      authUsers: number;
      comments: number;
      userBackup: number;
    } | null;
  };
};

function formatBytes(bytes: number) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function formatTime(iso: string | null | undefined) {
  if (!iso) return "belum ada";
  return new Date(iso).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Halaman admin Backup: kondisi backup lokal + offsite, daftar dump, unduhan. */
export default function BackupTab({
  getAdminToken,
}: {
  getAdminToken: () => Promise<string>;
}) {
  const [data, setData] = useState<BackupData | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      const response = await fetch("/api/admin/backups", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (response.ok) setData((await response.json()) as BackupData);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [getAdminToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const download = async (name: string) => {
    setDownloading(name);
    try {
      const token = await getAdminToken();
      const response = await fetch(
        `/api/admin/backups?download=${encodeURIComponent(name)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!response.ok) return;
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = name;
      anchor.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(null);
    }
  };

  const offsite = data?.offsite;
  const restore = data?.restoreTest;
  const counts = data?.db.counts;

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="Sistem"
        title="Backup Database Sosial"
        description={
          data
            ? `Jadwal ${data.schedule} · retensi ${data.retentionDays} hari · ${data.totalFiles} file (${formatBytes(data.totalBytes)})`
            : "Memuat status backup lokal dan offsite..."
        }
        actions={
          <DashIconBtn
            onClick={() => void load()}
            disabled={loading}
            aria-label="Muat ulang status backup"
          >
            <FiRefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </DashIconBtn>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <DashStat
          label="Backup Terakhir"
          value={data?.latest ? formatTime(data.latest.mtime) : "—"}
        />
        <DashStat
          label="Ukuran DB Live"
          value={data?.db.sizePretty || "—"}
        />
        <DashStat
          label="Profil"
          value={counts ? counts.profiles.toLocaleString("id-ID") : "—"}
        />
        <DashStat
          label="Akun Login"
          value={counts ? counts.authUsers.toLocaleString("id-ID") : "—"}
        />
      </div>

      <DashCard className="p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <DashBadge tone={offsite?.ok ? "ok" : "bad"}>
            {offsite?.ok ? <FiCheckCircle size={11} /> : <FiXCircle size={11} />}
            <FiUploadCloud size={11} />
            Offsite R2 terenkripsi
            {offsite?.at ? ` · ${formatTime(offsite.at)}` : ""}
          </DashBadge>
          <DashBadge tone={restore?.ok ? "ok" : "warn"}>
            {restore?.ok ? <FiCheckCircle size={11} /> : <FiClock size={11} />}
            Uji restore
            {restore?.ok
              ? ` · ${restore.profiles?.toLocaleString("id-ID")} profil pulih`
              : ""}
          </DashBadge>
          <DashBadge tone="neutral">
            <FiShield size={11} />
            File dump mode 600
          </DashBadge>
        </div>

        {offsite?.detail && !offsite.ok && (
          <DashNotice tone="bad">
            {String(offsite.detail).slice(0, 160)}
          </DashNotice>
        )}
      </DashCard>

      <DashCard>
        <DashCardHeader
          icon={<FiDatabase size={15} />}
          title="Daftar File Backup"
          description="Unduhan hanya untuk admin. File berisi data user — jangan dibagikan."
        />
        <div className="divide-y divide-[var(--line-soft)]">
          {(data?.files || []).map((file) => (
            <div
              key={file.name}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-[12.5px] font-semibold text-[var(--foreground)]">
                  {file.name}
                </p>
                <p className="mt-0.5 text-[11px] tabular-nums text-[var(--muted-soft)]">
                  {formatBytes(file.size)} · {formatTime(file.mtime)}
                </p>
              </div>
              <DashBtn
                size="sm"
                variant="ghost"
                onClick={() => void download(file.name)}
                disabled={downloading === file.name}
              >
                <FiDownload size={13} />
                {downloading === file.name ? "Mengunduh..." : "Unduh"}
              </DashBtn>
            </div>
          ))}
          {data && data.files.length === 0 && (
            <p className="px-4 py-6 text-center text-[12.5px] text-[var(--muted-soft)]">
              Belum ada file backup.
            </p>
          )}
        </div>
      </DashCard>
    </div>
  );
}
