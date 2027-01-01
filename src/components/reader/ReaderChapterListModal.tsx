"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { shortChapterTitle } from "@/utils/chapterLabel";
import { FiArrowDown, FiArrowUp, FiBookOpen, FiCheck, FiSearch, FiX } from "react-icons/fi";
import { useHistoryStore } from "@/store/historyStore";

export type ReaderChapterItem = { slug: string; title: string };

type Props = {
  open: boolean;
  onClose: () => void;
  chapters: ReaderChapterItem[];
  currentSlug: string;
  source: string;
  mangaId?: string;
};

function chapterHref(source: string, slug: string) {
  return slug.startsWith("chapter/") ? `/${slug}` : `/chapter/${source}/${slug}`;
}

function chapterNum(value: string) {
  return parseFloat((value.match(/(\d+(?:\.\d+)?)/) || [])[1] || "0");
}

/**
 * Modal daftar chapter di reader.
 * Mendukung tema terang/gelap, pencarian cepat nomor chapter,
 * toggle urutan Terbaru/Terlama, dan auto-scroll ke chapter aktif.
 */
export default function ReaderChapterListModal({
  open,
  onClose,
  chapters,
  currentSlug,
  source,
  mangaId,
}: Props) {
  const [query, setQuery] = useState("");
  const [desc, setDesc] = useState(true);
  const activeItemRef = useRef<HTMLLIElement | null>(null);
  const historyList = useHistoryStore((state) => state.history);

  const { readSlugs, currentNum } = useMemo(() => {
    const set = new Set<string>();
    const entry = mangaId
      ? historyList.find((h) => h.comicSlug === mangaId && (!h.source || h.source === source))
      : undefined;
    if (entry?.lastChapterSlug) set.add(entry.lastChapterSlug);
    if (Array.isArray(entry?.readChapters)) {
      for (const s of entry.readChapters) set.add(s);
    }
    const cur = chapterNum(currentSlug);
    const last = entry ? chapterNum(entry.lastChapter || entry.lastChapterSlug) : 0;
    return { readSlugs: set, currentNum: Math.max(cur, last) };
  }, [historyList, mangaId, source, currentSlug]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const timer = window.setTimeout(() => {
      activeItemRef.current?.scrollIntoView({ block: "center", behavior: "auto" });
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  const filtered = useMemo(() => {
    const sorted = [...chapters].sort((a, b) =>
      desc ? chapterNum(b.title) - chapterNum(a.title) : chapterNum(a.title) - chapterNum(b.title),
    );
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return sorted;
    return sorted.filter(
      (chapter) =>
        chapter.title.toLowerCase().includes(trimmed) || chapter.slug.toLowerCase().includes(trimmed),
    );
  }, [chapters, desc, query]);

  if (!open) return null;

  const detailHref = mangaId ? `/komik/${source}/${mangaId}` : "/";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2.5 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Daftar Chapter"
        className="flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--foreground)] shadow-[0_24px_70px_rgba(0,0,0,0.55)]"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--line-soft)] bg-[var(--surface-1)] px-3.5 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate text-sm font-black tracking-tight text-[var(--foreground)]">
              Daftar Chapter
            </h2>
            <span className="shrink-0 rounded-md border border-[var(--line-soft)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">
              {chapters.length}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href={detailHref}
              onClick={onClose}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
            >
              <FiBookOpen size={13} />
              Detail
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
            >
              <FiX size={16} />
            </button>
          </div>
        </div>

        {/* Search + Sort Bar */}
        {chapters.length > 5 && (
          <div className="flex shrink-0 items-center gap-2 border-b border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5">
            <div className="relative flex-1">
              <FiSearch
                size={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted-soft)]"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari chapter..."
                className="h-9 w-full rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] pl-8 pr-7 text-xs font-medium text-[var(--foreground)] placeholder:text-[var(--muted-soft)] focus:border-[var(--accent)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--muted-soft)] hover:text-[var(--foreground)]"
                >
                  <FiX size={13} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setDesc((prev) => !prev)}
              className="flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-2.5 text-[11px] font-bold text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
              title={desc ? "Urutan terbaru di atas" : "Urutan terlama di atas"}
            >
              {desc ? <FiArrowDown size={13} /> : <FiArrowUp size={13} />}
              {desc ? "Terbaru" : "Awal"}
            </button>
          </div>
        )}

        {/* List */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {filtered.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-[var(--muted-soft)]">
              {chapters.length === 0
                ? "Daftar chapter belum tersedia."
                : `Chapter "${query.trim()}" tidak ditemukan.`}
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {filtered.map((chapter) => {
                const active = chapter.slug === currentSlug;
                const cNum = chapterNum(chapter.title) || chapterNum(chapter.slug);
                const isRead = !active && (readSlugs.has(chapter.slug) || (currentNum > 0 && cNum > 0 && cNum < currentNum));
                return (
                  <li key={chapter.slug} ref={active ? activeItemRef : null}>
                    <Link
                      href={chapterHref(source, chapter.slug)}
                      onClick={onClose}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs font-bold transition ${
                        active
                          ? "border-[var(--accent)]/45 bg-[color:color-mix(in_srgb,var(--accent)_14%,transparent)] text-[var(--foreground)]"
                          : isRead
                            ? "border-transparent bg-[var(--surface-0)]/50 text-[var(--muted-soft)] opacity-55 hover:opacity-85 hover:border-[var(--line-soft)]"
                            : "border-transparent bg-[var(--surface-1)]/80 text-[var(--foreground)] hover:border-[var(--line-soft)] hover:bg-[var(--surface-2)]"
                      }`}
                    >
                      <span className="min-w-0 truncate">{shortChapterTitle(chapter.title, chapter.slug)}</span>
                      {active ? (
                        <span
                          className="shrink-0 rounded-md px-1.5 py-0.5 text-[9.5px] font-black uppercase tracking-wider text-white"
                          style={{ background: "var(--accent)" }}
                        >
                          Sekarang
                        </span>
                      ) : isRead ? (
                        <FiCheck size={13} className="shrink-0 text-[var(--muted-soft)]" />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
