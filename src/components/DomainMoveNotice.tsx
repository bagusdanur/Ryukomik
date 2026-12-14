import Link from "next/link";
import { FiArrowRight, FiGlobe } from "react-icons/fi";

/**
 * Pemberitahuan pindah domain ringkas di beranda — flat, 1 baris bersih.
 */
export default function DomainMoveNotice() {
  return (
    <div className="px-3 pt-3 sm:px-6">
      <Link
        href="/info/domain-baru"
        className="group flex items-center gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2 transition-colors hover:border-[var(--line-strong)]"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--accent-2)]">
          <FiGlobe size={14} />
        </span>

        <p className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[var(--foreground)]">
          Domain resmi kini di{" "}
          <span className="font-black text-[var(--accent-2)]">ryukomik.com</span>
          <span className="hidden text-[var(--muted-soft)] sm:inline">
            {" "}
            — perbarui bookmark agar tidak tertinggal update
          </span>
        </p>

        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-[var(--muted)] transition-colors group-hover:text-[var(--foreground)]">
          Info <FiArrowRight size={12} />
        </span>
      </Link>
    </div>
  );
}
