"use client";

// Shell tipis: seluruh state ada di useStudio, tiap tab di file terpisah.
// Menambah fitur baru = tambah file di ./studio/tabs, bukan menumbuhkan file ini.

import RawPanel from "./RawPanel";
import { useStudio } from "./studio/useStudio";
import { StudioGuards, StudioHeader, StudioShell } from "./studio/StudioShell";
import { ChapterModals } from "./studio/modals/ChapterModals";
import { RingkasanTab } from "./studio/tabs/RingkasanTab";
import { ProjectsTab } from "./studio/tabs/ProjectsTab";
import { UploadTab } from "./studio/tabs/UploadTab";
import { ProfileTab } from "./studio/tabs/ProfileTab";

export default function ScanlatorStudio() {
  const s = useStudio();

  if (s.loading || s.needLogin || s.notScanlator || !s.profile) {
    return (
      <StudioShell>
        <StudioGuards s={s} />
      </StudioShell>
    );
  }

  return (
    <StudioShell>
      <StudioHeader s={s} />

      <div className="pt-4">
        {s.tab === "ringkasan" && <RingkasanTab s={s} />}
        {s.tab === "karya" && <ProjectsTab s={s} />}
        {s.tab === "upload" && <UploadTab s={s} />}
        {s.tab === "profil" && <ProfileTab s={s} />}
        {s.tab === "raw" && s.profile.raw_access && (
          <div className="mt-4">
            <RawPanel getToken={s.token} />
          </div>
        )}
      </div>

      <ChapterModals s={s} />
    </StudioShell>
  );
}
