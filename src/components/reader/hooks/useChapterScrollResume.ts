"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "rk_chapter_scroll_v1";
const MAX_ENTRIES = 60;

type SavedPosition = {
  pageIndex: number;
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

function findCurrentPageIndex(): number {
  const nodes = document.querySelectorAll<HTMLElement>("[data-page]");
  if (!nodes.length) return 0;
  let current = 0;
  const threshold = Math.max(80, window.innerHeight * 0.28);
  for (let i = 0; i < nodes.length; i++) {
    const rect = nodes[i].getBoundingClientRect();
    if (rect.top <= threshold) {
      current = Number(nodes[i].dataset.page) || i;
    } else {
      break;
    }
  }
  return current;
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

  // 1. Restore posisi baca terakhir sekali saat chapter dibuka.
  useEffect(() => {
    if (!enabled || totalImages < 2) return;
    if (restoredForRef.current === key) return;
    restoredForRef.current = key;

    const saved = readMap()[key];
    if (!saved) return;
    if (saved.pageIndex < 1 && saved.ratio < 0.06) return;
    if (saved.ratio >= 0.96) return;

    const timer = setTimeout(() => {
      const targetEl = document.querySelector<HTMLElement>(`[data-page="${saved.pageIndex}"]`);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "auto", block: "start" });
      } else {
        const scrollable = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: Math.round(scrollable * saved.ratio), behavior: "auto" });
      }
      setResumedPage(saved.pageIndex + 1);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = setTimeout(() => setResumedPage(null), 4200);
    }, 180);

    return () => clearTimeout(timer);
  }, [enabled, key, totalImages]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // 2. Simpan posisi baca secara throttled saat user scroll atau keluar halaman.
  useEffect(() => {
    if (!enabled || totalImages < 2) return;
    let lastWrite = 0;
    let deferredTimer: ReturnType<typeof setTimeout> | null = null;

    const persistNow = () => {
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, window.scrollY / scrollable));
      const pageIndex = findCurrentPageIndex();
      const map = readMap();

      // Jika sudah selesai membaca chapter (>=96%), bersihkan agar baca ulang mulai dari atas.
      if (ratio >= 0.96 || pageIndex >= totalImages - 1) {
        if (map[key]) {
          delete map[key];
          writeMap(map);
        }
        return;
      }

      if (pageIndex < 1 && ratio < 0.05) return;
      map[key] = { pageIndex, ratio, updatedAt: Date.now() };
      writeMap(map);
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

    const onHide = () => persistNow();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);

    return () => {
      if (deferredTimer) clearTimeout(deferredTimer);
      persistNow();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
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

  return { resumedPage, dismissResume: () => setResumedPage(null), jumpToTop };
}
