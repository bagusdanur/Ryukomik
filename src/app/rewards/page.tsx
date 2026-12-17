import { permanentRedirect } from "next/navigation";

type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Halaman /rewards disatukan ke /komunitas?tab=shards agar tidak ada 2 URL ganda.
 * Query ?tab=shop / ?view=toko dan ?cat=... tetap diteruskan.
 */
export default async function RewardsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  params.set("tab", "shards");

  const rawTab = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const rawView = Array.isArray(sp.view) ? sp.view[0] : sp.view;
  if (rawView === "toko" || rawTab === "shop" || rawTab === "toko") {
    params.set("view", "toko");
  }
  const rawCat = Array.isArray(sp.cat) ? sp.cat[0] : sp.cat;
  if (rawCat) params.set("cat", rawCat);

  permanentRedirect(`/komunitas?${params.toString()}`);
}
