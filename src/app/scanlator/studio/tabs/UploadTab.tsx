"use client";

import { FiChevronLeft } from "react-icons/fi";
import type { StudioApi } from "../useStudio";
import { ChapterForm } from "./upload/ChapterForm";
import { SeriesForm } from "./upload/SeriesForm";

/** Tab upload: kuota storage + pilihan mode (seri baru / chapter). */
export function UploadTab({ s }: { s: StudioApi }) {
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => { s.setTab("karya"); if (s.chapterSlug) void s.openProject(s.chapterSlug, true); }}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-1 text-[11px] font-semibold text-white/45 transition-colors hover:text-white"
      >
        <FiChevronLeft size={13} /> Kembali ke project
      </button>

      {s.quota && <QuotaBar s={s} />}

      <div className="flex gap-1 rounded-lg border border-white/[.07] p-1">
        {(["seri", "chapter"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => s.setMode(m)}
            className={`min-h-[40px] flex-1 rounded-md text-[12px] font-bold capitalize transition-colors ${s.mode === m ? "bg-white/[.08] text-white" : "text-white/40"}`}
          >
            {m === "seri" ? "Seri baru" : "Chapter"}
          </button>
        ))}
      </div>

      {s.mode === "seri" ? <SeriesForm s={s} /> : <ChapterForm s={s} />}
    </div>
  );
}

function QuotaBar({ s }: { s: StudioApi }) {
  const quota = s.quota!;
  const tone = quota.percent >= 90 ? "rose" : quota.percent >= 70 ? "amber" : "accent";

  return (
    <div className="rounded-lg border border-white/[.07] bg-white/[.02] px-3 py-2.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-white/45">Kuota storage</span>
        <span className={`font-semibold tabular-nums ${tone === "rose" ? "text-rose-300" : tone === "amber" ? "text-amber-300" : "text-white/70"}`}>
          {quota.usedLabel} / {quota.limitLabel}
        </span>
      </div>
      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/[.07]">
        <div
          className={`h-full rounded-full ${tone === "rose" ? "bg-rose-400" : tone === "amber" ? "bg-amber-400" : "bg-[var(--accent)]"}`}
          style={{ width: `${Math.max(2, Math.min(100, quota.percent))}%` }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between gap-2">
        <p className="text-[10px] text-white/30">{quota.fileCount} file terpakai</p>
        <button
          type="button"
          onClick={() => void s.cleanupStorage()}
          disabled={s.cleaning}
          className="min-h-[32px] text-[10px] font-semibold text-[var(--accent-2)] underline-offset-2 hover:underline disabled:opacity-50"
        >
          {s.cleaning ? "Membersihkan…" : "Bersihkan file tak terpakai"}
        </button>
      </div>
    </div>
  );
}
