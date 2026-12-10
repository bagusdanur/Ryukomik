"use client";

import { useState } from "react";
import { FiCheck, FiChevronRight, FiImage } from "react-icons/fi";
import { Button, Card, CardBody, CardHeader, Progress } from "@/components/ui/kit";
import type { StudioApi } from "../useStudio";
import { ChapterForm } from "./upload/ChapterForm";
import { SeriesForm } from "./upload/SeriesForm";

const STEPS = ["Pilih seri", "Gambar", "Kirim"] as const;

/** Upload: pilihan mode + wizard 3 langkah untuk chapter. */
export function UploadTab({ s }: { s: StudioApi }) {
  const [step, setStep] = useState(0);

  const chapterReady = Boolean(s.chapterSlug) && Boolean(s.chapterNumber);
  const imagesReady = s.chapterImages.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.08em] text-[var(--muted-soft)]">Produksi</p>
          <h2 className="mt-1 text-[20px] font-bold leading-tight">Upload</h2>
        </div>
        <div className="flex gap-1 rounded-[10px] border border-[var(--line-soft)] p-1">
          {(["chapter", "seri"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => s.setMode(m)}
              className={`min-h-[34px] rounded-[7px] px-3 text-[11.5px] font-bold ${s.mode === m ? "bg-[var(--surface-2)] text-white" : "text-white/40"}`}
            >
              {m === "chapter" ? "Chapter" : "Seri baru"}
            </button>
          ))}
        </div>
      </div>

      {s.mode === "seri" ? (
        <SeriesForm s={s} />
      ) : (
        <>
          {/* Stepper: bisa diklik balik */}
          <ol className="flex items-center gap-2 overflow-x-auto pb-1">
            {STEPS.map((label, i) => {
              const done = (i === 0 && chapterReady) || (i === 1 && imagesReady);
              const active = step === i;
              return (
                <li key={label} className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(i)}
                    className={`flex min-h-[34px] items-center gap-2 rounded-full border px-3 text-[11px] font-bold ${
                      active
                        ? "border-[var(--accent)]/50 bg-[var(--accent)]/12 text-white"
                        : done
                          ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
                          : "border-[var(--line-soft)] text-white/40"
                    }`}
                  >
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-black/30 text-[9px]">{done ? <FiCheck size={10} /> : i + 1}</span>
                    {label}
                  </button>
                  {i < STEPS.length - 1 && <FiChevronRight size={12} className="text-white/20" />}
                </li>
              );
            })}
          </ol>

          {s.quota && (
            <Card>
              <CardBody className="py-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-white/45">Kuota storage</span>
                  <span className="tabular-nums text-white/70">{s.quota.usedLabel} / {s.quota.limitLabel}</span>
                </div>
                <Progress
                  className="mt-1.5"
                  value={s.quota.percent}
                  tone={s.quota.percent >= 90 ? "bad" : s.quota.percent >= 70 ? "warn" : "accent"}
                />
                <div className="mt-1 flex items-center justify-between text-[10px]">
                  <span className="text-white/30">{s.quota.fileCount} file</span>
                  <button type="button" onClick={() => void s.cleanupStorage()} disabled={s.cleaning} className="min-h-[30px] font-semibold text-[var(--accent-2)] disabled:opacity-50">
                    {s.cleaning ? "Membersihkan…" : "Bersihkan file tak terpakai"}
                  </button>
                </div>
              </CardBody>
            </Card>
          )}

          {step === 2 && !imagesReady ? (
            <Card>
              <CardHeader title="Belum ada gambar" desc="Kembali ke langkah Gambar untuk memilih file." />
              <CardBody>
                <Button variant="ghost" onClick={() => setStep(1)}><FiImage size={12} /> Pilih gambar</Button>
              </CardBody>
            </Card>
          ) : (
            <ChapterForm s={s} />
          )}

          <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-10 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-0)]/95 p-2 backdrop-blur lg:bottom-0">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate px-1 text-[10.5px] text-white/40">
                {s.chapterImages.length ? `${s.chapterImages.length} gambar siap` : "Belum ada gambar"}
              </span>
              <div className="flex gap-2">
                {step > 0 && <Button size="sm" variant="ghost" onClick={() => setStep(step - 1)}>Kembali</Button>}
                {step < 2 && <Button size="sm" onClick={() => setStep(step + 1)}>Lanjut</Button>}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
