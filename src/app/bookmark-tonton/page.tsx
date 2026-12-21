import type { Metadata } from "next";
import WatchBookmarkClient from "./WatchBookmarkClient";

export const metadata: Metadata = {
  title: "Bookmark Tonton - Ryukomik",
  description:
    "Daftar anime dan donghua tersimpan kamu di Ryukomik lengkap dengan status ditonton, rencana, dan selesai.",
  robots: { index: false, follow: true },
};

export default function WatchBookmarkPage() {
  return <WatchBookmarkClient />;
}
