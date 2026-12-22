"use client";

import Link from "next/link";
import { useEffect, useRef, useState, startTransition } from "react";
import {
  FaWhatsapp,
  FaStar,
  FaCoffee,
  FaChevronLeft,
  FaChevronRight,
  FaBan,
  FaGamepad,
  FaRobot,
  FaBullhorn,
} from "react-icons/fa";
import type { IconType } from "react-icons";

type SlideIconKey = "ban" | "whatsapp" | "star" | "coffee" | "gamepad" | "robot" | "bullhorn";

type Slide = {
  iconKey: SlideIconKey;
  iconColor: string;
  title: string;
  tag?: string;
  sub: string;
  btn: {
    label: string;
    href: string;
    external?: boolean;
  };
};

const SLIDES: Slide[] = [
  {
    iconKey: "ban",
    iconColor: "text-amber-400",
    title: "VIP Bebas Iklan",
    tag: "VIP",
    sub: "Tanpa iklan, Shards ×2, XP ×1.5, dan frame eksklusif.",
    btn: { label: "Lihat VIP", href: "/premium" },
  },
  {
    iconKey: "robot",
    iconColor: "text-[var(--accent-2)]",
    title: "Yuki AI",
    tag: "AI",
    sub: "Tanya rekomendasi atau cari komik lewat asisten AI Ryukomik.",
    btn: { label: "Coba AI", href: "https://yuki.ryukomik.com", external: true },
  },
  {
    iconKey: "gamepad",
    iconColor: "text-sky-400",
    title: "Ryukomik Games",
    tag: "Game",
    sub: "Main tebak judul komik dari cover HD & kejar papan peringkat.",
    btn: { label: "Main", href: "/game" },
  },
  {
    iconKey: "whatsapp",
    iconColor: "text-sky-400",
    title: "Komunitas WhatsApp",
    sub: "Gabung grup pembaca Ryukomik untuk info rilis & diskusi.",
    btn: {
      label: "Gabung",
      href: "https://chat.whatsapp.com/IQQAvuOrAwl71DTHK1xJLm?s=cl&p=a&iam=2",
      external: true,
    },
  },
  {
    iconKey: "bullhorn",
    iconColor: "text-orange-400",
    title: "Pasang Iklan",
    tag: "Ads",
    sub: "Kenalkan brand atau produkmu ke ribuan pembaca harian.",
    btn: { label: "Pasang", href: "/ads" },
  },
  {
    iconKey: "coffee",
    iconColor: "text-amber-400",
    title: "Dukung Ryukomik",
    sub: "Traktir kopi agar server tetap cepat & update tiap hari.",
    btn: {
      label: "Dukung",
      href: "https://trakteer.id/quartz_square",
      external: true,
    },
  },
];

const ICONS: Record<SlideIconKey, IconType> = {
  ban: FaBan,
  whatsapp: FaWhatsapp,
  star: FaStar,
  coffee: FaCoffee,
  gamepad: FaGamepad,
  robot: FaRobot,
  bullhorn: FaBullhorn,
};

export default function RecruitBanner() {
  const [cur, setCur] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const touchStartX = useRef(0);
  const total = SLIDES.length;
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.05 },
    );
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const resetTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (!isVisible) return;
    timerRef.current = setInterval(() => {
      startTransition(() => setCur((c) => (c + 1) % total));
    }, 4500);
  };

  const goTo = (n: number) => {
    startTransition(() => setCur(((n % total) + total) % total));
    resetTimer();
  };

  useEffect(() => {
    if (!isVisible) return;
    timerRef.current = setInterval(() => {
      startTransition(() => setCur((c) => (c + 1) % total));
    }, 4500);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [total, isVisible]);

  const slide = SLIDES[cur];
  const IconComp = ICONS[slide.iconKey];

  return (
    <div ref={containerRef} className="px-3 pt-2.5 sm:px-6">
      <div
        className="rk-card overflow-hidden rounded-xl"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touchStartX.current;
          if (Math.abs(dx) > 40) goTo(cur + (dx < 0 ? 1 : -1));
        }}
      >
        <div className="flex items-center gap-3 px-3.5 py-3">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] text-sm ${slide.iconColor}`}
          >
            <IconComp />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h2 className="truncate text-[13px] font-bold text-[var(--foreground)]">
                {slide.title}
              </h2>
              {slide.tag && (
                <span className="shrink-0 rounded border border-[var(--line-soft)] bg-[var(--surface-0)] px-1.5 py-px text-[9.5px] font-bold uppercase text-[var(--muted)]">
                  {slide.tag}
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">{slide.sub}</p>
          </div>

          <Link
            href={slide.btn.href}
            {...(slide.btn.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="inline-flex min-h-[32px] shrink-0 items-center whitespace-nowrap rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 text-[11.5px] font-bold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)]"
          >
            {slide.btn.label}
          </Link>
        </div>

        {/* Bar kontrol bawah: titik indikator & panah rapi tanpa menimpa teks */}
        <div className="flex items-center justify-between border-t border-[var(--line-soft)] bg-[var(--surface-0)] px-3.5 py-0.5">
          <div className="flex items-center gap-0.5">
            {SLIDES.map((s, i) => (
              <button
                key={s.title}
                type="button"
                aria-label={`Slide ${i + 1}: ${s.title}`}
                onClick={() => goTo(i)}
                className="flex h-6 min-w-[24px] items-center justify-center rounded-md"
              >
                <span
                  className={`block h-[3px] rounded-full transition-all ${
                    i === cur ? "w-5 bg-[var(--accent)]" : "w-2.5 bg-[var(--surface-3)]"
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Sebelumnya"
              onClick={() => goTo(cur - 1)}
              className="grid h-6 w-6 place-items-center rounded-md text-[var(--muted-soft)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
            >
              <FaChevronLeft size={9} />
            </button>
            <button
              type="button"
              aria-label="Berikutnya"
              onClick={() => goTo(cur + 1)}
              className="grid h-6 w-6 place-items-center rounded-md text-[var(--muted-soft)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
            >
              <FaChevronRight size={9} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
