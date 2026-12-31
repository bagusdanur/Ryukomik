"use client";

import { useState } from "react";
import { FiCheck, FiEye, FiRefreshCw, FiX } from "react-icons/fi";
import { Avatar } from "./dashboardUtils";
import type { PaymentTransaction } from "@/app/dashboard/DashboardClient";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashEmpty,
  DashFilterBar,
  DashIconBtn,
  DashNotice,
  DashPageHeader,
  DashTabs,
  type DashTone,
} from "./ui";

const STATUS_LABEL: Record<string, string> = {
  pending: "Menunggu",
  approved: "Disetujui",
  rejected: "Ditolak",
  completed: "Berhasil",
  expired: "Kadaluarsa",
};

const STATUS_TONE: Record<string, DashTone> = {
  pending: "warn",
  approved: "ok",
  completed: "ok",
  rejected: "bad",
  expired: "neutral",
};

type RequestStatus = "pending" | "approved" | "rejected";

type PremiumRequest = {
  id: string;
  status: RequestStatus | string;
  name?: string | null;
  proof_url: string;
  package_name?: string | null;
  duration_days?: number | null;
  amount?: number | null;
  sk_agreed?: boolean | null;
  sk_agreed_at?: string | null;
  created_at: string;
  profiles?: {
    username?: string | null;
    avatar_url?: string | null;
  } | null;
};

type RequestsTabProps = {
  requests: PremiumRequest[];
  requestsLoading: boolean;
  requestsError?: string | null;
  requestFilter: string;
  actionLoading?: string | null;
  fetchRequests: () => void;
  setRequestFilter: (filter: string) => void;
  setProofModal: (url: string) => void;
  handleRequestAction: (id: string, action: "approve" | "reject") => void;

  paymentTransactions?: PaymentTransaction[];
  paymentTransactionsLoading?: boolean;
  paymentTransactionsError?: string | null;
  paymentTransactionsFilter?: string;
  setPaymentTransactionsFilter?: (filter: string) => void;
  fetchPaymentTransactions?: () => void;
};

