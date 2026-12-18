"use client";

import { FaDiscord, FaWhatsapp } from "react-icons/fa";
import { FiUsers } from "react-icons/fi";

/**
 * Banner komunitas — grup WhatsApp + Discord Ryukomik.
 * Link memakai yang sudah dipakai di seluruh situs, tidak ada yang baru.
 */

const WHATSAPP = "https://chat.whatsapp.com/IQQAvuOrAwl71DTHK1xJLm?s=cl&p=a&iam=2";
const DISCORD = "https://discord.gg/Sf8pPRq4aj";

export default function CommunityBanner({ className = "" }: { className?: string }) {
  return (
    <section
      data-no-tap
      className={`mx-auto mb-8 w-full max-w-[760px] px-3 sm:px-4 ${className}`}
      aria-label="Komunitas Ryukomik"
    >
      <div className="rk-card rounded-xl p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[color:color-mix(in_srgb,var(--accent-2)_18%,transparent)] text-[var(--accent-2)]">
            <FiUsers size={18} />
          </span>
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--accent-2)]">
              Komunitas
            </span>
            <h2 className="mt-0.5 text-[16px] font-black leading-tight text-white sm:text-[17px]">
              Gabung ke komunitas Ryukomik
            </h2>
            <p className="mt-1 text-[12px] leading-relaxed text-white/65">
              Diskusi chapter baru, info rilis, dan bantuan akun — langsung dari pembaca lain.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <a
            href={WHATSAPP}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-[13.5px] font-bold text-white transition hover:bg-emerald-500 active:scale-[0.98] sm:flex-1"
          >
            <FaWhatsapp size={17} /> Gabung WhatsApp
          </a>
          <a
            href={DISCORD}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center gap-2 rounded-lg bg-[#5865F2] px-4 text-[13.5px] font-bold text-white transition hover:brightness-110 active:scale-[0.98] sm:flex-1"
          >
            <FaDiscord size={17} /> Gabung Discord
          </a>
        </div>
      </div>
    </section>
  );
}
