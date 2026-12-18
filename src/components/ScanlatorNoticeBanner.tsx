"use client";

import Link from "next/link";
import { FiArrowRight, FiAlertCircle, FiUploadCloud } from "react-icons/fi";
import { FaDiscord } from "react-icons/fa";

/**
 * Pemberitahuan untuk translator & tim scanlator — ajakan mengunggah karya
 * ke Ryukomik Studio, plus bantuan kalau akun bermasalah.
 *
 * Ditampilkan di akhir chapter (pengganti banner rekrutmen berbasis gambar).
 */

const DISCORD_HELP = "https://discord.gg/Sf8pPRq4aj";

export default function ScanlatorNoticeBanner({ className = "" }: { className?: string }) {
  return (
    <section
      data-no-tap
      className={`mx-auto my-5 w-full max-w-[760px] px-3 sm:px-4 ${className}`}
      aria-label="Pemberitahuan untuk tim scanlator"
    >
      <div className="rk-card rounded-xl p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[color:color-mix(in_srgb,var(--accent)_18%,transparent)] text-[var(--accent-2)]">
            <FiUploadCloud size={18} />
          </span>
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--accent-2)]">
              Pemberitahuan
            </span>
            <h2 className="mt-0.5 text-[16px] font-black leading-tight text-white sm:text-[17px]">
              Untuk Tim Scanlator
            </h2>
          </div>
        </div>

        <p className="mt-3 text-[13px] leading-relaxed text-white/65 sm:text-[14px]">
          Punya hasil terjemahan sendiri? Unggah ke{" "}
          <b className="font-extrabold text-white">Ryukomik Studio</b> — gratis, nama tim tampil di
          setiap chapter, dan karya tetap milikmu.
        </p>

        <p className="mt-3 flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2.5 text-[12px] leading-relaxed text-rose-200/90">
          <FiAlertCircle size={14} className="mt-0.5 shrink-0 text-rose-300" />
          <span>
            <b className="font-extrabold text-rose-200">Akun error saat upload?</b> Coba masuk ulang sekali.
            Kalau masih bermasalah, lapor ke kami — kami bantu sampai bisa upload.
          </span>
        </p>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link
            href="/scanlator/daftar"
            className="rk-btn-primary flex h-11 items-center justify-center gap-2 rounded-lg px-4 text-[13.5px] font-bold transition hover:opacity-90 sm:flex-1"
          >
            Upload Karya <FiArrowRight size={16} />
          </Link>
          <a
            href={DISCORD_HELP}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center gap-2 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-4 text-[13px] font-bold text-white/85 transition hover:border-[var(--line-strong)] hover:text-white active:scale-[0.98] sm:flex-1"
          >
            <FaDiscord size={17} className="text-[#8b96f5]" /> Lapor via Discord
          </a>
        </div>
      </div>
    </section>
  );
}
