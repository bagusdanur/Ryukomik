"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const AutoBackup = dynamic(() => import("@/components/AutoBackup"), { ssr: false });
const InstallPWA = dynamic(() => import("@/components/InstallPWA"), { ssr: false });
const NotificationPrompt = dynamic(() => import("@/components/NotificationPrompt"), { ssr: false });
const YukiChatEmbed = dynamic(() => import("@/components/YukiChatEmbed"), { ssr: false });
const AdultConsentProvider = dynamic(() => import("@/components/adult/AdultConsentProvider"), { ssr: false });
const BanGate = dynamic(() => import("@/components/BanGate"), { ssr: false });
const BanLoginNotice = dynamic(() => import("@/components/ban/BanLoginNotice"), { ssr: false });
const ShardsToastHost = dynamic(() => import("@/components/rewards/ShardsToastHost"), { ssr: false });
const ReferralCapture = dynamic(() => import("@/components/rewards/ReferralCapture"), { ssr: false });

/**
 * Widget global non-kritis (chat, PWA prompt, notif prompt, auto-backup, ban gate,
 * toast shards, modal adult) dimuat setelah first paint / browser idle agar tidak
 * membebani hydration awal (TBT & INP mobile).
 */
export default function GlobalDeferredWidgets() {
  const pathname = usePathname();
  const hideFloatingChrome = Boolean(
    pathname?.startsWith("/game/arena") || pathname?.startsWith("/dashboard"),
  );
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const activate = () => {
      if (!cancelled) setReady(true);
    };

    if (typeof window === "undefined") return;
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(activate, { timeout: 1200 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }

    const timer = globalThis.setTimeout(activate, 350);
    return () => {
      cancelled = true;
      globalThis.clearTimeout(timer);
    };
  }, []);

  if (!ready) return null;

  return (
    <>
      <AutoBackup />
      <AdultConsentProvider />
      {!hideFloatingChrome && <InstallPWA />}
      {!hideFloatingChrome && <NotificationPrompt />}
      {!hideFloatingChrome && <YukiChatEmbed />}
      <BanGate />
      <BanLoginNotice />
      <ShardsToastHost />
      <ReferralCapture />
    </>
  );
}
