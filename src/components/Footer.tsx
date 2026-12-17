"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FiClock, FiHome, FiPlayCircle, FiSettings, FiUsers } from "react-icons/fi";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { getSession } from "@/lib/auth/getSession";

const BADGE_POLL_MS = 90_000;
const TIMELINE_SEEN_KEY = "rk-timeline-seen-at";

function readTimelineSeen(): number | null {
  try {
    const value = Number(window.localStorage.getItem(TIMELINE_SEEN_KEY) || 0);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeTimelineSeen(ts = Date.now()) {
  try {
    window.localStorage.setItem(TIMELINE_SEEN_KEY, String(ts));
  } catch {
    // localStorage bisa diblokir; badge tetap jalan tanpa penanda
  }
}

/**
 * Angka kecil di tombol Komunitas = jumlah notifikasi belum dibaca.
 *
 * Memakai endpoint ringan (/api/social/notifications/unread, satu COUNT) supaya
 * polling badge tidak ikut menarik 20 baris notifikasi di setiap halaman.
 * Refetch saat pindah halaman, saat tab kembali aktif, dan setelah notifikasi
 * ditandai dibaca (event "rk-notifications-read").
 */
function useUnreadCount(path: string) {
  const { user } = useSupabaseUser();
  const [count, setCount] = useState(0);
  const onTimeline = path.startsWith("/komunitas") || path.startsWith("/files");

  const refresh = useCallback(async () => {
    if (!user?.id) {
      setCount(0);
      return;
    }
    try {
      // Saat user sedang membuka timeline, anggap semua postingan sudah terlihat.
      if (onTimeline) writeTimelineSeen();
      const seen = readTimelineSeen();
      if (!seen) writeTimelineSeen();
      const since = new Date(readTimelineSeen() ?? Date.now()).toISOString();

      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) return;
      const res = await fetch(
        `/api/social/notifications/unread?since=${encodeURIComponent(since)}`,
        { cache: "no-store", headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) return;
      const payload = (await res.json()) as { count?: number; newPosts?: number };
      const total = (Number(payload.count) || 0) + (Number(payload.newPosts) || 0);
      setCount(Math.max(0, total));
    } catch {
      // badge bersifat pelengkap — jangan ganggu navigasi
    }
  }, [user?.id, onTimeline]);

  useEffect(() => {
    if (!user?.id) {
      setCount(0);
      return;
    }

    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };

    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, BADGE_POLL_MS);
    window.addEventListener("rk-notifications-read", refresh);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("rk-notifications-read", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user?.id, refresh]);

  return count;
}

export default function BottomNav() {
  const path = usePathname();
  const unread = useUnreadCount(path);

  if (
    path.startsWith("/chapter") ||
    path.startsWith("/novel/chapter") ||
    path.startsWith("/dashboard") ||
    path.startsWith("/game") ||
    path.startsWith("/apk")
  ) {
    return null;
  }

  const menu = [
    { href: "/", icon: FiHome, label: "Home" },
    { href: "/tonton", icon: FiPlayCircle, label: "Tonton" },
    { href: "/terbaru", icon: FiClock, label: "Terbaru" },
    { href: "/komunitas", icon: FiUsers, label: "Komunitas" },
    { href: "/setting", icon: FiSettings, label: "Setting" },
  ];

  return (
    <nav
      aria-label="Navigasi utama"
      className="pointer-events-none fixed inset-x-0 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-50 flex justify-center px-3"
    >
      <div className="pointer-events-auto grid w-full max-w-[400px] grid-cols-5 items-center rounded-xl border border-[var(--line-strong)] bg-[color:color-mix(in_srgb,var(--surface-1)_94%,transparent)] px-1.5 py-1 shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md">
        {menu.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/" ? path === "/" : path.startsWith(item.href);
          const showBadge = item.href === "/komunitas" && unread > 0;

          return (
            <Link
              key={item.href}
              href={item.href}
              rel="nofollow"
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-semibold tracking-tight transition-colors ${
                active
                  ? "text-white"
                  : "text-white/45 hover:text-white/80"
              }`}
              aria-label={
                showBadge
                  ? `${item.label} (${unread} aktivitas baru)`
                  : item.label
              }
            >
              <span className="relative inline-flex">
                <Icon
                  size={18}
                  className={active ? "text-[var(--accent-2)]" : undefined}
                />
                {showBadge && (
                  <span className="absolute -right-2 -top-1 min-w-[14px] rounded-full bg-rose-500 px-1 text-center text-[8.5px] font-black leading-[14px] text-white shadow-[0_0_0_1.5px_var(--surface-1)]">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </span>
              <span className="truncate leading-none">{item.label}</span>
              <span
                aria-hidden="true"
                className={`mt-0.5 h-[2px] w-4 rounded-full transition-opacity ${
                  active ? "bg-[var(--accent)] opacity-100" : "opacity-0"
                }`}
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
