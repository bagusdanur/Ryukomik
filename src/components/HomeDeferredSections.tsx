"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";

const LazyOnboarding = dynamic(
  () => import("@/components/onboarding/FirstRunOnboarding"),
  { ssr: false },
);

const LazyScanlatorHome = dynamic(
  () => import("@/components/scanlator/ScanlatorHomeSection"),
  {
    ssr: false,
    loading: () => (
      <div className="px-4 py-6">
        <div className="h-36 animate-pulse rounded-xl border border-white/[0.06] bg-white/[0.03]" />
      </div>
    ),
  },
);

const LazyLatestComments = dynamic(() => import("@/components/LatestComments"), {
  ssr: false,
  loading: () => (
    <div className="px-4 py-6">
      <div className="h-48 animate-pulse rounded-xl border border-white/[0.06] bg-white/[0.03]" />
    </div>
  ),
});

function NearViewport({
  children,
  minHeight = 160,
}: {
  children: ReactNode;
  minHeight?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "320px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div ref={ref} style={visible ? undefined : { minHeight }}>
      {visible ? children : null}
    </div>
  );
}

/** Modal onboarding pertama kali: dimuat setelah idle agar tidak menahan TBT awal. */
export function DeferredOnboarding() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(() => setReady(true), { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(() => setReady(true), 600);
    return () => clearTimeout(t);
  }, []);

  return ready ? <LazyOnboarding /> : null;
}

/** Seksi Scanlator di bawah fold: baru di-hydrate & fetch saat mendekati viewport. */
export function DeferredScanlatorHome() {
  return (
    <NearViewport minHeight={140}>
      <LazyScanlatorHome />
    </NearViewport>
  );
}

/** Seksi Komentar Terbaru di bagian paling bawah homepage: lazy load saat scroll mendekat. */
export function DeferredLatestComments() {
  return (
    <NearViewport minHeight={200}>
      <LazyLatestComments />
    </NearViewport>
  );
}
