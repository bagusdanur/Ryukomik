"use client";

import { useState } from "react";
import { FaCrown, FaMedal, FaTrophy } from "react-icons/fa";
import {
  FiAward,
  FiCalendar,
  FiCheck,
  FiChevronDown,
  FiRefreshCw,
  FiTrash2,
} from "react-icons/fi";
import { Avatar } from "./dashboardUtils";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashCardHeader,
  DashEmpty,
  DashIconBtn,
  DashModal,
  DashNotice,
  DashPageHeader,
} from "./ui";

export type TitleRushWinner = {
  rank: number;
  prize_days: number;
  user_id: string;
  username: string;
  avatar_url?: string | null;
  score: number;
  total_rounds: number;
  best_streak: number;
  premium_until?: string | null;
  awarded_at?: string | null;
};

type EventRewardsTabProps = {
  winners: TitleRushWinner[];
  weekStart: string;
  currentWeek: string;
  weeks: string[];
  loading: boolean;
  awarding: boolean;
  deleting: boolean;
  debugAward: boolean;
  notice: string;
  eventEnabled: boolean;
  statusLoading: boolean;
  fetchWinners: () => void;
  awardWinners: () => void;
  deleteCurrentWeek: () => void;
  selectWeek: (weekStart: string) => void;
  setDebugAward: (enabled: boolean) => void;
  toggleEventEnabled: () => void;
};

const rankIcons = [FaCrown, FaTrophy, FaMedal];

