"use client";

// Satu sumber state + aksi untuk seluruh Scanlator Studio.
// Semua pemanggilan API terpusat di sini; komponen tab hanya mengurus tampilan.

import { useCallback, useEffect, useState } from "react";
import { CHAPTER_BANNER_URL } from "@/lib/chapterBanner";
import { toWebp } from "@/utils/toWebp";
import { fetchRetry429, formatSize, getAccessToken, withBust } from "./lib";
import type {
  EditChapter,
  HistoryChapter,
  PreviewChapter,
  Profile,
  StudioChapter,
  StudioQuota,
  StudioStats,
  StudioTab,
  UploadProgress,
  Work,
} from "./types";
import { TABS } from "./types";

export function useStudio() {
  const [tab, setTab] = useState<StudioTab>("ringkasan");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  const [loading, setLoading] = useState(true);
  const [needLogin, setNeedLogin] = useState(false);
  const [notScanlator, setNotScanlator] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [quota, setQuota] = useState<StudioQuota | null>(null);
  const [stats, setStats] = useState<StudioStats | null>(null);

  const [teamName, setTeamName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [bio, setBio] = useState("");
  const [dana, setDana] = useState("");
  const [trakteer, setTrakteer] = useState("");
  const [tako, setTako] = useState("");
  const [lain, setLain] = useState("");
  const [cDc, setCDc] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("Manhwa");
  const [genres, setGenres] = useState("");
  const [isAdult, setIsAdult] = useState(false);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [busySeries, setBusySeries] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [chapterSlug, setChapterSlug] = useState("");
  const [chapterNumber, setChapterNumber] = useState("");
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterImages, setChapterImages] = useState<string[]>([]);
  const [uploadingChapter, setUploadingChapter] = useState(false);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [busyChapter, setBusyChapter] = useState(false);
  const [mode, setMode] = useState<"seri" | "chapter">("seri");

  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [chapters, setChapters] = useState<StudioChapter[]>([]);
  const [chapterViews, setChapterViews] = useState<Record<number, number>>({});
  const [cleaning, setCleaning] = useState(false);
  const [chapterBytes, setChapterBytes] = useState(0);
  const [topChapter, setTopChapter] = useState<{ chapter_number: number; views: number } | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAuthor, setEditAuthor] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editType, setEditType] = useState("Manhwa");
  const [editGenres, setEditGenres] = useState("");
  const [editAdult, setEditAdult] = useState(false);
  const [editCover, setEditCover] = useState("");
  const [editCoverUploading, setEditCoverUploading] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [chapterDraft, setChapterDraft] = useState<Record<string, string>>({});
  const [projectTab, setProjectTab] = useState<"detail" | "chapter">("detail");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [editChapter, setEditChapter] = useState<EditChapter | null>(null);
  const [previewChapter, setPreviewChapter] = useState<PreviewChapter | null>(null);
  const [previewBust, setPreviewBust] = useState(0);
  const [editBust, setEditBust] = useState(0);
  const [savingPages, setSavingPages] = useState(false);
  const [historyChapter, setHistoryChapter] = useState<HistoryChapter | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Kunci scroll halaman di belakang saat modal terbuka.
  useEffect(() => {
    const open = Boolean(editChapter || previewChapter || historyChapter);
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [editChapter, previewChapter, historyChapter]);

  const token = useCallback(async () => getAccessToken(), []);

  // Tab RAW hanya untuk akun yang diizinkan admin; server tetap memeriksa izin.
  const tabs = profile?.raw_access ? [...TABS, { id: "raw" as StudioTab, label: "RAW" }] : TABS;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const t = await getAccessToken();
      if (!t) { setNeedLogin(true); return; }
      const [pRes, wRes] = await Promise.all([
        fetch("/api/scanlator/profile", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" }),
        fetch("/api/scanlator/series", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" }),
      ]);
      if (pRes.status === 401) {
        // Sesi kedaluwarsa: jangan biarkan data lama tampil seolah masih login.
        setProfile(null); setWorks([]); setChapters([]); setStats(null); setQuota(null);
        setNeedLogin(true);
        return;
      }
      if (pRes.status === 403) { setNotScanlator(true); setProfile(null); setWorks([]); return; }
      if (pRes.ok) {
        const json = (await pRes.json()) as { profile?: Profile | null };
        if (!json.profile) {
          // User dihapus/dicabut admin: jangan biarkan sisa data lama tampil.
          setProfile(null); setWorks([]); setChapters([]); setStats(null); setQuota(null);
          setNotScanlator(true);
          return;
        }
        const p = json.profile;
        setProfile(p);
        setTeamName(p.team_name || "");
        setAvatarUrl(p.avatar_url || "");
        setBio(p.bio || "");
        setDana(p.support_dana || "");
        setTrakteer(p.support_trakteer || "");
        setTako(p.support_tako || "");
        setLain(p.support_url_lain || "");
        setCDc(p.contact_discord || "");
      }
      if (wRes.ok) setWorks(((await wRes.json()) as { works?: Work[] }).works || []);

      const sRes = await fetch("/api/scanlator/stats", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" }).catch(() => null);
      if (sRes?.ok) setStats((await sRes.json()) as StudioStats);

      const qRes = await fetch("/api/scanlator/quota", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" }).catch(() => null);
      if (qRes?.ok) setQuota((await qRes.json()) as StudioQuota);
    } catch {
      setError("Gagal memuat studio.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true); setError(""); setNotice("");
    try {
      const t = await token();
      const res = await fetch("/api/scanlator/profile", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          team_name: teamName, bio, avatar_url: avatarUrl,
          support_dana: dana, support_trakteer: trakteer, support_tako: tako, support_url_lain: lain,
          contact_discord: cDc,
        }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal menyimpan."); return; }
      setNotice("Perubahan tersimpan.");
      await load();
    } finally { setSavingProfile(false); }
  };

  /**
   * Upload seperti dashboard Project: minta presigned URL, unggah langsung ke
   * R2 dari browser. Kalau R2 menolak (CORS), baru lewat server sebagai cadangan.
   */
  const uploadImage = async (
    rawFile: File,
    kind: "cover" | "chapter" | "avatar",
    slug: string,
    onPrepared?: (savedBytes: number) => void,
  ) => {
    const t = await token();
    // WebP kualitas 95 tanpa ubah dimensi (mengikuti converter RyukomikBot).
    const webp = await toWebp(rawFile);
    const file = webp.file;
    if (webp.converted) onPrepared?.(webp.originalBytes - webp.bytes);

    // Watermark tidak lagi ditambahkan sistem — tim Scanlator mengedit
    // watermark mereka sendiri. Semua gambar lewat presigned URL.
    try {
      const presignRes = await fetchRetry429(
        "/api/scanlator/presign-upload",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
          body: JSON.stringify({ filename: file.name, contentType: file.type || "image/webp", slug, kind, size: file.size }),
        },
        (seconds) => setProgress((p) => (p ? { ...p, currentName: `menunggu ${seconds}s — batas permintaan, lanjut otomatis…` } : p)),
      );
      const presign = (await presignRes.json().catch(() => null)) as
        | { presignedUrl?: string; publicUrl?: string; key?: string; error?: string }
        | null;
      if (!presignRes.ok) throw new Error(presign?.error || `Gagal menyiapkan upload (${presignRes.status}).`);

      if (presign?.presignedUrl && presign.publicUrl) {
        // Koneksi mobile bisa terputus di tengah — coba beberapa kali sebelum
        // menyerah dan turun ke jalur server.
        let put: Response | null = null;
        for (let attempt = 0; attempt < 3 && !(put && put.ok); attempt += 1) {
          put = await fetch(presign.presignedUrl, {
            method: "PUT",
            headers: { "Content-Type": file.type || "image/webp" },
            body: file,
          }).catch(() => null);
          if ((!put || !put.ok) && attempt < 2) {
            await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
          }
        }
        if (put?.ok) {
          // Lepas slot reservasi kuota (kalau gagal, slot kedaluwarsa sendiri 30 menit).
          void fetchRetry429("/api/scanlator/upload-commit", {
            method: "POST",
            headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
            body: JSON.stringify({ key: presign.key }),
          }).catch(() => undefined);
          return presign.publicUrl;
        }
      }
    } catch (err) {
      // Lanjut ke jalur server di bawah.
      if (err instanceof Error && /Kuota storage habis/i.test(err.message)) throw err;
    }

    // Jalur cadangan: unggah lewat server. Dicoba 2x karena "Failed to fetch"
    // biasanya koneksi terputus, bukan file yang bermasalah.
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("kind", kind);
        fd.append("slug", slug);
        const res = await fetchRetry429("/api/scanlator/upload-image", { method: "POST", headers: { Authorization: `Bearer ${t}` }, body: fd });
        const json = (await res.json().catch(() => null)) as { success?: boolean; url?: string; error?: string } | null;
        if (!res.ok || !json?.success || !json.url) throw new Error(json?.error || "Upload gagal.");
        return json.url;
      } catch (err) {
        lastError = err;
        if (attempt < 1) await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Upload gagal.");
  };

  const cleanupStorage = async () => {
    if (!window.confirm("Hapus file gambar yang tidak dipakai chapter mana pun? File yang masih dipakai tidak disentuh.")) return;
    setCleaning(true); setError(""); setNotice("");
    try {
      const t = await token();
      const res = await fetch("/api/scanlator/cleanup-storage", { method: "POST", headers: { Authorization: `Bearer ${t}` } });
      const json = (await res.json().catch(() => null)) as { success?: boolean; deleted?: number; freedBytes?: number; error?: string } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal membersihkan storage."); return; }
      const freed = ((json.freedBytes || 0) / (1024 * 1024)).toFixed(1);
      setNotice(json.deleted ? `${json.deleted} file tak terpakai dihapus · ${freed} MB kembali.` : "Tidak ada file tak terpakai.");
      const qRes = await fetch("/api/scanlator/quota", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" });
      if (qRes.ok) setQuota(await qRes.json());
    } catch {
      setError("Gagal membersihkan storage.");
    } finally {
      setCleaning(false);
    }
  };

  const createSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusySeries(true); setError(""); setNotice("");
    try {
      const t = await token();
      const res = await fetch("/api/scanlator/series", {
        method: "POST",
        headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          title, author, cover_url: coverUrl, description, type, is_adult: isAdult,
          rights_confirmed: rightsConfirmed,
          genres: genres.split(",").map((g) => g.trim()).filter(Boolean),
        }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal membuat seri."); return; }
      setNotice("Seri terkirim — menunggu review admin.");
      setTitle(""); setAuthor(""); setCoverUrl(""); setDescription(""); setGenres(""); setIsAdult(false); setRightsConfirmed(false);
      await load();
    } finally { setBusySeries(false); }
  };

  const onAvatarFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingAvatar(true); setError("");
    try { setAvatarUrl(await uploadImage(file, "avatar", profile?.handle || "group")); }
    catch (err) { setError(err instanceof Error ? err.message : "Upload foto grup gagal."); }
    finally { setUploadingAvatar(false); }
  };

  const onCoverFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingCover(true); setError("");
    try { setCoverUrl(await uploadImage(file, "cover", profile?.handle || "cover")); }
    catch (err) { setError(err instanceof Error ? err.message : "Upload cover gagal."); }
    finally { setUploadingCover(false); }
  };

  /** Ganti cover dari tab Detail project (project yang sudah ada). */
  const onEditCoverFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setEditCoverUploading(true); setError("");
    try { setEditCover(await uploadImage(file, "cover", profile?.handle || "cover")); }
    catch (err) { setError(err instanceof Error ? err.message : "Upload cover gagal."); }
    finally { setEditCoverUploading(false); }
  };

  const onChapterFiles = (files: FileList | null) => {
    if (!files?.length) return;
    void uploadBatch(Array.from(files));
  };

  const uploadBatch = async (input: File[]) => {
    if (!input.length) return;
    // Urutkan seperti dashboard Project: p1, p2, p10 — bukan p1, p10, p2.
    const list = [...input].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
    setUploadingChapter(true); setError(""); setNotice("");
    const startedAt = Date.now();
    setProgress({ total: list.length, done: 0, failed: [], failedFiles: [], currentName: "", savedBytes: 0, startedAt });

    for (let i = 0; i < list.length; i++) {
      const original = list[i];
      setProgress((p) => (p ? { ...p, currentName: original.name } : p));
      try {
        const url = await uploadImage(
          original,
          "chapter",
          chapterSlug || profile?.handle || "chapter",
          (saved) => setProgress((p) => (p ? { ...p, savedBytes: p.savedBytes + saved } : p)),
        );
        setChapterImages((prev) => [...prev, url]);
        setChapterBytes((n) => n + original.size);
        setProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
      } catch (err) {
        const reason = err instanceof Error ? err.message : "Gagal upload";
        setProgress((p) => (p ? { ...p, failed: [...p.failed, { name: original.name, reason }], failedFiles: [...p.failedFiles, original] } : p));
        // Kuota habis: hentikan sisa antrean, tapi catat sisanya sebagai gagal
        // supaya progress tidak macet di "17/27" dan tombol Ulangi memuat semua.
        if (/kuota/i.test(reason)) {
          const rest = list.slice(i + 1);
          if (rest.length) {
            setProgress((p) =>
              p
                ? {
                    ...p,
                    failed: [
                      ...p.failed,
                      ...rest.map((f) => ({ name: f.name, reason: "Dilewati — kuota storage habis" })),
                    ],
                    failedFiles: [...p.failedFiles, ...rest],
                  }
                : p,
            );
          }
          break;
        }
      }
    }
    setUploadingChapter(false);
    setProgress((p) => (p ? { ...p, currentName: "" } : p));
    // Angka kuota berubah setelah upload — ambil ulang.
    void token().then((t) => fetch("/api/scanlator/quota", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" }))
      .then((r) => (r.ok ? r.json() : null))
      .then((q) => { if (q) setQuota(q as StudioQuota); })
      .catch(() => undefined);
  };

  const createChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyChapter(true); setError(""); setNotice("");
    try {
      const t = await token();
      const res = await fetchRetry429(`/api/scanlator/series/${encodeURIComponent(chapterSlug)}/chapter`, {
        method: "POST",
        headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
        body: JSON.stringify({ chapter_number: Number(chapterNumber), title: chapterTitle, image_urls: chapterImages }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal mengunggah chapter."); return; }
      const sentSlug = chapterSlug;
      setNotice(`Chapter ${chapterNumber} terkirim.`);
      setChapterNumber(""); setChapterTitle(""); setChapterImages([]); setChapterBytes(0); setProgress(null);
      if (sentSlug) {
        setMode("chapter");
        setTab("karya");
        await openProject(sentSlug, true);
        setProjectTab("chapter");
      }
    } finally { setBusyChapter(false); }
  };

  const openProject = async (slug: string, force = false) => {
    if (openSlug === slug && !force) { setOpenSlug(null); return; }
    setOpenSlug(slug); setDetailLoading(true); setChapters([]); setProjectTab("detail");
    try {
      const t = await token();
      const res = await fetch(`/api/scanlator/series/${encodeURIComponent(slug)}`, { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as {
          project: { title: string; author: string | null; description: string | null; type: string | null; genres: unknown; is_adult: boolean; cover_url: string | null };
          chapters: StudioChapter[];
        };
        setEditTitle(json.project.title || "");
        setEditAuthor(json.project.author || "");
        setEditDesc(json.project.description || "");
        setEditType(json.project.type || "Manhwa");
        setEditGenres(Array.isArray(json.project.genres) ? (json.project.genres as string[]).join(", ") : "");
        setEditAdult(Boolean(json.project.is_adult));
        setEditCover(typeof json.project.cover_url === "string" ? json.project.cover_url : "");
        setChapters(json.chapters || []);
      }

      const statsRes = await fetch(`/api/scanlator/chapter-stats?slug=${encodeURIComponent(slug)}`, {
        headers: { Authorization: `Bearer ${t}` },
        cache: "no-store",
      }).catch(() => null);
      if (statsRes?.ok) {
        const s = (await statsRes.json().catch(() => null)) as
          | { chapters?: Array<{ chapter_number: number; views: number }>; top?: { chapter_number: number; views: number } | null }
          | null;
        const map: Record<number, number> = {};
        for (const c of s?.chapters || []) map[c.chapter_number] = c.views;
        setChapterViews(map);
        setTopChapter(s?.top || null);
      }
    } catch { setError("Gagal memuat detail project."); }
    finally { setDetailLoading(false); }
  };

  const saveProjectEdit = async () => {
    if (!openSlug) return;
    setSavingEdit(true); setError(""); setNotice("");
    try {
      const t = await token();
      const res = await fetch(`/api/scanlator/series/${encodeURIComponent(openSlug)}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle, author: editAuthor, description: editDesc, type: editType, is_adult: editAdult,
          cover_url: editCover,
          genres: editGenres.split(",").map((g) => g.trim()).filter(Boolean),
        }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal menyimpan."); return; }
      setNotice("Perubahan tersimpan.");
      await load();
    } finally { setSavingEdit(false); }
  };

  const removeProject = async (slug: string, titleValue: string) => {
    if (!window.confirm(`Hapus project "${titleValue}"? Project akan diturunkan dari situs.`)) return;
    setError(""); setNotice("");
    try {
      const t = await token();
      const res = await fetch(`/api/scanlator/series/${encodeURIComponent(slug)}`, { method: "DELETE", headers: { Authorization: `Bearer ${t}` } });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal menghapus."); return; }
      setNotice("Project dihapus.");
      setOpenSlug(null); setChapters([]); setChapterViews({}); setTopChapter(null);
      await load();
    } catch { setError("Gagal menghapus project."); }
  };

  const moveImage = (from: number, to: number) => {
    setChapterImages((prev) => {
      if (to < 0 || to >= prev.length || from === to) return prev;
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const removeChapter = async (chapterId: string, number: number) => {
    if (!openSlug) return;
    const target = chapters.find((c) => c.id === chapterId);
    const publishedNow = Boolean(target?.is_published);
    const message = publishedNow
      ? `Chapter ${number} SUDAH TERBIT.\n\nKalau dihapus: pembaca kehilangan chapter ini, gambarnya dihapus permanen dari storage, dan kalau ini chapter terbit terakhir, seri otomatis diturunkan jadi draft.\n\nLanjut hapus?`
      : `Hapus chapter ${number}? Gambar chapter ini ikut dihapus dari storage.`;
    if (!window.confirm(message)) return;
    setError(""); setNotice("");
    try {
      const t = await token();
      const suffix = publishedNow ? "?confirm=published" : "";
      const res = await fetch(`/api/scanlator/series/${encodeURIComponent(openSlug)}/chapter/${chapterId}${suffix}`, { method: "DELETE", headers: { Authorization: `Bearer ${t}` } });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string; seriesUnpublished?: boolean } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal menghapus chapter."); return; }
      setChapters((prev) => prev.filter((c) => c.id !== chapterId));
      setNotice(
        json.seriesUnpublished
          ? `Chapter ${number} dihapus. Seri dikembalikan ke draft karena tidak ada chapter terbit tersisa.`
          : `Chapter ${number} dihapus.`,
      );
      if (json.seriesUnpublished) await load();
    } catch { setError("Gagal menghapus chapter."); }
  };

  const loadChapter = async (chapterId: string, number: number, titleValue: string | null) => {
    if (!openSlug) return null;
    setError(""); setNotice("");
    try {
      const t = await token();
      const res = await fetch(`/api/scanlator/series/${encodeURIComponent(openSlug)}/chapter/${chapterId}`, {
        headers: { Authorization: `Bearer ${t}` },
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; chapter?: { image_urls?: string[] }; error?: string } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal memuat chapter."); return null; }
      // Banner promosi dipasang otomatis saat terbit — jangan tampil di editor
      // supaya tidak bisa dihapus/dipindah dan jumlah halaman tetap benar.
      const images = (json.chapter?.image_urls || []).filter((url) => url !== CHAPTER_BANNER_URL);
      return { id: chapterId, number, titles: titleValue || "", images };
    } catch {
      setError("Gagal memuat chapter.");
      return null;
    }
  };

  const openChapterEditor = async (chapterId: string, number: number, titleValue: string | null) => {
    const data = await loadChapter(chapterId, number, titleValue);
    if (data) { setEditBust(Date.now()); setEditChapter(data); }
  };

  const openChapterPreview = async (chapterId: string, number: number, titleValue: string | null) => {
    const data = await loadChapter(chapterId, number, titleValue);
    if (data) { setPreviewBust(Date.now()); setPreviewChapter({ number, title: titleValue, images: data.images }); }
  };

  const moveEditImage = (from: number, to: number) => {
    setEditChapter((prev) => {
      if (!prev) return prev;
      if (to < 0 || to >= prev.images.length || from === to) return prev;
      const images = [...prev.images];
      const [item] = images.splice(from, 1);
      images.splice(to, 0, item);
      return { ...prev, images };
    });
  };

  const saveChapterPages = async () => {
    if (!openSlug || !editChapter) return;
    if (editChapter.images.length === 0) { setError("Chapter minimal punya 1 gambar."); return; }
    setSavingPages(true); setError(""); setNotice("");
    try {
      const t = await token();
      const res = await fetch(`/api/scanlator/series/${encodeURIComponent(openSlug)}/chapter/${editChapter.id}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
        body: JSON.stringify({ image_urls: editChapter.images }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; reviewRequired?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal menyimpan halaman."); return; }

      if (json.reviewRequired) {
        setNotice(`Revisi chapter ${editChapter.number} dikirim — menunggu ACC admin. Pembaca masih melihat versi lama.`);
      } else {
        setChapters((prev) => prev.map((c) => (c.id === editChapter.id ? { ...c, pages: editChapter.images.length } : c)));
        setNotice(`Halaman chapter ${editChapter.number} disimpan (${editChapter.images.length} gambar).`);
      }
      setEditChapter(null);
    } catch {
      setError("Gagal menyimpan halaman.");
    } finally {
      setSavingPages(false);
    }
  };

  const openChapterHistory = async (chapterId: string, number: number) => {
    if (!openSlug) return;
    setLoadingHistory(true); setError("");
    try {
      const t = await token();
      const res = await fetch(`/api/scanlator/series/${encodeURIComponent(openSlug)}/chapter/${chapterId}/revisions`, {
        headers: { Authorization: `Bearer ${t}` },
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as
        | { success?: boolean; revisions?: HistoryChapter["items"]; error?: string }
        | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal memuat riwayat."); return; }
      setHistoryChapter({ number, items: json.revisions || [] });
    } catch {
      setError("Gagal memuat riwayat.");
    } finally {
      setLoadingHistory(false);
    }
  };

  const saveChapterTitle = async (chapterId: string) => {
    if (!openSlug) return;
    const nextTitle = (chapterDraft[chapterId] || "").trim();
    if (!nextTitle) { setError("Judul chapter tidak boleh kosong."); return; }
    setError(""); setNotice("");
    try {
      const t = await token();
      const res = await fetch(`/api/scanlator/series/${encodeURIComponent(openSlug)}/chapter/${chapterId}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
        body: JSON.stringify({ title: nextTitle }),
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal menyimpan chapter."); return; }
      setChapters((prev) => prev.map((c) => (c.id === chapterId ? { ...c, title: nextTitle } : c)));
      setChapterDraft((d) => ({ ...d, [chapterId]: "" }));
      setNotice("Judul chapter tersimpan.");
    } catch { setError("Gagal menyimpan chapter."); }
  };

  const published = works.filter((w) => w.is_published).length;
  const pendingWorks = works.filter((w) => w.review_status === "pending").length;
  const activeWork = works.find((w) => w.slug === openSlug) || null;
  const blocked = profile ? profile.status !== "active" : false;

  return {
    // inti
    tab, setTab, token, tabs, loading, needLogin, notScanlator, error, notice, setError, setNotice,
    profile, works, stats, quota, published, pendingWorks, activeWork, blocked, load, formatSize, withBust,
    // profil
    teamName, setTeamName, avatarUrl, uploadingAvatar, onAvatarFile, bio, setBio,
    dana, setDana, trakteer, setTrakteer, tako, setTako, lain, setLain, cDc, setCDc,
    savingProfile, saveProfile,
    // seri baru
    title, setTitle, author, setAuthor, coverUrl, setCoverUrl, description, setDescription,
    type, setType, genres, setGenres, isAdult, setIsAdult, rightsConfirmed, setRightsConfirmed,
    busySeries, uploadingCover, onCoverFile, createSeries,
    // chapter upload
    chapterSlug, setChapterSlug, chapterNumber, setChapterNumber, chapterTitle, setChapterTitle,
    chapterImages, setChapterImages, chapterBytes, setChapterBytes, uploadingChapter, progress, setProgress,
    busyChapter, mode, setMode, onChapterFiles, uploadBatch, createChapter, moveImage, dragIndex, setDragIndex,
    // project
    openSlug, setOpenSlug, detailLoading, chapters, setChapters, chapterViews, topChapter,
    editTitle, setEditTitle, editAuthor, setEditAuthor, editDesc, setEditDesc, editType, setEditType,
    editGenres, setEditGenres, editAdult, setEditAdult, editCover, editCoverUploading, onEditCoverFile,
    savingEdit, chapterDraft, setChapterDraft, projectTab, setProjectTab,
    openProject, saveProjectEdit, removeProject, removeChapter, saveChapterTitle, cleaning, cleanupStorage,
    // editor & modal
    editChapter, setEditChapter, previewChapter, setPreviewChapter, historyChapter, setHistoryChapter,
    loadingHistory, editBust, previewBust, savingPages, openChapterEditor, openChapterPreview,
    openChapterHistory, moveEditImage, saveChapterPages,
  };
}

export type StudioApi = ReturnType<typeof useStudio>;
