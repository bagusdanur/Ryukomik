"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import SwitchCategoryButton from "./SwitchCategoryButton";
import Button from "@/components/Button";
import { ADULT_ENABLED } from "@/config/siteMode";
import { ADULT_PREF_EVENT, isAdultHidden } from "@/utils/adultFilter";

const NAV_ITEMS = [
  { label: "Katalog", href: "/dracin/terbaru" },
  { label: "Cari", href: "/dracin/search" },
];

export default function DracinHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [hideAdult, setHideAdult] = useState(false);
  const active = NAV_ITEMS.find((n) => pathname.startsWith(n.href));

  useEffect(() => {
    setHideAdult(isAdultHidden());
    const sync = () => setHideAdult(isAdultHidden());
    window.addEventListener(ADULT_PREF_EVENT, sync);
    return () => window.removeEventListener(ADULT_PREF_EVENT, sync);
  }, []);

  const showAdult = ADULT_ENABLED && !hideAdult;

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[var(--background)]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1180px] items-center justify-between gap-4 px-4 md:h-16 md:px-6">
          {/* Left: Logo + Tonton shortcut */}
          <div className="flex items-center gap-3">
            <Link
              href="/dracin/terbaru"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 active:opacity-70"
            >
              <div
                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl md:h-9 md:w-9"
                style={{ background: "#10b981" }}
              >
                <span className="text-[12px] font-black text-black md:text-xs">AI</span>
              </div>
              <div className="leading-none">
                <span className="block text-[16px] font-black tracking-tight md:text-[18px]">
                  Drama AI<span style={{ color: "#10b981" }}>.</span>
                </span>
                {active && (
                  <span className="text-[9px] uppercase tracking-widest text-white/35">
                    {active.label}
                  </span>
                )}
              </div>
            </Link>

            <Link
              href="/tonton"
              className="hidden items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] font-bold text-white/55 transition hover:border-white/20 hover:bg-white/[0.07] hover:text-white md:inline-flex"
            >
              ← Tonton
            </Link>
          </div>

          {/* Center: Desktop nav */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi Drama AI">
            <Link
              href="/dracin/terbaru"
              className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                pathname.startsWith("/dracin/terbaru")
                  ? "border border-[#10b981]/40 bg-[#10b981]/15 text-[#6ee7b7]"
                  : "border border-transparent text-white/60 hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              Katalog
            </Link>

            <div className="mx-1.5 h-4 w-px bg-white/10" />

            <Link
              href="/anime/terbaru"
              className="flex items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-cyan-400/8 px-3 py-1.5 text-xs font-bold text-cyan-200 transition hover:border-cyan-400/50 hover:bg-cyan-400/15"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
              Anime
            </Link>

            <Link
              href="/donghua/terbaru"
              className="flex items-center gap-1.5 rounded-xl border border-[#ff9f1c]/25 bg-[#ff9f1c]/8 px-3 py-1.5 text-xs font-bold text-[#ffcf77] transition hover:border-[#ff9f1c]/50 hover:bg-[#ff9f1c]/15"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#ff9f1c]" />
              Donghua
            </Link>

            {showAdult && (
              <Link
                href="/hentai/terbaru"
                className="flex items-center gap-1.5 rounded-xl border border-[#ff5078]/25 bg-[#ff5078]/8 px-3 py-1.5 text-xs font-bold text-[#ffb3c6] transition hover:border-[#ff5078]/50 hover:bg-[#ff5078]/15"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#ff5078]" />
                18+
              </Link>
            )}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <div className="md:hidden">
              <SwitchCategoryButton />
            </div>

            <Link
              href="/dracin/search"
              className="rk-btn-ghost flex h-9 w-9 items-center justify-center gap-2 rounded-xl active:scale-90 md:w-auto md:px-3.5"
              aria-label="Cari Drama AI"
            >
              <svg
                width="15"
                height="15"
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
              <span className="hidden text-[11px] font-semibold text-white/60 md:inline">
                Cari Drama AI...
              </span>
            </Link>

            <Button
              variant="ghost"
              onClick={() => setOpen((v) => !v)}
              className="flex h-9 w-9 flex-col items-center justify-center gap-[5px] rounded-xl active:scale-90 md:hidden"
              aria-label="Menu"
            >
              <span
                className="block h-[2px] origin-center rounded-full bg-white/60"
                style={{
                  width: open ? "14px" : "16px",
                  transform: open ? "translateY(7px) rotate(45deg)" : "none",
                }}
              />
              <span
                className="block h-[2px] rounded-full bg-white/60"
                style={{
                  width: "12px",
                  opacity: open ? 0 : 1,
                  transform: open ? "scaleX(0)" : "none",
                }}
              />
              <span
                className="block h-[2px] origin-center rounded-full bg-white/60"
                style={{
                  width: open ? "14px" : "10px",
                  transform: open ? "translateY(-7px) rotate(-45deg)" : "none",
                }}
              />
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile overlay */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <div
        className="rk-card fixed right-0 top-0 z-50 flex h-full w-64 flex-col transition-transform duration-200 md:hidden"
        style={{ transform: open ? "translateX(0)" : "translateX(100%)" }}
      >
        <div className="flex h-14 flex-shrink-0 items-center justify-between border-b border-white/5 px-5">
          <span className="text-[11px] font-black uppercase tracking-[.2em] text-white/30">
            Menu Drama AI
          </span>
          <button
            onClick={() => setOpen(false)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white/30 transition-colors hover:text-white/70 active:scale-90"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-4">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-colors active:scale-95 ${
                  isActive
                    ? "border border-[#10b981]/30 bg-[#10b981]/10"
                    : "border border-transparent hover:bg-white/5"
                }`}
              >
                <div
                  className="h-1.5 w-1.5 flex-shrink-0 rounded-full"
                  style={{ background: isActive ? "#10b981" : "rgba(255,255,255,0.15)" }}
                />
                <span
                  className="text-[13px] font-bold"
                  style={{ color: isActive ? "#6ee7b7" : "rgba(255,255,255,0.5)" }}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}

          <div className="my-2 border-t border-white/5" />

          <Link
            href="/tonton"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-xl border border-transparent px-4 py-3 transition-colors hover:bg-white/5"
          >
            <div className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-violet-400" />
            <span className="text-[13px] font-bold text-white/55">Pusat Tonton</span>
          </Link>

          <Link
            href="/anime/terbaru"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-xl border border-transparent px-4 py-3 transition-colors hover:bg-white/5"
          >
            <div className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-cyan-400" />
            <span className="text-[13px] font-bold text-white/45">Anime</span>
          </Link>

          <Link
            href="/donghua/terbaru"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-xl border border-transparent px-4 py-3 transition-colors hover:bg-white/5"
          >
            <div className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#ff9f1c]" />
            <span className="text-[13px] font-bold text-white/45">Donghua</span>
          </Link>
        </nav>

        <div className="border-t border-white/5 px-5 py-4">
          <p className="text-[9px] uppercase tracking-widest text-white/15">Ryukomik · Drama AI</p>
        </div>
      </div>
    </>
  );
}
