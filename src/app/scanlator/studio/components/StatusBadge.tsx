"use client";

import { Badge } from "@/components/ui/kit";

/** Badge status project — satu sumber supaya warna konsisten di semua layar. */
export function StatusBadge({ work }: { work: { is_published: boolean; review_status: string | null } }) {
  if (work.is_published) return <Badge tone="ok">Terbit</Badge>;
  if (work.review_status === "rejected") return <Badge tone="bad">Ditolak</Badge>;
  if (work.review_status === "approved") return <Badge tone="info">ACC</Badge>;
  return <Badge tone="warn">Menunggu</Badge>;
}
