"use client";

import { FiCheck, FiClock, FiCopy, FiKey, FiPlus, FiRefreshCw, FiTrash2 } from "react-icons/fi";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashCardHeader,
  DashEmpty,
  DashIconBtn,
  DashInput,
  DashPageHeader,
} from "./ui";

type PremiumCode = {
  id: string;
  code: string;
  duration_days: number;
  used?: boolean;
  used_by?: string | null;
  used_at?: string | null;
  created_at: string;
};

type PremiumCodesTabProps = {
  premiumCodes: PremiumCode[];
  codeDays: number;
  codesLoading: boolean;
  copied?: string | null;
  setCodeDays: (days: number) => void;
  fetchPremiumCodes: () => void;
  generateCode: () => void;
  deleteCode: (id: string) => void;
  copyToClipboard: (code: string) => void;
};

export default function PremiumCodesTab({
  premiumCodes,
  codeDays,
  codesLoading,
  copied,
  setCodeDays,
  fetchPremiumCodes,
  generateCode,
  deleteCode,
  copyToClipboard,
}: PremiumCodesTabProps) {
  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="Monetisasi"
        title="Kode Premium"
        description="Buat dan kelola token redeem aktivasi premium."
        actions={
          <DashIconBtn
            onClick={fetchPremiumCodes}
            disabled={codesLoading}
            aria-label="Muat ulang kode"
          >
            <FiRefreshCw
              size={15}
              className={codesLoading ? "animate-spin" : ""}
            />
          </DashIconBtn>
        }
      />

      <DashCard>
        <DashCardHeader
          icon={<FiKey size={15} />}
          title="Generate Kode Baru"
          description="Pilih durasi preset atau ketik jumlah hari"
        />
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap gap-1.5">
            {[7, 14, 30, 90, 365].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setCodeDays(days)}
                className={`min-h-[34px] rounded-lg border px-3 text-[12px] font-semibold tabular-nums transition-colors ${
                  codeDays === days
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {days} hari
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <DashInput
                type="number"
                min={1}
                value={codeDays}
                onChange={(event) => setCodeDays(+event.target.value)}
                placeholder="Durasi (Hari)"
                className="pr-14 tabular-nums"
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[var(--muted-soft)]">
                HARI
              </span>
            </div>
            <DashBtn variant="primary" onClick={generateCode}>
              <FiPlus size={15} /> Generate
            </DashBtn>
          </div>
        </div>
      </DashCard>

      {premiumCodes.length === 0 ? (
        <DashEmpty
          icon={<FiKey size={20} />}
          title="Belum ada kode premium"
          description="Gunakan form di atas untuk membuat kode redeem baru."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {premiumCodes.map((code) => (
            <DashCard
              key={code.id}
              className={`space-y-3 p-4 ${code.used ? "opacity-65" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-mono text-[14.5px] font-bold tracking-wider ${
                        code.used
                          ? "text-[var(--muted-soft)] line-through"
                          : "text-amber-300"
                      }`}
                    >
                      {code.code}
                    </span>
                    <DashBadge tone={code.used ? "neutral" : "ok"}>
                      {code.used ? "Terpakai" : "Aktif"}
                    </DashBadge>
                  </div>
                  <p className="flex items-center gap-1.5 text-[12px] text-[var(--muted-soft)]">
                    <FiClock size={12} /> Durasi {code.duration_days} hari
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <DashBtn
                    size="sm"
                    variant={copied === code.code ? "ok" : "ghost"}
                    onClick={() => copyToClipboard(code.code)}
                    aria-label="Salin kode"
                  >
                    {copied === code.code ? (
                      <FiCheck size={13} />
                    ) : (
                      <FiCopy size={13} />
                    )}
                    {copied === code.code ? "Tersalin" : "Salin"}
                  </DashBtn>
                  {!code.used && (
                    <DashBtn
                      size="sm"
                      variant="danger"
                      onClick={() => deleteCode(code.id)}
                      aria-label="Hapus kode"
                    >
                      <FiTrash2 size={13} />
                    </DashBtn>
                  )}
                </div>
              </div>

              <div className="space-y-1 border-t border-[var(--line-soft)] pt-2.5 text-[11.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--muted-soft)]">Dibuat</span>
                  <span className="tabular-nums text-[var(--muted)]">
                    {new Date(code.created_at).toLocaleString("id-ID", {
                      dateStyle: "medium",
                    })}
                  </span>
                </div>
                {code.used && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--muted-soft)]">User ID</span>
                      <span className="max-w-[170px] truncate font-mono text-[var(--muted)]">
                        {code.used_by}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--muted-soft)]">Dipakai</span>
                      <span className="tabular-nums text-[var(--muted)]">
                        {code.used_at
                          ? new Date(code.used_at).toLocaleString("id-ID", {
                              dateStyle: "medium",
                            })
                          : "-"}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </DashCard>
          ))}
        </div>
      )}
    </div>
  );
}
