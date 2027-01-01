import { NextResponse } from "next/server";
import { SITE_HOST } from "@/lib/canonicalUrl";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store, max-age=0",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function HEAD() {
  return new NextResponse(null, { status: 200, headers: CORS_HEADERS });
}

export function GET() {
  return NextResponse.json(
    { ok: true, status: "online", host: SITE_HOST, ts: Date.now() },
    { status: 200, headers: CORS_HEADERS },
  );
}
