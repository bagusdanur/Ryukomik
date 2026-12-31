"use client";

import { useCallback, useEffect, useState } from "react";
import { FiHardDrive, FiRefreshCw } from "react-icons/fi";
import { DashBtn, DashCard, DashCardHeader, DashNotice } from "./ui";

type BucketUsage = {
  id: string;
  bucket: string;
  publicBase: string;
  usedBytes: number;
  freeBytes: number;
  objectCount: number;
  percentUsed: number;
};

type Usage = {
  bucket: string;
  usedBytes: number;
  freeBytes: number;
  limitBytes: number;
  objectCount: number;
  percentUsed: number;
  buckets?: BucketUsage[];
  scannedAt: string;
};

/** Desimal (1 KB = 1000 B) supaya sebanding dengan dashboard Cloudflare. */
function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1000)));
  const value = bytes / 1000 ** index;
  return `${value.toFixed(value >= 100 || index <= 1 ? 0 : 1)} ${units[index]}`;
}

/**
 * Indikator pemakaian R2 untuk Project: terpakai vs kuota gratis 10 GB.
 * Sumber: /api/admin/project/storage-usage (listing bucket, cache 10 menit).
 */
export default function ProjectStorageCard({
  getAdminToken,
}: {
  getAdminToken: () => Promise<string>;
}) {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(
    async (force = false) => {
      setLoading(true);
      setError("");
      try {
        const token = await getAdminToken();
        const res = await fetch(
          `/api/admin/project/storage-usage${force ? "?refresh=1" : ""}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
          },
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
        setUsage(json as Usage);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Gagal memuat pemakaian R2.",
        );
      } finally {
        setLoading(false);
      }
    },
    [getAdminToken],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const percent = Math.min(100, Math.max(0, usage?.percentUsed ?? 0));
  const barColor =
    percent >= 90
      ? "bg-rose-400"
      : percent >= 70
        ? "bg-amber-400"
        : "bg-emerald-400";

  return (
    <DashCard>
      <DashCardHeader
        icon={<FiHardDrive size={15} />}
        title="Penyimpanan R2"
        description="Gambar chapter, cover & scanlator — kuota gratis 10 GB per akun"
        right={
          <DashBtn
            size="sm"
            variant="ghost"
            onClick={() => void load(true)}
            disabled={loading}
          >
            <FiRefreshCw className={loading ? "animate-spin" : ""} size={13} />
            {loading ? "Menghitung..." : "Hitung ulang"}
          </DashBtn>
        }
      />

      <div className="p-4">
        {error ? (
          <DashNotice tone="bad">{error}</DashNotice>
        ) : !usage ? (
          <div className="space-y-2.5">
            <div className="h-12 animate-pulse rounded-lg bg-[var(--surface-2)]" />
            <div className="h-12 animate-pulse rounded-lg bg-[var(--surface-2)]" />
          </div>
        ) : usage.buckets && usage.buckets.length > 1 ? (
          <div className="space-y-3">
            <div className="grid gap-3 md:grid-cols-3">
              {usage.buckets.map((item) => {
                const itemPercent = Math.min(100, Math.max(0, item.percentUsed));
                const itemColor =
                  itemPercent >= 90
                    ? "bg-rose-400"
                    : itemPercent >= 70
                      ? "bg-amber-400"
                      : "bg-emerald-400";
                const label =
                  item.id === "primary"
                    ? "Akun 1"
                    : item.id === "alt"
                      ? "Akun 2"
                      : "Akun 3";
                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-bold text-[var(--foreground)]">
                        {label}
                      </span>
                      <span className="text-[11.5px] font-bold tabular-nums text-[var(--muted)]">
                        {itemPercent.toFixed(1)}%
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[10.5px] text-[var(--muted-soft)]">
                      {new URL(item.publicBase).hostname}
                    </p>
                    <p className="mt-2 text-[14px] font-bold tabular-nums text-[var(--foreground)]">
                      {formatBytes(item.usedBytes)}
                      <span className="text-[11px] font-medium text-[var(--muted-soft)]">
                        {" "}
                        / {formatBytes(usage.limitBytes)}
                      </span>
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                      <div
                        className={`h-full rounded-full ${itemColor}`}
                        style={{ width: `${itemPercent}%` }}
                      />
                    </div>
                    <p className="mt-2 text-[10.5px] text-[var(--muted-soft)]">
                      {item.objectCount.toLocaleString("id-ID")} file ·{" "}
                      {item.usedBytes > usage.limitBytes ? (
                        <span className="font-semibold text-rose-300">
                          lewat {formatBytes(item.usedBytes - usage.limitBytes)}
                        </span>
                      ) : (
                        <span className="text-emerald-300">
                          sisa {formatBytes(item.freeBytes)}
                        </span>
                      )}
                    </p>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-[var(--muted-soft)]">
              Total {formatBytes(usage.usedBytes)} ·{" "}
              {usage.objectCount.toLocaleString("id-ID")} file · dihitung{" "}
              {new Date(usage.scannedAt).toLocaleTimeString("id-ID")} (cache 10
              menit)
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-lg font-bold leading-none tabular-nums text-[var(--foreground)]">
                  {formatBytes(usage.usedBytes)}
                  <span className="text-xs font-medium text-[var(--muted-soft)]">
                    {" "}
                    / {formatBytes(usage.limitBytes)}
                  </span>
                </p>
                <p className="mt-1.5 text-[11.5px] text-[var(--muted-soft)]">
                  {usage.usedBytes > usage.limitBytes ? (
                    <span className="font-semibold text-rose-300">
                      Lewat kuota {formatBytes(usage.usedBytes - usage.limitBytes)}
                    </span>
                  ) : (
                    <>
                      Sisa{" "}
                      <span className="font-semibold text-emerald-300">
                        {formatBytes(usage.freeBytes)}
                      </span>
                    </>
                  )}
                  {" · "}
                  {usage.objectCount.toLocaleString("id-ID")} file
                </p>
              </div>
              <span className="text-sm font-bold tabular-nums text-[var(--muted)]">
                {percent.toFixed(1)}%
              </span>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
              <div
                className={`h-full rounded-full ${barColor}`}
                style={{ width: `${percent}%` }}
              />
            </div>

            <p className="mt-2 text-[11px] text-[var(--muted-soft)]">
              Bucket <span className="font-mono">{usage.bucket}</span> ·
              dihitung {new Date(usage.scannedAt).toLocaleTimeString("id-ID")}{" "}
              (cache 10 menit)
            </p>
          </>
        )}
      </div>
    </DashCard>
  );
}
