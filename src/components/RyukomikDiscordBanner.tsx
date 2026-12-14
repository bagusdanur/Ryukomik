"use client";

import Link from "next/link";
import { FaDiscord } from "react-icons/fa";
import { FiUploadCloud } from "react-icons/fi";
import MarathonBanner from "@/components/MarathonBanner";

/**
 * Baris dua kartu ringkas di beranda: Studio Scanlator + Marathon Reading.
 */

const DISCORD_HELP = "https://discord.gg/Sf8pPRq4aj";

export default function RyukomikScanlatorBanner({ className = "" }: { className?: string }) {
  return (
    <div className={`px-3 pb-1 pt-2.5 sm:px-6 ${className}`}>
      <div className="grid grid-cols-2 items-stretch gap-2.5">
        {/* Scanlator */}
        <div className="rk-card flex h-full flex-col justify-between gap-2.5 rounded-xl p-3 transition-colors hover:border-[var(--line-strong)]">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--accent-2)]">
                <FiUploadCloud size={12} />
              </span>
              <span className="text-[10px] font-black uppercase tracking-wider text-[var(--accent-2)]">
                Scanlator
              </span>
            </div>

            <p className="mt-2 text-[12.5px] font-extrabold leading-snug text-[var(--foreground)]">
              Unggah terjemahanmu
            </p>
            <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--muted-soft)]">
              Gratis · Nama tim tampil &amp; karya milikmu.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              href="/scanlator/daftar"
              className="rk-btn-primary flex-1 rounded-lg px-2.5 py-1.5 text-center text-[11px] font-bold"
            >
              Upload
            </Link>
            <a
              href={DISCORD_HELP}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Bantuan upload via Discord"
              className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
            >
              <FaDiscord size={12} />
            </a>
          </div>
        </div>

        {/* Marathon Reading */}
        <MarathonBanner />
      </div>
    </div>
  );
}
