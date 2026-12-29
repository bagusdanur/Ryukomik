import type { Metadata } from "next";
import SearchClient from "./SearchClient";

export const metadata: Metadata = {
  title: "Cari Dracin Sub Indo - Ryukomik",
  description: "Cari judul drama pendek China (Dracin) Sub Indo gratis di Ryukomik.",
  alternates: { canonical: "/dracin/search" },
};

export default function DracinSearchPage() {
  return <SearchClient />;
}
