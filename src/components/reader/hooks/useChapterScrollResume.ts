"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "rk_chapter_scroll_v1";
const MAX_ENTRIES = 60;

type SavedPosition = {
  pageIndex: number;
  offsetInEl?: number;
  ratio: number;
  updatedAt: number;
};

type ScrollMap = Record<string, SavedPosition>;

function readMap(): ScrollMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as ScrollMap) : {};
  } catch {
    return {};
  }
}

function writeMap(map: ScrollMap) {
  try {
    const entries = Object.entries(map)
      .sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0))
      .slice(0, MAX_ENTRIES);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* localStorage penuh / private mode */
  }
}

function captureCurrentPage(): { pageIndex: number; offsetInEl: number } {
  const nodes = document.querySelectorAll<HTMLElement>("[data-page]");
  if (!nodes.length) return { pageIndex: 0, offsetInEl: 0 };
  let bestNode = nodes[0];
  let current = 0;
  const threshold = Math.max(80, window.innerHeight * 0.25);
  for (let i = 0; i < nodes.length; i++) {
    const rect = nodes[i].getBoundingClientRect();
    if (rect.top <= threshold) {
      bestNode = nodes[i];
      current = Number(nodes[i].dataset.page) || i;
    } else {
      break;
    }
  }
  const rect = bestNode.getBoundingClientRect();
  return {
    pageIndex: current,
    offsetInEl: Math.max(0, Math.round(-rect.top)),
  };
}

function scrollToPageSnapshot(pageIndex: number, offsetInEl = 0) {
  const targetEl = document.querySelector<HTMLElement>(`[data-page="${pageIndex}"]`);
  if (!targetEl) return false;
  const targetTop = Math.max(0, window.scrollY + targetEl.getBoundingClientRect().top + offsetInEl);
  window.scrollTo({ top: targetTop, behavior: "auto" });
  return true;
}

