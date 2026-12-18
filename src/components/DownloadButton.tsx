"use client";

import { useState, useEffect } from "react";
import { FiDownload, FiX } from "react-icons/fi";
import type { User } from "@supabase/supabase-js";
import { loadCachedRole } from "@/utils/roleCache";
import { blobToPdfImage, fetchDownloadChapter, fetchDownloadImage, imageExtension, saveBlob } from "@/lib/chapterDownload";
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
  const [isAdmin, setIsAdmin] = useState(false);
  const [quota, setQuota] = useState<DownloadQuota | null>(null);
  const [quotaLoading, setQuotaLoading] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    const fetchRole = async () => {
      const role = await loadCachedRole(user.id).catch(() => null);
      setIsAdmin(role?.isAdmin === true);
    };
    fetchRole();
  }, [user?.id]);

  const toggleMenu = async () => {
    const next = !open;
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

    setLoading(true);
    setProgress(0);
    let reservationId: string | null = null;

    try {
      const started = await updateDownloadQuota("start");
      reservationId = started.reservationId || null;
      setQuota(started.quota);

      const data = await fetchDownloadChapter(source, slug);
      const images = data.images;

      const chapterTitle = formatTitleFromSlug(
        data.chapterSlug,
        data.currentChapter,
      );

      if (images.length === 0) {
        throw new Error("Gambar tidak ditemukan");
      }

      if (images.length > 80 && !isAdmin) {
        throw new Error("Chapter terlalu besar");
      }

      // =========================
      // 🔥 ZIP MODE
      // =========================
      if (type === "zip") {
        const { default: JSZip } = await import("jszip");
        const zip = new JSZip();
        const folder = zip.folder(chapterTitle);

        for (let i = 0; i < images.length; i++) {
          const blob = await fetchDownloadImage(images[i], i + 1);
          const fileName = `${String(i + 1).padStart(3, "0")}.${imageExtension(blob)}`;
          folder?.file(fileName, blob);

          setProgress(Math.round(((i + 1) / images.length) * 100));
        }

        const content = await zip.generateAsync({ type: "blob" });

        if (reservationId) {
          const completed = await updateDownloadQuota("complete", reservationId);
          setQuota(completed.quota);
          reservationId = null;
        }

        saveBlob(content, `${chapterTitle}.zip`);
        return;
      }

      // =========================
      // 🔥 PDF MODE (DEFAULT)
      // =========================
      const { jsPDF } = await import("jspdf");
      let pdf: import("jspdf").jsPDF | null = null;
      let done = 0;

      for (let i = 0; i < images.length; i++) {
        const blob = await fetchDownloadImage(images[i], i + 1);
        const { dataUrl, width, height } = await blobToPdfImage(blob);
            if (!pdf) {
              pdf = new jsPDF({
                unit: "px",
                format: [width, height],
              });
            } else {
              pdf.addPage([width, height]);
            }

            pdf.addImage(dataUrl, "JPEG", 0, 0, width, height, undefined, "FAST");

            // watermark
            pdf.setFontSize(22);
            pdf.setTextColor(0, 0, 0);
            const GState = pdf.GState as unknown as new (options: {
              opacity: number;
            }) => Parameters<typeof pdf.setGState>[0];
            pdf.setGState(new GState({ opacity: 1 }));

            pdf.text("Ryukomik.com", width / 2, height - 8, {
              align: "center",
            });

        done++;
        setProgress(Math.round((done / images.length) * 100));
      }

      if (!pdf) throw new Error("PDF gagal dibuat");
      const content = pdf.output("blob");
      if (reservationId) {
        const completed = await updateDownloadQuota("complete", reservationId);
        setQuota(completed.quota);
        reservationId = null;
      }
      saveBlob(content, `${chapterTitle}.pdf`);
    } catch (e) {
      if (reservationId) {
        await updateDownloadQuota("cancel", reservationId)
          .then((result) => setQuota(result.quota))
          .catch(() => undefined);
      }
      console.error(e);
      alert(e instanceof Error ? e.message : "Gagal download");
    } finally {
      setLoading(false);
      setProgress(0);
    }
  };

  function formatTitleFromSlug(slug?: string, currentChapter?: string) {
    // Coba extract dari currentChapter dulu (paling akurat)
    // Contoh: "Baca Return of The Greatest Lancer Chapter 06 Bahasa Indonesia"
    // Contoh: "Chapter 9"
    if (currentChapter) {
      const fullMatch = currentChapter.match(
        /^Baca\s+(.+?)\s+Chapter\s+([\d.]+)/i,
      );
      if (fullMatch) {
        const title = fullMatch[1].trim();
        const ch = fullMatch[2].split(".")[0].padStart(2, "0");
        return `${title} - Ch. ${ch}`;
      }

      // Format pendek: "Chapter 9"
      const shortMatch = currentChapter.match(/^Chapter\s+([\d.]+)/i);
      if (shortMatch) {
        // Ambil judul dari slug/mangaId sebagai fallback
        const titleFromSlug = slug
          ? slug
              .split("/")[0]
              .replace(/-chapter-[\d.]+$/i, "")
              .split("-")
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(" ")
          : "Unknown";
        const ch = shortMatch[1].split(".")[0].padStart(2, "0");
        return `${titleFromSlug} - Ch. ${ch}`;
      }
    }

    // Fallback: parse dari slug
    if (!slug) return "Unknown";
    let cleanSlug = slug.split("/").filter(Boolean).pop() ?? "";
    cleanSlug = cleanSlug.replace(/-?chapter[-/]?[\d.]+/i, "");
    const title = cleanSlug
      .split("-")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    const chMatch = slug.match(/chapter[-/]?([\d.]+)/i);
    const ch = chMatch ? chMatch[1].split(".")[0].padStart(2, "0") : "";
    return ch ? `${title} - Ch. ${ch}` : title || "Unknown";
  }

  return (
    <div className="relative w-full h-full">
      <button
        onClick={toggleMenu}
        disabled={loading}
        aria-label="Download chapter"
        className="
        w-full h-full
        rounded-lg
        bg-white/[0.04]
        hover:bg-white/[0.08]
        border border-white/[0.08]
        hover:border-white/15
        flex items-center justify-center
        transition-all duration-150
        active:scale-95
      "
      >
        {!loading ? (
          <FiDownload size={15} className="text-white/55" />
        ) : (
          <span className="text-[10px] text-white/70">{progress}%</span>
        )}
      </button>

      {/* dropdown */}
      {open && !loading && (
        <div className="absolute right-0 top-10 z-50 flex min-w-[180px] flex-col gap-1.5 rounded-lg border border-[var(--line-strong)] bg-[var(--surface-2)] p-2 shadow-xl">
          <p className="px-2 pt-0.5 text-[10.5px] text-white/65">
            {quotaLoading
              ? "Memuat kuota..."
              : quota?.unlimited || isPremium || isAdmin
                ? "Download tanpa batas"
                : quota
                  ? `Sisa ${quota.remaining} dari ${quota.limit} hari ini`
                  : "Gratis 5 chapter per hari"}
          </p>
          <button
            onClick={() => {
              handleDownload("pdf");
              setOpen(false);
            }}
            className="rounded-md border border-[var(--line-soft)] px-3 py-1.5 text-left text-xs font-semibold hover:bg-white/10"
          >
            DL PDF
          </button>

          <button
            onClick={() => {
              handleDownload("zip");
              setOpen(false);
            }}
            className="rounded-md border border-[var(--line-soft)] px-3 py-1.5 text-left text-xs font-semibold hover:bg-white/10"
          >
            DL ZIP
          </button>
        </div>
      )}
    </div>
  );
}
