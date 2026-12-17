"use client";

import { usePremiumStatus } from "@/hooks/usePremiumStatus";
import { shouldShowSupportAd } from "@/lib/adGatingPolicy";
import { FiExternalLink, FiServer } from "react-icons/fi";

const SUPPORT_URL = "https://omg10.com/4/10352759";

export default function ReaderSupportAd() {
  const { loading, isPremium } = usePremiumStatus();
  if (!shouldShowSupportAd({ loading, isPremium })) return null;

  return (
    <div className="w-full pb-0 sm:mx-auto sm:max-w-[520px] sm:px-3 sm:pt-16 sm:pb-3">
      <a
        data-no-tap
        href={SUPPORT_URL}
        target="_blank"
        rel="noopener noreferrer sponsored"
        onClick={(event) => event.stopPropagation()}
        className="group flex min-h-[104px] w-full items-center gap-3.5 border-y border-[var(--line-soft)] border-l-[3px] border-l-[var(--accent)] bg-[var(--surface-1)] px-4 py-4 text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)] sm:rounded-xl sm:border sm:border-l-[3px] sm:border-l-[var(--accent)] sm:px-5"
      >
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--accent-2)]">
          <FiServer size={22} />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[var(--accent-2)]">
            Sponsor
          </p>
          <p className="mt-0.5 text-[18px] font-black leading-tight text-[var(--foreground)] sm:text-[20px]">
            Klik untuk support server
          </p>
          <p className="mt-1 text-[11.5px] leading-snug text-[var(--muted)]">
            Dukung Ryukomik tetap cepat dan gratis.
          </p>
        </div>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] transition-colors group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-white">
          <FiExternalLink size={17} />
        </div>
      </a>
    </div>
  );
}
