import type { Metadata } from "next";
import { adultContentHidden } from "@/lib/adultPrefServer";
import { ADULT_ENABLED } from "@/config/siteMode";
import {
  getGenresForSource,
  getGenreSupportedSources,
  normalizeGenreSource,
} from "@/lib/genreBackend";
import GenreIndexClient from "./GenreIndexClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Daftar Genre Komik Semua Source - Ryukomik",
  description:
    "Jelajahi daftar genre komik manga, manhwa, dan manhua bahasa Indonesia dari semua source Ryukomik.",
  alternates: { canonical: "https://ryukomik.com/genre" },
};

type GenrePageProps = {
  searchParams: Promise<{ source?: string }>;
};

export default async function GenrePage({ searchParams }: GenrePageProps) {
  const sp = await searchParams;
  const hideAdult = (await adultContentHidden()) || !ADULT_ENABLED;
  const initialSource = normalizeGenreSource(sp.source, !hideAdult);
  const sources = getGenreSupportedSources(hideAdult);
  const initialGenres = await getGenresForSource(initialSource);

  return (
    <GenreIndexClient
      initialSource={initialSource}
      initialGenres={initialGenres}
      sources={sources}
    />
  );
}
