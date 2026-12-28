import Banner from "@/components/Banner";

import UpdateList from "@/components/UpdateList";
import PopularSection from "@/components/PopularSection";
import { getTerbaru, getHomeKomiku } from "@/lib/komiku";
import { getBannerKomiku } from "@/lib/banner";
import { Suspense } from "react";
import RecruitBanner from "@/components/RecruitBanner";
import ContinueReading from "@/components/ContinueReading";
import RyukomikDiscordBanner from "@/components/RyukomikDiscordBanner";
import TitleRushNotice from "@/components/TitleRushNotice";
import LoginNotice from "@/components/LoginNotice";
import { getTitleRushEventStatus } from "@/lib/titleRushEvent";
import ProjectUpdateList from "@/components/ProjectUpdateList";
import { getProjectUpdates } from "@/lib/projectUpdates";
import DomainMoveNotice from "@/components/DomainMoveNotice";
import ShardsHomeBanner from "@/components/rewards/ShardsHomeBanner";
import HomeAnnouncementBanner from "@/components/HomeAnnouncementBanner";
import LatestComments from "@/components/LatestComments";
import {
  DeferredOnboarding,
  DeferredScanlatorHome,
} from "@/components/HomeDeferredSections";

// Update Komiku harus tetap segar; backend memakai stale-while-refresh agar
// revalidasi singkat tidak membuat homepage kosong saat sumber sedang lambat.
export const revalidate = 60;

const HOME_STRIP_LIMIT = 10;

export default async function Home() {
  const [rawList, rawProjectUpdates, rawPopular, rawBanner, titleRushStatus] = await Promise.all([
    getTerbaru(),
    getProjectUpdates(),
    getHomeKomiku(),
    getBannerKomiku(),
    getTitleRushEventStatus(),
  ]);

  // Pangkas field tak terpakai & batasi item per strip untuk meringankan HTML/RSC payload mobile.
  const banner = (rawBanner || []).slice(0, 10).map((b) => ({
    slug: b.slug,
    title: b.title,
    image: b.image,
    type: b.type,
    chapter: b.chapter,
  }));

  const list = (rawList || []).slice(0, HOME_STRIP_LIMIT).map((item) => ({
    link: item.link,
    slug: item.slug,
    source: item.source,
    image: item.image,
    title: item.title,
    type: item.type,
    up: item.up,
    chapter_terbaru: item.chapter_terbaru,
    waktu: item.waktu,
  }));

  const projectUpdates = (rawProjectUpdates || []).slice(0, HOME_STRIP_LIMIT).map((item) => ({
    slug: item.slug,
    title: item.title,
    image: item.image,
    type_genre: item.type_genre,
    is_adult: item.is_adult,
    chapter_terbaru: item.chapter_terbaru,
    info: item.info,
    status: item.status,
  }));

  const trimPopular = <T extends { link: string; slug?: string; source?: string; image?: string; title?: string; type?: string; genre?: string; chapter_terbaru?: string }>(items?: T[]) =>
    (items || []).slice(0, HOME_STRIP_LIMIT).map((item) => ({
      link: item.link,
      slug: item.slug,
      source: item.source,
      image: item.image,
      title: item.title,
      type: item.type,
      genre: item.genre,
      chapter_terbaru: item.chapter_terbaru,
    }));

  const popular = {
    manga: trimPopular(rawPopular?.manga),
    manhwa: trimPopular(rawPopular?.manhwa),
    manhua: trimPopular(rawPopular?.manhua),
  };

  return (
    <main className="rk-page rk-app-surface text-white">
      <DeferredOnboarding />
      <LoginNotice />
      <div className="rk-shell min-h-screen pb-24 text-white md:px-6">
        <h1 className="sr-only">Ryukomik - Baca Manga, Manhwa, dan Manhua Bahasa Indonesia Terbaru</h1>
        <Suspense fallback={<div className="mt-14 h-[284px] w-full bg-[var(--background)] sm:h-[316px] md:mt-20 md:h-[352px]" />}>
          <Banner data={banner} />
        </Suspense>
        <HomeAnnouncementBanner />
        <ContinueReading />
        <DomainMoveNotice />
        <ShardsHomeBanner />
        <RyukomikDiscordBanner />
        <RecruitBanner />
        {titleRushStatus.enabled && <TitleRushNotice className="pb-3" />}
        <UpdateList list={list} source="kiryuu" />
        <div className="rk-cv-auto">
          <ProjectUpdateList list={projectUpdates} />
        </div>
        <div className="rk-cv-auto">
          <DeferredScanlatorHome />
        </div>
        <div className="rk-cv-auto">
          <PopularSection data={popular} />
        </div>
        <div className="rk-cv-auto">
          <Suspense fallback={<div className="px-4 py-6"><div className="h-48 animate-pulse rounded-xl bg-white/[0.03]" /></div>}>
            <LatestComments />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
