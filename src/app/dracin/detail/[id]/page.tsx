import type { Metadata } from "next";
import DetailClient from "./DetailClient";

export const revalidate = 600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const cleanId = String(id || "").replace(/\D/g, "");
  try {
    const res = await fetch(`https://apiv2.ryukomik.com/dracin/detail/${cleanId}`, {
      next: { revalidate: 600 },
    });
    if (res.ok) {
      const json = (await res.json()) as {
        data?: { title?: string; synopsis?: string; thumbnail?: string };
      };
      if (json.data?.title) {
        return {
          title: `${json.data.title} - Nonton Dracin Sub Indo`,
          description: (json.data.synopsis || `Nonton ${json.data.title} gratis di Ryukomik.`).slice(
            0,
            160,
          ),
          openGraph: {
            title: `${json.data.title} - Dracin Ryukomik`,
            description: (json.data.synopsis || "").slice(0, 160),
            images: json.data.thumbnail ? [{ url: json.data.thumbnail }] : undefined,
          },
        };
      }
    }
  } catch {
    /* fallback */
  }
  return {
    title: "Detail Dracin - Ryukomik",
    description: "Nonton drama pendek China (Dracin) Sub Indo gratis di Ryukomik.",
  };
}

export default async function DracinDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <DetailClient id={id} />;
}
