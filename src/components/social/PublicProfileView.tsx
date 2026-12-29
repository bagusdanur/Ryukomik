"use client";

import { useCallback, useEffect, useState } from "react";
import XPublicProfileHeader from "@/components/social/XPublicProfileHeader";
import PublicProfilePosts from "@/components/social/PublicProfilePosts";
import PublicProfileSections from "@/components/social/PublicProfileSections";
import SuspendedProfileCard, {
  type SuspendedProfileInfo,
} from "@/components/social/SuspendedProfileCard";
import { getSession } from "@/lib/auth/getSession";

export type ProfileTab = "posts" | "collections" | "activity";

/**
 * Kontainer halaman profil publik: memegang state tab aktif.
 * Jika akun ditangguhkan (ban aktif), seluruh tab disembunyikan dan
 * tampilan berganti ke kartu penangguhan bergaya X/Twitter.
 */
export default function PublicProfileView({
  username,
  initialSuspended = null,
}: {
  username: string;
  initialSuspended?: SuspendedProfileInfo | null;
}) {
  const [tab, setTab] = useState<ProfileTab>("posts");
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [suspended, setSuspended] = useState<SuspendedProfileInfo | null>(initialSuspended);

  const handleRestored = useCallback(() => {
    setSuspended(null);
  }, []);

  useEffect(() => {
    setSuspended(initialSuspended);
  }, [initialSuspended, username]);

  useEffect(() => {
    let active = true;
    getSession().then(({ data }) => {
      if (active) setViewerId(data.session?.user.id ?? null);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  if (suspended) {
    return <SuspendedProfileCard initial={suspended} onRestored={handleRestored} />;
  }

  return (
    <>
      <XPublicProfileHeader
        username={username}
        activeTab={tab}
        onTabChange={setTab}
        onSuspended={setSuspended}
      />
      {tab === "posts" && <PublicProfilePosts username={username} />}
      {tab === "collections" && <PublicProfileSections username={username} section="collections" />}
      {tab === "activity" && <PublicProfileSections username={username} section="activity" viewerId={viewerId} />}
    </>
  );
}
