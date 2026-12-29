"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FiBookOpen, FiChevronLeft, FiChevronRight, FiGift, FiMessageCircle } from "react-icons/fi";
import CommentsSupabase from "@/components/CommentsSupabase";
import ProjectUpvoteButton from "@/components/ProjectUpvoteButton";
import ShareButton from "@/components/ShareButton";
import ShardIcon from "@/components/rewards/ShardIcon";
import { displayChapterNumber } from "@/utils/chapterNumber";

type ProjectReactionData = {
  upvote_count?: number;
  reaction_counts?: Record<string, number>;
};

type Props = {
  source: string;
  slugStr: string;
  title?: string;
  mangaSlug?: string;
  previousSlug?: string;
  nextSlug?: string;
};

function chapterNumber(value: string | null) {
  return displayChapterNumber(value);
}

function chapterHref(source: string, slug?: string) {
  if (!slug) return "";
  return slug.startsWith("chapter/") ? `/${slug}` : `/chapter/${source}/${slug}`;
}

export default function ReaderEndSection({
  source,
  slugStr,
  title,
  mangaSlug,
  previousSlug,
  nextSlug,
}: Props) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activated, setActivated] = useState(false);
  const [projectReactions, setProjectReactions] = useState<ProjectReactionData>();

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || activated) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setActivated(true);
        observer.disconnect();
      },
      { rootMargin: "700px 0px" },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [activated]);

  useEffect(() => {
    if (!activated || source !== "project" || !mangaSlug) return;
    let active = true;
    fetch(`/api/project/${encodeURIComponent(mangaSlug)}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (active && payload?.data) setProjectReactions(payload.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [activated, mangaSlug, source]);

  const comicHref = mangaSlug ? `/komik/${source}/${mangaSlug}` : "/";
  const currentNumber = chapterNumber(slugStr);
  const previousNumber = chapterNumber(previousSlug);
  const nextNumber = chapterNumber(nextSlug);

  return (
    <section
      ref={sectionRef}
      id="chapter-comments"
      data-no-tap
      className="relative z-[6] border-t border-white/10 bg-[var(--background)] px-3 pb-36 pt-8 text-white select-text sm:px-5 sm:pt-12"
    >
      <div className="mx-auto w-full max-w-5xl">
        <div className="rk-card rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[color:color-mix(in_srgb,var(--accent)_18%,transparent)] text-[var(--accent-2)]">
                <FiBookOpen size={19} />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--accent-2)]">Selesai membaca</p>
                <h2 className="mt-0.5 truncate text-base font-black sm:text-lg">Lanjutkan perjalananmu</h2>
              </div>
            </div>
            <span className="shrink-0 rounded-md border border-[var(--accent)]/30 bg-[var(--accent)]/12 px-2.5 py-1 text-[11px] font-bold text-[var(--accent-2)]">
              {currentNumber ? `CH ${currentNumber}` : "Chapter"}
            </span>
          </div>

          <nav aria-label="Navigasi akhir chapter" className="mt-4 grid grid-cols-3 gap-2">
            {previousSlug ? (
              <Link href={chapterHref(source, previousSlug)} className="rk-btn-ghost flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-xs font-bold">
                <FiChevronLeft /> <span className="truncate">{previousNumber ? `CH ${previousNumber}` : "Sebelumnya"}</span>
              </Link>
            ) : <span className="rounded-lg border border-white/8 bg-white/[0.02] px-2 py-2.5 text-center text-xs font-semibold text-white/45">CH 1</span>}
            <Link href={comicHref} className="rk-btn-ghost flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-xs font-bold">
              <FiBookOpen /> <span className="truncate">Detail</span>
            </Link>
            {nextSlug ? (
              <Link href={chapterHref(source, nextSlug)} className="rk-btn-primary flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-xs font-bold">
                <span className="truncate">{nextNumber ? `CH ${nextNumber}` : "Berikutnya"}</span> <FiChevronRight />
              </Link>
            ) : <span className="rounded-lg border border-white/8 bg-white/[0.02] px-2 py-2.5 text-center text-xs font-semibold text-white/45">Terbaru</span>}
          </nav>

          {/* Strip Share Auto-Referral */}
          <div className="mt-3.5 flex flex-col gap-2.5 rounded-lg border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-amber-400/30 bg-amber-500/15 text-amber-300">
                <FiGift size={15} />
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-white">
                  <span>Bagikan komik ini</span>
                  <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                    <ShardIcon size={10} /> +100 Shards
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-white/60">
                  Link otomatis berisi kode undanganmu — dapat bonus saat teman daftar &amp; baca 1 chapter.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ShareButton
                title={title ? `${title} - Ryukomik` : "Baca Komik Bahasa Indonesia - Ryukomik"}
                text={
                  title
                    ? `Lagi baca ${title} di Ryukomik! Yuk baca bareng:`
                    : "Yuk baca komik bahasa Indonesia di Ryukomik!"
                }
                path={mangaSlug ? `/komik/${encodeURIComponent(source)}/${encodeURIComponent(mangaSlug)}` : `/chapter/${encodeURIComponent(source)}/${slugStr}`}
                variant="pill"
                label="Bagikan"
                className="!rounded-lg !px-3 !py-1.5 !text-xs"
              />
              <Link
                href="/komunitas?tab=shards"
                className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-bold text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                Info
              </Link>
            </div>
          </div>
        </div>

        {activated ? (
          <>
            {source === "project" && mangaSlug && (
              <div className="rk-card-soft mt-5 rounded-xl px-3 py-5 sm:px-6 sm:py-6">
                <ProjectUpvoteButton
                  slug={mangaSlug}
                  initialCount={projectReactions?.upvote_count}
                  initialCounts={projectReactions?.reaction_counts}
                />
              </div>
            )}

            <div className="mt-7">
              <div className="mb-4 flex items-center gap-2 px-1">
                <FiMessageCircle className="text-[var(--accent-2)]" />
                <h2 className="text-lg font-black">Komentar Chapter</h2>
              </div>
              <CommentsSupabase type="chapter" slug={`${source}-${slugStr}`} chapter={slugStr} />
            </div>
          </>
        ) : (
          <div className="rk-card-soft mt-5 flex min-h-24 items-center justify-center rounded-xl text-sm text-white/60">
            Menyiapkan komentar...
          </div>
        )}
      </div>
    </section>
  );
}
