import { permanentRedirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function FilesRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (Array.isArray(value)) {
      for (const item of value) qs.append(key, item);
    } else if (typeof value === "string") {
      qs.set(key, value);
    }
  }
  const suffix = qs.toString();
  permanentRedirect(suffix ? `/komunitas?${suffix}` : "/komunitas");
}
