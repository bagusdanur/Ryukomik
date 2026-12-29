import type { Metadata } from "next";
import TerbaruClient from "./TerbaruClient";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Dracin Pendek Sub Indo Terbaru - Ryukomik",
  description:
    "Nonton drama pendek China (Dracin) AI Sub Indo gratis langsung di browser tanpa APK — genre CEO, fantasi, kerajaan, reinkarnasi, dan balas dendam di Ryukomik.",
  alternates: { canonical: "/dracin/terbaru" },
};

export default function DracinTerbaruPage() {
  return <TerbaruClient />;
}
