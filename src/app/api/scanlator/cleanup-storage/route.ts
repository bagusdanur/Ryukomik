import { DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";

import { allTargets } from "@/lib/r2Targets";
import { authErrorResponse } from "@/lib/social/authResponse";
import { requireUserId } from "@/lib/social/auth";
import { socialQuery } from "@/lib/social/db";
import { projectApiFetch } from "@/lib/projectApiServer";
import { rateLimitResponse } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Hapus file di R2 yang tidak dipakai chapter mana pun (sisa upload gagal/retry).
 * Hanya menyentuh prefix milik tim yang login dan file yang berumur > 1 jam.
 */
export async function POST(request: Request) {
  try {
    const userId = await requireUserId(request);
    const limited = rateLimitResponse(`cleanup-storage:${userId}`, 3, 60 * 60 * 1000);
    if (limited) return limited;
    const profile = await socialQuery<{ handle: string; storage_handle: string | null; status: string }>(
      "select handle, storage_handle, status from scanlator_profiles where user_id = $1 limit 1",
      [userId],
    );
    const me = profile.rows[0];
    if (!me || me.status === "revoked") return NextResponse.json({ error: "Kamu belum Scanlator aktif." }, { status: 403 });

    const storage = me.storage_handle || me.handle;
    const targets = allTargets();

    // Semua URL gambar yang masih dipakai. WAJIB lengkap: kalau daftar ini
    // terpotong (dulu `limit=100` project + chapter 100 pertama), file chapter
    // yang tidak terbaca dianggap yatim lalu DIHAPUS dari R2.
    const list = await projectApiFetch<{ data?: Array<Record<string, unknown>> }>(
      `/admin/projects-by-owner/${encodeURIComponent(userId)}`,
    ).catch(() => ({ data: [] }));
    const mine = list.data || [];

    const used = new Set<string>();
    for (const m of mine) {
      const slug = String((m as { slug?: string }).slug || "");
      if (!slug) continue;
      for (let page = 1; page <= 20; page += 1) {
        const chapters = await projectApiFetch<{ data?: Array<Record<string, unknown>>; total?: number }>(
          `/admin/chapters?manga_slug=${encodeURIComponent(slug)}&limit=100&page=${page}`,
        ).catch(() => null);
        const batch = chapters?.data || [];
        for (const c of batch) {
          const rows = [
            ...((c as { image_urls?: string[] }).image_urls || []),
            ...((c as { pending_image_urls?: string[] }).pending_image_urls || []),
          ];
          for (const url of rows) if (typeof url === "string" && url) used.add(url);
        }
        if (batch.length < 100 || page * 100 >= Number(chapters?.total || 0)) break;
      }
    }

    const prefix = `scanlator/${storage}/`;
    let totalFiles = 0;
    let deleted = 0;
    let freedBytes = 0;

    // Bersihkan file yatim di semua akun R2 (akun 1, 2, dan 3) supaya sisa
    // upload lama di bucket sebelumnya tetap bisa dibebaskan kuotanya.
    for (const target of targets) {
      let token: string | undefined;
      const orphans: { Key: string; Size: number }[] = [];

      try {
        do {
          const page = await target.client.send(
            new ListObjectsV2Command({ Bucket: target.bucket, Prefix: prefix, ContinuationToken: token, MaxKeys: 1000 }),
          );
          for (const obj of page.Contents || []) {
            if (!obj.Key) continue;
            // Jangan sentuh aset non-chapter (cover & avatar). Cover dipakai
            // project yang belum punya chapter, jadi tidak ada di image_urls
            // mana pun — kalau dihapus, cover project hilang.
            if (/\/(cover|avatar)\//.test(obj.Key)) continue;
            totalFiles += 1;
            const publicUrl = `${target.publicBase}/${obj.Key}`;
            if (used.has(publicUrl)) continue;
            const modified = obj.LastModified ? obj.LastModified.getTime() : 0;
            // 10 menit: cukup untuk menghindari upload yang sedang berjalan,
            // tapi sisa upload yang gagal/terputus cepat dibersihkan.
            if (Date.now() - modified < 10 * 60 * 1000) continue;
            orphans.push({ Key: obj.Key, Size: Number(obj.Size || 0) });
          }
          token = page.IsTruncated ? page.NextContinuationToken : undefined;
        } while (token);

        for (let i = 0; i < orphans.length; i += 1000) {
          const batch = orphans.slice(i, i + 1000);
          await target.client.send(
            new DeleteObjectsCommand({
              Bucket: target.bucket,
              Delete: { Objects: batch.map((o) => ({ Key: o.Key })), Quiet: true },
            }),
          );
          deleted += batch.length;
          freedBytes += batch.reduce((sum, o) => sum + o.Size, 0);
        }
      } catch (err) {
        console.error(
          `[scanlator/cleanup] gagal di ${target.id}:`,
          err instanceof Error ? err.message : err,
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        totalFiles,
        deleted,
        freedBytes,
        keptFiles: totalFiles - deleted,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    console.error("[scanlator/cleanup] gagal:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Gagal membersihkan storage." }, { status: 500 });
  }
}
