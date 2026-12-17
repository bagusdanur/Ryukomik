import Banner from "@/components/Banner";

import UpdateList from "@/components/UpdateList";
import PopularSection from "@/components/PopularSection";
import { getTerbaru, getHomeKomiku } from "@/lib/komiku";
import { getBannerKomiku } from "@/lib/banner";
import { Suspense } from "react";
import RecruitBanner from "@/components/RecruitBanner";
import ContinueReading from "@/components/ContinueReading";
import RyukomikDiscordBanner from "@/components/RyukomikDiscordBanner";
import LatestComments from "@/components/LatestComments";
import TitleRushNotice from "@/components/TitleRushNotice";
import LoginNotice from "@/components/LoginNotice";
import { getTitleRushEventStatus } from "@/lib/titleRushEvent";
import ProjectUpdateList from "@/components/ProjectUpdateList";
import ScanlatorHomeSection from "@/components/scanlator/ScanlatorHomeSection";
import { getProjectUpdates } from "@/lib/projectUpdates";
import FirstRunOnboarding from "@/components/onboarding/FirstRunOnboarding";
import DomainMoveNotice from "@/components/DomainMoveNotice";
import ShardsHomeBanner from "@/components/rewards/ShardsHomeBanner";

// Update Komiku harus tetap segar; backend memakai stale-while-refresh agar
// revalidasi singkat tidak membuat homepage kosong saat sumber sedang lambat.
export const revalidate = 60;

export default async function Home() {
  const [list, projectUpdates, popular, banner, titleRushStatus] = await Promise.all([
    getTerbaru(),
    getProjectUpdates(),
    getHomeKomiku(),
    getBannerKomiku(),
    getTitleRushEventStatus(),
  ]);


  return (
    <main className="rk-page rk-app-surface text-white">
      <FirstRunOnboarding />
      <LoginNotice />
      <div className="rk-shell min-h-screen pb-24 text-white md:px-6">
        <h1 className="sr-only">Ryukomik - Baca Manga, Manhwa, dan Manhua Bahasa Indonesia Terbaru</h1>
        <Suspense fallback={<div className="mt-14 h-[272px] w-full bg-[var(--surface-1)] sm:h-[304px] md:mt-20 md:h-[336px] md:rounded-2xl" />}>
          <Banner data={banner} />
        </Suspense>
        <ContinueReading />
        <DomainMoveNotice />
        <ShardsHomeBanner />
        <RyukomikDiscordBanner />
        <RecruitBanner />
        {titleRushStatus.enabled && <TitleRushNotice className="pb-3" />}
        <UpdateList list={list} source="kiryuu" />
        <ProjectUpdateList list={projectUpdates} />
        <ScanlatorHomeSection />
        <PopularSection data={popular} />
        <LatestComments />
      </div>
    </main>
  );
}
