"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ADULT_PREF_EVENT, isAdultHidden } from "@/utils/adultFilter";
import { ADULT_ENABLED } from "@/config/siteMode";

const TABS = [
  { label: "Anime", href: "/anime/terbaru", prefix: "/anime", color: "#22d3ee" },
  { label: "Donghua", href: "/donghua/terbaru", prefix: "/donghua", color: "#ff9f1c" },
  { label: "Drama AI", href: "/dracin/terbaru", prefix: "/dracin", color: "#10b981" },
  ...(ADULT_ENABLED
    ? [{ label: "Dewasa", href: "/hentai/terbaru", prefix: "/hentai", color: "#ff5078" }]
    : []),
];

/** Header halaman /tonton — responsif mobile + full desktop nav bar. */
export default function TontonHeader() {
  const pathname = usePathname();
  const [hideAdult, setHideAdult] = useState(false);

  useEffect(() => {
    setHideAdult(isAdultHidden());
    const sync = () => setHideAdult(isAdultHidden());
    window.addEventListener(ADULT_PREF_EVENT, sync);
    return () => window.removeEventListener(ADULT_PREF_EVENT, sync);
  }, []);

  const tabs = hideAdult ? TABS.filter((tab) => tab.label !== "Dewasa") : TABS;

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[var(--background)]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-[1180px] items-center justify-between gap-4 px-4 md:h-16 md:px-6">
        {/* Left: Brand + back to Komik on desktop */}
        <div className="flex items-center gap-3">
          <Link href="/tonton" className="flex items-center gap-2.5 active:opacity-70">
            <div
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl md:h-9 md:w-9"
              style={{ background: "#8b5cf6" }}
            >
              <span className="text-[13px] font-black text-white md:text-sm">T</span>
            </div>
            <div className="leading-none">
              <span className="block text-[16px] font-black tracking-tight md:text-[18px]">
                Tonton<span className="text-cyan-200">.</span>
              </span>
              <span className="text-[9px] uppercase tracking-widest text-white/35">
                {!ADULT_ENABLED || hideAdult ? "Anime · Donghua · Drama AI" : "Anime · Donghua · Drama AI · 18+"}
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="hidden items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] font-bold text-white/55 transition hover:border-white/20 hover:bg-white/[0.07] hover:text-white md:inline-flex"
          >
            ← Komik
          </Link>
        </div>

        {/* Center: Desktop category + quick nav */}
        <nav className="hidden items-center gap-1.5 md:flex" aria-label="Navigasi Tonton">
          {tabs.map((tab) => {
            const active = pathname.startsWith(tab.prefix);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-black transition active:scale-95 ${
                  active ? "text-white" : "text-white/75 hover:text-white"
                }`}
                style={{
                  borderColor: active ? tab.color : `${tab.color}40`,
                  background: active ? `${tab.color}24` : `${tab.color}0f`,
                }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: tab.color }} />
                {tab.label}
              </Link>
            );
          })}

          <div className="mx-1 h-4 w-px bg-white/10" />

          <Link
            href="/anime/nobar"
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              pathname.startsWith("/anime/nobar")
                ? "bg-rose-500/20 text-rose-200"
                : "text-white/60 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            Nobar
          </Link>
          <Link
            href="/anime/jadwal"
            className="rounded-xl px-3 py-2 text-xs font-bold text-white/60 transition hover:bg-white/[0.05] hover:text-white"
          >
            Jadwal
          </Link>
        </nav>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 md:gap-2">
          <Link
            href="/bookmark-tonton"
            className="rk-btn-ghost flex h-9 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold active:scale-95 md:px-3"
            aria-label="Bookmark Tonton"
            title="Watchlist / Bookmark Tonton"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-white/70"
            >
              <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
            </svg>
            <span className="hidden text-[11px] font-bold text-white/80 lg:inline">Watchlist</span>
          </Link>

          <Link
            href="/anime/search"
            className="rk-btn-ghost flex h-9 items-center justify-center gap-2 rounded-xl px-2.5 active:scale-95 md:px-3.5"
            aria-label="Cari anime"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-white/60"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            <span className="hidden text-[11px] font-semibold text-white/60 md:inline">Cari tontonan...</span>
          </Link>
        </div>
      </div>

      {/* Mobile category pills */}
      <div
        className={`mx-auto grid w-full max-w-lg gap-2 px-4 pb-3 md:hidden ${
          tabs.length >= 4 ? "grid-cols-4" : tabs.length === 3 ? "grid-cols-3" : "grid-cols-2"
        }`}
      >
        {tabs.map((tab) => {
          const active = pathname.startsWith(tab.prefix);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[12px] font-black transition active:scale-95 ${
                active ? "text-white" : "text-white/80 hover:text-white"
              }`}
              style={{
                borderColor: active ? tab.color : `${tab.color}55`,
                background: active ? `${tab.color}26` : `${tab.color}12`,
                boxShadow: active ? `inset 0 0 0 1px ${tab.color}66` : undefined,
              }}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: tab.color }} />
              {tab.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
