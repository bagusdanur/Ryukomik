"use client";

import { useEffect, useState } from "react";
import { DashBtn, DashField, DashInput, DashModal, DashNotice } from "./ui";

export type LockableChapter = {
  id: string;
  chapter_number: number | string;
  is_published: boolean;
  premium_lock_until?: string | null;
};

const dateWib = (value: string | number) =>
  new Date(value).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "medium",
    timeStyle: "short",
  }) + " WIB";

function useLockClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export function ChapterLockBadge({ chapter }: { chapter: LockableChapter }) {
  const now = useLockClock();
  const active =
    chapter.premium_lock_until && Date.parse(chapter.premium_lock_until) > now;
  return (
    <div className="mt-1 text-[11px] text-[var(--muted-soft)]">
      <span className={active ? "font-semibold text-amber-300" : "text-emerald-300"}>
        {active ? "Premium" : chapter.premium_lock_until ? "Lock berakhir" : "Gratis"}
      </span>
      {chapter.premium_lock_until && (
        <span> · Dibuka {dateWib(chapter.premium_lock_until)}</span>
      )}
    </div>
  );
}

export default function ChapterLockControls({
  chapters,
  getAdminToken,
  onChanged,
}: {
  chapters: LockableChapter[];
  getAdminToken: () => Promise<string>;
  onChanged: () => void | Promise<void>;
}) {
  const now = useLockClock();
  const [action, setAction] = useState<"lock" | "unlock" | null>(null);
  const [days, setDays] = useState(3);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(Date.now());

  const active = chapters.some(
    (chapter) =>
      chapter.premium_lock_until && Date.parse(chapter.premium_lock_until) > now,
  );
  const canLock =
    chapters.length > 0 &&
    chapters.length <= 100 &&
    chapters.every((chapter) => chapter.is_published);

  const open = (value: "lock" | "unlock") => {
    setAction(value);
    setDays(3);
    setStarted(Date.now());
    setError("");
  };

  async function save() {
    setSaving(true);
    setError("");
    try {
      const token = await getAdminToken();
      const response = await fetch("/api/admin/project/chapter-lock", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chapter_ids: chapters.map((chapter) => chapter.id),
          action,
          ...(action === "lock" ? { duration_days: days } : {}),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Gagal mengubah lock");
      setAction(null);
      await onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal mengubah lock");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <DashBtn
        size="sm"
        variant="warn"
        disabled={!canLock}
        title={
          !canLock
            ? "Pilih chapter yang sudah dipublikasikan (maksimal 100)"
            : undefined
        }
        onClick={() => open("lock")}
      >
        {active ? "Ubah Durasi" : "Lock Premium"}
      </DashBtn>

      {active && (
        <DashBtn size="sm" variant="ok" onClick={() => open("unlock")}>
          Buka Lock
        </DashBtn>
      )}

      <DashModal
        open={Boolean(action)}
        title={
          action === "unlock"
            ? "Buka Lock Chapter"
            : active
              ? "Ubah Durasi Lock Premium"
              : "Lock Premium Chapter"
        }
        subtitle={`${chapters.length} chapter dipilih`}
        onClose={() => {
          if (!saving) setAction(null);
        }}
      >
        <div className="space-y-4">
          <p className="max-h-28 overflow-auto rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3 text-[12px] text-[var(--muted)]">
            {chapters
              .map((chapter) => `Chapter ${chapter.chapter_number}`)
              .join(", ")}
          </p>

          {action === "lock" ? (
            <>
              <DashField label="Durasi (hari)" hint="1–365 hari">
                <DashInput
                  type="number"
                  min={1}
                  max={365}
                  step={1}
                  value={days}
                  onChange={(event) => setDays(Number(event.target.value))}
                />
              </DashField>
              <p className="text-[12px] text-[var(--muted-soft)]">
                Perkiraan dibuka:{" "}
                <span className="font-semibold text-[var(--foreground)]">
                  {Number.isInteger(days) && days >= 1 && days <= 365
                    ? dateWib(started + days * 86400000)
                    : "Pilih 1–365 hari"}
                </span>
                . Waktu pasti dihitung server saat disimpan.
              </p>
              <DashNotice tone="warn">
                Selama lock, hanya pengguna premium aktif yang dapat membaca.{" "}
                {active
                  ? "Countdown semua chapter terpilih dimulai ulang sejak perubahan disimpan."
                  : "Chapter otomatis gratis setelah durasi habis."}
              </DashNotice>
            </>
          ) : (
            <p className="text-[13px] text-[var(--muted)]">
              Chapter terpilih akan langsung bisa dibaca semua pengunjung.
            </p>
          )}

          {error && <DashNotice tone="bad">{error}</DashNotice>}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <DashBtn
              variant="ghost"
              disabled={saving}
              onClick={() => setAction(null)}
            >
              Batal
            </DashBtn>
            <DashBtn
              variant="primary"
              disabled={
                saving ||
                (action === "lock" &&
                  (!canLock || !Number.isInteger(days) || days < 1 || days > 365))
              }
              onClick={() => void save()}
            >
              {saving ? "Menyimpan..." : "Konfirmasi"}
            </DashBtn>
          </div>
        </div>
      </DashModal>
    </>
  );
}
