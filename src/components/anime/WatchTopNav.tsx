"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { FiBookmark, FiSearch } from "react-icons/fi";
import { ADULT_ENABLED } from "@/config/siteMode";
import { ADULT_PREF_EVENT, isAdultHidden } from "@/utils/adultFilter";

export type WatchSectionKey = "tonton" | "anime" | "donghua" | "dracin" | "hentai";

const SECTION_META: Record<
  WatchSectionKey,
  { title: string; homeHref: string; searchHref: string; searchPlaceholder: string }
> = {
  tonton: {
    title: "Tonton",
    homeHref: "/tonton",
    searchHref: "/anime/search",
    searchPlaceholder: "Cari tontonan...",
  },
  anime: {
    title: "Anime",
    homeHref: "/anime/terbaru",
    searchHref: "/anime/search",
    searchPlaceholder: "Cari anime...",
  },
  donghua: {
    title: "Donghua",
    homeHref: "/donghua/terbaru",
    searchHref: "/donghua/search",
    searchPlaceholder: "Cari donghua...",
  },
  dracin: {
    title: "Drama AI",
    homeHref: "/dracin/terbaru",
    searchHref: "/dracin/search",
    searchPlaceholder: "Cari Drama AI...",
  },
  hentai: {
    title: "Dewasa",
    homeHref: "/hentai/terbaru",
    searchHref: "/hentai/search",
    searchPlaceholder: "Cari judul...",
  },
};

const CATEGORY_TABS: Array<{
  key: WatchSectionKey;
  label: string;
  href: string;
  prefix: string;
  adult?: boolean;
}> = [
  { key: "tonton", label: "Beranda", href: "/tonton", prefix: "/tonton" },
  { key: "anime", label: "Anime", href: "/anime/terbaru", prefix: "/anime" },
  { key: "donghua", label: "Donghua", href: "/donghua/terbaru", prefix: "/donghua" },
  { key: "dracin", label: "Drama AI", href: "/dracin/terbaru", prefix: "/dracin" },
  { key: "hentai", label: "18+", href: "/hentai/terbaru", prefix: "/hentai", adult: true },
];

const ANIME_SUB_LINKS = [
  { label: "Terbaru", href: "/anime/terbaru" },
  { label: "Ongoing", href: "/anime/ongoing" },
  { label: "Jadwal", href: "/anime/jadwal" },
  { label: "Nobar", href: "/anime/nobar" },
];

