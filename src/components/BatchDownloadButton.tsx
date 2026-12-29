"use client";

import { useEffect, useRef, useState } from "react";
import {
  FiAlertTriangle,
  FiArchive,
  FiCheckCircle,
  FiChevronDown,
  FiChevronUp,
  FiClock,
  FiDownload,
  FiFileText,
  FiLoader,
  FiPackage,
  FiX,
  FiXCircle,
} from "react-icons/fi";
import type { IconType } from "react-icons";
import type { User } from "@supabase/supabase-js";
import {
  buildChapterPdf,
  fetchAllChapterImages,
  fetchDownloadChapter,
  formatChapterFileTitle,
  imageExtension,
  isAbortError,
  MAX_CHAPTER_IMAGES_STANDARD,
  saveBlob,
} from "@/lib/chapterDownload";

type DownloadType = "zip" | "pdf";
type ProgressStatus = "queued" | "downloading" | "success" | "skipped" | "error";
type BatchPhase = "idle" | "downloading" | "packing" | "done" | "error";
type BatchChapter = { slug: string; label?: string };
type ChapterProgress = BatchChapter & { status: ProgressStatus; detail?: string };
type Props = { source: string; chapters: BatchChapter[]; isPremium?: boolean; user?: User | null };

const STATUS: Record<ProgressStatus, { icon: IconType; color: string; text: string }> = {
  queued: { icon: FiClock, color: "text-white/30", text: "Menunggu giliran" },
  downloading: { icon: FiLoader, color: "animate-spin text-white", text: "Menyiapkan..." },
  success: { icon: FiCheckCircle, color: "text-emerald-400", text: "Siap dikemas" },
  skipped: { icon: FiAlertTriangle, color: "text-amber-400", text: "Dilewati" },
  error: { icon: FiXCircle, color: "text-rose-400", text: "Gagal diunduh" },
};

