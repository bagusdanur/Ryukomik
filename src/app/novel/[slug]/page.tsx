import type { Metadata } from "next";
import NovelDetailClient from "./NovelDetailClient";

export const dynamic = "force-dynamic";

type RouteProps = {
  params: Promise<{ slug: string }>;
};

type NovelDetail = {
  title?: string;
  image?: string;
  alternative?: string;
  author?: string[];
  artist?: string[];
  status?: string;
  type?: string;
  synopsis?: string;
  genres?: string[];
  chapters?: Array<{ title?: string; url?: string; slug?: string; date?: string }>;
  source?: string;
};

type NovelApiResponse<T> = {
  success?: boolean;
  data?: T;
};

async function fetchNovelDetail(slug: string): Promise<NovelDetail | null> {
  try {
    const res = await fetch(
      `https://api.ryukomik.com/meionovels/detail/${encodeURIComponent(slug)}`,
      { next: { revalidate: 300 }, headers: { Accept: "application/json" } },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as NovelApiResponse<NovelDetail>;
    if (json.success && json.data?.title) return json.data;
    return null;
  } catch (e) {
    console.error("Novel detail error:", e);
    return null;
  }
}

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug || "").trim();
  const data = slug ? await fetchNovelDetail(slug) : null;
  return {
    title: `${data?.title || slug.replace(/-/g, " ") || "Novel"} | Ryukomik`,
    description: data?.synopsis?.slice(0, 160) || undefined,
  };
}

export default async function NovelDetailPage({ params }: RouteProps) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug || "").trim();
  const data = slug ? await fetchNovelDetail(slug) : null;

  return <NovelDetailClient data={data} slug={slug} />;
}
