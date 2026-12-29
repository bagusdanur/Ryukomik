"use client";

import { useEffect, useState } from "react";
import { FaBell, FaBookmark, FaRegBookmark, FaTimes } from "react-icons/fa";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { getExistingSubscription, isPushSupported, subscribePush } from "@/utils/pushSubscription";
import { isPushPromoInCooldown, setPushPromoCooldown } from "@/components/PushOptInBanner";
import { scheduleBookmarkSync, syncBookmarks, pullAndMergeBookmarks, removeBookmarkLocal } from "@/utils/bookmarkSync";
import { getProfile, isActivePremiumProfile, loadCachedProfile } from "@/utils/profileCache";
import { bookmarkLimitForPremium } from "@/lib/bookmarkLimits";
import LoginModal from "@/components/LoginModal";

type BookmarkButtonProps = {
  slug: string;
  title?: string;
  image?: string;
  source?: string;
};

type LocalBookmark = BookmarkButtonProps;

const readBookmarks = (): LocalBookmark[] => {
  try {
    const value = localStorage.getItem("bookmarks");
    return value ? (JSON.parse(value) as LocalBookmark[]) : [];
  } catch {
    return [];
  }
};

export default function BookmarkButton({
  slug,
  title,
  image,
  source,
}: BookmarkButtonProps) {
  const [saved, setSaved] = useState(false);
  const [showPromo, setShowPromo] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [isPushActive, setIsPushActive] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    title: string;
    message: string;
  } | null>(null);

  const { user } = useSupabaseUser();

  useEffect(() => {
    const list = readBookmarks();
    queueMicrotask(() => {
      setSaved(list.some((item) => item.slug === slug && (item.source || "komiku") === (source || "komiku")));
    });
  }, [slug, source]);

  // Cek apakah push notification aktif di perangkat ini
  useEffect(() => {
    async function checkSubscription() {
      try {
        const sub = await getExistingSubscription();
        setIsPushActive(!!sub);
      } catch (err) {
        console.error("Gagal mengecek status subscription:", err);
      }
    }
    checkSubscription();
  }, [user]);

  // Sinkronkan bookmark ke tabel bookmark_sync (Postgres lokal): cron push
  // notification membaca tabel itu untuk mencari tahu siapa yang bookmark
  // suatu komik. Tanpa langkah ini bookmark hanya hidup di localStorage,
  // jadi notifikasi chapter baru tidak pernah terkirim. scheduleBookmarkSync
  // sudah debounce 2 detik (burst jadi satu kali hapus+tulis ulang) dan
  // hanya jalan saat user login.
  const syncToServer = () => {
    if (user) scheduleBookmarkSync(user.id);
  };

  const toggleBookmark = async () => {
    // Pull dulu supaya item dari device lain ada di lokal — kalau tidak,
    // sync full-replace akan menimpa server dengan daftar yang tidak lengkap.
    if (user) await pullAndMergeBookmarks(user.id).catch(() => {});
    let list = readBookmarks();

    if (saved) {
      const expectedSource = source || "komiku";
      // Tomstone supaya item yang dihapus tidak "balik" dari server saat pull.
      removeBookmarkLocal(slug, expectedSource);
      setSaved(false);
      syncToServer();
      return;
    }

    const profile = user ? await loadCachedProfile(user.id).catch(() => getProfile(user.id)) : null;
    const limit = bookmarkLimitForPremium(user ? isActivePremiumProfile(profile) : false);
    if (list.length >= limit) {
      setNotification({
        type: "error",
        title: "Batas bookmark tercapai",
        message: user
          ? `Akun kamu mencapai ${limit.toLocaleString("id-ID")} bookmark. Hapus salah satu dulu untuk menyimpan yang baru.`
          : `Pengunjung dapat menyimpan maksimal ${limit.toLocaleString("id-ID")} bookmark.`,
      });
      return;
    }

    list.push({
      slug,
      title,
      image,
      source: source,
    });
    localStorage.setItem("bookmarks", JSON.stringify(list));
    setSaved(true);
    window.dispatchEvent(new Event("bookmark-updated"));
    syncToServer();

    // Tampilkan promo notifikasi jika browser mendukung & belum berlangganan push notification
    try {
      if (!isPushSupported()) return;
      if (typeof Notification !== "undefined" && Notification.permission === "denied") return;

      if (!user) {
        const isDismissedSession = sessionStorage.getItem("dismissed_push_promo") === "true";
        if (!isDismissedSession) {
          setShowPromo(true);
        }
      } else {
        const sub = await getExistingSubscription();
        if (sub) {
          setIsPushActive(true);
          return;
        }
        // Jika izin browser sudah diberikan sebelumnya, langsung aktifkan diam-diam tanpa mengganggu!
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          const ok = await subscribePush(user.id).catch(() => false);
          if (ok) {
            setIsPushActive(true);
            await syncBookmarks(user.id).catch(() => {});
            return;
          }
        }
        // Hormati cooldown 7 hari (bukan blokir selamanya agar user lama masih berkesempatan aktifkan).
        if (!isPushPromoInCooldown()) {
          setShowPromo(true);
        }
      }
    } catch (err) {
      console.error("Gagal mengecek status notif:", err);
    }
  };

  const handleSubscribe = async () => {
    if (!user) {
      setShowPromo(false);
      setShowLogin(true);
      return;
    }

    setIsSubscribing(true);
    try {
      const success = await subscribePush(user.id);
      if (success) {
        await syncBookmarks(user.id);
        setShowPromo(false);
        setIsPushActive(true);
        setNotification({
          type: "success",
          title: "Notifikasi Aktif!",
          message: "Kamu akan otomatis menerima notifikasi setiap ada chapter terbaru rilis.",
        });
      } else {
        setNotification({
          type: "error",
          title: "Gagal Mengaktifkan",
          message: "Gagal mengaktifkan notifikasi. Silakan periksa pengaturan izin notifikasi browser Anda.",
        });
      }
    } catch (err) {
      setNotification({
        type: "error",
        title: "Terjadi Kesalahan",
        message: "Terjadi kesalahan sistem saat mengaktifkan notifikasi.",
      });
    } finally {
      setIsSubscribing(false);
    }
  };

  const dismissPromo = () => {
    if (user) {
      setPushPromoCooldown(7);
    } else {
      sessionStorage.setItem("dismissed_push_promo", "true");
    }
    setShowPromo(false);
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleBookmark}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition active:scale-95 ${
            saved
              ? "border-[var(--accent-2)]/35 bg-[var(--accent-2)]/15 text-[var(--accent-2)] hover:bg-[var(--accent-2)]/20"
              : "border-white/12 bg-white/[0.06] text-white/85 hover:border-[var(--accent-2)]/30 hover:bg-white/10 hover:text-[var(--accent-2)]"
          }`}
          aria-pressed={saved}
        >
          {saved ? <FaBookmark className="text-xs" /> : <FaRegBookmark className="text-xs" />}
          {saved ? "Tersimpan" : "Bookmark"}
        </button>

        {/* Tombol bel notifikasi jika komik sudah tersimpan */}
        {saved && (
          <button
            type="button"
            onClick={() => setShowPromo(true)}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition active:scale-95 ${
              isPushActive
                ? "border-white/10 bg-white/[0.04] text-white/50 hover:text-white"
                : "border-[var(--accent-2)]/35 bg-[var(--accent-2)]/12 text-[var(--accent-2)] hover:bg-[var(--accent-2)]/20"
            }`}
            title={isPushActive ? "Notifikasi Aktif" : "Aktifkan Notifikasi Rilis"}
            disabled={isPushActive}
          >
            <FaBell className="text-xs" />
          </button>
        )}
      </div>

      {/* Pop-up Promo Notifikasi */}
      {showPromo && (
        <>
          {/* Backdrop untuk promo modal agar fokus */}
          <div 
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs transition-opacity duration-200 animate-in fade-in"
            onClick={dismissPromo}
          />
          <div className="fixed left-1/2 top-1/2 z-50 w-[92%] max-w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-5 shadow-2xl animate-in zoom-in-95 duration-150">
            <button
              onClick={dismissPromo}
              aria-label="Tutup"
              className="absolute right-3.5 top-3.5 rounded-lg p-1.5 text-white/55 hover:bg-white/10 hover:text-white transition-colors"
            >
              <FaTimes />
            </button>
            
            <div className="flex flex-col items-center text-center">
              <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--accent-2)]/25 bg-[var(--accent-2)]/10 text-[var(--accent-2)]">
                <FaBell className="text-xl" />
              </div>
              <h4 className="text-base font-black text-white">Aktifkan Notifikasi Rilis?</h4>
              <p className="mt-1.5 text-xs text-white/65 leading-relaxed">
                {user 
                  ? "Dapatkan notifikasi instan langsung di perangkat kamu setiap kali chapter terbaru komik ini dirilis!"
                  : "Login untuk mengaktifkan notifikasi instan di perangkat kamu setiap kali chapter terbaru rilis!"}
              </p>
              
              <div className="mt-5 flex w-full flex-col gap-2">
                <button
                  onClick={handleSubscribe}
                  disabled={isSubscribing}
                  className="w-full rounded-lg bg-[var(--accent-2)] py-2.5 text-sm font-bold text-black transition active:scale-95 disabled:opacity-50 hover:brightness-110"
                >
                  {isSubscribing ? "Menghubungkan..." : user ? "Ya, Aktifkan!" : "Login & Aktifkan"}
                </button>
                <button
                  onClick={dismissPromo}
                  className="w-full rounded-lg border border-white/10 bg-white/5 py-2.5 text-sm font-semibold text-white/80 transition hover:bg-white/10 active:scale-95"
                >
                  Nanti Saja
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Modal Custom Notifikasi (Sukses / Gagal) */}
      {notification && (
        <>
          <div 
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs animate-in fade-in"
            onClick={() => setNotification(null)}
          />
          <div className="fixed left-1/2 top-1/2 z-50 w-[92%] max-w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-5 shadow-2xl text-center animate-in zoom-in-95 duration-150">
            <div className={`mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl ${
              notification.type === "success" 
                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
            }`}>
              {notification.type === "success" ? (
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
            </div>
            <h3 className="text-base font-black text-white">{notification.title}</h3>
            <p className="mt-1.5 text-xs text-white/65 leading-relaxed">{notification.message}</p>
            <button
              onClick={() => setNotification(null)}
              className="mt-5 w-full rounded-lg bg-white/10 py-2.5 text-sm font-bold text-white transition hover:bg-white/15 active:scale-95"
            >
              Mengerti
            </button>
          </div>
        </>
      )}

      {/* Render LoginModal if needed */}
      {showLogin && <LoginModal close={() => setShowLogin(false)} />}
    </>
  );
}