export function useChapterScrollResume({
  source,
  slugStr,
  enabled,
  totalImages,
}: {
  source: string;
  slugStr: string;
  enabled: boolean;
  totalImages: number;
}) {
  const key = `${source}:${slugStr}`;
  const [resumedPage, setResumedPage] = useState<number | null>(null);
  const restoredForRef = useRef<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistBlockedUntilRef = useRef<number>(0);
  const tabLeaveSnapshotRef = useRef<{
    pageIndex: number;
    offsetInEl: number;
    scrollY: number;
    wasNearBottom: boolean;
    capturedAt: number;
  } | null>(null);

  // Matikan scrollRestoration bawaan browser di halaman chapter agar saat tab
  // di-reload setelah balik dari tab sponsor ("Bebas iklan 10 menit"), Chrome
  // tidak menjepit scrollY lama langsung ke dasar halaman (#chapter-comments)
  // sebelum gambar lazy selesai dimuat.
  useEffect(() => {
    if (typeof window === "undefined" || !("scrollRestoration" in window.history)) return;
    const prev = window.history.scrollRestoration;
    try {
      window.history.scrollRestoration = "manual";
    } catch {
      /* ignore */
    }
    return () => {
      try {
        window.history.scrollRestoration = prev;
      } catch {
        /* ignore */
      }
    };
  }, []);

  // 1. Restore posisi baca terakhir sekali saat chapter dibuka.
  useEffect(() => {
    if (!enabled || totalImages < 2) return;
    if (restoredForRef.current === key) return;
    restoredForRef.current = key;

    const saved = readMap()[key];
    if (!saved) return;
    if (saved.pageIndex < 1 && saved.ratio < 0.06) return;
    if (saved.ratio >= 0.96) return;

    // Cegah persistNow menimpa/menghapus posisi simpanan selama fase restore awal
    persistBlockedUntilRef.current = Date.now() + 1800;

    let userInteracted = false;
    const markUserInteracted = () => {
      userInteracted = true;
    };
    window.addEventListener("touchstart", markUserInteracted, { passive: true, once: true });
    window.addEventListener("wheel", markUserInteracted, { passive: true, once: true });

    const applyRestore = () => {
      if (userInteracted) return;
      const ok = scrollToPageSnapshot(saved.pageIndex, saved.offsetInEl || 0);
      if (!ok) {
        const scrollable = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: Math.round(scrollable * saved.ratio), behavior: "auto" });
      }
    };

    const timer1 = setTimeout(() => {
      applyRestore();
      if (!userInteracted) {
        setResumedPage(saved.pageIndex + 1);
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(() => setResumedPage(null), 4200);
      }
    }, 140);

    // Re-anchor sekali lagi setelah gambar sekitar selesai decode agar tidak tergeser ke komentar
    const timer2 = setTimeout(() => {
      applyRestore();
    }, 520);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      window.removeEventListener("touchstart", markUserInteracted);
      window.removeEventListener("wheel", markUserInteracted);
    };
  }, [enabled, key, totalImages]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // 2. Simpan posisi baca & lindungi scroll saat keluar-masuk tab (mis. klik "Bebas iklan 10 menit").
  useEffect(() => {
    if (!enabled || totalImages < 2) return;
    let lastWrite = 0;
    let deferredTimer: ReturnType<typeof setTimeout> | null = null;
    let restoreTimer: ReturnType<typeof setTimeout> | null = null;

    const persistNow = (force = false) => {
      if (!force && Date.now() < persistBlockedUntilRef.current) return;
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, window.scrollY / scrollable));
      const { pageIndex, offsetInEl } = captureCurrentPage();
      const map = readMap();

      // Jika sudah selesai membaca chapter (>=96% & di halaman terakhir), bersihkan agar baca ulang mulai dari atas.
      if (ratio >= 0.96 && pageIndex >= totalImages - 1) {
        if (map[key]) {
          delete map[key];
          writeMap(map);
        }
        return;
      }

      if (pageIndex < 1 && ratio < 0.05) return;
      map[key] = { pageIndex, offsetInEl, ratio, updatedAt: Date.now() };
      writeMap(map);
    };

    const snapshotBeforeLeave = () => {
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, window.scrollY / scrollable));
      const { pageIndex, offsetInEl } = captureCurrentPage();
      tabLeaveSnapshotRef.current = {
        pageIndex,
        offsetInEl,
        scrollY: window.scrollY,
        wasNearBottom: ratio >= 0.92 || pageIndex >= totalImages - 2,
        capturedAt: Date.now(),
      };
      persistNow(true);
    };

    const restoreAfterReturn = () => {
      const snap = tabLeaveSnapshotRef.current;
      if (!snap || snap.wasNearBottom) return;
      if (Date.now() - snap.capturedAt > 15 * 60 * 1000) return;

      persistBlockedUntilRef.current = Date.now() + 900;
      const checkAndFix = () => {
        const cur = captureCurrentPage();
        const driftedDown =
          Math.abs(window.scrollY - snap.scrollY) > 360 ||
          Math.abs(cur.pageIndex - snap.pageIndex) >= 2;
        if (driftedDown) {
          scrollToPageSnapshot(snap.pageIndex, snap.offsetInEl);
        }
      };

      requestAnimationFrame(checkAndFix);
      if (restoreTimer) clearTimeout(restoreTimer);
      restoreTimer = setTimeout(checkAndFix, 180);
    };

    const onScroll = () => {
      const now = Date.now();
      if (now - lastWrite >= 800) {
        lastWrite = now;
        persistNow();
      } else {
        if (deferredTimer) clearTimeout(deferredTimer);
        deferredTimer = setTimeout(() => {
          lastWrite = Date.now();
          persistNow();
        }, 850);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        snapshotBeforeLeave();
      } else if (document.visibilityState === "visible") {
        restoreAfterReturn();
      }
    };

    const onPageHide = () => snapshotBeforeLeave();
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) restoreAfterReturn();
    };
    const onPreserveEvent = () => snapshotBeforeLeave();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("rk-reader-preserve-scroll", onPreserveEvent);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (deferredTimer) clearTimeout(deferredTimer);
      if (restoreTimer) clearTimeout(restoreTimer);
      persistNow();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("rk-reader-preserve-scroll", onPreserveEvent);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, key, totalImages]);

  const jumpToTop = useCallback(() => {
    setResumedPage(null);
    const map = readMap();
    if (map[key]) {
      delete map[key];
      writeMap(map);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [key]);

  const dismissResume = useCallback(() => setResumedPage(null), []);

  return { resumedPage, dismissResume, jumpToTop };
}
