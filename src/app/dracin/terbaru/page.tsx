import type { Metadata } from "next";
import TerbaruClient from "./TerbaruClient";
import { normalizeDracinSource } from "@/lib/dracinApi";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Dracin Pendek Sub Indo Terbaru - Ryukomik",
  description:
    "Nonton drama pendek China (Dracin) AI Sub Indo gratis langsung di browser tanpa APK — genre CEO, fantasi, kerajaan, reinkarnasi, dan balas dendam di Ryukomik.",
  alternates: { canonical: "/dracin/terbaru" },
};

export default async function DracinTerbaruPage({
  searchParams,
}: {
  searchParams: Promise<{ source?: string | string[] }>;
}) {
  const sp = await searchParams;
  const source = normalizeDracinSource(sp?.source);
  return <TerbaruClient source={source} />;
}
