import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { deleteR2Prefix, deleteR2File } from "@/lib/r2Storage";
import { verifyAdminRequest, adminErrorResponse } from "@/lib/adminApi";
import { revalidatePath, revalidateTag } from "next/cache";
import { enqueueProjectDiscordEvent } from "@/lib/projectDiscordEvents";
import { projectApiFetch, projectApiUrl } from "@/lib/projectApiServer";
import { withChapterBannerMerged } from "@/lib/chapterBannerMerge";

/**
 * Kirim pengumuman Discord untuk chapter yang baru terbit.
 * Chapter milik Scanlator masuk event `scanlator_*` (channel khusus + atribusi
 * tim); project admin tetap `chapter_published`. Satu sumber per aksi supaya
 * tidak ada pengumuman dobel.
 */
async function enqueueChapterEvent(slug: string, chapterNumber: number | null, chapterTitle: string) {
  const manga = await projectApiFetch<{ data?: Record<string, unknown> }>(
    `/admin/projects/by-slug/${encodeURIComponent(slug)}`,
  ).catch(() => null);
  const data = manga?.data;
  if (!data) return;
  // Chapter yang dipublikasikan selagi seri masih draft TIDAK dikirim ke Discord.
  // Notifikasi chapter hanya untuk seri yang sudah terbit; chapter lama yang
  // sudah keburu publish sebelum seri terbit tidak di-backfill saat seri dibuka.
  if (!data.is_published) return;
  if (["dropped", "cancelled"].includes(String(data.status || ""))) return;
  const snapshot = {
    slug: String(data.slug || slug),
    title: String(data.title || ""),
    cover_url: (data.cover_url as string | null) || "",
    description: String(data.description || ""),
    type: (data.type as string | null) || "",
    status: (data.status as string | null) || "",
    genres: Array.isArray(data.genres) ? (data.genres as string[]) : [],
  };
  const extra: Record<string, unknown> = { chapter_number: chapterNumber, chapter_title: chapterTitle };
  if (data.owner_user_id) {
    extra.scanlator_team = String(data.scanlator_team || data.scanlator_handle || "");
    extra.scanlator_handle = String(data.scanlator_handle || "");
    await enqueueProjectDiscordEvent("scanlator_chapter_published", snapshot, extra);
    return;
  }
  await enqueueProjectDiscordEvent("chapter_published", snapshot, extra);
}

function revalidateProjectContent(mangaSlug: string) {
  revalidateTag("source-project-pustaka", { expire: 0 });
  revalidateTag(`project-detail:${mangaSlug}`, { expire: 0 });
  revalidateTag("home-banner", { expire: 0 });
  revalidatePath("/", "page");
  revalidatePath(`/komik/project/${mangaSlug}`, "page");
  revalidatePath("/api/project/pustaka", "page");
}

function revalidateProjectChapter(mangaSlug: string, chapterNumber: string | number) {
  const chapter = `chapter-${chapterNumber}`;
  revalidateTag(`project-chapter:${mangaSlug}:${chapter}`, { expire: 0 });
  revalidatePath(`/chapter/project/${mangaSlug}/${chapter}`, "page");
  revalidatePath(`/api/project/chapter/${mangaSlug}/${chapter}`);
}

export async function GET(request: Request) {
  try {
    const admin = await verifyAdminRequest(request);
    if ("error" in admin) {
      return NextResponse.json({ error: admin.error }, { status: admin.status });
    }

    const { searchParams } = new URL(request.url);
    const mangaSlug = searchParams.get("manga_slug");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);

    if (!mangaSlug) {
      return NextResponse.json({ error: "manga_slug is required" }, { status: 400 });
    }

    const query = new URLSearchParams({ manga_slug: mangaSlug, page: String(page), limit: String(limit) });
    for (const key of ["search", "status"]) {
      const value = searchParams.get(key);
      if (value) query.set(key, value);
    }
    return NextResponse.json(await projectApiFetch(`/admin/chapters?${query}`));
  } catch (err: unknown) {
    return adminErrorResponse(err, "Gagal mengambil data chapter.");
  }
}

