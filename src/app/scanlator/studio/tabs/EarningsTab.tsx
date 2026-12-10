"use client";

import { FiDollarSign } from "react-icons/fi";
import { Badge, Card, CardBody, CardHeader, Metric } from "@/components/ui/kit";
import type { StudioApi } from "../useStudio";

/** Pendapatan: state kosong yang jujur, tanpa angka palsu. */
export function EarningsTab(_props: { s: StudioApi }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-[var(--muted-soft)]">Saldo</p>
        <h2 className="mt-1 text-[20px] font-bold leading-tight">Pendapatan</h2>
      </div>

      <Card>
        <CardBody className="py-5">
          <div className="flex items-start justify-between gap-3">
            <Metric label="Saldo saat ini" value="0 coin" hint="Rp0" />
            <Badge tone="info">Segera hadir</Badge>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-white/45">
            Setiap chapter yang dibuka pembaca dengan coin akan memberi bagian untuk tim kamu
            (persentase ditentukan admin). Saldo bisa dipakai untuk premium atau dicairkan setelah
            mencapai minimum.
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Riwayat" desc="Belum ada transaksi." />
        <CardBody>
          <div className="flex items-center gap-2.5 rounded-[10px] border border-dashed border-[var(--line-soft)] px-3 py-4">
            <FiDollarSign size={16} className="text-white/20" />
            <p className="text-[11.5px] leading-relaxed text-white/35">
              Sistem coin sedang disiapkan. Setelah aktif, rincian pendapatan per judul dan per chapter
              muncul di sini.
            </p>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
