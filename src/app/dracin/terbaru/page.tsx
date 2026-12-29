import type { Metadata } from "next";
import TerbaruClient from "./TerbaruClient";
import { normalizeDracinSource } from "@/lib/dracinApi";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Drama AI Sub Indo Terbaru - Ryukomik",
  description:
    "Nonton Drama AI pendek Sub Indo gratis langsung di browser tanpa APK — berbagai source pilihan (CEO, fantasi, kerajaan, reinkarnasi, balas dendam) di Ryukomik.",
  alternates: { canonical: "/dracin/terbaru" },
};

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return String(value[0] || "");
  return String(value || "");
}

export default async function DramaAiTerbaruPage({
  searchParams,
}: {
  searchParams: Promise<{
    source?: string | string[];
    page?: string | string[];
    genre?: string | string[];
    q?: string | string[];
    subOnly?: string | string[];
  }>;
}) {
  const sp = await searchParams;
  const source = normalizeDracinSource(sp?.source);
  const page = Math.max(1, parseInt(firstParam(sp?.page), 10) || 1);
  const genre = firstParam(sp?.genre).trim();
  const q = firstParam(sp?.q).trim();
  const subOnly = firstParam(sp?.subOnly) === "1";

  return (
    <TerbaruClient
      initialSource={source}
      initialPage={page}
      initialGenre={genre}
      initialQuery={q}
      initialSubOnly={subOnly}
    />
  );
}
