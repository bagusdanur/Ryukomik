"use client";

import { useEffect } from "react";
import { getSession } from "@/lib/auth/getSession";

const STORAGE_KEY = "rk_pending_ref";

function sanitizeCode(raw: string | null): string {
  if (!raw) return "";
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
}

/**
 * Menangkap `?ref=KODE` dari URL saat pengunjung masuk lewat link undangan teman,
 * menyimpannya ke localStorage + cookie `rk_ref`, dan otomatis menerapkan kode
 * saat user sudah login.
 */
export default function ReferralCapture() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const url = new URL(window.location.href);
      const fromUrl = sanitizeCode(url.searchParams.get("ref"));
      if (fromUrl.length >= 4) {
        localStorage.setItem(STORAGE_KEY, fromUrl);
        document.cookie = `rk_ref=${encodeURIComponent(fromUrl)}; path=/; max-age=${7 * 86400}; SameSite=Lax`;
        url.searchParams.delete("ref");
        const cleanSearch = url.searchParams.toString();
        window.history.replaceState(
          null,
          "",
          `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ""}${url.hash}`,
        );
      }

      const pending = sanitizeCode(localStorage.getItem(STORAGE_KEY));
      if (pending.length < 4) return;

      void (async () => {
        const { data } = await getSession();
        const token = data.session?.access_token;
        if (!token) return;

        const res = await fetch("/api/referral/apply", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ code: pending }),
        });
        // Hapus kode dari localStorage setelah diproses (baik sukses maupun ditolak permanen)
        if (res.ok || res.status === 400) {
          localStorage.removeItem(STORAGE_KEY);
          document.cookie = "rk_ref=; path=/; max-age=0; SameSite=Lax";
        }
      })().catch(() => {});
    } catch {
      /* non-fatal */
    }
  }, []);

  return null;
}
