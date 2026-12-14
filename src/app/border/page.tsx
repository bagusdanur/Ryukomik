import type { Metadata } from "next";
import Link from "next/link";
import { FiArrowLeft, FiShoppingBag } from "react-icons/fi";
import BorderGallery from "@/components/border/BorderGallery";

export const metadata: Metadata = {
  title: "Inventaris Kosmetik - Ryukomik",
  description:
    "Semua kosmetik yang kamu miliki di Ryukomik: frame avatar, warna nama, gelembung komentar, banner profil, gelar, serta frame VIP dan Marathon.",
  alternates: { canonical: "https://ryukomik.com/border" },
  openGraph: {
    title: "Inventaris Kosmetik - Ryukomik",
    description: "Pasang atau lepas semua kosmetik profilmu langsung dari Inventaris Ryukomik.",
    type: "website",
  },
};

export default function BorderGalleryPage() {
  return (
    <main className="min-h-dvh bg-[var(--background)] pb-24 text-[var(--foreground)]">
      <div className="mx-auto max-w-3xl px-4 pt-20">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/komunitas?tab=shards"
              aria-label="Kembali ke Komunitas"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
            >
              <FiArrowLeft size={16} />
            </Link>
            <div>
              <h1 className="text-[19px] font-black tracking-tight text-[var(--foreground)]">Inventaris</h1>
              <p className="text-[11.5px] text-[var(--muted-soft)]">
                Semua kosmetik milikmu — pasang langsung tanpa pindah halaman.
              </p>
            </div>
          </div>

          <Link
            href="/komunitas?tab=shards&view=toko"
            className="rk-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] px-3.5 text-[12px] font-bold"
          >
            <FiShoppingBag size={13} />
            <span>Toko Shards</span>
          </Link>
        </div>

        <BorderGallery />
      </div>
    </main>
  );
}
