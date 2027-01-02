import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/canonicalUrl";
import { ADULT_ENABLED } from "@/config/siteMode";

export const revalidate = 3600;

type ProjectListRow = {
  slug?: string;
  updated_at?: string;
  latest_chapter_uploaded_at?: string;
  is_adult?: boolean;
};

async function fetchProjectEntries(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.PROJECT_API_URL?.replace(/\/+$/, "");
  if (!base) return [];

  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();

  for (let page = 1; page <= 10; page += 1) {
    try {
      const res = await fetch(`${base}/projects?page=${page}&limit=100`, {
        next: { revalidate: 3600, tags: ["source-project-pustaka"] },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) break;
      const json = (await res.json()) as { data?: ProjectListRow[] };
      const rows = Array.isArray(json.data) ? json.data : [];
      if (!rows.length) break;

      for (const row of rows) {
        if (!row.slug || seen.has(row.slug)) continue;
        if (!ADULT_ENABLED && row.is_adult === true) continue;
        seen.add(row.slug);
        const ts = row.latest_chapter_uploaded_at || row.updated_at;
        entries.push({
          url: `${SITE_URL}/komik/project/${encodeURIComponent(row.slug)}`,
          lastModified: ts ? new Date(ts) : new Date(),
          changeFrequency: "daily",
          priority: 0.8,
        });
      }
      if (rows.length < 100) break;
    } catch {
      break;
    }
  }

  return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "hourly", priority: 1.0 },
    { url: `${SITE_URL}/terbaru`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/list-komik`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/genre`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/tonton`, lastModified: now, changeFrequency: "hourly", priority: 0.85 },
    { url: `${SITE_URL}/anime/terbaru`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${SITE_URL}/anime/ongoing`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/anime/jadwal`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/donghua/terbaru`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${SITE_URL}/novel`, lastModified: now, changeFrequency: "daily", priority: 0.75 },
    { url: `${SITE_URL}/install`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/leaderboard`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE_URL}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE_URL}/help`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE_URL}/privacy-policy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms-of-service`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/dmca`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  const projects = await fetchProjectEntries();
  return [...staticRoutes, ...projects];
}