function formatPremiumUntil(value?: string | null) {
  if (!value) return "Belum premium";
  return new Date(value).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getPlayCount(totalRounds: number) {
  return Math.max(1, Math.ceil(totalRounds / 10));
}

function getPrizeDays(rank: number) {
  if (rank === 1) return 7;
  if (rank === 2) return 5;
  if (rank === 3) return 3;
  return 0;
}

function isAwarded(winner: TitleRushWinner) {
  return Boolean(winner.awarded_at);
}

function parseJakartaDate(value: string) {
  return new Date(`${value}T00:00:00+07:00`);
}

function formatDateRange(weekStart: string) {
  if (!weekStart) return "-";
  const start = parseJakartaDate(weekStart);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const sameMonth = start.getMonth() === end.getMonth();
  const sameYear = start.getFullYear() === end.getFullYear();
  const startText = start.toLocaleDateString("id-ID", {
    day: "numeric",
    month: sameMonth ? undefined : "short",
    year: sameYear ? undefined : "numeric",
  });
  const endText = end.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return `${startText} - ${endText}`;
}

export default function EventRewardsTab({
  winners,
  weekStart,
  currentWeek,
  weeks,
  loading,
  awarding,
  deleting,
  debugAward,
  notice,
  eventEnabled,
  statusLoading,
  fetchWinners,
  awardWinners,
  deleteCurrentWeek,
  selectWeek,
  setDebugAward,
  toggleEventEnabled,
}: EventRewardsTabProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [weekModalOpen, setWeekModalOpen] = useState(false);
  const isCurrentWeek = Boolean(currentWeek && weekStart === currentWeek);
  const canAward = !isCurrentWeek || debugAward;

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="Monetisasi & Event"
        title="Title Rush Mingguan"
        description={`Periode ${formatDateRange(weekStart)}`}
        actions={
          <DashIconBtn
            onClick={fetchWinners}
            disabled={loading || awarding}
            aria-label="Refresh pemenang"
          >
            <FiRefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </DashIconBtn>
        }
      />

      <DashCard className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  eventEnabled ? "bg-emerald-400" : "bg-rose-400"
                }`}
              />
              <p className="text-[13.5px] font-bold text-[var(--foreground)]">
                Status Event
              </p>
              <DashBadge tone={eventEnabled ? "ok" : "bad"}>
                {eventEnabled ? "Buka" : "Ditutup"}
              </DashBadge>
            </div>
            <p className="mt-1 text-[12px] text-[var(--muted-soft)]">
              {eventEnabled
                ? "User bisa bermain dan skor masuk leaderboard."
                : "Event ditutup, user tidak bisa menyimpan skor."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={eventEnabled}
            onClick={toggleEventEnabled}
            disabled={statusLoading}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-40 ${
              eventEnabled ? "bg-emerald-500" : "bg-[var(--surface-3)]"
            }`}
            aria-label={eventEnabled ? "Tutup event" : "Buka event"}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
                eventEnabled ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>
      </DashCard>

      <div className="grid gap-3 md:grid-cols-2">
        <DashCard>
          <DashCardHeader icon={<FiAward size={15} />} title="Reward Mingguan" />
          <div className="grid grid-cols-3 gap-2 p-4 text-center">
            {[
              ["Juara 1", "7 hari"],
              ["Juara 2", "5 hari"],
              ["Juara 3", "3 hari"],
            ].map(([rank, prize], index) => {
              const Icon = rankIcons[index];
              return (
                <div
                  key={rank}
                  className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3"
                >
                  <Icon className="mx-auto mb-1.5 text-amber-300" />
                  <p className="text-[10.5px] font-semibold uppercase text-[var(--muted-soft)]">
                    {rank}
                  </p>
                  <p className="mt-0.5 text-[13px] font-bold text-[var(--foreground)]">
                    {prize}
                  </p>
                </div>
              );
            })}
          </div>
        </DashCard>

        <DashCard>
          <DashCardHeader
            icon={<FiCalendar size={15} />}
            title="Pilih Minggu"
            right={
              isCurrentWeek ? (
                <DashBadge tone="warn">Berjalan</DashBadge>
              ) : undefined
            }
          />
          <div className="space-y-3 p-4">
            <button
              type="button"
              onClick={() => setWeekModalOpen(true)}
              disabled={loading || awarding || deleting}
              className="flex min-h-[46px] w-full items-center justify-between gap-3 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-0)] px-3.5 py-2.5 text-left transition-colors hover:border-[var(--line-strong)] disabled:opacity-40"
            >
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-[var(--foreground)]">
                  {formatDateRange(weekStart)}
                </p>
                <p className="font-mono text-[11px] text-[var(--muted-soft)]">
                  {weekStart || "Belum ada minggu"}
                </p>
              </div>
              <FiChevronDown className="shrink-0 text-[var(--muted-soft)]" />
            </button>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[12.5px] font-semibold text-[var(--foreground)]">
                  Debug hadiah
                </p>
                <p className="text-[11px] text-[var(--muted-soft)]">
                  Izinkan kirim hadiah saat minggu berjalan
                </p>
              </div>
              <input
                type="checkbox"
                checked={debugAward}
                onChange={(event) => setDebugAward(event.target.checked)}
                className="h-4 w-4 shrink-0 accent-[var(--accent)]"
              />
            </label>
          </div>
        </DashCard>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <DashBtn
          variant="primary"
          onClick={awardWinners}
          disabled={
            loading || awarding || deleting || winners.length === 0 || !canAward
          }
        >
          {awarding ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--accent-fg)] border-t-transparent" />
          ) : (
            <FiCheck size={14} />
          )}
          <span>
            {isCurrentWeek && !debugAward
              ? "Belum Selesai"
              : debugAward
                ? "Debug Hadiah"
                : "Kasih Hadiah"}
          </span>
        </DashBtn>

        <DashBtn
          variant="danger"
          onClick={() => setConfirmDelete(true)}
          disabled={loading || awarding || deleting || winners.length === 0}
        >
          <FiTrash2 size={14} /> Hapus Data
        </DashBtn>
      </div>

      {isCurrentWeek && !debugAward && (
        <DashNotice tone="neutral">
          Minggu {weekStart} masih berjalan. Hadiah baru bisa diberikan setelah
          masuk minggu berikutnya.
        </DashNotice>
      )}
      {isCurrentWeek && debugAward && (
        <DashNotice tone="warn">
          Mode debug aktif. Hadiah minggu berjalan bisa dikirim untuk testing.
        </DashNotice>
      )}

      {confirmDelete && (
        <DashCard className="border-rose-500/35 bg-rose-500/[0.06] p-4 space-y-3">
          <p className="text-[13px] font-medium text-rose-200">
            Hapus semua skor Title Rush periode {formatDateRange(weekStart)}?
            Data tidak dapat dikembalikan.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <DashBtn
              variant="ghost"
              onClick={() => setConfirmDelete(false)}
              disabled={deleting}
            >
              Batal
            </DashBtn>
            <DashBtn
              variant="danger"
              onClick={() => {
                setConfirmDelete(false);
                deleteCurrentWeek();
              }}
              disabled={deleting}
            >
              <FiTrash2 size={13} /> Hapus Permanen
            </DashBtn>
          </div>
        </DashCard>
      )}

      {notice && <DashNotice tone="ok">{notice}</DashNotice>}

      {loading ? (
        <div className="flex items-center justify-center py-14">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
        </div>
      ) : winners.length === 0 ? (
        <DashEmpty
          icon={<FiAward size={20} />}
          title="Belum ada skor leaderboard"
          description="Skor pemenang minggu ini akan tampil di sini."
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {winners.map((winner) => {
            const Icon = rankIcons[winner.rank - 1] || FiAward;
            const prizeDays = winner.prize_days || getPrizeDays(winner.rank);

            return (
              <DashCard key={winner.user_id} className="p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar
                      name={winner.username}
                      url={winner.avatar_url || ""}
                      size={38}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-[13.5px] font-bold text-[var(--foreground)]">
                          {winner.username}
                        </p>
                        <DashBadge tone={isAwarded(winner) ? "ok" : "neutral"}>
                          {isAwarded(winner) ? "Terkirim" : "Belum dikirim"}
                        </DashBadge>
                      </div>
                      <p className="text-[11px] text-[var(--muted-soft)]">
                        Premium s.d. {formatPremiumUntil(winner.premium_until)}
                      </p>
                    </div>
                  </div>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-amber-300">
                    <Icon />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2 py-2">
                    <p className="text-[10.5px] text-[var(--muted-soft)]">Rank</p>
                    <p className="mt-0.5 text-[13px] font-bold tabular-nums text-[var(--foreground)]">
                      #{winner.rank}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2 py-2">
                    <p className="text-[10.5px] text-[var(--muted-soft)]">
                      Hadiah
                    </p>
                    <p className="mt-0.5 text-[13px] font-bold tabular-nums text-[var(--foreground)]">
                      {prizeDays ? `${prizeDays}h` : "-"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2 py-2">
                    <p className="text-[10.5px] text-[var(--muted-soft)]">Poin</p>
                    <p className="mt-0.5 text-[13px] font-bold tabular-nums text-[var(--foreground)]">
                      {winner.score}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2 py-2">
                    <p className="text-[10.5px] text-[var(--muted-soft)]">Main</p>
                    <p className="mt-0.5 text-[13px] font-bold tabular-nums text-[var(--foreground)]">
                      {getPlayCount(winner.total_rounds)}x
                    </p>
                  </div>
                </div>
              </DashCard>
            );
          })}
        </div>
      )}

      <DashModal
        open={weekModalOpen}
        title="Pilih Minggu Event"
        subtitle="Pilih periode leaderboard yang ingin dicek"
        onClose={() => setWeekModalOpen(false)}
        maxWidth="max-w-md"
      >
        <div className="space-y-2">
          {weeks.map((week) => {
            const selected = week === weekStart;
            const running = week === currentWeek;
            return (
              <button
                key={week}
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  setWeekModalOpen(false);
                  selectWeek(week);
                }}
                className={`flex min-h-[52px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  selected
                    ? "border-[var(--accent)] bg-[var(--surface-2)]"
                    : "border-[var(--line-soft)] bg-[var(--surface-0)] hover:border-[var(--line-strong)]"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[var(--foreground)]">
                    {formatDateRange(week)}
                  </p>
                  <p className="font-mono text-[11px] text-[var(--muted-soft)]">
                    {week}
                  </p>
                </div>
                <DashBadge tone={running ? "warn" : selected ? "ok" : "neutral"}>
                  {running ? "Berjalan" : selected ? "Dipilih" : "Pilih"}
                </DashBadge>
              </button>
            );
          })}
        </div>
      </DashModal>
    </div>
  );
}
