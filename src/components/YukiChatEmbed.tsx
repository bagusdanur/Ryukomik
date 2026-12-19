"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { FiMessageCircle, FiUsers, FiX } from "react-icons/fi";
import LiveChatPanel from "@/components/LiveChatPanel";

const YUKI_EMBED_URL = "https://yuki.ryukomik.com/embed.html";
const YUKI_ORIGIN = "https://yuki.ryukomik.com";
const YUKI_CTX_MAX = 200;

type ActiveTab = "live" | "yuki";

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
  const [activeTab, setActiveTab] = useState<ActiveTab>("live");
  const [embedContext, setEmbedContext] = useState("");
  const [liveOnline, setLiveOnline] = useState<number>(0);

  const hasMobileCommunityComposer =
    pathname === "/feed" || pathname === "/komunitas" || pathname === "/files";

  useEffect(() => {
    if (!open) return;
    if (activeTab === "yuki") {
      setEmbedContext(resolveYukiContext(pathname));
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, activeTab, pathname]);

  const openPanel = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === "yuki") {
      setEmbedContext(resolveYukiContext(pathname));
      const storageDocument = document as StorageAccessDocument;
      storageDocument.requestStorageAccessForOrigin?.(YUKI_ORIGIN).catch(() => {});
    }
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
          aria-label={activeTab === "live" ? "Live Chat Ryukomik" : "Chat dengan Yuki"}
          className="flex h-[min(78dvh,680px)] w-[calc(100vw-16px)] flex-col overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] shadow-[0_24px_80px_rgba(0,0,0,0.55)] sm:h-[min(78vh,700px)] sm:w-[430px]"
        >
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2.5">
            {/* Switcher tab Live Chat | Yuki AI */}
            <div className="flex items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-1">
              <button
                type="button"
                onClick={() => openPanel("live")}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition ${
                  activeTab === "live"
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    activeTab === "live" ? "bg-emerald-300" : "bg-emerald-400"
                  }`}
                />
                <span>Live Chat</span>
                {liveOnline > 0 && (
                  <span
                    className={`rounded px-1 text-[10px] font-black ${
                      activeTab === "live"
                        ? "bg-white/20 text-white"
                        : "bg-[var(--surface-2)] text-[var(--muted)]"
                    }`}
                  >
                    {liveOnline}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => openPanel("yuki")}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition ${
                  activeTab === "yuki"
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                <FiMessageCircle size={13} />
                <span>Yuki AI</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup panel chat"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
            >
              <FiX size={16} />
            </button>
          </header>

          {activeTab === "live" ? (
            <div className="min-h-0 flex-1">
              <LiveChatPanel onOnlineChange={setLiveOnline} />
            </div>
          ) : (
            <div className="relative min-h-0 flex-1 bg-[var(--background)]">
              <div className="absolute inset-0 flex items-center justify-center text-xs text-[var(--muted-soft)]">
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
          )}
        </section>
      ) : (
        /* Opsi 2: Split Pill ringkas — satu kotak tipis dengan dua klik cepat (Live | Yuki) */
        <div
          role="group"
          aria-label="Akses cepat Live Chat dan Yuki AI"
          className="flex h-10 items-stretch overflow-hidden rounded-xl border border-[var(--line-strong)] bg-[var(--surface-1)] text-[var(--foreground)] shadow-lg"
        >
          <button
            type="button"
            onClick={() => openPanel("live")}
            aria-label="Buka Live Chat"
            className="flex items-center gap-1.5 px-2.5 text-xs font-bold tracking-wide transition hover:bg-[var(--surface-2)] active:scale-[0.98]"
          >
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <FiUsers size={13} className="text-[var(--muted)]" />
            <span>Live</span>
          </button>

          <span aria-hidden="true" className="my-2 w-px bg-[var(--line-soft)]" />

          <button
            type="button"
            onClick={() => openPanel("yuki")}
            aria-label="Buka chat Yuki AI"
            className="flex items-center gap-1.5 pl-2 pr-2.5 text-xs font-bold tracking-wide transition hover:bg-[var(--surface-2)] active:scale-[0.98]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent)] text-white">
              <FiMessageCircle size={13} />
            </span>
            <span>Yuki</span>
          </button>
        </div>
      )}
    </aside>
  );
}
