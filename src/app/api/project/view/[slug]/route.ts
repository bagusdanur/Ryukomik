import { createHmac } from "crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { projectApiUrl } from "@/lib/projectApiServer";
import { SITE_HOST } from "@/lib/canonicalUrl";

// Slug project lama bisa berakhir dengan tanda hubung karena judul dipotong
// saat dibuat. Tetap batasi hanya huruf/angka/tanda hubung.
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/i;
const VISITOR_ID_PATTERN = /^[a-f0-9-]{36}$/i;
const CHAPTER_PATTERN = /^\d+(?:\.\d+)?$/;

export async function POST(
  request: Request,
  props: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await props.params;
    if (!SLUG_PATTERN.test(slug)) {
      return NextResponse.json({ error: "Slug tidak valid" }, { status: 400 });
    }

    const origin = request.headers.get("origin");
    const allowedHosts = new Set(["ryukomik.com", "www.ryukomik.com", "v1.ryukomik.com", SITE_HOST]);
    if (origin) {
      const originHost = new URL(origin).hostname.toLowerCase();
      const isDevLocal = process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1"].includes(originHost);
      if (!allowedHosts.has(originHost) && !isDevLocal) {
        return NextResponse.json({ error: "Origin tidak diizinkan" }, { status: 403 });
      }
    }

    const payload = await request.json().catch(() => null);
    const visitorId = typeof payload?.visitorId === "string" ? payload.visitorId : "";
    const chapterNumber = String(payload?.chapterNumber || "").trim();
    if (!VISITOR_ID_PATTERN.test(visitorId)) {
      return NextResponse.json({ error: "Visitor tidak valid" }, { status: 400 });
    }
    if (!CHAPTER_PATTERN.test(chapterNumber)) {
      return NextResponse.json({ error: "Chapter tidak valid" }, { status: 400 });
    }

    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!secret) {
      return NextResponse.json({ error: "Analytics belum dikonfigurasi" }, { status: 503 });
    }

    const visitorHash = createHmac("sha256", secret).update(visitorId).digest("hex");
    const projectUrl = projectApiUrl(
      `/projects/${encodeURIComponent(slug)}/chapters/${encodeURIComponent(chapterNumber)}/view`,
    );
    if (projectUrl) {
      await fetch(projectUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ viewerHash: visitorHash }) });
      return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
    }
    const { error } = await supabaseAdmin.rpc("record_project_view", {
      p_manga_slug: slug,
      p_visitor_hash: visitorHash,
    });
    if (error) throw error;

    return new NextResponse(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    // Analytics must never interrupt the reader experience.
    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }
}
