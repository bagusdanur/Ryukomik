import { ListObjectsV2Command } from "@aws-sdk/client-s3";

import { allTargets, type R2Target } from "@/lib/r2Targets";

/** Kuota penyimpanan per Scanlator: 2 GB (bisa dioverride lewat env untuk uji). */
export const SCANLATOR_QUOTA_BYTES = Number(process.env.SCANLATOR_QUOTA_BYTES) || 2 * 1024 * 1024 * 1024;

export type QuotaUsage = {
  usedBytes: number;
  limitBytes: number;
  fileCount: number;
};

async function measureTargetUsage(target: R2Target, prefix: string): Promise<{ usedBytes: number; fileCount: number }> {
  let usedBytes = 0;
  let fileCount = 0;
  let token: string | undefined;

  try {
    do {
      const page = await target.client.send(
        new ListObjectsV2Command({
          Bucket: target.bucket,
          Prefix: prefix,
          ContinuationToken: token,
          MaxKeys: 1000,
        }),
      );
      for (const item of page.Contents || []) {
        usedBytes += Number(item.Size || 0);
        fileCount += 1;
      }
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
  } catch (error) {
    console.error(
      `[scanlator-quota] gagal menghitung (${target.id}):`,
      error instanceof Error ? error.message : error,
    );
  }

  return { usedBytes, fileCount };
}

/**
 * Hitung pemakaian storage satu Scanlator dari prefix R2 `scanlator/<handle>/`
 * di semua akun R2 aktif (akun 1, 2, dan 3), supaya file lama tetap terhitung
 * setelah upload baru diarahkan ke akun 3.
 */
export async function getScanlatorUsage(handle: string): Promise<QuotaUsage> {
  const prefix = `scanlator/${handle}/`;
  const perTarget = await Promise.all(allTargets().map((target) => measureTargetUsage(target, prefix)));
  const usedBytes = perTarget.reduce((sum, item) => sum + item.usedBytes, 0);
  const fileCount = perTarget.reduce((sum, item) => sum + item.fileCount, 0);

  return { usedBytes, limitBytes: SCANLATOR_QUOTA_BYTES, fileCount };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
