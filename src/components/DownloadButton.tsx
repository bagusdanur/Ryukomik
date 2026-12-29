"use client";

import { useEffect, useRef, useState } from "react";
import { FiArchive, FiDownload, FiFileText, FiX } from "react-icons/fi";
import type { User } from "@supabase/supabase-js";
import { loadCachedRole } from "@/utils/roleCache";
import {
  buildChapterPdf,
  buildChapterZip,
  fetchAllChapterImages,
  fetchDownloadChapter,
  formatChapterFileTitle,
  isAbortError,
  MAX_CHAPTER_IMAGES_STANDARD,
  saveBlob,
} from "@/lib/chapterDownload";
import { getDownloadQuota, updateDownloadQuota, type DownloadQuota } from "@/lib/downloadQuotaClient";

type DownloadType = "pdf" | "zip";

type DownloadButtonProps = {
  slug: string;
  source: string;
  isPremium?: boolean;
  user?: User | null;
  onPremium?: () => void;
};

export default function DownloadButton({
  slug,
  source,
  isPremium,
  user,
  onPremium,
}: DownloadButtonProps) {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [quota, setQuota] = useState<DownloadQuota | null>(null);
  const [quotaLoading, setQuotaLoading] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "error" | "ok" } | null>(null);

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (text: string, tone: "error" | "ok" = "ok") => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
  };

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    loadCachedRole(user.id)
      .then((role) => {
        if (active) setIsAdmin(role?.isAdmin === true);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const toggleMenu = async () => {
    if (loading) {
      abortRef.current?.abort();
      return;
    }

    const next = !open;
    if (next && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setOpenUp(window.innerHeight - rect.bottom < 190);
    }
    setOpen(next);
    if (!next || !user || quotaLoading) return;
    setQuotaLoading(true);
    try {
      const result = await getDownloadQuota();
      setQuota(result.quota);
    } catch {
      setQuota(null);
    } finally {
      setQuotaLoading(false);
    }
  };

  const handleDownload = async (type: DownloadType = "pdf") => {
    if (!user) {
      onPremium?.();
      setOpen(false);
      return;
    }

    if (loading) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setProgress(0);
    let reservationId: string | null = null;

    try {
      const started = await updateDownloadQuota("start");
      reservationId = started.reservationId || null;
      setQuota(started.quota);

      const data = await fetchDownloadChapter(source, slug, controller.signal);
      const images = data.images;
      const chapterTitle = formatChapterFileTitle(data.chapterSlug || slug, data.currentChapter);

      if (images.length === 0) {
        throw new Error("Gambar chapter tidak ditemukan.");
      }

      if (images.length > MAX_CHAPTER_IMAGES_STANDARD && !isAdmin) {
        throw new Error(`Chapter terlalu besar (${images.length} halaman, maks. ${MAX_CHAPTER_IMAGES_STANDARD}).`);
      }

      // 80% progress untuk unduh gambar (4 paralel + retry), 20% untuk mengemas PDF/ZIP.
      const { pages, failedPages } = await fetchAllChapterImages(images, {
        source,
        signal: controller.signal,
        onProgress: (done, total) => {
          setProgress(Math.min(82, Math.round((done / total) * 82)));
        },
      });

      let content: Blob;
      if (type === "zip") {
        setProgress(90);
        content = await buildChapterZip(chapterTitle, pages);
      } else {
        content = await buildChapterPdf(
          pages,
          (done, total) => {
            setProgress(82 + Math.round((done / total) * 16));
          },
          controller.signal,
        );
      }

      setProgress(100);
      if (reservationId) {
        const completed = await updateDownloadQuota("complete", reservationId);
        setQuota(completed.quota);
        reservationId = null;
      }

      saveBlob(content, `${chapterTitle}.${type}`);
      if (failedPages.length > 0) {
        showToast(
          `Berhasil (${pages.length}/${images.length} hal, ${failedPages.length} panel rusak dilewati).`,
          "ok",
        );
      } else {
        showToast(`Download ${type.toUpperCase()} selesai.`, "ok");
      }
    } catch (e) {
      if (reservationId) {
        await updateDownloadQuota("cancel", reservationId)
          .then((result) => setQuota(result.quota))
          .catch(() => undefined);
      }
      if (isAbortError(e)) {
        showToast("Download dibatalkan.", "ok");
      } else {
        console.error(e);
        showToast(e instanceof Error ? e.message : "Gagal mengunduh chapter.", "error");
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
      setProgress(0);
    }
  };

  return (
    <div className="relative h-full w-full">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleMenu}
        aria-label={loading ? "Batalkan download" : "Download chapter"}
        title={loading ? `Mengunduh ${progress}% — klik untuk batal` : "Download chapter"}
        className={`flex h-full w-full items-center justify-center rounded-lg border transition-all duration-150 active:scale-95 ${
          loading
            ? "border-white/25 bg-white/[0.1] text-white"
            : "border-white/[0.08] bg-white/[0.04] hover:border-white/15 hover:bg-white/[0.08]"
        }`}
      >
        {!loading ? (
          <FiDownload size={15} className="text-white/55" />
        ) : (
          <span className="flex flex-col items-center leading-none">
            <span className="text-[10px] font-bold tabular-nums text-white">{progress}%</span>
            <FiX size={9} className="mt-0.5 text-white/55" />
          </span>
        )}
      </button>

      {open && !loading && (
        <>
          <button
            type="button"
            aria-label="Tutup menu download"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div
            className={`absolute right-0 z-50 flex min-w-[190px] flex-col gap-1.5 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] p-2 shadow-2xl ${
              openUp ? "bottom-11" : "top-11"
            }`}
          >
            <p className="px-2 pt-0.5 text-[10.5px] font-medium text-white/55">
              {quotaLoading
                ? "Memuat kuota..."
                : quota?.unlimited || isPremium || isAdmin
                  ? "Download tanpa batas"
                  : quota
                    ? `Sisa ${quota.remaining} dari ${quota.limit} hari ini`
                    : "Gratis 5 chapter per hari"}
            </p>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void handleDownload("pdf");
              }}
              className="flex items-center gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2 text-left text-xs font-bold text-white/90 transition hover:border-white/25 hover:bg-white/[0.06]"
            >
              <FiFileText size={13} className="shrink-0 text-white/60" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                void handleDownload("zip");
              }}
              className="flex items-center gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2 text-left text-xs font-bold text-white/90 transition hover:border-white/25 hover:bg-white/[0.06]"
            >
              <FiArchive size={13} className="shrink-0 text-white/60" />
              <span>Download ZIP</span>
            </button>
          </div>
        </>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 left-1/2 z-[85] max-w-[min(92vw,360px)] -translate-x-1/2 rounded-xl border px-3.5 py-2 text-center text-[12px] font-semibold shadow-2xl sm:bottom-6 ${
            toast.tone === "error"
              ? "border-rose-500/40 bg-[var(--surface-1)] text-rose-300"
              : "border-[var(--line-strong)] bg-[var(--surface-1)] text-white"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
