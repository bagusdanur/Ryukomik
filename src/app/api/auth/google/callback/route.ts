import { NextResponse } from "next/server";

import {
  authBaseUrl,
  consumeOAuthState,
  exchangeGoogleCode,
  googleConfigured,
  resolveOAuthRedirectTarget,
  resolveOAuthReturnOrigin,
} from "@/lib/auth/google";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { upsertAuthUserFromGoogle } from "@/lib/auth/userStore";
import { socialQuery } from "@/lib/social/db";
import { applyReferralCode } from "@/lib/rewards/referral";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const base = authBaseUrl();
  if (!googleConfigured()) {
    return NextResponse.json(
      { error: "google_not_configured", message: "Login Google lokal belum diaktifkan." },
      { status: 503 },
    );
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  const errorParam = url.searchParams.get("error");

  if (errorParam) return NextResponse.redirect(`${base}/?login=error`);
  if (!code || !state) return NextResponse.redirect(`${base}/?login=error`);

  const pending = await consumeOAuthState(state);
  if (!pending) return NextResponse.redirect(`${base}/?login=error`);

  const returnOrigin = resolveOAuthReturnOrigin(pending.nextUrl, base);

  const identity = await exchangeGoogleCode(code, pending.verifier);
  if (!identity) return NextResponse.redirect(`${returnOrigin}/?login=error`);

  const user = await upsertAuthUserFromGoogle({
    sub: identity.sub,
    email: identity.email,
    name: identity.name,
    picture: identity.picture,
  });

  // Ban dicek di dua sumber: tabel auth lokal dan profil sosial (sumber
  // kebenaran otorisasi API selama masa transisi).
  const { rows: profileRows } = await socialQuery<{ is_banned: boolean | null; banned_until: string | null }>(
    "select is_banned, banned_until from social_profiles where user_id = $1 limit 1",
    [user.id],
  );
  const profile = profileRows[0];
  const bannedUntil = [user.banned_until, profile?.banned_until]
    .map((value) => (value ? new Date(value).getTime() : 0))
    .reduce((left, right) => Math.max(left, right), 0);
  if (profile?.is_banned || bannedUntil > Date.now()) {
    return NextResponse.redirect(`${returnOrigin}/?login=banned`);
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
  const { refreshToken, expiresAt } = await createSession(user.id, {
    userAgent: request.headers.get("user-agent"),
    ip,
  });

  const redirectTarget = resolveOAuthRedirectTarget(pending.nextUrl, base);
  const response = NextResponse.redirect(redirectTarget);

  // Jika user datang dari link undangan (?ref=CODE → cookie rk_ref), tempelkan pengundang
  const cookieHeader = request.headers.get("cookie") || "";
  const refMatch = cookieHeader.match(/(?:^|;\s*)rk_ref=([A-Za-z0-9]{4,16})/);
  if (refMatch?.[1]) {
    void applyReferralCode(user.id, refMatch[1]).catch(() => {});
    response.cookies.set("rk_ref", "", { path: "/", maxAge: 0 });
  }

  // Hanya refresh token yang disimpan di cookie — httpOnly, tidak bisa dibaca
  // JavaScript, jadi XSS tidak bisa mencurinya. Access token diminta klien ke
  // /api/auth/me dan disimpan di memori saja.
  response.cookies.set(SESSION_COOKIE, refreshToken, sessionCookieOptions(expiresAt));

  return response;
}
