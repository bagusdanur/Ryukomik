import { NextResponse } from "next/server";

import {
  buildGoogleAuthUrl,
  buildOAuthNextUrl,
  createOAuthState,
  googleConfigured,
  resolveRequestOrigin,
} from "@/lib/auth/google";

export const dynamic = "force-dynamic";

// Batasi pembuatan state per IP: mencegah pengisian tabel / spam redirect.
const WINDOW_MS = 60_000;
// CGNAT: banyak pengguna bisa berbagi satu IP. 10/menit terlalu ketat dan
// membuat login "diam-diam" gagal (429 JSON).
const MAX_PER_WINDOW = 40;
const hits = new Map<string, { count: number; resetAt: number }>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now > entry.resetAt) {
    hits.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    if (hits.size > 5000) hits.clear();
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
}

export async function GET(request: Request) {
  if (!googleConfigured()) {
    return NextResponse.json(
      { error: "google_not_configured", message: "Login Google lokal belum diaktifkan." },
      { status: 503 },
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  if (rateLimited(ip)) {
    const origin = resolveRequestOrigin(request);
    // Kembali ke halaman asal dengan pesan, bukan JSON mentah.
    return NextResponse.redirect(`${origin}/?login=busy`);
  }

  const url = new URL(request.url);
  const requested = url.searchParams.get("next") || "/";
  // Simpan origin subdomain tepercaya (mis. v1.ryukomik.com) supaya callback kembali ke asal.
  const next = buildOAuthNextUrl(request, requested);

  const { state, challenge } = await createOAuthState(next);
  return NextResponse.redirect(buildGoogleAuthUrl(state, challenge));
}
