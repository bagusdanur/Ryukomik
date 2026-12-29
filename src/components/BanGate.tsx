"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import BanNoticeCard, { type BanInfo } from "@/components/ban/BanNoticeCard";
import { getSession } from "@/lib/auth/getSession";
import { logoutEverywhere } from "@/lib/auth/logout";

type BanState = BanInfo & { banned: boolean };

const OVERLAY_ID = "rk-ban-gate";
const Z_INDEX = 2147483000;
const BAN_CACHE_PREFIX = "rk_ban_check_v1:";
const BAN_OK_TTL_MS = 120_000; // 2 menit cache untuk status tidak diblokir
const VISIBILITY_MIN_GAP_MS = 60_000;

let lastCheckUserId: string | null = null;
let lastCheckAt = 0;
let lastCheckState: BanState | null = null;
let inflightBanCheck: Promise<BanState | null> | null = null;

function readCachedOk(userId: string): boolean {
  if (lastCheckUserId === userId && lastCheckState?.banned === false && Date.now() - lastCheckAt < BAN_OK_TTL_MS) {
    return true;
  }
  if (typeof window === "undefined") return false;
  try {
    const raw = sessionStorage.getItem(`${BAN_CACHE_PREFIX}${userId}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { at?: number; banned?: boolean };
    if (parsed.banned === false && typeof parsed.at === "number" && Date.now() - parsed.at < BAN_OK_TTL_MS) {
      lastCheckUserId = userId;
      lastCheckAt = parsed.at;
      lastCheckState = { banned: false };
      return true;
    }
  } catch {
    /* abaikan */
  }
  return false;
}

function writeCachedOk(userId: string, at: number) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(`${BAN_CACHE_PREFIX}${userId}`, JSON.stringify({ at, banned: false }));
  } catch {
    /* abaikan */
  }
}

/**
 * Gerbang blokir penuh untuk akun yang sedang login tapi diblokir.
 *
 * Tidak bisa ditutup: tanpa tombol close, Escape diblokir, dirender lewat
 * portal ke <body> dengan z-index maksimum, isi <body> lain dibuat `inert`,
 * dan node-nya menyembuhkan diri kalau dihapus/disembunyikan dari DOM.
 * Server tetap penentu akhir — semua API menolak akun yang diblokir.
 */
export default function BanGate() {
  const { user } = useSupabaseUser();
  const [state, setState] = useState<BanState | null>(null);
  const [mounted, setMounted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const savedNode = useRef<HTMLDivElement | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const userId = user?.id;
    if (!userId) {
      setState(null);
      return;
    }
    let active = true;

    const check = async (force = false) => {
      if (!force && readCachedOk(userId)) {
        if (active) setState(null);
        return;
      }

      if (!inflightBanCheck) {
        inflightBanCheck = (async () => {
          try {
            const { data } = await getSession();
            const token = data.session?.access_token;
            if (!token) return null;
            const res = await fetch("/api/me/ban-status", {
              cache: "no-store",
              headers: { authorization: `Bearer ${token}` },
            });
            if (!res.ok) return null;
            const json = (await res.json()) as BanState;
            const now = Date.now();
            lastCheckUserId = userId;
            lastCheckAt = now;
            lastCheckState = json;
            if (!json?.banned) {
              writeCachedOk(userId, now);
            }
            return json;
          } catch {
            // Jaringan bermasalah: jangan salah kunci user.
            return null;
          } finally {
            inflightBanCheck = null;
          }
        })();
      }

      const json = await inflightBanCheck;
      if (!active || !json) return;
      setState(json.banned ? json : null);
      try {
        // Simpan detail blokir supaya peringatan saat login lagi tetap memuat
        // sisa waktu meski sesi sudah dicabut Auth.
        if (json.banned) {
          sessionStorage.removeItem(`${BAN_CACHE_PREFIX}${userId}`);
          localStorage.setItem(
            "rk-ban-notice",
            JSON.stringify({
              bannedUntil: json.bannedUntil ?? null,
              permanent: json.permanent ?? false,
              reason: json.reason ?? null,
              contactUrl: json.contactUrl,
              at: Date.now(),
            }),
          );
        } else {
          localStorage.removeItem("rk-ban-notice");
        }
      } catch {
        /* storage bisa diblokir browser */
      }
    };

    void check(false);
    // Polling 2 menit tanpa re-fetch tiap pindah halaman (pathname):
    // server tetap penentu akhir karena setiap API menolak akun yang diblokir.
    const interval = window.setInterval(() => void check(true), BAN_OK_TTL_MS);
    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastCheckAt >= VISIBILITY_MIN_GAP_MS
      ) {
        void check(true);
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user?.id]);

  useEffect(() => {
    if (!state?.banned) return;
    const html = document.documentElement;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";

    const inerted: Element[] = [];
    for (const child of Array.from(document.body.children)) {
      if ((child as HTMLElement).id === OVERLAY_ID) continue;
      if (typeof (child as HTMLElement & { inert?: boolean }).inert === "boolean") {
        (child as HTMLElement & { inert: boolean }).inert = true;
        inerted.push(child);
      }
    }

    return () => {
      html.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      for (const el of inerted) (el as HTMLElement & { inert: boolean }).inert = false;
    };
  }, [state?.banned]);

  useEffect(() => {
    if (!state?.banned) return;
    const observer = new MutationObserver(() => {
      const node = savedNode.current;
      if (!node) return;
      // Pasang kembali node yang sama kalau dihapus dari DOM, dan pulihkan
      // inline style yang dipakai untuk menyembunyikannya.
      if (!document.getElementById(OVERLAY_ID)) document.body.appendChild(node);
      if (node.style.display === "none") node.style.display = "";
      if (node.style.visibility === "hidden") node.style.visibility = "visible";
      if (node.style.opacity === "0") node.style.opacity = "1";
      if (node.style.pointerEvents === "none") node.style.pointerEvents = "auto";
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class"] });
    return () => observer.disconnect();
  }, [state?.banned]);

  useEffect(() => {
    if (!state?.banned) return;
    const block = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("keydown", block, true);
    return () => window.removeEventListener("keydown", block, true);
  }, [state?.banned]);

  if (!mounted || !state?.banned) return null;

  async function logout() {
    setLeaving(true);
    await logoutEverywhere();
    window.location.href = "/";
  }

  return createPortal(
    <div
      id={OVERLAY_ID}
      ref={(el) => {
        nodeRef.current = el;
        if (el) savedNode.current = el;
      }}
      style={{ zIndex: Z_INDEX }}
      className="fixed inset-0 flex items-center justify-center px-5 py-8"
    >
      <div
        className="absolute inset-0"
        style={{ background: "color-mix(in srgb, var(--background) 92%, transparent)", backdropFilter: "blur(8px)" }}
        onClick={(event) => event.stopPropagation()}
      />
      <BanNoticeCard info={state} busy={leaving} onLogout={logout} />
    </div>,
    document.body,
  );
}
