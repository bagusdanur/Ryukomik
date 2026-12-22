import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { buildCanonicalUrl } from "@/lib/canonicalUrl";
import { adultContentHidden } from "@/lib/adultPrefServer";
import { ADULT_ENABLED } from "@/config/siteMode";
import { DEFAULT_SOURCE } from "@/config/sources";
import {
  fetchComicsByGenre,
  formatGenreTitle,
  getGenreSupportedSources,
  normalizeGenreSource,
} from "@/lib/genreBackend";
import GenreClient from "./GenreClient";

export const dynamic = "force-dynamic";

interface GenrePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; source?: string }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: GenrePageProps): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const title = formatGenreTitle(slug);

  return {
    title: {
      absolute: `Baca Komik Genre ${title} Bahasa Indonesia${page > 1 ? ` Halaman ${page}` : ""} | Ryukomik`,
    },
    description: `Daftar komik dengan genre ${title} bahasa Indonesia terlengkap dari berbagai source gratis di Ryukomik.`,
    alternates: {
      canonical: buildCanonicalUrl(`/genre/${slug}`, {
        page: page > 1 ? page : undefined,
      }),
    },
  };
}

export default async function Page({ params, searchParams }: GenrePageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const hideAdult = (await adultContentHidden()) || !ADULT_ENABLED;
  const source = normalizeGenreSource(sp.source, !hideAdult);
  const page = Math.max(1, Number(sp.page) || 1);

  if (sp.page === "1") {
    const qs = source !== DEFAULT_SOURCE ? `?source=${encodeURIComponent(source)}` : "";
    permanentRedirect(`/genre/${slug}${qs}`);
  }

  const sources = getGenreSupportedSources(hideAdult);
  const initialData = await fetchComicsByGenre({ source, slug, page, hideAdult });
  const title = initialData.genre.label || formatGenreTitle(slug);

  return (
    <GenreClient
      initialData={initialData}
      slug={slug}
      title={title}
      sources={sources}
    />
  );
}
