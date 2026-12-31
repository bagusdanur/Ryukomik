"use client";

import { useCallback, useEffect, useState } from "react";
import { FiAward, FiCheck, FiRefreshCw, FiSave, FiX } from "react-icons/fi";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashCardHeader,
  DashEmpty,
  DashField,
  DashIconBtn,
  DashInput,
  DashNotice,
  DashPageHeader,
  DashTextarea,
  type DashTone,
} from "./ui";

type MarathonEvent = {
  id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  is_active: boolean;
  prize_1: string | null;
  prize_2: string | null;
  prize_3: string | null;
  premium_days_1: number;
  premium_days_2: number;
  premium_days_3: number;
  weekly_days: number[] | null;
  monthly_days: number[] | null;
  daily_chapter_cap: number;
};

type Winner = {
  id: string;
  period_type: "weekly" | "monthly";
  period_key: string;
  rank: number;
  user_id: string;
  username: string | null;
  chapters: number;
  prize_label: string | null;
  premium_days: number;
  status: "pending" | "granted" | "void";
  granted_by?: string | null;
  created_at: string;
};

type Props = {
  getAdminToken: () => Promise<string>;
};

function toLocalInput(value: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const STATUS_TONE: Record<Winner["status"], DashTone> = {
  pending: "warn",
  granted: "ok",
  void: "neutral",
};

export default function MarathonTab({ getAdminToken }: Props) {
  const [event, setEvent] = useState<MarathonEvent | null>(null);
  const [winners, setWinners] = useState<Winner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const pendingWinners = winners.filter((w) => w.status === "pending").length;
  const [form, setForm] = useState({
    title: "",
    description: "",
    starts_at: "",
    ends_at: "",
    is_active: true,
    prize_1: "",
    prize_2: "",
    prize_3: "",
    premium_days_1: 30,
    premium_days_2: 14,
    premium_days_3: 7,
    weekly_days: [7, 5, 3],
    monthly_days: [30, 14, 7],
    daily_chapter_cap: 300,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getAdminToken();
      if (!token) return;
      const res = await fetch("/api/admin/marathon", {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(15_000),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat event.");
      const ev = (json?.event ?? null) as MarathonEvent | null;
      setEvent(ev);
      setWinners((json?.winners ?? []) as Winner[]);
      if (ev) {
        setForm({
          title: ev.title,
          description: ev.description || "",
          starts_at: toLocalInput(ev.starts_at),
          ends_at: toLocalInput(ev.ends_at),
          is_active: ev.is_active,
          prize_1: ev.prize_1 || "",
          prize_2: ev.prize_2 || "",
          prize_3: ev.prize_3 || "",
          premium_days_1: ev.premium_days_1,
          premium_days_2: ev.premium_days_2,
          premium_days_3: ev.premium_days_3,
          weekly_days:
            ev.weekly_days && ev.weekly_days.length
              ? [...ev.weekly_days, 0, 0, 0].slice(0, 3)
              : [7, 5, 3],
          monthly_days:
            ev.monthly_days && ev.monthly_days.length
              ? [...ev.monthly_days, 0, 0, 0].slice(0, 3)
              : [30, 14, 7],
          daily_chapter_cap: ev.daily_chapter_cap,
        });
      }
    } catch (cause) {
      const timedOut =
        cause instanceof Error &&
        (cause.name === "TimeoutError" || cause.name === "AbortError");
      setError(
        timedOut
          ? "Server timeout. Coba lagi."
          : cause instanceof Error
            ? cause.message
            : "Gagal memuat.",
      );
    } finally {
      setLoading(false);
    }
  }, [getAdminToken]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveConfig() {
    setBusy("save");
    setNotice(null);
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/marathon", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          eventId: event?.id,
          title: form.title,
          description: form.description,
          starts_at: form.starts_at
            ? new Date(form.starts_at).toISOString()
            : undefined,
          ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
          is_active: form.is_active,
          prize_1: form.prize_1,
          prize_2: form.prize_2,
          prize_3: form.prize_3,
          premium_days_1: form.premium_days_1,
          premium_days_2: form.premium_days_2,
          premium_days_3: form.premium_days_3,
          weekly_days: form.weekly_days,
          monthly_days: form.monthly_days,
          daily_chapter_cap: form.daily_chapter_cap,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal menyimpan.");
      setNotice("Konfigurasi tersimpan.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal menyimpan.");
    } finally {
      setBusy(null);
    }
  }

  async function winnerAction(winnerId: string, action: "grant" | "void") {
    if (
      action === "grant" &&
      !confirm("Berikan hadiah premium ke pemenang ini?")
    )
      return;
    setBusy(`${action}:${winnerId}`);
    setNotice(null);
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/marathon", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action, winnerId }),
        signal: AbortSignal.timeout(20_000),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memproses.");
      setNotice(
        action === "grant" ? "Hadiah diberikan." : "Pemenang dibatalkan.",
      );
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal memproses.");
    } finally {
      setBusy(null);
    }
  }

  async function grantAll() {
    const pending = winners.filter((w) => w.status === "pending");
    if (!pending.length) return;
    if (
      !confirm(
        `Berikan hadiah premium ke ${pending.length} pemenang sekaligus?`,
      )
    )
      return;

    setBusy("grant-all");
    setNotice(null);
    setError(null);
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/marathon", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "grant_all" }),
        signal: AbortSignal.timeout(60_000),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memberikan hadiah.");
      setNotice(
        `Selesai: ${json.granted} hadiah diberikan${json.failed ? `, ${json.failed} gagal` : ""}.`,
      );
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Gagal memberikan hadiah.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function runFinalize() {
    if (!confirm("Bekukan pemenang periode yang sudah selesai sekarang?"))
      return;
    setBusy("finalize");
    setNotice(null);
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/marathon", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "finalize" }),
        signal: AbortSignal.timeout(30_000),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal finalisasi.");
      const weekly = json?.weekly?.winners?.length ?? 0;
      const monthly = json?.monthly?.winners?.length ?? 0;
      setNotice(
        `Finalisasi selesai: ${weekly} winner mingguan, ${monthly} winner bulanan.`,
      );
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal finalisasi.");
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-14">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="Monetisasi & Event"
        title="Marathon Baca"
        description="Leaderboard mingguan & bulanan — atur hadiah dan kelola pemenang."
        actions={
          <DashIconBtn onClick={() => void load()} aria-label="Muat ulang">
            <FiRefreshCw size={15} />
          </DashIconBtn>
        }
      />

      {error && <DashNotice tone="bad">{error}</DashNotice>}
      {notice && <DashNotice tone="ok">{notice}</DashNotice>}

      {!event ? (
        <DashEmpty
          icon={<FiAward size={20} />}
          title="Belum ada event aktif"
          description="Jalankan seed 006_marathon_event.sql terlebih dahulu."
        />
      ) : (
        <>
          <DashCard>
            <DashCardHeader
              icon={<FiAward size={15} />}
              title="Konfigurasi Marathon"
            />
            <div className="space-y-4 p-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <DashField label="Judul">
                  <DashInput
                    value={form.title}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, title: e.target.value }))
                    }
                  />
                </DashField>
                <DashField label="Cap Chapter / Hari">
                  <DashInput
                    type="number"
                    min={1}
                    value={form.daily_chapter_cap}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        daily_chapter_cap: Number(e.target.value),
                      }))
                    }
                  />
                </DashField>
              </div>

              <DashField label="Deskripsi">
                <DashTextarea
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  rows={2}
                />
              </DashField>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <DashField label="Mulai">
                  <DashInput
                    type="datetime-local"
                    value={form.starts_at}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, starts_at: e.target.value }))
                    }
                  />
                </DashField>
                <DashField label="Selesai" hint="kosong = rolling">
                  <DashInput
                    type="datetime-local"
                    value={form.ends_at}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, ends_at: e.target.value }))
                    }
                  />
                </DashField>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    { key: "weekly_days" as const, label: "Hadiah Mingguan" },
                    { key: "monthly_days" as const, label: "Hadiah Bulanan" },
                  ] as const
                ).map((group) => (
                  <div
                    key={group.key}
                    className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3"
                  >
                    <p className="mb-2 text-[11.5px] font-semibold text-[var(--foreground)]">
                      {group.label}{" "}
                      <span className="font-normal text-[var(--muted-soft)]">
                        (hari premium)
                      </span>
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {[0, 1, 2].map((index) => (
                        <label key={index} className="block">
                          <span className="mb-1 block text-[10.5px] text-[var(--muted-soft)]">
                            Juara {index + 1}
                          </span>
                          <DashInput
                            type="number"
                            min={0}
                            value={form[group.key][index] ?? 0}
                            onChange={(e) => {
                              const value = Math.max(
                                0,
                                Math.floor(Number(e.target.value) || 0),
                              );
                              setForm((f) => {
                                const next = [...f[group.key]];
                                next[index] = value;
                                return { ...f, [group.key]: next };
                              });
                            }}
                            className="min-h-[38px] px-2.5 text-center tabular-nums"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line-soft)] pt-3">
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[var(--foreground)]">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, is_active: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  Event aktif
                </label>
                <div className="ml-auto flex flex-wrap gap-2">
                  <DashBtn
                    variant="ghost"
                    onClick={() => void runFinalize()}
                    disabled={busy === "finalize"}
                  >
                    <FiAward size={14} />
                    {busy === "finalize" ? "Memproses..." : "Finalisasi"}
                  </DashBtn>
                  <DashBtn
                    variant="primary"
                    onClick={() => void saveConfig()}
                    disabled={busy === "save"}
                  >
                    <FiSave size={14} />
                    {busy === "save" ? "Menyimpan..." : "Simpan"}
                  </DashBtn>
                </div>
              </div>
            </div>
          </DashCard>

          <DashCard>
            <DashCardHeader
              title={`Pemenang (${winners.length})`}
              description="Cek username sebelum grant — hadiah langsung menambah masa aktif"
              right={
                pendingWinners > 0 ? (
                  <DashBtn
                    size="sm"
                    variant="ok"
                    onClick={() => void grantAll()}
                    disabled={busy === "grant-all"}
                  >
                    <FiCheck size={13} />
                    {busy === "grant-all"
                      ? "Memproses..."
                      : `Grant semua (${pendingWinners})`}
                  </DashBtn>
                ) : undefined
              }
            />
            {winners.length === 0 ? (
              <p className="px-4 py-6 text-[12.5px] text-[var(--muted-soft)]">
                Belum ada pemenang. Cron berjalan 00:10 WIB setiap hari untuk
                periode yang selesai.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--line-soft)]">
                {winners.map((w) => (
                  <li
                    key={w.id}
                    className="flex flex-wrap items-center gap-3 px-4 py-3"
                  >
                    <span className="w-7 shrink-0 text-center font-mono text-[12px] font-bold text-[var(--muted-soft)]">
                      #{w.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[var(--foreground)]">
                        {w.username || w.user_id.slice(0, 8)}
                      </p>
                      <p className="truncate text-[11.5px] text-[var(--muted-soft)]">
                        {w.period_type} {w.period_key} · {w.chapters} ch · +
                        {w.premium_days}h
                        {w.status === "granted" && !w.granted_by
                          ? " · otomatis"
                          : ""}
                      </p>
                    </div>
                    <DashBadge tone={STATUS_TONE[w.status]}>
                      {w.status}
                    </DashBadge>
                    <div className="flex items-center gap-1.5">
                      {w.status !== "granted" && (
                        <DashBtn
                          size="sm"
                          variant="ok"
                          onClick={() => void winnerAction(w.id, "grant")}
                          disabled={busy === `grant:${w.id}`}
                          title="Berikan hadiah"
                        >
                          <FiCheck size={13} />
                        </DashBtn>
                      )}
                      {w.status === "pending" && (
                        <DashBtn
                          size="sm"
                          variant="danger"
                          onClick={() => void winnerAction(w.id, "void")}
                          disabled={busy === `void:${w.id}`}
                          title="Batalkan"
                        >
                          <FiX size={13} />
                        </DashBtn>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </DashCard>
        </>
      )}
    </div>
  );
}
