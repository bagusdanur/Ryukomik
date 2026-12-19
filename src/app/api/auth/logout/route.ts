import { NextResponse } from "next/server";

import { readAllCookies, revokeSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/social/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
  } catch {
    return NextResponse.json({ error: "bad_origin" }, { status: 400 });
  }

  const tokens = readAllCookies(request, SESSION_COOKIE);
  for (const token of tokens) {
    await revokeSession(token).catch(() => undefined);
  }

  const response = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  const cleared = sessionCookieOptions(new Date(0));
  response.cookies.set(SESSION_COOKIE, "", cleared);
  response.cookies.set("rk_access", "", { ...cleared, httpOnly: false });
  // Bersihkan juga cookie host-only lama bila masih tersisa di browser.
  if (cleared.domain) {
    const secureFlag = cleared.secure ? "; Secure" : "";
    response.headers.append(
      "Set-Cookie",
      `${SESSION_COOKIE}=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax${secureFlag}`,
    );
  }
  return response;
}
