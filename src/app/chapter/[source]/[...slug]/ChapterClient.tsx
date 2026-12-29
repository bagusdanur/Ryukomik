"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import type { ReaderChapter } from "@/types/content";
import type { ReadHistoryItem } from "@/types/user";


import { useReaderStore } from "@/store/readerStore";
import { useAutoScroll } from "@/components/reader/hooks/useAutoScroll";
import { useHistoryStore } from "@/store/historyStore";
import { fetchSeriesThumbnail } from "@/utils/historyThumbnail";
import { scheduleHistorySync } from "@/utils/historySync";
import { isStorageHost } from "@/lib/storageHosts";
import { useScrollBehavior } from "@/components/reader/hooks/useScrollBehavior";
import { useTapScroll } from "@/components/reader/hooks/useTapScroll";
import { useChapterScrollResume } from "@/components/reader/hooks/useChapterScrollResume";
import { useXpRead, useXpQueueFlush } from "@/hooks/useXpRead";
import { useProjectViewCounter } from "@/hooks/useProjectViewCounter";

import ReaderTopBar from "@/components/reader/ReaderTopBar";
import ReaderImages from "@/components/reader/ReaderImages";
import ReaderBottomNav from "@/components/reader/ReaderBottomNav";
import ReaderSideActions from "@/components/reader/ReaderSideActions";
import ReaderSettingModal from "@/components/reader/ReaderSettingModal";
import ReaderProgress from "@/components/reader/ReaderProgress";
import ReaderSupportAd from "@/components/reader/ReaderSupportAd";
import ReaderEndSection from "@/components/reader/ReaderEndSection";
import { requestAdultConsent } from "@/utils/adultConsent";

interface ChapterClientProps {
  data: ReaderChapter;
  error?: unknown;
  source: string;
  slugStr: string;
  imageAccessToken?: string;
}

