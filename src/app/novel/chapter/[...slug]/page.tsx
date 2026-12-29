import type { Metadata } from "next";
import NovelReaderClient from "./NovelReaderClient";

export const dynamic = "force-dynamic";

type RouteProps = {
  params: Promise<{ slug: string[] }>;
};

type NovelChapterResponse = {
  success?: boolean;
  title?: string;
  contentHtml?: string;
  series?: string;
  source?: string;
  prev?: string | null;
  next?: string | null;
  [key: string]: unknown;
};

function normalizeSlugParts(rawSlug: string | string[]): string {
  const parts = (Array.isArray(rawSlug) ? rawSlug : [rawSlug])
    .map((part) => decodeURIComponent(part || "").trim())
    .filter((part) => part && part !== "undefined" && part !== "null");
  return parts.join("/");
}

async function fetchNovelChapter(slugStr: string): Promise<NovelChapterResponse | null> {
  if (!slugStr) return null;
  try {
    const encodedPath = slugStr
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    const res = await fetch(
      `https://api.ryukomik.com/meionovels/chapter/${encodedPath}`,
      { next: { revalidate: 300 }, headers: { Accept: "application/json" } },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as NovelChapterResponse;
    if (json.success && typeof json.contentHtml === "string" && json.contentHtml.trim().length > 0) {
      return json;
    }
    return null;
  } catch (e) {
    console.error("Novel chapter error:", e);
    return null;
  }
}

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const slugStr = normalizeSlugParts(slug);
  const data = await fetchNovelChapter(slugStr);
  return {
    title: `${data?.title || slugStr.replace(/[-/]/g, " ") || "Chapter Novel"} | Ryukomik`,
  };
}

export default async function NovelReaderPage({ params }: RouteProps) {
  const { slug } = await params;
  const slugStr = normalizeSlugParts(slug);
  const data = await fetchNovelChapter(slugStr);

  return <NovelReaderClient data={data} slugStr={slugStr} />;
}
