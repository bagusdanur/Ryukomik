import type { Metadata } from "next";
import SearchClient from "./SearchClient";
import { normalizeDracinSource } from "@/lib/dracinApi";

export const metadata: Metadata = {
  title: "Cari Drama AI Sub Indo - Ryukomik",
  description: "Cari judul Drama AI pendek Sub Indo gratis di Ryukomik.",
  alternates: { canonical: "/dracin/search" },
};

export default async function DramaAiSearchPage({
  searchParams,
}: {
  searchParams?: Promise<{ source?: string | string[] }>;
}) {
  const sp = searchParams ? await searchParams : {};
  const source = normalizeDracinSource(sp?.source);
  return <SearchClient initialSource={source} />;
}
