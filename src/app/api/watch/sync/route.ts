import { NextResponse } from "next/server";
import { assertSameOrigin, requireUserId } from "@/lib/social/auth";
import { authErrorResponse } from "@/lib/social/authResponse";
import { socialQuery } from "@/lib/social/db";
import { socialLimit } from "@/lib/social/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BOOKMARKS = 300;
const MAX_HISTORY = 200;

const VALID_BOOKMARK_TYPES = new Set(["anime", "donghua"]);
const VALID_BOOKMARK_STATUSES = new Set(["watching", "plan", "completed"]);
const VALID_HISTORY_TYPES = new Set(["anime", "donghua", "hentai"]);

type SanitizedBookmark = {
  key: string;
  type: "anime" | "donghua";
  slug: string;
  title: string;
  thumbnail: string | null;
  status: "watching" | "plan" | "completed";
  addedAt: number;
  updatedAt: number;
};

type SanitizedHistory = {
  key: string;
  seriesSlug: string;
  title: string;
  thumbnail: string | null;
  episodeSlug: string;
  episodeLabel: string | null;
  type: "anime" | "donghua" | "hentai";
  updatedAt: number;
};

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanThumbnail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, 1500);
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) return trimmed;
  return null;
}

function cleanTimestamp(value: unknown, fallback: number): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.floor(num);
}

function sanitizeBookmarks(raw: unknown): SanitizedBookmark[] {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  const byKey = new Map<string, SanitizedBookmark>();

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const type = typeof obj.type === "string" && VALID_BOOKMARK_TYPES.has(obj.type)
      ? (obj.type as "anime" | "donghua")
      : null;
    const slug = cleanText(obj.slug, 200);
    const title = cleanText(obj.title, 260);
    if (!type || !slug || !title) continue;

    const key = `${type}:${slug}`;
    const status =
      typeof obj.status === "string" && VALID_BOOKMARK_STATUSES.has(obj.status)
        ? (obj.status as "watching" | "plan" | "completed")
        : "watching";
    const updatedAt = cleanTimestamp(obj.updatedAt, now);
    const addedAt = cleanTimestamp(obj.addedAt, updatedAt);

    const existing = byKey.get(key);
    if (!existing || updatedAt >= existing.updatedAt) {
      byKey.set(key, {
        key,
        type,
        slug,
        title,
        thumbnail: cleanThumbnail(obj.thumbnail),
        status,
        addedAt,
        updatedAt,
      });
    }
  }

  return Array.from(byKey.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_BOOKMARKS);
}

function sanitizeHistory(raw: unknown): SanitizedHistory[] {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  const byKey = new Map<string, SanitizedHistory>();

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const type =
      typeof obj.type === "string" && VALID_HISTORY_TYPES.has(obj.type)
        ? (obj.type as "anime" | "donghua" | "hentai")
        : "anime";
    const episodeSlug = cleanText(obj.episodeSlug, 240);
    const seriesSlug = cleanText(obj.seriesSlug, 240) || episodeSlug;
    const title = cleanText(obj.title, 260);
    if (!episodeSlug || !title) continue;

    const key = cleanText(obj.key, 260) || seriesSlug;
    const updatedAt = cleanTimestamp(obj.updatedAt, now);

    const existing = byKey.get(key);
    if (!existing || updatedAt >= existing.updatedAt) {
      byKey.set(key, {
        key,
        seriesSlug,
        title,
        thumbnail: cleanThumbnail(obj.thumbnail),
        episodeSlug,
        episodeLabel: cleanText(obj.episodeLabel, 80) || null,
        type,
        updatedAt,
      });
    }
  }

  return Array.from(byKey.values())
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_HISTORY);
}

/**
 * GET /api/watch/sync
 * Tarik Watchlist (Bookmark Tonton) + Riwayat Tonton user dari Postgres VPS.
 */
export async function GET(request: Request) {
  try {
    const userId = await requireUserId(request);
    const { rows } = await socialQuery<{
      bookmarks: SanitizedBookmark[] | null;
      history: SanitizedHistory[] | null;
      updated_at: string;
    }>(
      "select bookmarks, history, updated_at from watch_user_sync where user_id = $1",
      [userId],
    );
    const row = rows[0];
    return NextResponse.json(
      {
        success: true,
        bookmarks: Array.isArray(row?.bookmarks) ? row.bookmarks : [],
        history: Array.isArray(row?.history) ? row.history : [],
        updatedAt: row?.updated_at ?? null,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    console.error("[watch-sync GET] gagal:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Gagal memuat sinkronisasi tontonan." }, { status: 500 });
  }
}

/**
 * POST /api/watch/sync
 * Simpan Watchlist + Riwayat Tonton user (1 query UPSERT ringan).
 */
export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireUserId(request);
    if (!socialLimit(request, userId, 60)) {
      return NextResponse.json({ error: "Terlalu sering menyinkronkan." }, { status: 429 });
    }

    const body = (await request.json().catch(() => null)) as {
      bookmarks?: unknown;
      history?: unknown;
    } | null;

    const bookmarks = sanitizeBookmarks(body?.bookmarks);
    const history = sanitizeHistory(body?.history);

    const { rows } = await socialQuery<{ updated_at: string }>(
      `insert into watch_user_sync (user_id, bookmarks, history, updated_at)
       values ($1, $2::jsonb, $3::jsonb, now())
       on conflict (user_id) do update
         set bookmarks = excluded.bookmarks,
             history = excluded.history,
             updated_at = now()
       returning updated_at`,
      [userId, JSON.stringify(bookmarks), JSON.stringify(history)],
    );

    return NextResponse.json(
      {
        success: true,
        bookmarkCount: bookmarks.length,
        historyCount: history.length,
        updatedAt: rows[0]?.updated_at ?? new Date().toISOString(),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const authResponse = authErrorResponse(error);
    if (authResponse) return authResponse;
    console.error("[watch-sync POST] gagal:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Gagal menyinkronkan tontonan." }, { status: 500 });
  }
}
