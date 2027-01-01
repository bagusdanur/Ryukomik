"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import DownloadButton from "./DownloadButton";
import BatchDownloadButton from "./BatchDownloadButton";
import { FiCheck, FiCheckSquare, FiSquare, FiX, FiSearch, FiEye, FiLock, FiMessageCircle } from "react-icons/fi";
import { FiDownload } from "react-icons/fi";
import { RiSortAsc, RiSortDesc } from "react-icons/ri";
import { HiOutlineBookOpen } from "react-icons/hi2";
import PremiumModal from "./PremModal";
import Button from "./Button";
import { useHistoryStore } from "@/store/historyStore";
import type { User } from "@supabase/supabase-js";
import { shortChapterTitle } from "@/utils/chapterLabel";

function parseChapterNumber(value?: string | null): number | null {
  if (!value) return null;
  const match = String(value).match(/(\d+(?:\.\d+)?)(?!.*\d)/);
  return match ? Number(match[1]) : null;
}

type ChapterItem = {
  slug?: string;
  title?: string;
  date?: string;
  view_count?: number;
  premium_lock_until?: string | null;
};

type DetailData = {
  chapters?: ChapterItem[];
};

type LastRead = {
  lastChapterSlug?: string;
  displayChapter?: string;
  source?: string;
};

type ChapterListProps = {
  data: DetailData;
  lastRead?: LastRead | null;
  source: string;
  isPremium?: boolean;
  user?: User | null;
  mangaSlug?: string;
};

