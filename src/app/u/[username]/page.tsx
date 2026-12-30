import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import PublicProfileView from "@/components/social/PublicProfileView";
import { getPublicProfileByUsernameCached } from "@/lib/profileServerCache";
import { evaluateBan } from "@/lib/banPolicy";
import { SITE_URL } from "@/lib/canonicalUrl";

type RouteProps = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
  const { username: rawUsername } = await params;
  const username = decodeURIComponent(rawUsername || "").trim();
  const profile = username ? await getPublicProfileByUsernameCached(username) : null;
  const displayName = profile?.username || username || "Profil";
  const ban = evaluateBan(profile);

  if (ban.banned) {
    const description = `Akun @${displayName} sedang ditangguhkan karena melanggar Aturan Komunitas Ryukomik.`;
    return {
      title: `${displayName} (Akun Ditangguhkan) - Ryukomik`,
      description,
      robots: { index: false, follow: false },
      alternates: { canonical: `${SITE_URL}/u/${encodeURIComponent(displayName)}` },
      openGraph: {
        title: `${displayName} (Akun Ditangguhkan) - Ryukomik`,
        description,
        type: "profile",
      },
    };
  }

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

  const profile = await getPublicProfileByUsernameCached(username).catch(() => null);
  const ban = evaluateBan(profile);
  const displayName = profile?.username || username;
  const initialSuspended = ban.banned
    ? {
        username: displayName,
        permanent: ban.permanent,
        bannedUntil: ban.expiresAt,
      }
    : null;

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
          <div className="min-w-0">
            <h1 className="truncate text-sm font-black leading-tight tracking-tight">{displayName}</h1>
            {ban.banned && (
              <p className="text-[10.5px] font-medium leading-none text-white/45">Akun ditangguhkan</p>
            )}
          </div>
        </div>

        <PublicProfileView username={displayName} initialSuspended={initialSuspended} />
      </div>
    </main>
  );
}