export default function RequestsTab({
  requests,
  requestsLoading,
  requestsError = null,
  requestFilter,
  actionLoading,
  fetchRequests,
  setRequestFilter,
  setProofModal,
  handleRequestAction,

  paymentTransactions = [],
  paymentTransactionsLoading = false,
  paymentTransactionsError = null,
  paymentTransactionsFilter = "all",
  setPaymentTransactionsFilter,
  fetchPaymentTransactions,
}: RequestsTabProps) {
  const [activeTab, setActiveTab] = useState<"manual" | "auto">("manual");

  const formatAmount = (amount?: number | string | null) => {
    const value = Number(amount);
    return Number.isFinite(value)
      ? new Intl.NumberFormat("id-ID", {
          style: "currency",
          currency: "IDR",
          maximumFractionDigits: 0,
        }).format(value)
      : "Rp 10.000";
  };

  const isLoading =
    activeTab === "manual" ? requestsLoading : paymentTransactionsLoading;

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="Monetisasi"
        title="Pembayaran Premium"
        description="Verifikasi bukti transfer manual dan pantau transaksi otomatis Pakasir."
        actions={
          <DashIconBtn
            onClick={() => {
              if (activeTab === "manual") fetchRequests();
              else fetchPaymentTransactions?.();
            }}
            disabled={isLoading}
            aria-label="Muat ulang pembayaran"
          >
            <FiRefreshCw size={15} className={isLoading ? "animate-spin" : ""} />
          </DashIconBtn>
        }
      />

      <DashCard className="overflow-hidden">
        <div className="px-3 pt-1">
          <DashTabs
            active={activeTab}
            onChange={(id) => setActiveTab(id)}
            tabs={[
              { id: "manual", label: "Transfer Manual", count: requests.length },
              {
                id: "auto",
                label: "Otomatis (Pakasir)",
                count: paymentTransactions.length,
              },
            ]}
          />
        </div>
        <div className="p-3.5">
          {activeTab === "manual" ? (
            <DashFilterBar
              value={requestFilter}
              onChange={setRequestFilter}
              options={[
                { id: "all", label: "Semua" },
                { id: "pending", label: "Menunggu" },
                { id: "approved", label: "Disetujui" },
                { id: "rejected", label: "Ditolak" },
              ]}
            />
          ) : (
            <DashFilterBar
              value={paymentTransactionsFilter}
              onChange={(val) => setPaymentTransactionsFilter?.(val)}
              options={[
                { id: "all", label: "Semua" },
                { id: "pending", label: "Menunggu" },
                { id: "completed", label: "Berhasil" },
                { id: "expired", label: "Kadaluarsa" },
              ]}
            />
          )}
        </div>
      </DashCard>

      {activeTab === "manual" && (
        <>
          {requestsLoading ? (
            <div className="flex items-center justify-center py-14">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
            </div>
          ) : requestsError ? (
            <DashNotice tone="bad" className="flex items-center justify-between gap-3">
              <span>{requestsError}</span>
              <DashBtn size="sm" variant="ghost" onClick={fetchRequests}>
                Coba lagi
              </DashBtn>
            </DashNotice>
          ) : requests.length === 0 ? (
            <DashEmpty
              icon={<FiCheck size={20} />}
              title="Tidak ada request"
              description={`Belum ada permintaan ${
                requestFilter !== "all"
                  ? STATUS_LABEL[requestFilter]?.toLowerCase()
                  : "pembayaran manual"
              }.`}
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {requests.map((request) => {
                const displayName =
                  request.profiles?.username || request.name || "User";
                const avatarUrl = request.profiles?.avatar_url || null;
                const packageName = request.package_name || "1 Bulan";
                const durationDays = Math.max(
                  1,
                  Math.floor(Number(request.duration_days) || 30),
                );
                const date = new Date(request.created_at).toLocaleDateString(
                  "id-ID",
                  {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  },
                );

                return (
                  <DashCard
                    key={request.id}
                    className={`p-4 ${
                      request.status === "rejected" ? "opacity-65" : ""
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar
                          name={displayName}
                          url={avatarUrl || ""}
                          size={36}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-semibold text-[var(--foreground)]">
                            {displayName}
                          </p>
                          <p className="text-[11px] text-[var(--muted-soft)]">
                            {date}
                          </p>
                        </div>
                      </div>
                      <DashBadge
                        tone={STATUS_TONE[request.status] || "neutral"}
                      >
                        {STATUS_LABEL[request.status] || request.status}
                      </DashBadge>
                    </div>

                    <div className="mb-3 grid grid-cols-2 gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3 sm:grid-cols-4">
                      <div>
                        <p className="text-[10px] font-medium text-[var(--muted-soft)]">
                          Paket
                        </p>
                        <p className="mt-0.5 text-[12px] font-semibold text-[var(--foreground)]">
                          {packageName}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[var(--muted-soft)]">
                          Durasi
                        </p>
                        <p className="mt-0.5 text-[12px] font-semibold tabular-nums text-[var(--foreground)]">
                          {durationDays} hari
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[var(--muted-soft)]">
                          Nominal
                        </p>
                        <p className="mt-0.5 text-[12px] font-semibold tabular-nums text-[var(--foreground)]">
                          {formatAmount(request.amount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[var(--muted-soft)]">
                          S&amp;K
                        </p>
                        <p
                          className={`mt-0.5 text-[12px] font-semibold ${
                            request.sk_agreed
                              ? "text-emerald-300"
                              : "text-rose-300"
                          }`}
                        >
                          {request.sk_agreed ? "Setuju" : "Tidak"}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="group relative mb-3 h-36 w-full overflow-hidden rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)]"
                      onClick={() => setProofModal(request.proof_url)}
                    >
                      <img
                        src={request.proof_url}
                        alt="Bukti pembayaran"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/55 text-[12.5px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                        <FiEye size={15} /> Perbesar bukti
                      </span>
                    </button>

                    {request.status === "pending" && (
                      <div className="grid grid-cols-2 gap-2">
                        <DashBtn
                          variant="ok"
                          onClick={() =>
                            handleRequestAction(request.id, "approve")
                          }
                          disabled={!!actionLoading}
                        >
                          {actionLoading === request.id + "approve" ? (
                            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-emerald-300 border-t-transparent" />
                          ) : (
                            <FiCheck size={14} />
                          )}
                          Setujui
                        </DashBtn>
                        <DashBtn
                          variant="danger"
                          onClick={() =>
                            handleRequestAction(request.id, "reject")
                          }
                          disabled={!!actionLoading}
                        >
                          {actionLoading === request.id + "reject" ? (
                            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-rose-300 border-t-transparent" />
                          ) : (
                            <FiX size={14} />
                          )}
                          Tolak
                        </DashBtn>
                      </div>
                    )}
                  </DashCard>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === "auto" && (
        <>
          {paymentTransactionsLoading ? (
            <div className="flex items-center justify-center py-14">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
            </div>
          ) : paymentTransactionsError ? (
            <DashNotice tone="bad" className="flex items-center justify-between gap-3">
              <span>{paymentTransactionsError}</span>
              <DashBtn
                size="sm"
                variant="ghost"
                onClick={() => fetchPaymentTransactions?.()}
              >
                Coba lagi
              </DashBtn>
            </DashNotice>
          ) : paymentTransactions.length === 0 ? (
            <DashEmpty
              icon={<FiCheck size={20} />}
              title="Belum ada transaksi otomatis"
              description="Transaksi Pakasir yang cocok dengan filter akan tampil di sini."
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {paymentTransactions.map((tx) => {
                const displayName = tx.profiles?.username || "User";
                const avatarUrl = tx.profiles?.avatar_url || null;
                const packageName = tx.package_name || "Premium";
                const date = new Date(tx.created_at).toLocaleDateString(
                  "id-ID",
                  {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  },
                );

                return (
                  <DashCard
                    key={tx.id}
                    className={`p-4 ${
                      tx.status === "expired" ? "opacity-65" : ""
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar
                          name={displayName}
                          url={avatarUrl || ""}
                          size={36}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-semibold text-[var(--foreground)]">
                            {displayName}
                          </p>
                          <p className="text-[11px] text-[var(--muted-soft)]">
                            {date}
                          </p>
                        </div>
                      </div>
                      <DashBadge tone={STATUS_TONE[tx.status] || "neutral"}>
                        {STATUS_LABEL[tx.status] || tx.status}
                      </DashBadge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3 sm:grid-cols-4">
                      <div>
                        <p className="text-[10px] font-medium text-[var(--muted-soft)]">
                          Paket
                        </p>
                        <p className="mt-0.5 text-[12px] font-semibold text-[var(--foreground)]">
                          {packageName}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[var(--muted-soft)]">
                          Metode
                        </p>
                        <p className="mt-0.5 text-[12px] font-semibold uppercase text-[var(--foreground)]">
                          {tx.payment_method?.replace("_va", " VA") || "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[var(--muted-soft)]">
                          Nominal
                        </p>
                        <p className="mt-0.5 text-[12px] font-semibold tabular-nums text-[var(--foreground)]">
                          {formatAmount(tx.amount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-[var(--muted-soft)]">
                          Order ID
                        </p>
                        <p
                          className="mt-0.5 truncate font-mono text-[11px] text-[var(--muted)]"
                          title={tx.order_id}
                        >
                          {tx.order_id}
                        </p>
                      </div>
                    </div>
                  </DashCard>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
