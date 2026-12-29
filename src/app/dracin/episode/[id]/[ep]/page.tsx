import type { Metadata } from "next";
import EpisodeClient from "./EpisodeClient";
import { dracinApiBase, normalizeDracinSource } from "@/lib/dracinApi";

export const revalidate = 600;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; ep: string }>;
  searchParams?: Promise<{ source?: string | string[] }>;
}): Promise<Metadata> {
  const { id, ep } = await params;
  const sp = searchParams ? await searchParams : {};
  const source = normalizeDracinSource(sp?.source);
  const cleanId = String(id || "").replace(/\D/g, "");
  const epNum = Math.max(1, parseInt(ep, 10) || 1);
  try {
    const res = await fetch(`${dracinApiBase(source)}/detail/${cleanId}`, {
      next: { revalidate: 600 },
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: { title?: string; thumbnail?: string } };
      if (json.data?.title) {
        return {
          title: `${json.data.title} Episode ${epNum} - Dracin Sub Indo`,
          description: `Nonton ${json.data.title} Episode ${epNum} gratis langsung di browser di Ryukomik.`,
          openGraph: {
            title: `${json.data.title} Episode ${epNum}`,
            images: json.data.thumbnail ? [{ url: json.data.thumbnail }] : undefined,
          },
        };
      }
    }
  } catch {
    /* fallback */
  }
  return {
    title: `Episode ${epNum} - Dracin Ryukomik`,
    description: "Nonton drama pendek China (Dracin) Sub Indo gratis di Ryukomik.",
  };
}

export default async function DracinEpisodePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; ep: string }>;
  searchParams?: Promise<{ source?: string | string[] }>;
}) {
  const { id, ep } = await params;
  const sp = searchParams ? await searchParams : {};
  const source = normalizeDracinSource(sp?.source);
  const epNum = Math.max(1, parseInt(ep, 10) || 1);
  return <EpisodeClient id={id} epNum={epNum} source={source} />;
}