export default function ChapterList({
  data,
  lastRead,
  source,
  isPremium,
  user,
  mangaSlug,
}: ChapterListProps) {
  const [reverse, setReverse] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [batchMode, setBatchMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [chapterViews, setChapterViews] = useState<Record<string, number>>({});
  const [chapterComments, setChapterComments] = useState<Record<string, number>>({});

  const MAX = 5;

  // Tunggu client mount sebelum render bagian yang pakai lastRead
  useEffect(() => {
    const id = requestAnimationFrame(() => { setMounted(true); setNowMs(Date.now()); });
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => { cancelAnimationFrame(id); window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (source !== "project" || !mangaSlug) return;
    let cancelled = false;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch(`/api/project/${encodeURIComponent(mangaSlug)}/chapter-views`, { cache: "no-store" });
        const payload = await response.json() as {
          data?: Array<{ chapter_number?: string; view_count?: number }>;
          comments?: Record<string, number>;
        };
        if (!cancelled && response.ok) {
          const next: Record<string, number> = {};
          for (const row of payload.data || []) next[String(row.chapter_number)] = Number(row.view_count) || 0;
          setChapterViews(next);
          setChapterComments(payload.comments || {});
        }
      } catch {
        // Angka dari render awal tetap dipakai jika refresh gagal.
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15_000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [source, mangaSlug]);

  const filteredChapters = useMemo(() => {
    const chapters = data.chapters || [];
    const filtered = keyword
      ? chapters.filter((c) =>
        c.title?.toLowerCase().includes(keyword.toLowerCase()),
      )
      : chapters;

    // Urutan chapter TIDAK boleh bergantung pada urutan dari sumber: komiku
    // mengirim menurun, sumber lain menaik. Dulu array-nya cuma di-reverse,
    // jadi hanya komiku yang "terbaru di atas". Sekarang diurutkan berdasarkan
    // nomor chapter supaya semua sumber konsisten.
    const numberOf = (chapter: { title?: string; slug?: string }): number | null => {
      const fromTitle = String(chapter.title ?? "").match(/(\d+(?:\.\d+)?)(?!.*\d)/);
      if (fromTitle) return Number(fromTitle[1]);
      const fromSlug = String(chapter.slug ?? "").match(/(\d+(?:\.\d+)?)(?!.*\d)/);
      return fromSlug ? Number(fromSlug[1]) : null;
    };

    // Semua sumber: default `reverse` = chapter terbaru di paling atas.
    const shouldReverse = reverse;
    const sorted = [...filtered].sort((a, b) => {
      const na = numberOf(a);
      const nb = numberOf(b);
      if (na === null && nb === null) return 0;
      if (na === null) return 1;
      if (nb === null) return -1;
      return shouldReverse ? nb - na : na - nb;
    });
    return sorted;
  }, [data.chapters, keyword, reverse, source]);

  const toggleSelect = (slug: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) {
        next.delete(slug);
      } else {
        if (next.size >= MAX) return prev;
        next.add(slug);
      }
      return next;
    });
  };

  const cancelBatch = () => {
    setBatchMode(false);
    setSelected(new Set<string>());
  };

  const selectedChapters = filteredChapters
    .filter((c): c is ChapterItem & { slug: string } => Boolean(c.slug) && selected.has(c.slug))
    .map((c) => ({ slug: c.slug, label: c.title }));

  // lastRead hanya valid di client
  const clientLastRead = mounted ? lastRead : null;
  const historyList = useHistoryStore((state) => state.history);

  // Kumpulkan semua chapter yang sudah pernah dibaca (baik dari daftar slug yang
  // pernah dibuka maupun seluruh chapter <= nomor chapter TERAKHIR dibaca).
  const { readSlugSet, lastReadNumber } = useMemo(() => {
    const slugs = new Set<string>();
    let lastNum: number | null = null;
    if (!mounted) return { readSlugSet: slugs, lastReadNumber: lastNum };

    const sameSource = !clientLastRead?.source || clientLastRead.source === source;
    if (sameSource && clientLastRead?.lastChapterSlug) {
      slugs.add(clientLastRead.lastChapterSlug);
      lastNum =
        parseChapterNumber(clientLastRead.displayChapter) ??
        parseChapterNumber(clientLastRead.lastChapterSlug);
    }

    if (mangaSlug) {
      const entry = historyList.find(
        (h) => h.comicSlug === mangaSlug && (!h.source || h.source === source),
      );
      if (entry) {
        if (entry.lastChapterSlug) slugs.add(entry.lastChapterSlug);
        if (Array.isArray(entry.readChapters)) {
          for (const s of entry.readChapters) slugs.add(s);
        }
        if (lastNum === null) {
          lastNum =
            parseChapterNumber(entry.lastChapter) ??
            parseChapterNumber(entry.lastChapterSlug);
        }
      }
    }
    return { readSlugSet: slugs, lastReadNumber: lastNum };
  }, [mounted, clientLastRead, source, mangaSlug, historyList]);

  return (
    <div className="rk-shell px-4 mt-10">
      {showPremiumModal && (
        <PremiumModal onClose={() => setShowPremiumModal(false)} />
      )}

      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2">
          <HiOutlineBookOpen size={18} className="text-white/55" />
          <h2 className="text-base font-bold text-white">Chapter List</h2>
          <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-semibold text-white/70 tabular-nums">
            {data.chapters?.length || 0}
          </span>
        </div>

        {/* Hanya render tombol lanjut setelah mounted (client only) */}
        {mounted && clientLastRead?.lastChapterSlug && (
          <Link
            prefetch={false}
            href={`/chapter/${clientLastRead.source || source}/${clientLastRead.lastChapterSlug}`}
            className="rk-btn-primary rounded-lg px-3 py-1.5 text-xs font-bold"
          >
            Lanjut {clientLastRead.displayChapter}
          </Link>
        )}
      </div>

      {/* ── Controls bar ── */}
      <div className="flex gap-2 mb-3">
        {/* Search */}
        <div className="relative flex-1">
          <FiSearch
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50"
          />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Cari chapter..."
            className="rk-input w-full rounded-lg pl-9 pr-4 py-2 text-sm placeholder:text-white/45"
          />
          {keyword && (
            <button
              onClick={() => setKeyword("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white"
            >
              <FiX size={13} />
            </button>
          )}
        </div>

        {/* Sort toggle */}
        <Button
          variant="ghost"
          onClick={() => setReverse(!reverse)}
          className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs whitespace-nowrap"
        >
          {reverse ? (
            <>
              <RiSortAsc size={15} /> Terlama
            </>
          ) : (
            <>
              <RiSortDesc size={15} /> Terbaru
            </>
          )}
        </Button>

        {/* Batch DL */}
        {!batchMode ? (
          <Button
            variant="ghost"
            onClick={() => {
              if (!user) {
                setShowPremiumModal(true);
                return;
              }

              if (!isPremium) {
                setShowPremiumModal(true);
                return;
              }
              setBatchMode(true);
            }}
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs"
          >
            <FiDownload size={15} />
            Batch
          </Button>
        ) : (
          <button
            onClick={cancelBatch}
            className="flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/20"
          >
            <FiX size={13} />
            Batal
          </button>
        )}
      </div>

      {/* ── Batch sub-bar ── */}
      {batchMode && (
        <div className="mb-3 flex items-center justify-between rounded-lg border border-[color:color-mix(in_srgb,var(--accent)_35%,transparent)] bg-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--muted)]">Dipilih</span>
            <span className="text-xs font-bold tabular-nums text-[var(--accent-2)]">
              {selected.size}
            </span>
            <span className="text-xs text-[var(--muted-soft)]">/ {MAX}</span>
          </div>

          {selected.size > 0 ? (
            <BatchDownloadButton
              source={source}
              chapters={selectedChapters}
              isPremium={isPremium}
              user={user}
            />
          ) : (
            <span className="text-xs text-white/55">
              Pilih chapter di bawah
            </span>
          )}
        </div>
      )}
      <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--muted-soft)]">
        <span className="inline-flex items-center gap-1 font-semibold text-[var(--muted)]">
          <HiOutlineBookOpen size={13} className="text-[var(--accent-2)]" /> Semua chapter gratis dibaca
        </span>
        <span>·</span>
        <span>Free 5 download/hari · Batch khusus VIP</span>
      </p>
      {/* ── List ── */}
      <div className="max-h-[620px] overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
        {filteredChapters.map((chap) => {
          const lockUntil = chap.premium_lock_until ? new Date(chap.premium_lock_until).getTime() : 0;
          const isPremiumLocked = mounted && source === "project" && lockUntil > nowMs;
          // isLastRead hanya dihitung setelah mounted
          const isLastRead =
            mounted &&
            chap.slug === clientLastRead?.lastChapterSlug &&
            (!clientLastRead?.source || clientLastRead.source === source);
          const chapterSlug = chap.slug ?? "";
          const chapNum = parseChapterNumber(chap.title) ?? parseChapterNumber(chap.slug);
          const isRead =
            mounted &&
            !isLastRead &&
            (readSlugSet.has(chapterSlug) ||
              (lastReadNumber !== null && chapNum !== null && chapNum < lastReadNumber));
          const isSelected = selected.has(chapterSlug);
          const isDisabled = batchMode && !isSelected && selected.size >= MAX;

          return (
            <div
              key={chapterSlug || chap.title}
              onClick={() =>
                batchMode && !isDisabled && chapterSlug && toggleSelect(chapterSlug)
              }
              className={`
    group relative flex items-center gap-1.5
    transition-all duration-200
    ${isDisabled ? "opacity-35 cursor-not-allowed" : ""}
  `}
            >
              {/* Checkbox Batch */}
              {batchMode && (
                <div className="pl-1 shrink-0">
                  {isSelected ? (
                    <FiCheckSquare size={18} className="text-[var(--accent-2)]" />
                  ) : (
                    <FiSquare size={18} className="text-white/25" />
                  )}
                </div>
              )}

              {/* BUTTON CHAPTER */}
              <Link
                prefetch={false}
                href={`/chapter/${source}/${chapterSlug}`}
                onClick={(e) => batchMode && e.preventDefault()}
                className={`
      flex-1 min-w-0
      flex items-center justify-between
      rounded-lg px-3 py-2.5
      border transition-all duration-150
      ${isSelected
                    ? "bg-[color:color-mix(in_srgb,var(--accent)_14%,transparent)] border-[var(--accent)]"
                    : isLastRead
                      ? "bg-[color:color-mix(in_srgb,var(--accent)_10%,transparent)] border-[color:color-mix(in_srgb,var(--accent)_35%,transparent)]"
                      : isRead
                        ? "bg-[var(--surface-0)]/55 border-[var(--line-soft)]/50 opacity-55 hover:opacity-85 hover:border-[var(--line-strong)]"
                        : "rk-card-soft hover:bg-white/[0.06] hover:border-[var(--line-strong)]"
                  }
    `}
              >
                {/* Left */}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`
            text-[13px] font-semibold truncate
            ${isSelected
                          ? "text-[var(--accent-2)]"
                          : isLastRead
                            ? "text-[var(--foreground)]/90"
                            : isRead
                              ? "text-[var(--muted-soft)] font-medium"
                              : "text-[var(--foreground)]"
                        }
          `}
                    >
                      {shortChapterTitle(chap.title, chap.slug, source)}
                    </span>

                    {isLastRead && !batchMode && (
                      <span className="rounded-[4px] border border-[var(--accent)]/35 bg-[var(--accent)]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--accent-2)]">
                        Terakhir
                      </span>
                    )}
                  </div>

                  {(chap.date || source === "project") && (
                    <span className={`mt-0.5 flex items-center gap-2 text-[11px] ${isRead ? "text-[var(--muted-soft)]/70" : "text-white/55"}`}>
                      {chap.date && <span>{chap.date}</span>}
                      {source === "project" && (
                        <span className="inline-flex items-center gap-1 text-sky-300/80">
                          <FiEye size={12} />
                          {(chapterViews[chap.slug?.match(/chapter-(\d+(?:\.\d+)?)/i)?.[1] || ""] ?? chap.view_count ?? 0).toLocaleString("id-ID")}
                        </span>
                      )}
                      {source === "project" && (() => {
                        const count = chapterComments[chap.slug?.match(/chapter-(\d+(?:\.\d+)?)/i)?.[1] || ""] ?? 0;
                        if (count <= 0) return null;
                        return (
                          <span className="inline-flex items-center gap-1 text-emerald-300/80" title={`${count.toLocaleString("id-ID")} komentar`}>
                            <FiMessageCircle size={12} />
                            {count.toLocaleString("id-ID")}
                          </span>
                        );
                      })()}
                    </span>
                  )}
                  {isPremiumLocked && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300">
                      <FiLock size={11} />
                      Premium · Dibuka {new Date(lockUntil).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'short', timeStyle: 'short' })} WIB
                    </span>
                  )}
                </div>

                {/* Icon Read */}
                <div
                  className={`
        shrink-0 ml-3
        w-8 h-8 rounded-lg
        flex items-center justify-center
        border transition-colors
        ${isRead
                      ? "bg-white/[0.02] border-white/[0.05] group-hover:border-white/15"
                      : "bg-white/[0.04] border-white/[0.08] group-hover:border-white/15"
                    }
      `}
                >
                  {isRead ? (
                    <FiCheck size={14} className="text-[var(--muted-soft)]" />
                  ) : (
                    <HiOutlineBookOpen size={15} className="text-white/55 transition-colors group-hover:text-[var(--accent-2)]" />
                  )}
                </div>
              </Link>

              {!batchMode && (
                <div className={`shrink-0 self-stretch w-10 transition-opacity ${isRead ? "opacity-55 group-hover:opacity-90" : ""}`}>
                  <DownloadButton
                    slug={chapterSlug}
                    source={source}
                    isPremium={isPremium}
                    user={user}
                    onPremium={() => setShowPremiumModal(true)}
                  />
                </div>
              )}
            </div>
          );
        })}

        {filteredChapters.length === 0 && (
          <div className="rk-state rounded-xl py-12 text-center">
            <p className="text-sm">Chapter tidak ditemukan</p>
          </div>
        )}
      </div>
    </div>
  );
}
