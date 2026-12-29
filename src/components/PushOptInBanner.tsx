"use client";

import { useEffect, useState } from "react";
import { FaBell, FaCheck, FaTimes } from "react-icons/fa";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import {
  getExistingSubscription,
  isPushSupported,
  subscribePush,
} from "@/utils/pushSubscription";
import { syncBookmarks } from "@/utils/bookmarkSync";
import LoginModal from "@/components/LoginModal";

const DISMISS_UNTIL_KEY = "rk_push_promo_dismissed_until";
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

export function isPushPromoInCooldown(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const until = Number(localStorage.getItem(DISMISS_UNTIL_KEY) || "0");
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

export function setPushPromoCooldown(days = 7): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DISMISS_UNTIL_KEY, String(Date.now() + days * 24 * 60 * 60 * 1000));
  } catch {
    /* abaikan */
  }
}

type PushOptInBannerProps = {
  title?: string;
  description?: string;
  className?: string;
};

/**
 * Banner tipis 1-klik untuk mengajak pembaca yang sudah punya bookmark
 * mengaktifkan Web Push Notification update chapter. Otomatis tersembunyi jika
 * browser tidak mendukung, sudah aktif, ditolak permanen di browser, atau
 * sedang dalam cooldown 7 hari setelah ditutup.
 */
export default function PushOptInBanner({
  title = "Aktifkan Notifikasi Update Chapter",
  description = "Dapatkan pemberitahuan otomatis setiap komik yang kamu bookmark merilis chapter baru.",
  className = "",
}: PushOptInBannerProps) {
  const { user } = useSupabaseUser();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [showLogin, setShowLogin] = useState(false);

  useEffect(() => {
    let alive = true;
    async function evaluate() {
      if (!isPushSupported()) return;
      if (typeof Notification !== "undefined" && Notification.permission === "denied") return;
      if (isPushPromoInCooldown()) return;
      try {
        const sub = await getExistingSubscription();
        if (alive && !sub) setVisible(true);
      } catch {
        /* abaikan */
      }
    }
    void evaluate();
    return () => {
      alive = false;
    };
  }, [user?.id]);

  if (!visible && !showLogin) return null;

  const handleEnable = async () => {
    setErrMsg(null);
    if (!user) {
      setShowLogin(true);
      return;
    }
    setBusy(true);
    try {
      const ok = await subscribePush(user.id);
      if (ok) {
        await syncBookmarks(user.id).catch(() => {});
        setDone(true);
        window.setTimeout(() => setVisible(false), 3200);
      } else {
        setErrMsg("Izin notifikasi belum aktif di browser kamu.");
      }
    } catch {
      setErrMsg("Gagal mengaktifkan notifikasi saat ini.");
    } finally {
      setBusy(false);
    }
  };

  const handleDismiss = () => {
    setPushPromoCooldown(COOLDOWN_MS / (24 * 60 * 60 * 1000));
    setVisible(false);
  };

  return (
    <>
      {visible && (
        <div
          className={`rk-card relative flex flex-col gap-3 rounded-xl border-[var(--accent-2)]/25 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${className}`}
        >
          <div className="flex items-start gap-3 pr-6 sm:items-center sm:pr-0">
            <span
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border ${
                done
                  ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                  : "border-[var(--accent-2)]/30 bg-[var(--accent-2)]/12 text-[var(--accent-2)]"
              }`}
            >
              {done ? <FaCheck className="text-sm" /> : <FaBell className="text-sm" />}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-black text-white sm:text-[13px]">
                {done ? "Notifikasi Chapter Aktif!" : title}
              </p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-white/65">
                {done
                  ? "Bookmark kamu sudah tersinkronisasi — kamu akan langsung dikabari saat chapter baru rilis."
                  : errMsg || description}
              </p>
            </div>
          </div>

          {!done && (
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleEnable}
                disabled={busy}
                className="inline-flex h-8 items-center justify-center rounded-lg bg-[var(--accent-2)] px-3.5 text-xs font-black text-black transition hover:brightness-110 active:scale-95 disabled:opacity-50"
              >
                {busy ? "Menghubungkan..." : user ? "Aktifkan" : "Login & Aktifkan"}
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Tutup banner notifikasi"
                className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/55 transition hover:bg-white/10 hover:text-white"
              >
                <FaTimes className="text-xs" />
              </button>
            </div>
          )}
        </div>
      )}

      {showLogin && <LoginModal close={() => setShowLogin(false)} />}
    </>
  );
}
