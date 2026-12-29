"use client";

import { getSession } from "@/lib/auth/getSession";

const STORAGE_PREFIX = "rk_my_ref_code:";
const TTL_MS = 30 * 60 * 1000;

type CachedCode = {
  code: string;
  fetchedAt: number;
};

const memCache = new Map<string, CachedCode>();
const inflight = new Map<string, Promise<string | null>>();

function readStorage(userId: string): CachedCode | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedCode>;
    if (typeof parsed.code === "string" && parsed.code.length >= 4 && typeof parsed.fetchedAt === "number") {
      if (Date.now() - parsed.fetchedAt < TTL_MS) {
        return { code: parsed.code, fetchedAt: parsed.fetchedAt };
      }
    }
  } catch {
    /* abaikan jika storage diblokir */
  }
  return null;
}

function writeStorage(userId: string, entry: CachedCode) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(entry));
  } catch {
    /* abaikan */
  }
}

export function getCachedReferralCode(userId?: string | null): string | null {
  if (!userId) return null;
  const fromMem = memCache.get(userId);
  if (fromMem && Date.now() - fromMem.fetchedAt < TTL_MS) return fromMem.code;
  const fromStore = readStorage(userId);
  if (fromStore) {
    memCache.set(userId, fromStore);
    return fromStore.code;
  }
  return null;
}

export async function prefetchMyReferralCode(userId?: string | null): Promise<string | null> {
  if (!userId) return null;
  const cached = getCachedReferralCode(userId);
  if (cached) return cached;

  const existing = inflight.get(userId);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const { data } = await getSession();
      const token = data.session?.access_token;
      if (!token) return null;
      const res = await fetch("/api/referral", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { code?: string };
      const code = typeof json.code === "string" ? json.code.trim().toUpperCase() : "";
      if (code.length < 4) return null;
      const entry: CachedCode = { code, fetchedAt: Date.now() };
      memCache.set(userId, entry);
      writeStorage(userId, entry);
      return code;
    } catch {
      return null;
    } finally {
      inflight.delete(userId);
    }
  })();

  inflight.set(userId, promise);
  return promise;
}

function isInternalHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === "ryukomik.com" || h.endsWith(".ryukomik.com")) return true;
  if (typeof window !== "undefined" && window.location?.hostname) {
    return h === window.location.hostname.toLowerCase();
  }
  return false;
}

/**
 * Menyisipkan `?ref=KODE` pada URL internal Ryukomik tanpa merusak parameter
 * atau hash yang sudah ada. Jika URL eksternal atau kode kosong, dikembalikan utuh.
 */
export function appendReferralParam(rawUrl: string, code?: string | null): string {
  const cleanCode = (code || "").trim().toUpperCase();
  if (!cleanCode || cleanCode.length < 4) return rawUrl;
  try {
    const base =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://ryukomik.com";
    const parsed = new URL(rawUrl, base);
    if (!isInternalHost(parsed.hostname)) return rawUrl;
    if (!parsed.searchParams.has("ref")) {
      parsed.searchParams.set("ref", cleanCode);
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}