export default function WatchTopNav({ section }: { section: WatchSectionKey }) {
  const pathname = usePathname();
  const [hideAdult, setHideAdult] = useState(false);

  useEffect(() => {
    setHideAdult(isAdultHidden());
    const sync = () => setHideAdult(isAdultHidden());
    window.addEventListener(ADULT_PREF_EVENT, sync);
    return () => window.removeEventListener(ADULT_PREF_EVENT, sync);
  }, []);

  const meta = SECTION_META[section];
  const tabs = CATEGORY_TABS.filter((t) => !t.adult || (ADULT_ENABLED && !hideAdult));

  const isTabActive = (tab: (typeof CATEGORY_TABS)[number]) => {
    if (tab.key === "tonton") return pathname === "/tonton";
    if (tab.key === "anime") {
      return pathname.startsWith("/anime") && !pathname.startsWith("/anime/nobar");
    }
    return pathname.startsWith(tab.prefix);
  };

  const isNobarActive = pathname.startsWith("/anime/nobar");
  const showAnimeSubbar = section === "anime" || isNobarActive;

  return (
    <header className="rk-topbar sticky top-0 z-50">
      {/* Row 1: Brand + Desktop Tabs + Utility Actions */}
      <div className="mx-auto flex h-14 w-full max-w-[1180px] items-center justify-between gap-3 px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={meta.homeHref}
            className="flex shrink-0 items-center gap-2.5 transition-opacity hover:opacity-85"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon-v3-48.png"
              alt="Ryukomik"
              width={28}
              height={28}
              className="h-7 w-7 rounded-md border border-white/10 object-cover"
            />
            <span className="text-[15px] font-bold tracking-tight text-white">
              {meta.title}
            </span>
          </Link>

          <Link
            href="/"
            className="hidden items-center rounded-md border border-[var(--line-soft)] px-2 py-1 text-[11px] font-semibold text-white/60 transition hover:border-[var(--line-strong)] hover:text-white md:inline-flex"
          >
            ← Komik
          </Link>
        </div>

        {/* Desktop primary category tabs — clean monochrome underline */}
        <nav
          className="hidden h-full items-center gap-1 md:flex"
          aria-label="Kategori Tonton"
        >
          {tabs.map((tab) => {
            const active = isTabActive(tab);
            return (
              <Link
                key={tab.key}
                href={tab.href}
                className={`relative flex h-full items-center whitespace-nowrap px-3 text-[13px] transition-colors ${
                  active
                    ? "font-bold text-white"
                    : tab.adult
                      ? "font-medium text-rose-400/80 hover:text-rose-300"
                      : "font-medium text-white/60 hover:text-white"
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute inset-x-2 bottom-0 h-[2px] bg-white" />
                )}
              </Link>
            );
          })}

          <span className="mx-1.5 h-3.5 w-px bg-white/10" aria-hidden="true" />

          <Link
            href="/anime/nobar"
            className={`relative flex h-full items-center whitespace-nowrap px-3 text-[13px] transition-colors ${
              isNobarActive
                ? "font-bold text-white"
                : "font-medium text-white/60 hover:text-white"
            }`}
          >
            Nobar
            {isNobarActive && (
              <span className="absolute inset-x-2 bottom-0 h-[2px] bg-white" />
            )}
          </Link>

          <Link
            href="/anime/jadwal"
            className={`relative flex h-full items-center whitespace-nowrap px-3 text-[13px] transition-colors ${
              pathname.startsWith("/anime/jadwal")
                ? "font-bold text-white"
                : "font-medium text-white/60 hover:text-white"
            }`}
          >
            Jadwal
            {pathname.startsWith("/anime/jadwal") && (
              <span className="absolute inset-x-2 bottom-0 h-[2px] bg-white" />
            )}
          </Link>
        </nav>

        {/* Right utility actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            href="/bookmark-tonton"
            className="rk-btn-ghost flex h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold"
            aria-label="Watchlist"
            title="Watchlist"
          >
            <FiBookmark size={14} />
            <span className="hidden lg:inline">Watchlist</span>
          </Link>

          <Link
            href={meta.searchHref}
            className="rk-btn-ghost flex h-8 items-center justify-center gap-2 rounded-lg px-2.5 text-xs font-medium md:px-3"
            aria-label={meta.searchPlaceholder}
          >
            <FiSearch size={14} />
            <span className="hidden text-white/55 md:inline">{meta.searchPlaceholder}</span>
          </Link>
        </div>
      </div>

      {/* Row 2 (Mobile): Single-line scrollable editorial tab strip — never wraps or squishes */}
      <nav
        aria-label="Navigasi kategori tonton"
        className="border-t border-white/[0.06] md:hidden"
      >
        <div className="mx-auto flex h-10 w-full max-w-[1180px] items-center gap-1 overflow-x-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((tab) => {
            const active = isTabActive(tab);
            return (
              <Link
                key={tab.key}
                href={tab.href}
                className={`relative flex h-full shrink-0 items-center whitespace-nowrap px-2.5 text-[12.5px] transition-colors ${
                  active
                    ? "font-bold text-white"
                    : tab.adult
                      ? "font-medium text-rose-400/80"
                      : "font-medium text-white/55"
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute inset-x-1.5 bottom-0 h-[2px] bg-white" />
                )}
              </Link>
            );
          })}

          <Link
            href="/anime/nobar"
            className={`relative flex h-full shrink-0 items-center whitespace-nowrap px-2.5 text-[12.5px] transition-colors ${
              isNobarActive ? "font-bold text-white" : "font-medium text-white/55"
            }`}
          >
            Nobar
            {isNobarActive && (
              <span className="absolute inset-x-1.5 bottom-0 h-[2px] bg-white" />
            )}
          </Link>

          <Link
            href="/anime/jadwal"
            className={`relative flex h-full shrink-0 items-center whitespace-nowrap px-2.5 text-[12.5px] transition-colors ${
              pathname.startsWith("/anime/jadwal")
                ? "font-bold text-white"
                : "font-medium text-white/55"
            }`}
          >
            Jadwal
            {pathname.startsWith("/anime/jadwal") && (
              <span className="absolute inset-x-1.5 bottom-0 h-[2px] bg-white" />
            )}
          </Link>
        </div>
      </nav>

      {/* Sub-nav ringan khusus Anime (Terbaru / Ongoing / Jadwal / Nobar) */}
      {showAnimeSubbar && (
        <div className="border-t border-white/[0.06] bg-[var(--surface-0)]">
          <div className="mx-auto flex h-9 w-full max-w-[1180px] items-center gap-1 overflow-x-auto px-3 md:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {ANIME_SUB_LINKS.map((item) => {
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-[11.5px] transition-colors ${
                    active
                      ? "bg-white/[0.1] font-bold text-white"
                      : "font-medium text-white/55 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
