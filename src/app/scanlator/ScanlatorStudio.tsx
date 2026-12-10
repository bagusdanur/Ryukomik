"use client";

// Shell tipis: state di useStudio, tiap layar di ./studio/tabs.
// Menambah layar baru = tambah file tab + satu baris di sini.

import { useEffect } from "react";
import RawPanel from "./RawPanel";
import { useStudio } from "./studio/useStudio";
import { StudioGuards, StudioShell } from "./studio/StudioShell";
import { ChapterModals } from "./studio/modals/ChapterModals";
import { RingkasanTab } from "./studio/tabs/RingkasanTab";
import { ProjectsTab } from "./studio/tabs/ProjectsTab";
import { UploadTab } from "./studio/tabs/UploadTab";
import { ProfileTab } from "./studio/tabs/ProfileTab";
import { EarningsTab } from "./studio/tabs/EarningsTab";

export default function ScanlatorStudio() {
  const s = useStudio();

  // Pindah tab = kembali ke atas; kalau tidak, halaman baru terbuka di tengah.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [s.tab]);

  if (s.loading || s.needLogin || s.notScanlator || !s.profile) {
    return (
      <div className="min-h-screen bg-[var(--surface-0)] pt-16">
        <StudioGuards s={s} />
      </div>
    );
  }

  return (
    <StudioShell s={s}>
      {s.tab === "ringkasan" && <RingkasanTab s={s} />}
      {s.tab === "karya" && <ProjectsTab s={s} />}
      {s.tab === "upload" && <UploadTab s={s} />}
      {s.tab === "pendapatan" && <EarningsTab s={s} />}
      {s.tab === "profil" && <ProfileTab s={s} />}
      {s.tab === "raw" && s.profile.raw_access && <RawPanel getToken={s.token} />}

      <ChapterModals s={s} />
    </StudioShell>
  );
}
