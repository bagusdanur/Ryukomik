import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import PublicProfileView from "@/components/social/PublicProfileView";
import { getPublicProfileByUsernameCached } from "@/lib/profileServerCache";

type RouteProps = {
  params: Promise<{ username: string }>;
};

const SITE_URL = "https://www.ryukomik.com";

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { username: rawUsername } = await params;
  const username = decodeURIComponent(rawUsername || "").trim();
  const profile = username ? await getPublicProfileByUsernameCached(username) : null;
  const displayName = profile?.username || username || "Profil";
  const description = `Lihat postingan, koleksi, dan aktivitas sosial ${displayName} di Ryukomik.`;

  return {
    title: `${displayName} - Ryukomik Community`,
    description,
    alternates: { canonical: `${SITE_URL}/u/${encodeURIComponent(displayName)}` },
    openGraph: {
      title: `${displayName} - Ryukomik Community`,
      description,
      type: "profile",
      images: profile?.avatar_url ? [profile.avatar_url] : undefined,
    },
  };
}

export default async function PublicSocialProfilePage({ params }: RouteProps) {
  const { username: rawUsername } = await params;
  const username = decodeURIComponent(rawUsername || "").trim();
  if (!username) notFound();

  return (
    <main className="rk-page min-h-dvh px-0 pb-24 pt-14 text-white sm:px-4 sm:pt-20">
      <div className="mx-auto max-w-2xl">
        <div className="sticky top-14 z-30 flex h-11 items-center gap-2.5 border-x border-b border-white/[0.08] bg-[color:color-mix(in_srgb,var(--surface-0)_92%,transparent)] px-3 backdrop-blur-md sm:top-16 sm:rounded-t-xl sm:border-t">
          <Link
            href="/komunitas?tab=timeline"
            aria-label="Kembali ke komunitas"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white/75 transition hover:bg-white/[0.07] hover:text-white"
          >
            <FiArrowLeft size={16} />
          </Link>
          <h1 className="min-w-0 truncate text-sm font-black tracking-tight">{username}</h1>
        </div>

        <PublicProfileView username={username} />
      </div>
    </main>
  );
}
