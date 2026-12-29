import type { Metadata } from "next";
import GachaClient from "@/components/rewards/GachaClient";

export const metadata: Metadata = {
  title: "Gacha Kosmetik Shards - Ryukomik",
  description:
    "Putar Gacha Kosmetik pakai Shards di Ryukomik! Menangkan Frame Avatar, Banner, Gelar, Gelembung, dan Warna Nama langka dengan sistem Pity 10x.",
};

export default function GachaPage() {
  return <GachaClient />;
}
