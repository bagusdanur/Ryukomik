"use client";
import Link from "next/link";
import NotificationDropdown from "@/components/terbaru/NotificationDropdown";
import SourcePicker from "@/components/SourcePicker";
import { SOURCE_MAP, DEFAULT_SOURCE } from "@/config/sources";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useState, useEffect, startTransition } from "react";
import type { FormEvent } from "react";
import type { NotificationItem, SourceId } from "@/types/content";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import LoginModal from "@/components/LoginModal";
import AgeModal from "@/components/AgeModal";
import Button from "@/components/Button";
import UserAvatar from "@/components/UserAvatar";
import { isInfoNotification } from "@/utils/notificationPresentation";
import { fetchCachedNotifications, markNotificationsRead, startNotificationPolling, subscribeNotifications } from "@/utils/notificationFetch";

import {
  FaUserCircle,
  FaBell,
  FaExchangeAlt,
  FaCheckCircle,
  FaGlobeAsia,
} from "react-icons/fa"; // Tambah FaBell
import { FiSearch } from "react-icons/fi";

type SourceKey = SourceId;

export default function Navbar() {
  const { user } = useSupabaseUser();
  const [showLogin, setShowLogin] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotif, setShowNotif] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const { profile, avatarUrl, displayName } = useUserProfile(user);
  const userId = user?.id || null;
  const [source, setSource] = useState<SourceKey>(DEFAULT_SOURCE);

  const [showSource, setShowSource] = useState(false);
  const [showAgeModal, setShowAgeModal] = useState(false);
  const [isAdult, setIsAdult] = useState(false);
  const [targetSource, setTargetSource] = useState<SourceKey | null>(null);

  useEffect(() => {
    const syncSource = () => {
      const saved = localStorage.getItem("source");
      const normalized = saved === "ikiru" ? DEFAULT_SOURCE : (saved as SourceKey | null) || DEFAULT_SOURCE;
      if (saved === "ikiru") localStorage.setItem("source", DEFAULT_SOURCE);
      startTransition(() => {
        setSource(normalized);
      });
    };

    syncSource();

    if (typeof window !== "undefined") {
      const savedAdult = localStorage.getItem("isAdult");
      if (savedAdult === "true") {
        startTransition(() => {
          setIsAdult(true);
        });
      }
    }

    window.addEventListener("sourceChange", syncSource);

    return () => {
      window.removeEventListener("sourceChange", syncSource);
    };
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("source");
    const normalized = saved === "ikiru" ? DEFAULT_SOURCE : (saved as SourceKey | null) || DEFAULT_SOURCE;
    const id = requestAnimationFrame(() => {
      startTransition(() => {
        setSource(normalized);
      });
    });
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  const fetchNotifications = useCallback(async () => {
    if (!userId) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    const nextNotifications = await fetchCachedNotifications(userId);
    setNotifications(nextNotifications);
    setUnreadCount(nextNotifications.filter((n) => !n.is_read).length || 0);
  }, [userId]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchNotifications();
    }, 0);
    return () => window.clearTimeout(id);
  }, [fetchNotifications]);

  useEffect(() => {
    if (!userId) return;
    const unsubscribe = subscribeNotifications(userId, (items) => {
      setNotifications(items);
      setUnreadCount(items.filter((item) => !item.is_read).length);
    });
    const stopPolling = startNotificationPolling(userId);
    return () => {
      unsubscribe();
      stopPolling();
    };
  }, [userId]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void fetchNotifications();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [fetchNotifications]);

  const markAsRead = useCallback(async (tab: "notif" | "info" = "notif", specificIds?: string[]) => {
    if (!user?.id) return;

    const targetIds = specificIds?.length
      ? specificIds
      : notifications
          .filter((notification) => {
            if (notification.is_read) return false;
            return tab === "info"
              ? isInfoNotification(notification)
              : !isInfoNotification(notification);
          })
          .map((notification) => notification.id);

    if (!targetIds.length) return;

    await markNotificationsRead(user.id, targetIds);
    setNotifications((prev) => {
      const readIds = new Set(targetIds);
      const next = prev.map((notification) =>
        readIds.has(notification.id) ? { ...notification, is_read: true } : notification,
      );
      setUnreadCount(next.filter((notification) => !notification.is_read).length);
      return next;
    });
  }, [notifications, user]);

  const changeSource = (newSource: SourceKey) => {
    localStorage.setItem("source", newSource);
    startTransition(() => {
      setSource(newSource);
    });

    window.dispatchEvent(new Event("sourceChange"));
  };

  const sourceId = SOURCE_MAP[source] || "1";

  const detectSource = (slug = ""): { source: SourceKey; slug: string } => {
    if (!slug || typeof slug !== "string") {
      return { source: DEFAULT_SOURCE, slug: "" };
    }

    const map: SourceKey[] = ["josei", "kiryuu", "rosyscans", "komikstation", "komikid", "komiku", "ikiru", "luvyaa", "sekte", "doujindesu"];

    for (const s of map) {
      const prefix = `${s}-`;

      if (slug.startsWith(prefix)) {
        return {
          source: s,
          slug: slug.replace(prefix, ""),
        };
      }
    }

    const adultPrefix = ["doujindesu-", "sektedoujin-"].find((prefix) =>
      slug.startsWith(prefix),
    );
    if (adultPrefix) {
      return {
        source: adultPrefix === "doujindesu-" ? "doujindesu" : "sekte",
        slug: slug.replace(adultPrefix, ""),
      };
    }

    return {
      source: DEFAULT_SOURCE,
      slug,
    };
  };

  const handleAgeConfirm = () => {
    localStorage.setItem("isAdult", "true");
    startTransition(() => {
      setIsAdult(true);
      setShowAgeModal(false);
    });

    // 🔥 LANGSUNG CEK LOGIN
    if (!user) {
      startTransition(() => {
        setShowLogin(true);
      });
      return;
    }

    // 🔥 kalau sudah login langsung masuk
    if (targetSource) {
      changeSource(targetSource);
      startTransition(() => {
        setTargetSource(null);
      });
    }
  };

