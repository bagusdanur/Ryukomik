import type { Metadata } from "next";
import EpisodeClient from "./EpisodeClient";

export const revalidate = 600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; ep: string }>;
}): Promise<Metadata> {
  const { id, ep } = await params;
  const cleanId = String(id || "").replace(/\D/g, "");
  const epNum = Math.max(1, parseInt(ep, 10) || 1);
  try {
    const res = await fetch(`https://apiv2.ryukomik.com/dracin/detail/${cleanId}`, {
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
}: {
  params: Promise<{ id: string; ep: string }>;
}) {
  const { id, ep } = await params;
  const epNum = Math.max(1, parseInt(ep, 10) || 1);
  return <EpisodeClient id={id} epNum={epNum} />;
}