export default function ChapterClient({ data, error, source, slugStr, imageAccessToken }: ChapterClientProps) {
  const router = useRouter();
  const [showUI, setShowUI] = useState(true);
  const [showSetting, setShowSetting] = useState(false);
  const needsImageAccess = Boolean(data?.images?.some((url) => {
    try {
      return isStorageHost(new URL(url).hostname) && new URL(url).pathname.startsWith("/chapters/");
    } catch {
      return false;
    }
  }));
  const [imageAccessReady, setImageAccessReady] = useState(!needsImageAccess);
  const [imageAccessError, setImageAccessError] = useState(false);
  const { user } = useSupabaseUser();

  useXpQueueFlush();
  useXpRead({ user, slugStr });
  useProjectViewCounter(source, data?.mangaId, slugStr);

  useEffect(() => {
    if (source !== "project" || !data?.mangaId) return;
    let cancelled = false;
    fetch(`/api/project/${encodeURIComponent(data.mangaId)}`, { cache: "no-store" })
      .then((res) => res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`)))
      .then((payload: { data?: { is_adult?: boolean } }) => {
        if (!cancelled && payload.data?.is_adult === true) requestAdultConsent();
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [source, data?.mangaId]);

  const settings = useReaderStore();
  const addHistory = useHistoryStore((state) => state.addHistory);
  const updateHistoryThumbs = useHistoryStore((state) => state.updateHistoryThumbs);
  const autoScroll = useAutoScroll(settings.scrollSpeed);

  useEffect(() => {
    if (!needsImageAccess) {
      setImageAccessReady(true);
      setImageAccessError(false);
      return;
    }
    let cancelled = false;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;

    const issueAccess = async () => {
      try {
        const response = await fetch("/api/image-session", {
          method: "POST",
          credentials: "include",
          cache: "no-store",
          headers: {
            "content-type": "application/json",
            ...(imageAccessToken ? { authorization: `Bearer ${imageAccessToken}` } : {}),
          },
          body: JSON.stringify({ chapter: slugStr }),
        });
        if (!response.ok) throw new Error(`image session ${response.status}`);
        const access = await response.json() as { expires: number };
        if (!cancelled) {
          setImageAccessReady(true);
          setImageAccessError(false);
          const remaining = access.expires * 1000 - Date.now();
          refreshTimer = setTimeout(() => void issueAccess(), Math.max(1000, Math.min(90 * 60 * 1000, remaining / 2)));
        }
      } catch {
        if (!cancelled) {
          setImageAccessReady(false);
          setImageAccessError(true);
        }
      }
    };

    setImageAccessReady(false);
    setImageAccessError(false);
    void issueAccess();
    return () => {
      cancelled = true;
      if (refreshTimer) clearTimeout(refreshTimer);
    };
  }, [imageAccessToken, needsImageAccess, slugStr]);

  useScrollBehavior({
    autoNext: settings.autoNext,
    nextSlug: data?.next,
    source,
    router,
    slugStr,
    onScrollDown: () => setShowUI(false),
    onStopAutoScroll: autoScroll.stop,
  });

  const { handleTap, tapHint } = useTapScroll({
    tapScrollAmount: settings.tapScrollAmount,
    isAutoScrolling: autoScroll.active,
    stopAutoScroll: autoScroll.stop,
    setShowUI,
  });

  const { resumedPage, dismissResume, jumpToTop } = useChapterScrollResume({
    source,
    slugStr,
    enabled: Boolean(settings.rememberScroll ?? true) && imageAccessReady,
    totalImages: data?.images?.length ?? 0,
  });

  const dimmerOpacity = Math.min(0.65, Math.max(0, (100 - (settings.brightness ?? 100)) / 100));

  const scrollToComments = () => {
    document.getElementById("chapter-comments")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // History
  useEffect(() => {
    if (!data) return;
    const entry: ReadHistoryItem = {
      comicSlug: data.mangaId || "",
      lastChapterSlug: slugStr,
      lastChapter: data.currentChapter,
      title: data.title,
      source,
      updatedAt: Date.now(),
      thumbnail: data.thumbnail,
    };
    addHistory(entry);
    // Sinkron riwayat ke server (debounce) supaya antar-perangkat nyambung.
    scheduleHistorySync();

    // Thumbnail tidak selalu ikut di data chapter — ambil sekali lalu simpan,
    // supaya riwayat & "Lanjut Baca" punya gambar tanpa request berulang.
    if (!entry.thumbnail && entry.comicSlug) {
      void fetchSeriesThumbnail(entry.source || "komiku", entry.comicSlug).then((thumbnail) => {
        if (thumbnail) updateHistoryThumbs([{ comicSlug: entry.comicSlug, thumbnail }]);
      });
    }
  }, [data, slugStr, source, addHistory, updateHistoryThumbs]);

  // Page title
  useEffect(() => {
    if (!data) return;
    const title =
      slugStr?.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) ||
      "";
    document.title = `${title} ${data.currentChapter} - Ryukomik`;
  }, [data, slugStr]);

  if (!data || error) return null;

  return (
    <div
      className="relative min-h-screen select-none bg-[var(--background)] text-white"
      onClick={handleTap}
    >
      {showUI && (
        <ReaderTopBar
          title={slugStr}
          chapter={data.currentChapter}
          source={source}
          previousSlug={data.prev}
          nextSlug={data.next}
        />
      )}

      {data.sourceBroken && (
        <div className="mx-auto mt-3 max-w-3xl px-4">
          <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-3 text-[12px] leading-relaxed text-amber-100/90">
            <p className="font-bold">Sumber gambar chapter ini rusak</p>
            <p className="mt-1 text-amber-100/70">
              Server sumber membalas {data.sourceStatus || 403} untuk gambar chapter ini — biasanya chapter lama yang asetnya sudah dihapus dari CDN. Coba chapter lain, atau baca judul ini dari sumber lain.
            </p>
          </div>
        </div>
      )}

      <ReaderSupportAd />

      {imageAccessReady ? <ReaderImages
        images={data.images}
        slugStr={slugStr}
        source={source}
        tapHint={tapHint}
        showUI={showUI}
        readingMode={settings.readingMode}
        imageScaling={settings.imageScaling}
        pageSpacing={settings.pageSpacing}
        pageWidth={settings.pageWidth ?? "full"}
        nextChapterSlug={data.next}
      /> : (
        <div className="flex min-h-[45vh] items-center justify-center px-6 text-center text-sm text-white/60">
          {imageAccessError ? (
            <button type="button" onClick={() => window.location.reload()} className="rounded-lg border border-white/15 px-4 py-2 text-white/80">
              Akses gambar gagal. Ketuk untuk mencoba lagi.
            </button>
          ) : "Menyiapkan gambar chapter..."}
        </div>
      )}
      <ReaderEndSection
        source={source}
        slugStr={slugStr}
        title={data.title}
        mangaSlug={data.mangaId}
        previousSlug={data.prev}
        nextSlug={data.next}
      />
      <ReaderProgress 
        images={data.images}
        slugStr={slugStr}
      />

      {showUI && (
        <>
          <ReaderBottomNav
            data={{ ...data, chapters: data.chapters }}
            currentSlug={slugStr}
            source={source}
            router={router}
            onSettings={() => setShowSetting(true)}
          />
          <ReaderSideActions
            autoScroll={autoScroll.active}
            onToggleAutoScroll={autoScroll.toggle}
            onComment={scrollToComments}
          />
        </>
      )}

      {dimmerOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[15] bg-black transition-opacity duration-150"
          style={{ opacity: dimmerOpacity }}
        />
      )}

      {resumedPage !== null && (
        <div
          data-no-tap
          onClick={(e) => e.stopPropagation()}
          className="fixed left-1/2 top-16 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border border-white/15 bg-black/90 px-3.5 py-2 text-xs font-bold text-white shadow-2xl backdrop-blur"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-2)]" />
          <span className="whitespace-nowrap">Melanjutkan di Panel {resumedPage}</span>
          <button
            type="button"
            onClick={jumpToTop}
            className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5 text-[10.5px] font-black text-[var(--accent-2)] transition hover:bg-white/20"
          >
            Dari awal
          </button>
          <button
            type="button"
            onClick={dismissResume}
            aria-label="Tutup pemberitahuan"
            className="text-white/50 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      {showSetting && (
        <ReaderSettingModal
          settings={settings}
          onClose={() => setShowSetting(false)}
        />
      )}
    </div>
  );
}