export async function POST(request: Request) {
  try {
    const admin = await verifyAdminRequest(request);
    if ("error" in admin) {
      return NextResponse.json({ error: admin.error }, { status: admin.status });
    }

    const body = await request.json();
    if (!projectApiUrl("/admin/chapters")) throw new Error("PROJECT_API_URL is not configured");
    const { manga_slug, chapter_number, title, image_urls, is_published = false } = body;

    if (!manga_slug || chapter_number == null) {
      return NextResponse.json({ error: "manga_slug and chapter_number are required" }, { status: 400 });
    }
    if (projectApiUrl("/admin/chapters")) {
      const result = await projectApiFetch<{data:any}>("/admin/chapters", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (result.data.is_published) {
        await enqueueChapterEvent(manga_slug, result.data.chapter_number ?? null, result.data.title || "").catch(() => undefined);
      }
      revalidateProjectContent(manga_slug); revalidateProjectChapter(manga_slug,result.data.chapter_number); return NextResponse.json(result, {status:201});
    }

    const { data, error } = await supabaseAdmin
      .from("project_chapters")
      .insert({
        manga_slug,
        chapter_number,
        title,
        image_urls: image_urls || [],
        is_published: Boolean(is_published),
      })
      .select()
      .single();

    if (error) throw error;

    // Update manga updated_at
    await supabaseAdmin
      .from("project_manga")
      .update({ updated_at: new Date().toISOString() })
      .eq("slug", manga_slug);

    const { data: manga, error: mangaError } = await supabaseAdmin
      .from("project_manga")
      .select("slug,title,cover_url,type,status,genres,is_published")
      .eq("slug", manga_slug)
      .single();
    if (mangaError) throw mangaError;
    if (data.is_published && manga.is_published && !["dropped", "cancelled"].includes(manga.status || "")) {
      await enqueueProjectDiscordEvent("chapter_published", manga, {
        chapter_number: data.chapter_number,
        chapter_title: data.title || "",
      });
    }

    revalidateProjectContent(manga_slug);
    revalidateProjectChapter(manga_slug, data.chapter_number);

    return NextResponse.json({ data });
  } catch (err: unknown) {
    return adminErrorResponse(err, "Gagal menambah data chapter.");
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await verifyAdminRequest(request);
    if ("error" in admin) {
      return NextResponse.json({ error: admin.error }, { status: admin.status });
    }

    const body = await request.json();
    const { id, manga_slug, chapter_number, title, image_urls, is_published } = body;

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }
    if (!projectApiUrl(`/admin/chapters/${id}`)) throw new Error("PROJECT_API_URL is not configured");
    if (projectApiUrl(`/admin/chapters/${id}`)) {
      const existing = await projectApiFetch<{data:any}>(`/admin/chapters/${id}`);
      // Whitelist ketat: form dashboard mengirim objek chapter utuh dari state,
      // jadi `review_status` / `pending_image_urls` tidak boleh ikut tersimpan.
      const payload: Record<string, unknown> = {};
      for (const [key, value] of Object.entries({ manga_slug, chapter_number, title, image_urls, is_published })) {
        if (value !== undefined) payload[key] = value;
      }
      // Tempel banner Scanlator di halaman terakhir begitu chapter dipublikasikan
      // (bukan overlay web) supaya ikut saat chapter di-mirror ke web lain.
      if (is_published === true && !existing.data?.is_published) {
        const provided = Array.isArray(image_urls)
          ? (image_urls as unknown[]).filter((url): url is string => typeof url === "string")
          : [];
        const source = provided.length
          ? provided
          : Array.isArray(existing.data?.image_urls)
            ? (existing.data.image_urls as string[])
            : [];
        // Tanpa guard ini, `withChapterBanner(undefined)` menghasilkan 1 banner
        // saja dan seluruh halaman chapter hilang.
        if (source.length === 0) {
          return NextResponse.json({ error: "Chapter tanpa gambar tidak dapat dipublikasikan." }, { status: 409 });
        }
        payload.image_urls = await withChapterBannerMerged(source);
      }
      const result = await projectApiFetch<{data:any}>(`/admin/chapters/${id}`, { method:"PATCH", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) });
      // File R2 TIDAK dihapus berdasarkan diff di sini: `image_urls` bisa berasal
      // dari state basi, sehingga gambar yang sedang tayang ikut terhapus.
      // Pembersihan file orphan ditangani cleanup-storage.
      if(!existing.data.is_published&&result.data.is_published){await enqueueChapterEvent(result.data.manga_slug, result.data.chapter_number ?? null, result.data.title || "").catch(()=>undefined);}
      revalidateProjectContent(result.data.manga_slug);revalidateProjectChapter(existing.data.manga_slug,existing.data.chapter_number);revalidateProjectChapter(result.data.manga_slug,result.data.chapter_number);return NextResponse.json(result);
    }

    const { data: existingChapter, error: fetchError } = await supabaseAdmin
      .from("project_chapters")
      .select("manga_slug, chapter_number, image_urls, is_published")
      .eq("id", id)
      .single();

    if (fetchError) throw fetchError;

    const { data, error } = await supabaseAdmin
      .from("project_chapters")
      .update({
        manga_slug,
        chapter_number,
        title,
        image_urls: image_urls || [],
        is_published: Boolean(is_published),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    if (!existingChapter.is_published && data.is_published) {
      const { data: manga } = await supabaseAdmin
        .from("project_manga")
        .select("slug,title,cover_url,type,status,genres,is_published")
        .eq("slug", manga_slug)
        .maybeSingle();
      if (manga?.is_published && !["dropped", "cancelled"].includes(manga.status || "")) {
        await enqueueProjectDiscordEvent("chapter_published", manga, {
          chapter_number: data.chapter_number,
          chapter_title: data.title || "",
        });
      }
    }

    // Hapus orphan files di R2
    if (existingChapter?.image_urls) {
      const oldUrls = existingChapter.image_urls as string[];
      const newUrls = (image_urls || []) as string[];
      const orphanUrls = oldUrls.filter((url) => !newUrls.includes(url));

      for (const url of orphanUrls) {
        try {
          const urlObj = new URL(url);
          const key = urlObj.pathname.substring(1); // Hapus leading slash
          if (key.startsWith("chapters/")) {
            await deleteR2File(key);
            console.log(`[R2] Deleted orphan file: ${key}`);
          }
        } catch (e) {
          console.error(`[R2] Gagal memparsing URL orphan: ${url}`, e);
        }
      }
    }

    revalidateProjectContent(manga_slug);
    revalidateProjectChapter(existingChapter.manga_slug, existingChapter.chapter_number);
    revalidateProjectChapter(manga_slug, data.chapter_number);

    return NextResponse.json({ data });
  } catch (err: unknown) {
    return adminErrorResponse(err, "Gagal update data chapter.");
  }
}

export async function DELETE(request: Request) {
  try {
    const admin = await verifyAdminRequest(request);
    if ("error" in admin) {
      return NextResponse.json({ error: admin.error }, { status: admin.status });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "ID is required" }, { status: 400 });
    }
    if (!projectApiUrl(`/admin/chapters/${id}`)) throw new Error("PROJECT_API_URL is not configured");
    if (projectApiUrl(`/admin/chapters/${id}`)) {
      const existing=await projectApiFetch<{data:any}>(`/admin/chapters/${id}`);await deleteR2Prefix(`chapters/${existing.data.manga_slug}/${existing.data.chapter_number}/`);await projectApiFetch(`/admin/chapters/${id}`,{method:'DELETE'});revalidateProjectContent(existing.data.manga_slug);revalidateProjectChapter(existing.data.manga_slug,existing.data.chapter_number);return NextResponse.json({success:true});
    }

    // 1. Ambil data chapter untuk dapat manga_slug & chapter_number
    const { data: chapter, error: fetchError } = await supabaseAdmin
      .from("project_chapters")
      .select("manga_slug, chapter_number")
      .eq("id", id)
      .single();

    if (fetchError) throw fetchError;

    // 2. Hapus R2 files untuk chapter ini
    await deleteR2Prefix(`chapters/${chapter.manga_slug}/${chapter.chapter_number}/`);

    // 3. Hapus chapter dari Supabase
    const { error: deleteError } = await supabaseAdmin
      .from("project_chapters")
      .delete()
      .eq("id", id);

    if (deleteError) throw deleteError;

    revalidateProjectContent(chapter.manga_slug);
    revalidateProjectChapter(chapter.manga_slug, chapter.chapter_number);

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return adminErrorResponse(err, "Gagal menghapus data chapter.");
  }
}
