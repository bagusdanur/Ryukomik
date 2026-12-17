"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { FiMessageCircle, FiX } from "react-icons/fi";

const YUKI_EMBED_URL = "https://yuki.ryukomik.com/embed.html";
const YUKI_ORIGIN = "https://yuki.ryukomik.com";
const YUKI_CTX_MAX = 200;

type StorageAccessDocument = Document & {
  requestStorageAccessForOrigin?: (origin: string) => Promise<void>;
};

function cleanPageTitle(value: string | null | undefined) {
  return (value || "")
    .replace(/\s+/g, " ")
    .replace(/\s*\|\s*Ryukomik\s*$/i, "")
    .replace(/\s*[–—-]\s*Ryukomik\s*$/i, "")
    .replace(/\s+Bahasa Indonesia(?:\s*[–—-].*)?$/i, "")
    .replace(/^Baca\s+/i, "")
    .replace(/^(Ryukomik\s*[-|]\s*)/i, "")
    .trim();
}

function humanizeSlug(value: string | null | undefined) {
  return decodeURIComponent(value || "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function chapterLabelFromPath(pathname: string) {
  const normalizedPath = decodeURIComponent(pathname);
  const match = /(?:^|\/)(?:chapter|ch)[-_/ ]?(\d+(?:\.\d+)?)(?:$|\/)/i.exec(normalizedPath);
  if (!match) return "";
  return `Chapter ${match[1]}`;
}

function resolveYukiContext(pathname: string) {
  const heading = document.querySelector("h1")?.textContent?.trim();
  const cleanTitle = cleanPageTitle(heading) || cleanPageTitle(document.title);

  // Detail komik memakai judul dari metadata/h1. Kalau hasilnya kosong/generik,
  // pakai slug terakhir dari URL agar konteks tetap berguna.
  const segments = pathname.split("/").filter(Boolean);
  const slug = segments[segments.length - 1];
  let title = cleanTitle;
  if (!title || /^ryukomik$/i.test(title)) {
    title = humanizeSlug(slug);
  }

  const chapterLabel = chapterLabelFromPath(pathname);
  if (
    chapterLabel &&
    pathname.startsWith("/chapter/") &&
    !new RegExp(chapterLabel.replace(".", "\\."), "i").test(title)
  ) {
    title = `${title} ${chapterLabel}`.trim();
  }

  return title.slice(0, YUKI_CTX_MAX).trim();
}

export default function YukiChatEmbed() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [embedContext, setEmbedContext] = useState("");
  const hasMobileCommunityComposer =
    pathname === "/feed" || pathname === "/komunitas" || pathname === "/files";

  useEffect(() => {
    if (!open) return;
    setEmbedContext(resolveYukiContext(pathname));
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, pathname]);

  const openChat = () => {
    // Hitung konteks sebelum iframe dimuat agar tidak perlu reload tambahan.
    setEmbedContext(resolveYukiContext(pathname));
    // Panggil sebelumnya iframe dimuat agar sesi Yuki yang sudah ada bisa langsung terlihat.
    const storageDocument = document as StorageAccessDocument;
    storageDocument.requestStorageAccessForOrigin?.(YUKI_ORIGIN).catch(() => {});
    setOpen(true);
  };

  const embedUrl = embedContext
    ? `${YUKI_EMBED_URL}?ctx=${encodeURIComponent(embedContext)}`
    : YUKI_EMBED_URL;

  // Sembunyikan di halaman baca dan semua halaman Scanlator/aturan —
  // widget menutupi tombol simpan & tab di layar kecil.
  if (
    pathname.startsWith("/chapter") ||
    pathname.startsWith("/novel/chapter") ||
    pathname.startsWith("/scanlator") ||
    pathname.startsWith("/aturan")
  ) {
    return null;
  }

  return (
    <aside
      className={`fixed right-2 z-[55] sm:bottom-5 sm:right-5 ${
        hasMobileCommunityComposer && !open
          ? "bottom-[calc(8.5rem+env(safe-area-inset-bottom))]"
          : "bottom-[calc(5.1rem+env(safe-area-inset-bottom))]"
      }`}
    >
      {open ? (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="Chat dengan Yuki"
          className="flex h-[min(78dvh,700px)] w-[calc(100vw-16px)] flex-col overflow-hidden rounded-3xl border border-white/10 bg-[var(--surface-1)] shadow-[0_24px_80px_rgba(0,0,0,0.55)] sm:h-[min(78vh,720px)] sm:w-[440px]"
        >
          <header className="relative flex shrink-0 items-center justify-between overflow-hidden border-b border-[var(--line-soft)] bg-[var(--surface-1)] px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white">
                <FiMessageCircle size={18} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-sm font-bold text-[var(--foreground)]">Yuki</h2>
                  <span className="rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--muted)]">AI</span>
                </div>
                <p className="mt-0.5 truncate text-[10.5px] text-[var(--muted-soft)]">Asisten komik Ryukomik</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup chat Yuki"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
            >
              <FiX size={17} />
            </button>
          </header>

          <div className="relative min-h-0 flex-1 bg-[var(--background)]">
            <div className="absolute inset-0 flex items-center justify-center text-xs text-white/35">
              Menyiapkan Yuki...
            </div>
            <div className="absolute inset-0 z-[1] overflow-hidden bg-[var(--background)]">
              <iframe
                src={embedUrl}
                title="Yuki"
                loading="lazy"
                allow="clipboard-write"
                className="h-[113.637%] w-[113.637%] origin-top-left scale-[0.88] border-0 bg-[var(--background)] sm:h-[108.696%] sm:w-[108.696%] sm:scale-[0.92]"
              />
            </div>
          </div>
        </section>
      ) : (
        <button
          type="button"
          onClick={openChat}
          aria-label="Buka chat Yuki"
          aria-expanded="false"
          className="group flex h-11 items-center gap-2 rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] pl-1.5 pr-3 text-[var(--foreground)] shadow-lg transition hover:border-[var(--accent)] hover:bg-[var(--surface-2)] active:scale-[0.98]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-white">
            <FiMessageCircle size={16} />
          </span>
          <span className="text-xs font-bold tracking-wide">Yuki</span>
        </button>
      )}
    </aside>
  );
}