useEffect(() => {
  if (user && targetSource) {
    const id = requestAnimationFrame(() => {
      changeSource(targetSource);
      setTargetSource(null);
    });
    return () => cancelAnimationFrame(id);
  }
}, [user, targetSource]);

  // 🔥 TAMBAH INI
  const getNotifLink = (n: NotificationItem) => {
    if (!n?.slug) return "#";

    const { source, slug } = detectSource(n.slug);

    if (slug.includes("chapter")) {
      return `/chapter/${source}/${slug}`;
    }

    return `/komik/${source}/${slug}`;
  };

  if (
    pathname.startsWith("/chapter") ||
    pathname.startsWith("/list-komik") ||
    pathname.startsWith("/komunitas") ||
    pathname.startsWith("/files") ||
    pathname.startsWith("/game") ||
    pathname.startsWith("/apk") ||
    pathname.startsWith("/terbaru") ||
    pathname.startsWith("/novel/chapter") ||
    pathname.startsWith("/anime") ||
    pathname.startsWith("/hentai") ||
    pathname.startsWith("/donghua") ||
    pathname.startsWith("/dracin") ||
    pathname.startsWith("/tonton") ||
    pathname.startsWith("/dashboard")
  )
    return null;

  return (
    <>
      {showAgeModal && (
        <AgeModal
          onConfirm={handleAgeConfirm}
          onClose={() => setShowAgeModal(false)}
        />
      )}
      <nav className="rk-topbar fixed top-0 left-0 w-full z-[60]">
        <div className="max-w-screen-xl mx-auto px-3 sm:px-6 py-2.5 flex items-center gap-2 sm:gap-3">
          {/* BRAND */}
          <Link
            href="/"
            aria-label="Beranda Ryukomik"
            className="flex shrink-0 items-center gap-2 rounded-lg transition-opacity hover:opacity-90"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon-v3-48.png"
              alt="Ryukomik"
              width={32}
              height={32}
              className="h-8 w-8 rounded-lg border border-white/10 object-cover"
            />
            <span className="hidden text-[15px] font-black tracking-tight text-white sm:inline">
              Ryukomik
            </span>
          </Link>

          {/* SEARCH */}
          <form

            onSubmit={(e: FormEvent<HTMLFormElement>) => {
              e.preventDefault();
              const form = e.currentTarget;
              const input = form.elements.namedItem("search") as HTMLInputElement | null;
              const q = input?.value.trim();
              if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
            }}
            className="rk-input flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-3"
          >
            <FiSearch className="text-cyan-200/70 shrink-0" />
            <input
              name="search"
              type="text"
              placeholder="Cari komik..."

              className="bg-transparent outline-none text-sm text-white placeholder-white/50 flex-1 min-w-0"
            />
          </form>

          <div className="relative">
            <Button
              variant="ghost"
              onClick={() => startTransition(() => setShowSource(!showSource))}
              className="flex h-10 items-center gap-1.5 rounded-lg px-2.5 sm:px-3 text-sm"
            >
              <FaExchangeAlt className="text-xs" />
              <span className="capitalize">{SOURCE_MAP[source] || "1"}</span>
            </Button>

            {showSource && (
              <>
                <div
                  className="fixed inset-0 z-[60] bg-black/60 md:bg-transparent"
                  onClick={() => setShowSource(false)}
                />
                <SourcePicker
                  source={source}
                  onSelect={(id) => {
                    changeSource(id as SourceKey);
                    setShowSource(false);
                  }}
                  onAdultGate={(id) => {
                    setShowSource(false);
                    if (!isAdult) {
                      setShowAgeModal(true);
                      setTargetSource(id as SourceKey);
                      return;
                    }
                    if (!user) {
                      setShowLogin(true);
                      return;
                    }
                    changeSource(id as SourceKey);
                    setShowSource(false);
                  }}
                />
              </>
            )}
          </div>

          <NotificationDropdown
            user={user}
            notifications={notifications}
            unreadCount={unreadCount}
            showNotif={showNotif}
            setShowNotif={setShowNotif}
            markAsRead={markAsRead}
            refreshNotifications={fetchNotifications}
          />

          {/* USER */}
          <div className="shrink-0 flex justify-center items-center">
            {!user ? (
              <button
                onClick={() => startTransition(() => setShowLogin(true))}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 transition hover:bg-white/10"
                aria-label="Login"
              >
                <FaUserCircle className="text-white/80 hover:text-cyan-200" size={32} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => router.push("/setting")}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 transition hover:bg-white/10"
                aria-label="Buka setting akun"
              >
                {avatarUrl ? (
                  <UserAvatar
                    src={avatarUrl}
                    name={displayName}
                    size={34}
                    border={profile?.avatar_border ?? null}
                    eager
                  />
                ) : (
                  <FaUserCircle className="text-white/80 hover:text-[var(--accent-2)]" size={32} />
                )}
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Overlay untuk menutup notif saat klik di luar */}
      {showNotif && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => startTransition(() => setShowNotif(false))}
        />
      )}

      {showLogin && <LoginModal close={() => setShowLogin(false)} />}
    </>
  );
}
