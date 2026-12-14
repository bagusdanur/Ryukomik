"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import ShardsPanel from "@/components/rewards/ShardsPanel";

export default function RewardsClient() {
  const searchParams = useSearchParams();
  const raw = searchParams.get("tab");
  const initialMode = raw === "shop" || raw === "toko" || raw === "inventory" ? "toko" : "misi";

  return (
    <main className="min-h-screen bg-[var(--surface-0)] px-4 pb-24 pt-16 text-[var(--foreground)] sm:pt-20">
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Link
              href="/komunitas?tab=shards"
              className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--muted-soft)] transition-colors hover:text-[var(--foreground)]"
            >
              <FiArrowLeft size={13} /> Komunitas
            </Link>
            <h1 className="mt-1 text-[18px] font-black text-[var(--foreground)]">Shards &amp; Toko Kosmetik</h1>
          </div>
          <Link
            href="/border"
            className="rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2 text-[12px] font-bold text-[var(--foreground)] hover:border-[var(--line-strong)]"
          >
            Inventaris
          </Link>
        </div>

        <ShardsPanel initialMode={initialMode} />
      </div>
    </main>
  );
}
