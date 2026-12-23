"use client";

import { useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { FiChevronLeft, FiChevronRight, FiX } from "react-icons/fi";
import { AuthContext } from "@/components/auth/AuthProvider";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { getSession } from "@/lib/auth/getSession";
import QuestWindowPanel from "./QuestWindowPanel";
import ShardIcon from "./ShardIcon";

/**
 * Jendela Quest & Shards yang menempel di pinggir kiri layar (tutup-buka).
 * - Tertutup: tab tipis ringkas menempel tepi kiri (desktop vertikal tengah-kiri,
 *   mobile horizontal kiri-bawah) dengan badge merah saat ada absen/misi siap klaim.
 * - Terbuka: panel slide-out dari sisi kiri berisi saldo Shards, absen harian,
 *   daftar misi Harian / Mingguan / Pencapaian, dan tombol klaim cepat.
 */
export default function QuestEdgeDrawer() {
  const pathname = usePathname();
  const { user: localUser } = useContext(AuthContext);
  const { user: supaUser } = useSupabaseUser();
  const user = localUser || supaUser;

  const [open, setOpen] = useState(false);
  const [actionCount, setActionCount] = useState(0);

  // Cek jumlah aksi siap klaim (absen harian + quest/achievement selesai) secara ringan.
  useEffect(() => {
    if (!user?.id) {
      setActionCount(0);
      return;
    }
    if (open) return;
    let active = true;

    const checkActions = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const { data } = await getSession();
        const token = data.session?.access_token;
        if (!token || !active) return;
        const res = await fetch("/api/rewards/summary?lite=1", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const json = (await res.json()) as {
          wallet?: { checked_in_today?: boolean };
          claimableCount?: number;
          quests?: Array<{ claimable?: boolean }>;
          achievements?: Array<{ claimable?: boolean }>;
        };
        const checkinNeeded = json.wallet?.checked_in_today === false ? 1 : 0;
        const claimable =
          typeof json.claimableCount === "number"
            ? json.claimableCount
            : (json.quests?.filter((q) => q.claimable).length ?? 0) +
              (json.achievements?.filter((a) => a.claimable).length ?? 0);
        if (active) setActionCount(checkinNeeded + claimable);
      } catch {
        /* non-fatal */
      }
    };

    void checkActions();
    const onUpdated = () => void checkActions();
    window.addEventListener("rk-rewards-updated", onUpdated);
    const timer = window.setInterval(() => void checkActions(), 90_000);
    return () => {
      active = false;
      window.removeEventListener("rk-rewards-updated", onUpdated);
      window.clearInterval(timer);
    };
  }, [user?.id, open]);

  // Izinkan pemicu eksternal membuka Jendela Quest.
  useEffect(() => {
    const onOpenQuest = () => setOpen(true);
    window.addEventListener("rk-open-quest-panel", onOpenQuest);
    return () => window.removeEventListener("rk-open-quest-panel", onOpenQuest);
  }, []);

  // Tutup dengan Escape & kunci scroll body di mobile saat panel terbuka.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);

    const isMobile = window.innerWidth < 640;
    const prevOverflow = document.body.style.overflow;
    if (isMobile) document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKey);
      if (isMobile) document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Jangan tampilkan saat membaca chapter, di ruang nobar, studio scanlator, atau halaman aturan.
  if (
    pathname.startsWith("/chapter") ||
    pathname.startsWith("/novel/chapter") ||
    pathname.startsWith("/anime/nobar/") ||
    pathname.startsWith("/scanlator") ||
    pathname.startsWith("/aturan")
  ) {
    return null;
  }

  return (
    <>
      {/* Backdrop saat terbuka */}
      {open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[69] bg-black/55 backdrop-blur-[2px]"
        />
      )}

      {/* Panel Slide-Out dari Sisi Kiri */}
      {open ? (
        <aside className="fixed inset-y-0 left-0 z-[70] flex sm:top-16 sm:bottom-5">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Jendela Misi dan Shards"
            className="flex h-full w-[min(92vw,370px)] flex-col overflow-hidden border-r border-[var(--line-strong)] bg-[var(--surface-0)] pb-[env(safe-area-inset-bottom)] shadow-[12px_0_48px_rgba(0,0,0,0.55)] sm:w-[380px] sm:rounded-r-lg sm:border-y sm:pb-0"
          >
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] text-amber-500">
                  <ShardIcon size={14} />
                </span>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-xs font-extrabold tracking-tight text-[var(--foreground)]">
                    Misi &amp; Shards
                  </h2>
                  {actionCount > 0 && (
                    <span className="rounded bg-rose-500 px-1.5 py-[1px] text-[10px] font-black leading-tight text-white">
                      {actionCount > 9 ? "9+" : actionCount}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup Jendela Quest"
                title="Lipat ke samping kiri"
                className="flex h-8 items-center gap-1 rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] px-2 text-[11px] font-bold text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
              >
                <FiChevronLeft size={14} className="hidden sm:inline" />
                <span className="hidden sm:inline">Lipat</span>
                <FiX size={16} className="sm:hidden" />
              </button>
            </header>

            <div className="min-h-0 flex-1">
              <QuestWindowPanel
                onActionCountChange={setActionCount}
                onClose={() => setOpen(false)}
              />
            </div>
          </section>
        </aside>
      ) : (
        /* Handle Tab Ringkas Menempel di Pinggir Kiri */
        <aside className="fixed left-0 bottom-[calc(5.1rem+env(safe-area-inset-bottom))] z-[54] sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Buka Jendela Misi & Shards"
            title={
              actionCount > 0
                ? `Misi & Shards (${actionCount} siap diklaim)`
                : "Buka Misi & Shards"
            }
            className="group relative flex h-10 items-center gap-1.5 rounded-r-lg border border-l-0 border-[var(--line-strong)] bg-[var(--surface-1)]/95 pl-2.5 pr-2 text-[var(--foreground)] shadow-lg backdrop-blur-md transition hover:bg-[var(--surface-2)] active:scale-95 sm:h-auto sm:w-10 sm:flex-col sm:gap-1.5 sm:px-0 sm:py-3"
          >
            <ShardIcon size={15} className="shrink-0 text-amber-500" />
            <span className="text-[11px] font-extrabold tracking-wide text-[var(--foreground)] sm:text-[10px] sm:font-black sm:uppercase sm:tracking-[0.14em] sm:[writing-mode:vertical-rl] sm:rotate-180">
              Quest
            </span>
            <FiChevronRight
              size={13}
              className="shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--foreground)]"
            />
            {actionCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded bg-rose-500 px-1 text-[9px] font-black leading-none text-white shadow-sm">
                {actionCount > 9 ? "9+" : actionCount}
              </span>
            )}
          </button>
        </aside>
      )}
    </>
  );
}