export default function BatchDownloadButton({ source, chapters, isPremium, user }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<ChapterProgress[]>([]);
  const [overall, setOverall] = useState(0);
  const [phase, setPhase] = useState<BatchPhase>("idle");
  const [format, setFormat] = useState<DownloadType>("zip");
  const [notice, setNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const updateItem = (slug: string, status: ProgressStatus, detail?: string) => {
    setItems((current) =>
      current.map((item) => (item.slug === slug ? { ...item, status, detail } : item)),
    );
  };

  const reset = () => {
    setPhase("idle");
    setItems([]);
    setOverall(0);
    setNotice(null);
  };

  const cancelBatch = () => {
    abortRef.current?.abort();
  };

  const handleBatch = async (type: DownloadType) => {
    if (!user || !isPremium) {
      setNotice("Batch download khusus pengguna Premium aktif.");
      return;
    }
    if (loading) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setNotice(null);
    setLoading(true);
    setFormat(type);
    setPhase("downloading");
    setOverall(0);
    setItems(chapters.map((chapter) => ({ ...chapter, status: "queued" })));

    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      let success = 0;
      const usedNames = new Set<string>();

      const uniqueName = (base: string) => {
        let candidate = base;
        let counter = 2;
        while (usedNames.has(candidate.toLowerCase())) {
          candidate = `${base} (${counter++})`;
        }
        usedNames.add(candidate.toLowerCase());
        return candidate;
      };

      for (let index = 0; index < chapters.length; index++) {
        if (controller.signal.aborted) {
          throw new DOMException("Download dibatalkan.", "AbortError");
        }
        const chapter = chapters[index];
        const { slug } = chapter;
        updateItem(slug, "downloading", "Mengambil data chapter...");

        try {
          const { images, chapterSlug, currentChapter } = await fetchDownloadChapter(
            source,
            slug,
            controller.signal,
          );
          const title = uniqueName(
            formatChapterFileTitle(chapterSlug || slug, currentChapter, chapter.label),
          );

          if (!images.length) {
            updateItem(slug, "skipped", "Gambar tidak ditemukan");
            continue;
          }
          if (images.length > MAX_CHAPTER_IMAGES_STANDARD) {
            updateItem(slug, "skipped", `Terlalu besar · ${images.length} gambar`);
            continue;
          }

          const { pages, failedPages } = await fetchAllChapterImages(images, {
            source,
            signal: controller.signal,
            onProgress: (done, total) => {
              updateItem(slug, "downloading", `${done} dari ${total} gambar`);
              const chapterFrac = done / total;
              setOverall(Math.round(((index + chapterFrac * 0.9) / chapters.length) * 100));
            },
          });

          if (type === "pdf") {
            updateItem(slug, "downloading", "Menyusun PDF...");
            const blob = await buildChapterPdf(pages, undefined, controller.signal);
            zip.file(`${title}.pdf`, blob);
          } else {
            const folder = zip.folder(title);
            for (const page of pages) {
              folder?.file(
                `${String(page.index + 1).padStart(3, "0")}.${imageExtension(page.blob)}`,
                page.blob,
              );
            }
          }

          success++;
          updateItem(
            slug,
            "success",
            failedPages.length > 0
              ? `${pages.length}/${images.length} gambar siap`
              : `${pages.length} gambar siap`,
          );
        } catch (err) {
          if (isAbortError(err)) throw err;
          updateItem(
            slug,
            "error",
            err instanceof Error ? err.message : "Tidak dapat mengunduh chapter",
          );
        } finally {
          setOverall(Math.round(((index + 1) / chapters.length) * 100));
        }
      }

      if (!success) {
        setPhase("error");
        return;
      }

      setPhase("packing");
      setOverall(0);
      const content = await zip.generateAsync(
        { type: "blob", compression: "STORE" },
        ({ percent }) => setOverall(Math.round(percent)),
      );
      saveBlob(content, `ryukomik_batch_${type}.zip`);
      setOverall(100);
      setPhase("done");
    } catch (err) {
      if (isAbortError(err)) {
        setNotice("Batch download dibatalkan.");
        setPhase("idle");
        setItems([]);
        setOverall(0);
      } else {
        setPhase("error");
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  };

  const successCount = items.filter((item) => item.status === "success").length;
  const issueCount = items.filter(
    (item) => item.status === "skipped" || item.status === "error",
  ).length;
  const phaseText =
    phase === "packing"
      ? `Mengemas ${format.toUpperCase()}...`
      : phase === "done"
        ? "Download selesai"
        : phase === "error"
          ? "Download gagal"
          : "Mengunduh chapter...";
  const PhaseIcon =
    phase === "packing"
      ? FiPackage
      : phase === "done"
        ? FiCheckCircle
        : phase === "error"
          ? FiXCircle
          : FiLoader;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="rk-btn-primary flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition hover:opacity-90 active:scale-[0.98]"
      >
        {loading ? <FiLoader size={15} className="animate-spin" /> : <FiDownload size={15} />}
        {loading ? `${overall}%` : `Download (${chapters.length})`}
        {open ? <FiChevronUp size={13} /> : <FiChevronDown size={13} />}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-[min(340px,calc(100vw-32px))] overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] shadow-2xl">
          <header className="flex items-start justify-between gap-3 border-b border-[var(--line-soft)] px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white">
                <FiDownload size={17} />
              </span>
              <div>
                <h3 className="text-sm font-bold text-[var(--foreground)]">Batch Download</h3>
                <p className="mt-0.5 text-[11px] text-[var(--muted-soft)]">
                  {chapters.length} chapter dipilih · maksimal 5
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup panel download"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-white/10 hover:text-[var(--foreground)]"
            >
              <FiX size={17} />
            </button>
          </header>

          <div className="p-4">
            {notice && (
              <p className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11.5px] font-medium text-rose-300">
                {notice}
              </p>
            )}

            {phase === "idle" ? (
              <>
                <p className="mb-3 text-xs leading-relaxed text-[var(--muted)]">
                  Pilih format. Semua chapter akan dikemas menjadi satu arsip agar mudah disimpan.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleBatch("zip")}
                    className="rk-btn-primary flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-bold transition hover:opacity-90"
                  >
                    <FiArchive size={17} /> ZIP
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBatch("pdf")}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-3 text-sm font-bold text-[var(--foreground)] transition hover:border-[var(--line-strong)]"
                  >
                    <FiFileText size={17} /> PDF
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-[var(--foreground)]">
                    <PhaseIcon
                      className={
                        phase === "downloading"
                          ? "animate-spin text-white"
                          : phase === "done"
                            ? "text-emerald-400"
                            : phase === "error"
                              ? "text-rose-400"
                              : "text-white"
                      }
                    />
                    <span>{phaseText}</span>
                  </div>
                  <span className="rounded-lg bg-[var(--surface-0)] px-2 py-1 text-[10px] font-bold text-[var(--muted)]">
                    {format.toUpperCase()}
                  </span>
                </div>
                <div className="mb-4">
                  <div className="mb-1.5 flex justify-between text-[11px] text-[var(--muted)]">
                    <span>
                      {successCount} berhasil{issueCount ? ` · ${issueCount} dilewati` : ""}
                    </span>
                    <span className="font-semibold tabular-nums text-[var(--foreground)]">
                      {overall}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        phase === "error" ? "bg-rose-500" : "bg-[var(--accent)]"
                      }`}
                      style={{ width: `${overall}%` }}
                    />
                  </div>
                </div>
                <div className="custom-scrollbar max-h-52 space-y-1.5 overflow-y-auto pr-1">
                  {items.map((item) => {
                    const meta = STATUS[item.status];
                    const StatusIcon = meta.icon;
                    return (
                      <div
                        key={item.slug}
                        className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.035] px-3 py-2.5"
                      >
                        <StatusIcon size={16} className={`shrink-0 ${meta.color}`} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-white/85">
                            {item.label || "Chapter"}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-white/45">
                            {item.detail || meta.text}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {loading ? (
                  <button
                    type="button"
                    onClick={cancelBatch}
                    className="mt-3 w-full rounded-xl border border-rose-500/30 bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                  >
                    Batalkan Download
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={reset}
                    className="mt-3 w-full rounded-xl border border-white/10 bg-white/[0.05] py-2.5 text-xs font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
                  >
                    Download lagi
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
