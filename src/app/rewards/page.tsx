import { Suspense } from "react";
import type { Metadata } from "next";
import RewardsClient from "./RewardsClient";

export const metadata: Metadata = {
  title: "Hadiah & Toko Shards — Ryukomik",
  description: "Check-in harian, selesaikan quest, kumpulkan Shards, dan tukarkan dengan kosmetik profil di Ryukomik.",
  robots: { index: false, follow: false },
};

export default function RewardsPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[var(--surface-0)] px-4 pb-24 pt-20 text-[var(--foreground)]">
          <p className="py-20 text-center text-[13px] text-[var(--muted-soft)]">Memuat halaman hadiah…</p>
        </main>
      }
    >
      <RewardsClient />
    </Suspense>
  );
}
