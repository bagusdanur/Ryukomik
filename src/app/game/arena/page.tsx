import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ADULT_ENABLED } from "@/config/siteMode";
import ArenaClient from "./ArenaClient";

export const metadata: Metadata = {
  title: "Ryukomik Arena - Game Fighting 2D",
  description:
    "Mainkan Ryukomik Arena langsung di browser HP & desktop. Pilih Yuki, Caramel, atau Han dalam mode Arcade 1v1, Ladder 3 Stage, dan Training.",
};

export default function ArenaGamePage() {
  if (ADULT_ENABLED) {
    notFound();
  }
  return <ArenaClient />;
}
