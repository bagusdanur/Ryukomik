"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FiAlertTriangle,
  FiArrowRight,
  FiBookOpen,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiDownload,
  FiEdit3,
  FiExternalLink,
  FiEye,
  FiHome,
  FiImage,
  FiLock,
  FiPlus,
  FiSave,
  FiSearch,
  FiSend,
  FiTrash2,
  FiUpload,
  FiUser,
  FiX,
} from "react-icons/fi";
import { getSession } from "@/lib/auth/getSession";
import { CHAPTER_BANNER_URL } from "@/lib/chapterBanner";
import { toWebp } from "@/utils/toWebp";
import { Button, Field, Panel, PanelHead, Row, StatusDot, Tabs, inputClass } from "@/components/scanlator/ui";
import CustomSelect from "@/components/ui/CustomSelect";
import RawPanel from "./RawPanel";

/**
 * Fetch yang sabar terhadap 429 (batas permintaan).
 *
 * Upload chapter manga bisa ratusan gambar; kalau server membalas 429 kita
 * menunggu sesuai Retry-After lalu mencoba lagi, supaya antrean tidak putus
 * dan pengguna tidak perlu menekan "Ulangi" manual.
 */
async function fetchRetry429(
  url: string,
  init: RequestInit,
  onWait?: (seconds: number) => void,
  tries = 10,
): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(url, init);
    if (response.status !== 429 || attempt >= tries) return response;
    const retryAfter = Number(response.headers.get("Retry-After") || 0);
    const waitSeconds = Math.min(60, Math.max(2, retryAfter || (attempt + 1) * 3));
    onWait?.(waitSeconds);
    await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
  }
}

/**
 * Cache-bust untuk gambar pratinjau/editor.
 *
 * Objek R2 disajikan dengan Cache-Control immutable 1 tahun. Kalau sebuah key
 * pernah dipakai chapter lain (mis. setelah hapus+upload ulang), browser/CDN
 * bisa menahan byte lama. Menambah query unik memaksa ambil ulang dari origin.
 */
function withBust(url: string, token: number): string {
  if (!token) return url;
  return `${url}${url.includes("?") ? "&" : "?"}cb=${token}`;
}

type Profile = {
  handle: string; team_name: string; bio: string | null; avatar_url?: string | null;
  support_dana: string | null; support_trakteer: string | null; support_tako: string | null; support_url_lain: string | null;
  contact_wa: string | null; contact_telegram: string | null; contact_discord: string | null;
  status: "active" | "suspended" | "revoked";
  warnings: number; suspended_until: string | null; moderation_note: string | null;
  raw_access?: boolean; raw_daily_limit?: number;
};

type Work = {
  slug: string; title: string; cover_url: string | null; type: string | null;
  review_status: string | null; review_note?: string | null; is_published: boolean; is_adult: boolean; chapters?: number;
};

type TabId = "ringkasan" | "karya" | "upload" | "profil" | "raw";
type ProjectFilter = "all" | "published" | "pending" | "rejected";

function workStatusMeta(w: Work): { tone: "ok" | "warn" | "bad"; label: string; colorClass: string } {
  if (w.is_published) return { tone: "ok", label: "Terbit", colorClass: "text-emerald-400" };
  if (w.review_status === "rejected") return { tone: "bad", label: "Perlu revisi", colorClass: "text-rose-400" };
  if (w.review_status === "approved") return { tone: "warn", label: "ACC · Tunggu chapter", colorClass: "text-amber-400" };
  return { tone: "warn", label: "Menunggu ACC", colorClass: "text-amber-400" };
}

export default function ScanlatorStudio() {
  const [tab, setTab] = useState<TabId>("ringkasan");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [works, setWorks] = useState<Work[]>([]);
  const [loading, setLoading] = useState(true);
  const [needLogin, setNeedLogin] = useState(false);
  const [notScanlator, setNotScanlator] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [quota, setQuota] = useState<{ usedLabel: string; limitLabel: string; percent: number; fileCount: number } | null>(null);
  const [stats, setStats] = useState<{
    totalViews: number;
    totalChapters: number;
    projects: Array<{ slug: string; title: string; views: number }>;
    tipsTotalShards?: number;
    tipsCount?: number;
    recentTips?: Array<{ id: string; amount: number; message: string | null; created_at: string; sender_username: string | null }>;
  } | null>(null);

  // Profil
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

  // Upload seri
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

  // Upload chapter
  const [chapterSlug, setChapterSlug] = useState("");
  const [chapterNumber, setChapterNumber] = useState("");
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterImages, setChapterImages] = useState<string[]>([]);
  const [uploadingChapter, setUploadingChapter] = useState(false);
  const [progress, setProgress] = useState<{
    total: number; done: number; failed: Array<{ name: string; reason: string }>;
    failedFiles: File[];
    currentName: string; savedBytes: number; startedAt: number;
  } | null>(null);
  const [busyChapter, setBusyChapter] = useState(false);
  const [mode, setMode] = useState<"seri" | "chapter">("chapter");

  // Kelola project & UX state
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>("all");
  const [projectQuery, setProjectQuery] = useState("");
  const [guideOpen, setGuideOpen] = useState(false);
  const [renamingChapterId, setRenamingChapterId] = useState<string | null>(null);
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [chapters, setChapters] = useState<Array<{ id: string; chapter_number: number; title: string | null; is_published: boolean; pages: number; review_status?: string | null; review_note?: string | null }>>([]);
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
  const [projectTab, setProjectTab] = useState<"detail" | "chapter">("chapter");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [editChapter, setEditChapter] = useState<{ id: string; number: number; titles: string; images: string[] } | null>(null);
  const [previewChapter, setPreviewChapter] = useState<{ number: number; title: string | null; images: string[] } | null>(null);
  const [previewBust, setPreviewBust] = useState(0);
  const [editBust, setEditBust] = useState(0);
  const [savingPages, setSavingPages] = useState(false);
  const [historyChapter, setHistoryChapter] = useState<{ number: number; items: Array<{ id: string; action: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null; created_at: string }> } | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Kunci scroll halaman di belakang saat modal terbuka.
  useEffect(() => {
    const open = Boolean(editChapter || previewChapter || historyChapter);
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [editChapter, previewChapter, historyChapter]);

  const token = async () => (await getSession()).data.session?.access_token || "";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const t = await token();
      if (!t) { setNeedLogin(true); return; }
      const [pRes, wRes] = await Promise.all([
        fetch("/api/scanlator/profile", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" }),
        fetch("/api/scanlator/series", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" }),
      ]);
      if (pRes.status === 401) {
        setProfile(null); setWorks([]); setChapters([]); setStats(null); setQuota(null);
        setNeedLogin(true);
        return;
      }
      if (pRes.status === 403) { setNotScanlator(true); setProfile(null); setWorks([]); return; }
      if (pRes.ok) {
        const json = (await pRes.json()) as { profile?: Profile | null };
        if (!json.profile) {
          setProfile(null);
          setWorks([]);
          setChapters([]);
          setStats(null);
          setQuota(null);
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
      if (wRes.ok) {
        const loadedWorks = ((await wRes.json()) as { works?: Work[] }).works || [];
        setWorks(loadedWorks);
        if (loadedWorks.length === 0) setGuideOpen(true);
      }
      const sRes = await fetch("/api/scanlator/stats", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" }).catch(() => null);
      if (sRes?.ok) {
        setStats(
          (await sRes.json()) as {
            totalViews: number;
            totalChapters: number;
            projects: Array<{ slug: string; title: string; views: number }>;
            tipsTotalShards?: number;
            tipsCount?: number;
            recentTips?: Array<{ id: string; amount: number; message: string | null; created_at: string; sender_username: string | null }>;
          },
        );
      }
      const qRes = await fetch("/api/scanlator/quota", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" }).catch(() => null);
      if (qRes?.ok) {
        const qj = (await qRes.json()) as { usedLabel: string; limitLabel: string; percent: number; fileCount: number };
        setQuota(qj);
      }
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
      setNotice("Perubahan profil tersimpan.");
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
    const webp = await toWebp(rawFile);
    const file = webp.file;
    if (webp.converted) onPrepared?.(webp.originalBytes - webp.bytes);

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
          void fetchRetry429("/api/scanlator/upload-commit", {
            method: "POST",
            headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
            body: JSON.stringify({ key: presign.key }),
          }).catch(() => undefined);
          return presign.publicUrl;
        }
      }
    } catch (err) {
      if (err instanceof Error && /Kuota storage habis/i.test(err.message)) throw err;
    }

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

  const onEditCoverFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setEditCoverUploading(true); setError("");
    try { setEditCover(await uploadImage(file, "cover", profile?.handle || "cover")); }
    catch (err) { setError(err instanceof Error ? err.message : "Upload cover gagal."); }
    finally { setEditCoverUploading(false); }
  };

  const formatSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

  const onChapterFiles = (files: FileList | null) => {
    if (!files?.length) return;
    void uploadBatch(Array.from(files));
  };

  const uploadBatch = async (input: File[]) => {
    if (!input.length) return;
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
    void token().then((t) => fetch("/api/scanlator/quota", { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" }))
      .then((r) => (r.ok ? r.json() : null))
      .then((q) => { if (q) setQuota(q); })
      .catch(() => undefined);
  };

  const createChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chapterSlug) { setError("Pilih seri terlebih dahulu."); return; }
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
    setTab("karya");
    setOpenSlug(slug);
    setDetailLoading(true);
    setChapters([]);
    setProjectTab("chapter");
    setRenamingChapterId(null);
    setError("");
    try {
      const t = await token();
      const res = await fetch(`/api/scanlator/series/${encodeURIComponent(slug)}`, { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as {
          project: { title: string; author: string | null; description: string | null; type: string | null; genres: unknown; is_adult: boolean; cover_url: string | null };
          chapters: Array<{ id: string; chapter_number: number; title: string | null; is_published: boolean; pages: number; review_status?: string | null; review_note?: string | null }>;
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
        const sJson = (await statsRes.json().catch(() => null)) as
          | { chapters?: Array<{ chapter_number: number; views: number }>; top?: { chapter_number: number; views: number } | null }
          | null;
        const map: Record<number, number> = {};
        for (const c of sJson?.chapters || []) map[c.chapter_number] = c.views;
        setChapterViews(map);
        setTopChapter(sJson?.top || null);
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
      setNotice("Perubahan seri tersimpan.");
      await load();
    } finally { setSavingEdit(false); }
  };

  const removeProject = async (slug: string, workTitle: string) => {
    if (!window.confirm(`Hapus project "${workTitle}"? Project akan diturunkan dari situs.`)) return;
    setError(""); setNotice("");
    try {
      const t = await token();
      const res = await fetch(`/api/scanlator/series/${encodeURIComponent(slug)}`, { method: "DELETE", headers: { Authorization: `Bearer ${t}` } });
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal menghapus."); return; }
      setNotice("Project dihapus.");
      setOpenSlug(null);
      setChapters([]);
      setChapterViews({});
      setTopChapter(null);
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
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string; seriesUnpublished?: boolean; imagesDeleted?: number } | null;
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

  const loadChapter = async (chapterId: string, number: number, chTitle: string | null) => {
    if (!openSlug) return;
    setError(""); setNotice("");
    try {
      const t = await token();
      const res = await fetch(`/api/scanlator/series/${encodeURIComponent(openSlug)}/chapter/${chapterId}`, {
        headers: { Authorization: `Bearer ${t}` },
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as { success?: boolean; chapter?: { image_urls?: string[] }; error?: string } | null;
      if (!res.ok || !json?.success) { setError(json?.error || "Gagal memuat chapter."); return; }
      const images = (json.chapter?.image_urls || []).filter((url) => url !== CHAPTER_BANNER_URL);
      return { id: chapterId, number, titles: chTitle || "", images };
    } catch {
      setError("Gagal memuat chapter.");
      return null;
    }
  };

  const openChapterEditor = async (chapterId: string, number: number, chTitle: string | null) => {
    const data = await loadChapter(chapterId, number, chTitle);
    if (data) { setEditBust(Date.now()); setEditChapter(data); }
  };

  const openChapterPreview = async (chapterId: string, number: number, chTitle: string | null) => {
    const data = await loadChapter(chapterId, number, chTitle);
    if (data) { setPreviewBust(Date.now()); setPreviewChapter({ number, title: chTitle, images: data.images }); }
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
        | { success?: boolean; revisions?: Array<{ id: string; action: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null; created_at: string }>; error?: string }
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
      setRenamingChapterId(null);
      setNotice("Judul chapter tersimpan.");
    } catch { setError("Gagal menyimpan chapter."); }
  };

  const startUpload = (nextMode: "seri" | "chapter", slug?: string) => {
    setError("");
    setNotice("");
    setMode(nextMode);
    if (slug) {
      setChapterSlug(slug);
      if (slug === openSlug && chapters.length > 0) {
        const maxNum = Math.max(...chapters.map((c) => Number(c.chapter_number) || 0));
        if (Number.isFinite(maxNum)) setChapterNumber(String(Math.floor(maxNum) + 1));
      }
    } else if (nextMode === "chapter" && !chapterSlug && works.length === 1) {
      setChapterSlug(works[0].slug);
    }
    setTab("upload");
  };

  const shell = (children: React.ReactNode, wide = false) => (
    <main className="min-h-screen bg-[var(--surface-0)] px-4 pb-24 pt-16 text-[var(--foreground)] sm:pt-20">
      <div className={`mx-auto w-full ${wide ? "max-w-5xl" : "max-w-xl"}`}>{children}</div>
    </main>
  );

  if (loading) {
    return shell(<p className="py-20 text-center text-[13px] text-[var(--muted-soft)]">Memuat studio…</p>);
  }

  if (needLogin) {
    return shell(
      <Panel className="mt-6 p-6 text-center">
        <p className="text-[13px] font-semibold text-[var(--muted)]">Masuk dulu untuk membuka studio.</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Link href="/" className="inline-flex min-h-[40px] items-center rounded-[10px] bg-[var(--accent)] px-4 text-[12px] font-bold text-white">
            Ke beranda
          </Link>
          <Link href="/scanlator/panduan" className="inline-flex min-h-[40px] items-center rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-4 text-[12px] font-bold text-[var(--foreground)]">
            Baca panduan
          </Link>
          <Link href="/scanlator/daftar" className="inline-flex min-h-[40px] items-center rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-4 text-[12px] font-bold text-[var(--foreground)]">
            Ajukan akun
          </Link>
        </div>
      </Panel>,
    );
  }

  if (notScanlator || !profile) {
    return shell(
      <Panel className="mt-6 p-6">
        <p className="text-[14px] font-bold text-[var(--foreground)]">Akun Scanlator tidak aktif</p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--muted)]">
          Studio hanya untuk user yang sudah ACC admin. Kalau akun kamu baru dihapus atau dicabut,
          akses ini memang tertutup — ajukan ulang untuk membuka studio lagi.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Link href="/scanlator/daftar" className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-[10px] bg-[var(--accent)] px-4 text-[12px] font-bold text-white">
            Ajukan Akun Scanlator
          </Link>
          <Link href="/scanlator/panduan" className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-4 text-[12px] font-bold text-[var(--foreground)]">
            Baca panduan
          </Link>
        </div>
      </Panel>,
    );
  }

  const published = works.filter((w) => w.is_published).length;
  const pendingWorks = works.filter((w) => !w.is_published && w.review_status !== "rejected").length;
  const rejectedWork = works.find((w) => !w.is_published && w.review_status === "rejected") || null;
  const activeWork = works.find((w) => w.slug === openSlug) || null;
  const blocked = profile.status !== "active";

  const filteredWorks = works.filter((w) => {
    const matchFilter =
      projectFilter === "all"
        ? true
        : projectFilter === "published"
          ? w.is_published
          : projectFilter === "rejected"
            ? !w.is_published && w.review_status === "rejected"
            : !w.is_published && w.review_status !== "rejected";
    const matchQuery = !projectQuery.trim() || w.title.toLowerCase().includes(projectQuery.trim().toLowerCase());
    return matchFilter && matchQuery;
  });

  const navItems: Array<{ id: TabId; label: string; count?: number; icon: React.ReactNode }> = [
    { id: "ringkasan", label: "Ringkasan", icon: <FiHome size={15} /> },
    { id: "karya", label: "Project", count: works.length, icon: <FiBookOpen size={15} /> },
    { id: "upload", label: "Upload", icon: <FiUpload size={15} /> },
    ...(profile.raw_access ? [{ id: "raw" as TabId, label: "RAW", icon: <FiDownload size={15} /> }] : []),
    { id: "profil", label: "Profil", icon: <FiUser size={15} /> },
  ];

  const suggestedNextCh =
    chapterSlug && chapterSlug === openSlug && chapters.length > 0
      ? Math.floor(Math.max(...chapters.map((c) => Number(c.chapter_number) || 0))) + 1
      : null;

  const selectedUploadWork = works.find((w) => w.slug === chapterSlug) || null;

  const quotaBlock = quota ? (
    <Panel className="p-4">
      <div className="flex items-center justify-between gap-2 text-[12px]">
        <span className="font-bold text-[var(--foreground)]">Penyimpanan Scanlator</span>
        <span
          className={`font-semibold tabular-nums ${
            quota.percent >= 90 ? "text-rose-400" : quota.percent >= 70 ? "text-amber-400" : "text-[var(--foreground)]"
          }`}
        >
          {quota.usedLabel} / {quota.limitLabel} ({Math.round(quota.percent)}%)
        </span>
      </div>
      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
        <div
          className={`h-full rounded-full ${
            quota.percent >= 90 ? "bg-rose-400" : quota.percent >= 70 ? "bg-amber-400" : "bg-[var(--accent)]"
          }`}
          style={{ width: `${Math.max(2, Math.min(100, quota.percent))}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px]">
        <span className="text-[var(--muted-soft)] tabular-nums">{quota.fileCount.toLocaleString("id-ID")} file terpakai</span>
        <button
          type="button"
          onClick={() => void cleanupStorage()}
          disabled={cleaning}
          className="font-semibold text-[var(--accent-2)] underline-offset-2 hover:underline disabled:opacity-50"
        >
          {cleaning ? "Membersihkan…" : "Bersihkan sisa file"}
        </button>
      </div>
    </Panel>
  ) : null;

  return shell(
    <>
      {/* Flat Studio Header */}
      <header className="border-b border-[var(--line-soft)] pb-3 lg:pb-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatar_url}
                alt={profile.team_name}
                className="h-10 w-10 shrink-0 rounded-xl border border-[var(--line-soft)] object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] text-[14px] font-black text-[var(--foreground)]">
                {profile.team_name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-bold leading-tight text-[var(--foreground)]">{profile.team_name}</h1>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] text-[var(--muted-soft)]">
                <span className="truncate">@{profile.handle}</span>
                <span>·</span>
                <StatusDot tone={profile.status === "active" ? "ok" : profile.status === "suspended" ? "warn" : "bad"} />
                <span
                  className={
                    profile.status === "active"
                      ? "font-semibold text-emerald-400"
                      : profile.status === "suspended"
                        ? "font-semibold text-amber-400"
                        : "font-semibold text-rose-400"
                  }
                >
                  {profile.status === "active" ? "Aktif" : profile.status === "suspended" ? "Suspend" : "Dicabut"}
                </span>
                {profile.warnings > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-amber-400">{profile.warnings} SP</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href={`/scanlator/${profile.handle}`}
              aria-label="Halaman publik tim"
              title="Halaman publik tim"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)] sm:w-auto sm:gap-1.5 sm:px-3"
            >
              <FiExternalLink size={14} />
              <span className="hidden text-[12px] font-bold sm:inline">Profil Publik</span>
            </Link>
            <button
              type="button"
              disabled={blocked}
              onClick={() => startUpload(works.length > 0 ? "chapter" : "seri")}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3 text-[12px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <FiPlus size={14} />
              <span className="sm:hidden">Upload</span>
              <span className="hidden sm:inline">{works.length > 0 ? "Upload Chapter" : "Buat Seri"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Underline Navigation Strip (zero collision with global bottom nav) */}
      <div className="-mx-4 lg:hidden">
        <Tabs
          tabs={navItems.map((n) => ({ id: n.id, label: n.label, count: n.count }))}
          active={tab}
          onChange={(id) => {
            setTab(id);
            if (id !== "karya") setOpenSlug(null);
            setError("");
            setNotice("");
          }}
          trailing={
            <Link
              href="/scanlator/panduan"
              className="-mb-px ml-auto inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap border-b-2 border-transparent text-[12px] font-bold text-[var(--accent-2)]"
            >
              Panduan
            </Link>
          }
        />
      </div>

      {/* Notices & Account Status Alerts */}
      <div className="mt-4 lg:mt-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        {/* Desktop Left Rail */}
        <aside className="hidden lg:col-span-3 lg:block">
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    if (item.id !== "karya") setOpenSlug(null);
                    setError("");
                    setNotice("");
                  }}
                  className={`flex min-h-[42px] w-full items-center justify-between rounded-[10px] border px-3 text-[12.5px] font-bold transition-colors ${
                    active
                      ? "border-[var(--line-strong)] bg-[var(--surface-2)] text-[var(--foreground)]"
                      : "border-transparent text-[var(--muted)] hover:bg-[var(--surface-1)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span className="text-[11.5px] font-semibold text-[var(--muted-soft)] tabular-nums">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-4 space-y-1 border-t border-[var(--line-soft)] pt-3">
            <Link
              href="/scanlator/panduan"
              className="flex min-h-[36px] items-center justify-between rounded-lg px-3 text-[12px] font-semibold text-[var(--muted-soft)] transition-colors hover:bg-[var(--surface-1)] hover:text-[var(--foreground)]"
            >
              <span>Panduan lengkap</span>
              <FiExternalLink size={12} />
            </Link>
            <Link
              href="/aturan/scanlator"
              className="flex min-h-[36px] items-center justify-between rounded-lg px-3 text-[12px] font-semibold text-[var(--muted-soft)] transition-colors hover:bg-[var(--surface-1)] hover:text-[var(--foreground)]"
            >
              <span>Aturan &amp; sanksi</span>
              <FiChevronRight size={13} />
            </Link>
            <Link
              href="/scanlator/direktori"
              className="flex min-h-[36px] items-center justify-between rounded-lg px-3 text-[12px] font-semibold text-[var(--muted-soft)] transition-colors hover:bg-[var(--surface-1)] hover:text-[var(--foreground)]"
            >
              <span>Direktori user</span>
              <FiChevronRight size={13} />
            </Link>
          </div>
        </aside>

        {/* Main Workspace */}
        <section className="min-w-0 space-y-3.5 lg:col-span-9">
          {(notice || error) && (
            <p
              className={`rounded-xl border px-3.5 py-2.5 text-[12px] font-semibold ${
                error
                  ? "border-rose-500/25 bg-rose-500/10 text-rose-300"
                  : "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
              }`}
            >
              {error || notice}
            </p>
          )}

          {blocked && (
            <Panel className="border-l-[3px] border-l-amber-400 p-3.5">
              <div className="flex items-start gap-2.5">
                <FiAlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-400" />
                <div className="min-w-0 flex-1 text-[12px] leading-relaxed">
                  <p className="font-bold text-[var(--foreground)]">
                    {profile.status === "revoked" ? "Akses dicabut" : "Akun disuspend"}
                  </p>
                  <p className="mt-0.5 text-[var(--muted)]">
                    {profile.status === "revoked"
                      ? "Akun tidak bisa mengunggah seri atau chapter."
                      : `Upload dibekukan${profile.suspended_until ? ` s.d. ${new Date(profile.suspended_until).toLocaleDateString("id-ID")}` : ""}.`}
                  </p>
                  <Link
                    href="/scanlator/lapor?kind=appeal"
                    className="mt-2.5 inline-flex min-h-[34px] items-center rounded-lg border border-amber-500/35 px-3 text-[11.5px] font-bold text-amber-400 hover:bg-amber-500/10"
                  >
                    Ajukan banding
                  </Link>
                </div>
              </div>
            </Panel>
          )}

          {/* TAB: RINGKASAN */}
          {tab === "ringkasan" && (
            <div className="space-y-3.5">
              {rejectedWork && (
                <Panel className="border-l-[3px] border-l-rose-400 p-3.5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <FiAlertTriangle size={15} className="mt-0.5 shrink-0 text-rose-400" />
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-bold text-[var(--foreground)]">
                          Perlu revisi: {rejectedWork.title}
                        </p>
                        <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--muted)]">
                          {rejectedWork.review_note || "Periksa catatan admin di halaman project lalu kirim ulang."}
                        </p>
                      </div>
                    </div>
                    <Button variant="ghost" onClick={() => void openProject(rejectedWork.slug)} className="shrink-0 self-start sm:self-center">
                      Perbaiki
                    </Button>
                  </div>
                </Panel>
              )}

              {/* Unified Metric Grid */}
              <Panel className="overflow-hidden">
                <div className="grid grid-cols-2 lg:grid-cols-4">
                  <div className="border-b border-r border-[var(--line-soft)] p-3.5 lg:border-b-0">
                    <p className="text-[11px] font-medium text-[var(--muted-soft)]">Total tayangan</p>
                    <p className="mt-1 text-[17px] font-bold tabular-nums text-[var(--foreground)]">
                      {(stats?.totalViews ?? 0).toLocaleString("id-ID")}
                    </p>
                  </div>
                  <div className="border-b border-[var(--line-soft)] p-3.5 lg:border-b-0 lg:border-r">
                    <p className="text-[11px] font-medium text-[var(--muted-soft)]">Project terbit</p>
                    <p className="mt-1 text-[17px] font-bold tabular-nums text-emerald-400">
                      {published}{" "}
                      <span className="text-[12px] font-normal text-[var(--muted-soft)]">/ {works.length}</span>
                    </p>
                  </div>
                  <div className="border-r border-[var(--line-soft)] p-3.5">
                    <p className="text-[11px] font-medium text-[var(--muted-soft)]">Total chapter</p>
                    <p className="mt-1 text-[17px] font-bold tabular-nums text-[var(--foreground)]">
                      {(stats?.totalChapters ?? 0).toLocaleString("id-ID")}
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="text-[11px] font-medium text-[var(--muted-soft)]">Menunggu ACC</p>
                    <p className="mt-1 text-[17px] font-bold tabular-nums text-amber-400">{pendingWorks}</p>
                  </div>
                </div>
              </Panel>

              {/* Dukungan Shards Diterima */}
              <Panel className="overflow-hidden">
                <PanelHead
                  title="Dukungan Shards"
                  desc="Tip Shards dari pembaca masuk langsung ke dompet Shards akun kamu."
                  right={
                    <Link
                      href="/komunitas?tab=shards"
                      className="shrink-0 text-[11.5px] font-bold text-[var(--accent-2)] hover:underline"
                    >
                      Buka Dompet →
                    </Link>
                  }
                />
                <div className="grid grid-cols-2 border-t border-[var(--line-soft)]">
                  <div className="border-r border-[var(--line-soft)] p-3.5">
                    <p className="text-[11px] font-medium text-[var(--muted-soft)]">Total Shards diterima</p>
                    <p className="mt-1 text-[17px] font-bold tabular-nums text-amber-400">
                      {(stats?.tipsTotalShards ?? 0).toLocaleString("id-ID")} Shards
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="text-[11px] font-medium text-[var(--muted-soft)]">Jumlah dukungan</p>
                    <p className="mt-1 text-[17px] font-bold tabular-nums text-[var(--foreground)]">
                      {(stats?.tipsCount ?? 0).toLocaleString("id-ID")}×
                    </p>
                  </div>
                </div>
                {stats?.recentTips && stats.recentTips.length > 0 && (
                  <ul className="divide-y divide-[var(--line-soft)] border-t border-[var(--line-soft)]">
                    {stats.recentTips.slice(0, 5).map((tip) => (
                      <li key={tip.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-[12px]">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[var(--foreground)]">
                            {tip.sender_username || "Pembaca"}
                          </p>
                          {tip.message && (
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--muted)]">{tip.message}</p>
                          )}
                        </div>
                        <span className="shrink-0 font-bold tabular-nums text-amber-400">+{tip.amount}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              {/* Popular Projects */}
              {stats && stats.projects.length > 0 && (
                <Panel className="overflow-hidden">
                  <PanelHead
                    title="Project terpopuler"
                    desc="Ketuk judul untuk kelola chapter."
                    right={
                      <button
                        type="button"
                        onClick={() => { setTab("karya"); setOpenSlug(null); }}
                        className="shrink-0 text-[11.5px] font-bold text-[var(--accent-2)] hover:underline"
                      >
                        Lihat semua
                      </button>
                    }
                  />
                  <ul className="divide-y divide-[var(--line-soft)]">
                    {stats.projects.slice(0, 4).map((p) => {
                      const matched = works.find((w) => w.slug === p.slug);
                      return (
                        <li key={p.slug}>
                          <button
                            type="button"
                            onClick={() => void openProject(p.slug)}
                            className="flex min-h-[58px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--surface-2)]"
                          >
                            {matched?.cover_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={matched.cover_url}
                                alt={p.title}
                                loading="lazy"
                                className="h-12 w-9 shrink-0 rounded-md border border-[var(--line-soft)] object-cover"
                              />
                            ) : (
                              <span className="flex h-12 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]">
                                <FiBookOpen size={14} />
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[12.5px] font-bold text-[var(--foreground)]">{p.title}</p>
                              <p className="mt-0.5 text-[11px] text-[var(--muted-soft)] tabular-nums">
                                {p.views.toLocaleString("id-ID")} tayangan
                                {matched?.chapters ? ` · ${matched.chapters} ch` : ""}
                              </p>
                            </div>
                            <FiChevronRight size={15} className="shrink-0 text-[var(--muted-soft)]" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </Panel>
              )}

              {/* Storage Quota */}
              {quotaBlock}

              {/* Collapsible Guide & Utility Links */}
              <Panel className="overflow-hidden">
                <div className="border-b border-[var(--line-soft)]">
                  <button
                    type="button"
                    onClick={() => setGuideOpen((v) => !v)}
                    className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-[12.5px] font-bold text-[var(--foreground)]"
                  >
                    <span>Alur singkat dari upload sampai terbit</span>
                    <span className="text-[11.5px] font-semibold text-[var(--muted-soft)]">
                      {guideOpen ? "Tutup" : "Buka"}
                    </span>
                  </button>
                  {guideOpen && (
                    <ol className="space-y-1.5 px-4 pb-3.5 text-[12px] leading-relaxed text-[var(--muted)]">
                      <li>1. Buat seri baru (judul, cover 3:4, genre, tanda 18+ bila perlu).</li>
                      <li>2. Upload chapter (banyak gambar sekaligus, otomatis jadi WebP 95).</li>
                      <li>3. Review admin — disetujui maka seri &amp; chapter langsung terbit.</li>
                      <li>4. Pasang tautan donasi di tab Profil agar tampil di halaman serimu.</li>
                    </ol>
                  )}
                </div>
                <Row className="flex items-center justify-between">
                  <span className="text-[12px] text-[var(--muted)]">Aturan &amp; sanksi scanlator</span>
                  <Link href="/aturan/scanlator" className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[var(--accent-2)]">
                    Baca <FiArrowRight size={12} />
                  </Link>
                </Row>
                <Row className="flex items-center justify-between">
                  <span className="text-[12px] text-[var(--muted)]">Direktori user scanlator</span>
                  <Link href="/scanlator/direktori" className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[var(--accent-2)]">
                    Buka <FiArrowRight size={12} />
                  </Link>
                </Row>
                <Row className="flex items-center justify-between">
                  <span className="text-[12px] text-[var(--muted)]">Halaman publik tim</span>
                  <Link href={`/scanlator/${profile.handle}`} className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[var(--accent-2)]">
                    Lihat <FiExternalLink size={11} />
                  </Link>
                </Row>
              </Panel>
            </div>
          )}

          {/* TAB: PROJECT */}
          {tab === "karya" && (
            <div className="space-y-3.5">
              {works.length === 0 ? (
                <Panel className="px-4 py-12 text-center">
                  <FiBookOpen size={22} className="mx-auto text-[var(--muted-soft)]" />
                  <p className="mt-2.5 text-[13px] font-bold text-[var(--foreground)]">Belum ada project</p>
                  <p className="mt-1 text-[12px] text-[var(--muted)]">Mulai dengan membuat seri pertama lalu unggah chapternya.</p>
                  <Button className="mt-4" disabled={blocked} onClick={() => startUpload("seri")}>
                    <FiPlus size={13} /> Buat seri baru
                  </Button>
                </Panel>
              ) : openSlug ? (
                <div className="space-y-3.5">
                  {/* Project Detail Top Bar */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => { setOpenSlug(null); setRenamingChapterId(null); }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-1 text-[12px] font-bold text-[var(--muted)] transition-colors hover:text-[var(--foreground)]"
                    >
                      <FiChevronLeft size={15} /> Semua project
                    </button>
                    <Button disabled={blocked} onClick={() => startUpload("chapter", openSlug)}>
                      <FiPlus size={13} /> Chapter baru
                    </Button>
                  </div>

                  {/* Flat Project Header + Subtabs */}
                  {activeWork && (
                    <Panel className="p-4">
                      <div className="flex items-center gap-3.5">
                        {activeWork.cover_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={activeWork.cover_url}
                            alt={activeWork.title}
                            className="h-16 w-12 shrink-0 rounded-lg border border-[var(--line-soft)] object-cover"
                          />
                        ) : (
                          <span className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]">
                            <FiBookOpen size={16} />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-bold leading-snug text-[var(--foreground)]">{activeWork.title}</p>
                          <p className="mt-0.5 text-[11.5px] text-[var(--muted-soft)]">
                            {activeWork.type || "—"} · {chapters.length} chapter{activeWork.is_adult ? " · 18+" : ""}
                          </p>
                          <div className="mt-1 inline-flex items-center gap-1.5 text-[11.5px] font-semibold">
                            <StatusDot tone={workStatusMeta(activeWork).tone} />
                            <span className={workStatusMeta(activeWork).colorClass}>{workStatusMeta(activeWork).label}</span>
                          </div>
                        </div>
                      </div>

                      {activeWork.review_status === "rejected" && activeWork.review_note && (
                        <p className="mt-3 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-[11.5px] leading-relaxed text-rose-300">
                          Catatan admin: {activeWork.review_note}
                        </p>
                      )}

                      <div className="-mb-4 mt-3.5 flex gap-5 border-t border-[var(--line-soft)]">
                        {(["chapter", "detail"] as const).map((pt) => (
                          <button
                            key={pt}
                            type="button"
                            onClick={() => setProjectTab(pt)}
                            className={`-mb-px min-h-[42px] border-b-2 text-[12px] font-bold transition-colors ${
                              projectTab === pt
                                ? "border-[var(--accent)] text-[var(--foreground)]"
                                : "border-transparent text-[var(--muted-soft)] hover:text-[var(--foreground)]"
                            }`}
                          >
                            {pt === "chapter" ? `Chapter (${chapters.length})` : "Detail seri"}
                          </button>
                        ))}
                      </div>
                    </Panel>
                  )}

                  {detailLoading ? (
                    <Panel className="py-10 text-center text-[12px] text-[var(--muted-soft)]">Memuat detail project…</Panel>
                  ) : projectTab === "chapter" ? (
                    <div className="space-y-3">
                      {topChapter && (
                        <Panel className="flex items-center justify-between gap-2 px-4 py-2.5 text-[12px]">
                          <span className="truncate text-[var(--muted)]">
                            Terpopuler: <strong className="font-bold text-[var(--foreground)]">Ch. {topChapter.chapter_number}</strong>
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums text-[var(--foreground)]">
                            {topChapter.views.toLocaleString("id-ID")} tayangan
                          </span>
                        </Panel>
                      )}

                      {chapters.length === 0 ? (
                        <Panel className="px-4 py-10 text-center">
                          <p className="text-[12.5px] text-[var(--muted)]">Belum ada chapter di seri ini.</p>
                          <Button className="mt-3" disabled={blocked} onClick={() => startUpload("chapter", openSlug)}>
                            <FiPlus size={13} /> Upload chapter pertama
                          </Button>
                        </Panel>
                      ) : (
                        <Panel className="divide-y divide-[var(--line-soft)] overflow-hidden">
                          {chapters.map((c) => {
                            const isRenaming = renamingChapterId === c.id;
                            return (
                              <div key={c.id} className="space-y-2.5 p-3.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                      <span className="text-[12.5px] font-bold tabular-nums text-[var(--foreground)]">
                                        Ch. {c.chapter_number}
                                      </span>
                                      <span className="truncate text-[12px] text-[var(--muted)]">
                                        {c.title || "Tanpa judul"}
                                      </span>
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--muted-soft)]">
                                      <span>{c.pages} hal</span>
                                      <span>·</span>
                                      <span className="tabular-nums">{(chapterViews[c.chapter_number] ?? 0).toLocaleString("id-ID")} views</span>
                                      <span>·</span>
                                      <span className="inline-flex items-center gap-1 font-semibold">
                                        <StatusDot tone={c.is_published ? "ok" : c.review_status === "rejected" ? "bad" : "warn"} />
                                        <span className={c.is_published ? "text-emerald-400" : c.review_status === "rejected" ? "text-rose-400" : "text-amber-400"}>
                                          {c.is_published ? "Terbit" : c.review_status === "rejected" ? "Ditolak" : "Belum terbit"}
                                        </span>
                                      </span>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => void removeChapter(c.id, c.chapter_number)}
                                    aria-label={`Hapus chapter ${c.chapter_number}`}
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted-soft)] transition-colors hover:bg-rose-500/10 hover:text-rose-400"
                                  >
                                    <FiTrash2 size={14} />
                                  </button>
                                </div>

                                {!c.is_published && c.review_status === "rejected" && c.review_note && (
                                  <p className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-1.5 text-[11px] leading-snug text-rose-300">
                                    Ditolak: {c.review_note}
                                  </p>
                                )}

                                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                                  <button
                                    type="button"
                                    onClick={() => void openChapterPreview(c.id, c.chapter_number, c.title)}
                                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-2.5 text-[11.5px] font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)]"
                                  >
                                    <FiEye size={12} /> Pratinjau
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void openChapterEditor(c.id, c.chapter_number, c.title)}
                                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-2.5 text-[11.5px] font-semibold text-[var(--accent-2)] transition-colors hover:border-[var(--line-strong)]"
                                  >
                                    <FiImage size={12} /> Halaman
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isRenaming) {
                                        setRenamingChapterId(null);
                                      } else {
                                        setRenamingChapterId(c.id);
                                        setChapterDraft((d) => ({ ...d, [c.id]: d[c.id] ?? c.title ?? "" }));
                                      }
                                    }}
                                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-2.5 text-[11.5px] font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)]"
                                  >
                                    <FiEdit3 size={12} /> {isRenaming ? "Batal" : "Judul"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void openChapterHistory(c.id, c.chapter_number)}
                                    disabled={loadingHistory}
                                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-2.5 text-[11.5px] font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)] disabled:opacity-50"
                                  >
                                    <FiClock size={12} /> Riwayat
                                  </button>
                                </div>

                                {isRenaming && (
                                  <div className="flex gap-2 pt-1">
                                    <input
                                      value={chapterDraft[c.id] ?? ""}
                                      onChange={(e) => setChapterDraft((d) => ({ ...d, [c.id]: e.target.value }))}
                                      placeholder="Judul chapter baru…"
                                      className="min-h-[40px] min-w-0 flex-1 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 text-[12px] text-[var(--foreground)] placeholder:text-[var(--muted-soft)] outline-none focus:border-[var(--accent)]"
                                    />
                                    <Button onClick={() => void saveChapterTitle(c.id)} className="shrink-0">
                                      Simpan
                                    </Button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </Panel>
                      )}
                    </div>
                  ) : (
                    <Panel className="space-y-3.5 p-4">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <p className="text-[11.5px] font-semibold text-[var(--muted)]">Cover</p>
                          <span className={`text-[11px] ${editCover ? "text-emerald-400" : "text-[var(--muted-soft)]"}`}>
                            {editCoverUploading ? "mengunggah…" : editCover ? "siap" : "belum ada"}
                          </span>
                        </div>
                        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--surface-0)] p-3 transition-colors hover:border-[var(--accent)]">
                          {editCover ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={editCover} alt="Cover" className="h-16 w-12 shrink-0 rounded-lg border border-[var(--line-soft)] object-cover" />
                          ) : (
                            <span className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]">
                              <FiImage size={16} />
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block text-[12px] font-bold text-[var(--foreground)]">{editCover ? "Ganti cover" : "Pilih cover"}</span>
                            <span className="mt-0.5 block text-[11px] text-[var(--muted-soft)]">JPG/PNG/WebP · otomatis jadi WebP 95 · maks 30 MB</span>
                          </span>
                          <input type="file" accept="image/*" disabled={editCoverUploading} onChange={(e) => { void onEditCoverFile(e.target.files); e.currentTarget.value = ""; }} className="hidden" />
                          <span className="shrink-0 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] font-bold text-[var(--foreground)]">
                            {editCoverUploading ? "…" : "Pilih"}
                          </span>
                        </label>
                      </div>

                      <Field label="Judul project">
                        <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className={inputClass} />
                      </Field>
                      <Field label="Author komik" hint="opsional">
                        <input value={editAuthor} onChange={(e) => setEditAuthor(e.target.value)} maxLength={100} placeholder="Nama author / kreator asli" className={inputClass} />
                      </Field>
                      <Field label="Deskripsi">
                        <textarea value={editDesc} onChange={(e) => setEditDesc(e.target.value)} rows={3} className={inputClass} />
                      </Field>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="Tipe">
                          <CustomSelect
                            value={editType}
                            onChange={setEditType}
                            options={[
                              { value: "Manhwa", label: "Manhwa", badge: "KR" },
                              { value: "Manhua", label: "Manhua", badge: "CN" },
                              { value: "Manga", label: "Manga", badge: "JP" },
                              { value: "Novel", label: "Novel", badge: "LN" },
                            ]}
                            ariaLabel="Tipe komik"
                          />
                        </Field>
                        <Field label="Genre">
                          <input value={editGenres} onChange={(e) => setEditGenres(e.target.value)} className={inputClass} />
                        </Field>
                      </div>
                      <label className="flex min-h-[36px] items-center gap-2.5 text-[12px] text-[var(--muted)]">
                        <input type="checkbox" checked={editAdult} onChange={(e) => setEditAdult(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
                        Konten 18+ (cover diblur di daftar publik)
                      </label>
                      <div className="grid grid-cols-2 gap-2 border-t border-[var(--line-soft)] pt-3">
                        <Button variant="danger" onClick={() => void removeProject(activeWork?.slug || "", activeWork?.title || "")}>
                          <FiTrash2 size={13} /> Hapus seri
                        </Button>
                        <Button onClick={() => void saveProjectEdit()} disabled={savingEdit}>
                          <FiSave size={13} /> {savingEdit ? "Menyimpan…" : "Simpan"}
                        </Button>
                      </div>
                    </Panel>
                  )}
                </div>
              ) : (
                <>
                  {/* Search + Add Series */}
                  <div className="flex gap-2">
                    <div className="relative min-w-0 flex-1">
                      <FiSearch size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-soft)]" />
                      <input
                        value={projectQuery}
                        onChange={(e) => setProjectQuery(e.target.value)}
                        placeholder="Cari project…"
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                    <Button disabled={blocked} onClick={() => startUpload("seri")} className="shrink-0">
                      <FiPlus size={14} /> Seri
                    </Button>
                  </div>

                  {/* Flat Status Filter Chips */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                    {([
                      ["all", `Semua (${works.length})`],
                      ["published", `Terbit (${published})`],
                      ["pending", `Menunggu ACC (${pendingWorks})`],
                      ["rejected", "Perlu revisi"],
                    ] as Array<[ProjectFilter, string]>).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setProjectFilter(k)}
                        className={`min-h-[34px] shrink-0 rounded-lg border px-3 text-[12px] font-semibold transition-colors ${
                          projectFilter === k
                            ? "border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--foreground)]"
                            : "border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] hover:text-[var(--foreground)]"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {/* Mobile: Horizontal List inside 1 Panel · Desktop: 2-Column Horizontal Cards */}
                  {filteredWorks.length === 0 ? (
                    <Panel className="py-10 text-center text-[12px] text-[var(--muted-soft)]">
                      Tidak ada project yang cocok.
                    </Panel>
                  ) : (
                    <>
                      <Panel className="divide-y divide-[var(--line-soft)] overflow-hidden sm:hidden">
                        {filteredWorks.map((w) => {
                          const meta = workStatusMeta(w);
                          return (
                            <button
                              key={w.slug}
                              type="button"
                              onClick={() => void openProject(w.slug)}
                              className="flex min-h-[76px] w-full items-center gap-3 px-3.5 py-3 text-left transition-colors active:bg-[var(--surface-2)]"
                            >
                              {w.cover_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={w.cover_url} alt={w.title} loading="lazy" className="h-16 w-12 shrink-0 rounded-lg border border-[var(--line-soft)] object-cover" />
                              ) : (
                                <span className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]">
                                  <FiBookOpen size={16} />
                                </span>
                              )}
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <p className="truncate text-[13px] font-bold text-[var(--foreground)]">{w.title}</p>
                                <p className="truncate text-[11px] text-[var(--muted-soft)]">
                                  {w.type || "—"}{w.chapters ? ` · ${w.chapters} ch` : ""}{w.is_adult ? " · 18+" : ""}
                                </p>
                                <p className="inline-flex items-center gap-1.5 pt-0.5 text-[11px] font-semibold">
                                  <StatusDot tone={meta.tone} />
                                  <span className={meta.colorClass}>{meta.label}</span>
                                </p>
                              </div>
                              <FiChevronRight size={15} className="shrink-0 text-[var(--muted-soft)]" />
                            </button>
                          );
                        })}
                      </Panel>

                      <div className="hidden gap-3 sm:grid sm:grid-cols-2">
                        {filteredWorks.map((w) => {
                          const meta = workStatusMeta(w);
                          return (
                            <button
                              key={w.slug}
                              type="button"
                              onClick={() => void openProject(w.slug)}
                              className="flex items-center gap-3.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-3.5 text-left transition-colors hover:border-[var(--line-strong)]"
                            >
                              {w.cover_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={w.cover_url} alt={w.title} loading="lazy" className="h-16 w-12 shrink-0 rounded-lg border border-[var(--line-soft)] object-cover" />
                              ) : (
                                <span className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]">
                                  <FiBookOpen size={16} />
                                </span>
                              )}
                              <div className="min-w-0 flex-1 space-y-1">
                                <p className="truncate text-[13px] font-bold text-[var(--foreground)]">{w.title}</p>
                                <p className="truncate text-[11.5px] text-[var(--muted-soft)]">
                                  {w.type || "—"}{w.chapters ? ` · ${w.chapters} chapter` : ""}{w.is_adult ? " · 18+" : ""}
                                </p>
                                <p className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold">
                                  <StatusDot tone={meta.tone} />
                                  <span className={meta.colorClass}>{meta.label}</span>
                                </p>
                              </div>
                              <FiChevronRight size={15} className="shrink-0 text-[var(--muted-soft)]" />
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB: UPLOAD */}
          {tab === "upload" && (
            <div className="space-y-3.5">
              {/* Flat Segmented Switch */}
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-1">
                {(["chapter", "seri"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`min-h-[38px] rounded-lg text-[12px] font-bold transition-colors ${
                      mode === m
                        ? "bg-[var(--surface-3)] text-[var(--foreground)]"
                        : "text-[var(--muted-soft)] hover:text-[var(--foreground)]"
                    }`}
                  >
                    {m === "chapter" ? "Upload Chapter" : "Buat Seri Baru"}
                  </button>
                ))}
              </div>

              {quotaBlock}

              {mode === "seri" ? (
                <form onSubmit={createSeries} className="space-y-3.5">
                  <Panel>
                    <PanelHead title="Buat seri baru" desc="Isi info seri, unggah cover 3:4, lalu kirim untuk review admin." />
                    <div className="space-y-3.5 p-4">
                      <Field label="Judul seri *" htmlFor="s-title">
                        <input id="s-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required placeholder="Judul yang dipakai pembaca" className={inputClass} />
                      </Field>
                      <Field label="Author komik" hint="opsional" htmlFor="s-author">
                        <input id="s-author" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={100} placeholder="Nama author / kreator asli" className={inputClass} />
                      </Field>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <p className="text-[11.5px] font-semibold text-[var(--muted)]">Cover *</p>
                          <span className={`text-[11px] ${coverUrl ? "text-emerald-400" : "text-[var(--muted-soft)]"}`}>
                            {uploadingCover ? "mengunggah…" : coverUrl ? "siap" : "wajib"}
                          </span>
                        </div>
                        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--surface-0)] p-3 transition-colors hover:border-[var(--accent)]">
                          {coverUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={coverUrl} alt="Cover" className="h-16 w-12 shrink-0 rounded-lg border border-[var(--line-soft)] object-cover" />
                          ) : (
                            <span className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]">
                              <FiImage size={16} />
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block text-[12px] font-bold text-[var(--foreground)]">{coverUrl ? "Ganti cover" : "Pilih cover (3:4)"}</span>
                            <span className="mt-0.5 block text-[11px] text-[var(--muted-soft)]">JPG/PNG/WebP · otomatis jadi WebP 95</span>
                          </span>
                          <input type="file" accept="image/*" onChange={(e) => void onCoverFile(e.target.files)} className="hidden" />
                          <span className="shrink-0 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] font-bold text-[var(--foreground)]">
                            Pilih
                          </span>
                        </label>
                      </div>

                      <Field label="Deskripsi">
                        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={3000} placeholder="Ringkasan cerita…" className={inputClass} />
                      </Field>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Field label="Tipe">
                          <CustomSelect
                            value={type}
                            onChange={setType}
                            options={[
                              { value: "Manhwa", label: "Manhwa", badge: "KR" },
                              { value: "Manhua", label: "Manhua", badge: "CN" },
                              { value: "Manga", label: "Manga", badge: "JP" },
                              { value: "Novel", label: "Novel", badge: "LN" },
                            ]}
                            ariaLabel="Tipe komik"
                          />
                        </Field>
                        <Field label="Genre">
                          <input value={genres} onChange={(e) => setGenres(e.target.value)} placeholder="Aksi, Fantasi" className={inputClass} />
                        </Field>
                      </div>

                      <label className="flex items-start gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5 text-[11.5px] leading-relaxed text-[var(--muted)]">
                        <input type="checkbox" checked={isAdult} onChange={(e) => setIsAdult(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
                        <span>Konten 18+ (penentu filter pembaca, bukan genre)</span>
                      </label>

                      <label className="flex items-start gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] px-3 py-2.5 text-[11.5px] leading-relaxed text-[var(--muted)]">
                        <input type="checkbox" checked={rightsConfirmed} onChange={(e) => setRightsConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
                        <span>Karya ini hasil terjemahan saya sendiri, bukan re-upload dari user lain.</span>
                      </label>
                    </div>
                  </Panel>

                  <Button type="submit" disabled={busySeries || !coverUrl || blocked || !rightsConfirmed} className="min-h-[44px] w-full">
                    <FiSend size={13} /> {busySeries ? "Mengirim…" : "Kirim seri untuk review"}
                  </Button>
                </form>
              ) : (
                <form onSubmit={createChapter} className="space-y-3.5">
                  {/* Step 01: Seri & Nomor */}
                  <Panel className="space-y-3.5 p-4">
                    <p className="text-[12.5px] font-bold text-[var(--foreground)]">
                      <span className="mr-1.5 font-mono text-[var(--muted-soft)]">01</span>
                      Seri &amp; nomor chapter
                    </p>

                    {selectedUploadWork ? (
                      <div className="flex items-center gap-3 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-2.5">
                        {selectedUploadWork.cover_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={selectedUploadWork.cover_url} alt="" className="h-12 w-9 shrink-0 rounded-md border border-[var(--line-soft)] object-cover" />
                        ) : (
                          <span className="flex h-12 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted-soft)]">
                            <FiBookOpen size={14} />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-bold text-[var(--foreground)]">{selectedUploadWork.title}</p>
                          <p className="text-[11px] text-[var(--muted-soft)]">{selectedUploadWork.type || "Seri"}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setChapterSlug("")}
                          className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold text-[var(--accent-2)] hover:bg-[var(--surface-2)]"
                        >
                          Ganti
                        </button>
                      </div>
                    ) : (
                      <Field label="Pilih seri *">
                        <CustomSelect
                          value={chapterSlug}
                          onChange={setChapterSlug}
                          placeholder="Pilih seri…"
                          searchable
                          searchPlaceholder="Cari judul seri…"
                          emptyText="Tidak ada seri yang cocok."
                          ariaLabel="Pilih seri"
                          options={works.map((w) => ({
                            value: w.slug,
                            label: w.title,
                            image: w.cover_url || null,
                            badge: w.type || undefined,
                            description: `${w.chapters || 0} chapter${w.is_adult ? " · 18+" : ""}`,
                          }))}
                        />
                      </Field>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field
                        label="Nomor chapter *"
                        right={
                          suggestedNextCh !== null ? (
                            <button
                              type="button"
                              onClick={() => setChapterNumber(String(suggestedNextCh))}
                              className="text-[11px] font-semibold text-[var(--accent-2)] hover:underline"
                            >
                              Isi Ch. {suggestedNextCh}
                            </button>
                          ) : undefined
                        }
                      >
                        <input
                          value={chapterNumber}
                          onChange={(e) => setChapterNumber(e.target.value)}
                          placeholder="12 atau 12.5"
                          inputMode="decimal"
                          required
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Judul chapter" hint="opsional">
                        <input
                          value={chapterTitle}
                          onChange={(e) => setChapterTitle(e.target.value)}
                          placeholder="Mis. Pertarungan Terakhir"
                          className={inputClass}
                        />
                      </Field>
                    </div>
                  </Panel>

                  {/* Step 02: Gambar Chapter */}
                  <Panel className="space-y-3.5 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[12.5px] font-bold text-[var(--foreground)]">
                        <span className="mr-1.5 font-mono text-[var(--muted-soft)]">02</span>
                        Gambar chapter
                      </p>
                      <span className="text-[11.5px] tabular-nums text-[var(--muted-soft)]">
                        {chapterImages.length}/100{chapterImages.length > 0 ? ` · ${formatSize(chapterBytes)}` : ""}
                      </span>
                    </div>

                    <label
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (e.dataTransfer.files?.length) void uploadBatch(Array.from(e.dataTransfer.files));
                      }}
                      className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--surface-0)] px-4 py-6 text-center transition-colors hover:border-[var(--accent)]"
                    >
                      <FiImage size={20} className="text-[var(--muted-soft)]" />
                      <span className="text-[12.5px] font-bold text-[var(--foreground)]">
                        {uploadingChapter ? "Mengunggah gambar…" : "Ketuk untuk pilih gambar, atau tarik ke sini"}
                      </span>
                      <span className="text-[11px] leading-snug text-[var(--muted-soft)]">
                        Urut natural (p1, p2, p10) · otomatis jadi WebP 95 · maks 30 MB/gambar
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={uploadingChapter}
                        onChange={(e) => { void onChapterFiles(e.target.files); e.currentTarget.value = ""; }}
                        className="hidden"
                      />
                    </label>

                    {progress && (
                      <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--surface-0)] p-3">
                        <div className="flex items-center justify-between text-[11.5px]">
                          <span className="font-bold text-[var(--foreground)]">
                            {uploadingChapter
                              ? `Mengunggah ${progress.done + progress.failed.length + 1}/${progress.total}`
                              : `Selesai ${progress.done}/${progress.total}`}
                          </span>
                          <span className="tabular-nums text-[var(--muted-soft)]">
                            {Math.round(((progress.done + progress.failed.length) / Math.max(1, progress.total)) * 100)}%
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
                          <div
                            className={`h-full rounded-full transition-[width] ${progress.failed.length > 0 ? "bg-amber-400" : "bg-[var(--accent)]"}`}
                            style={{ width: `${Math.max(2, ((progress.done + progress.failed.length) / Math.max(1, progress.total)) * 100)}%` }}
                          />
                        </div>
                        <p className="mt-1.5 truncate text-[11px] text-[var(--muted-soft)]">
                          {uploadingChapter
                            ? progress.currentName || "menyiapkan…"
                            : `${progress.done} berhasil${progress.failed.length ? ` · ${progress.failed.length} gagal` : ""}`}
                        </p>
                        {!uploadingChapter && progress.failedFiles.length > 0 && (
                          <button
                            type="button"
                            onClick={() => void uploadBatch(progress.failedFiles)}
                            className="mt-2.5 flex min-h-[36px] w-full items-center justify-center rounded-lg border border-amber-500/35 text-[11.5px] font-bold text-amber-400 hover:bg-amber-500/10"
                          >
                            Ulangi {progress.failedFiles.length} gambar yang gagal
                          </button>
                        )}
                        {progress.failed.length > 0 && (
                          <ul className="mt-2 space-y-1">
                            {progress.failed.slice(0, 5).map((f, i) => (
                              <li key={`${f.name}-${i}`} className="truncate rounded-md bg-rose-500/10 px-2.5 py-1 text-[10.5px] text-rose-300">
                                {f.name}: {f.reason}
                              </li>
                            ))}
                            {progress.failed.length > 5 && (
                              <li className="text-[10.5px] text-[var(--muted-soft)]">+{progress.failed.length - 5} lainnya</li>
                            )}
                          </ul>
                        )}
                      </div>
                    )}

                    {chapterImages.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11.5px]">
                          <span className="font-semibold text-[var(--muted)]">Urutan halaman ({chapterImages.length})</span>
                          <button
                            type="button"
                            onClick={() => { setChapterImages([]); setChapterBytes(0); setProgress(null); }}
                            className="font-semibold text-rose-400 hover:underline"
                          >
                            Kosongkan
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                          {chapterImages.map((url, i) => (
                            <div
                              key={`${url}-${i}`}
                              draggable
                              onDragStart={() => setDragIndex(i)}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={() => { if (dragIndex !== null) moveImage(dragIndex, i); setDragIndex(null); }}
                              onDragEnd={() => setDragIndex(null)}
                              className={`relative select-none overflow-hidden rounded-lg border ${
                                dragIndex === i ? "border-[var(--accent)]" : "border-[var(--line-soft)]"
                              }`}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={url} alt={`Halaman ${i + 1}`} loading="lazy" draggable={false} className="aspect-[3/4] w-full object-cover" />
                              <span className="absolute left-1 top-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                                {i + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => setChapterImages((prev) => prev.filter((_, idx) => idx !== i))}
                                aria-label={`Hapus halaman ${i + 1}`}
                                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded bg-black/75 text-rose-300"
                              >
                                <FiX size={12} />
                              </button>
                              <div className="absolute inset-x-0 bottom-0 flex">
                                <button
                                  type="button"
                                  onClick={() => moveImage(i, i - 1)}
                                  disabled={i === 0}
                                  aria-label={`Geser halaman ${i + 1} ke kiri`}
                                  className="flex h-7 flex-1 items-center justify-center bg-black/65 text-white disabled:opacity-25"
                                >
                                  <FiChevronLeft size={13} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveImage(i, i + 1)}
                                  disabled={i === chapterImages.length - 1}
                                  aria-label={`Geser halaman ${i + 1} ke kanan`}
                                  className="flex h-7 flex-1 items-center justify-center bg-black/65 text-white disabled:opacity-25"
                                >
                                  <FiChevronRight size={13} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                        <p className="text-[11px] text-[var(--muted-soft)]">Tarik gambar untuk mengubah urutan, atau pakai tombol panah.</p>
                      </div>
                    )}
                  </Panel>

                  <Button type="submit" disabled={busyChapter || !chapterSlug || chapterImages.length === 0 || blocked} className="min-h-[44px] w-full">
                    <FiSend size={13} />{" "}
                    {busyChapter
                      ? "Mengirim…"
                      : `Kirim chapter${chapterNumber ? ` ${chapterNumber}` : ""}${chapterImages.length ? ` (${chapterImages.length} gambar)` : ""}`}
                  </Button>
                </form>
              )}
            </div>
          )}

          {/* TAB: RAW */}
          {tab === "raw" && profile.raw_access && <RawPanel getToken={token} />}

          {/* TAB: PROFIL */}
          {tab === "profil" && (
            <form onSubmit={saveProfile} className="space-y-3.5">
              <Panel>
                <PanelHead title="Identitas publik" desc={`Handle @${profile.handle} bersifat permanen dan tidak bisa diubah.`} />
                <div className="space-y-3.5 p-4">
                  <div className="flex items-center gap-3.5">
                    {avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={avatarUrl} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-[var(--line-soft)] object-cover" />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] text-lg font-black text-[var(--foreground)]">
                        {teamName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <label className="mb-1 block text-[11.5px] font-semibold text-[var(--muted)]">
                        Foto grup {uploadingAvatar && <span className="font-normal text-[var(--accent-2)]">mengunggah…</span>}
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void onAvatarFile(e.target.files)}
                        className="w-full text-[11.5px] text-[var(--muted)] file:mr-2.5 file:rounded-lg file:border file:border-[var(--line-soft)] file:bg-[var(--surface-2)] file:px-3 file:py-1.5 file:text-[11.5px] file:font-bold file:text-[var(--foreground)]"
                      />
                      <p className="mt-1 text-[11px] text-[var(--muted-soft)]">Kosongkan untuk memakai foto profil akunmu.</p>
                    </div>
                  </div>

                  <Field label="Nama tim">
                    <input value={teamName} onChange={(e) => setTeamName(e.target.value)} maxLength={80} className={inputClass} />
                  </Field>
                  <Field label="Bio">
                    <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={1000} placeholder="Tentang tim kamu…" className={inputClass} />
                  </Field>
                </div>
              </Panel>

              <Panel>
                <PanelHead title="Tautan donasi" desc="Tampil di halaman seri milikmu. 100% langsung masuk ke akunmu." />
                <div className="space-y-3.5 p-4">
                  <Field label="DANA / GoPay">
                    <input value={dana} onChange={(e) => setDana(e.target.value)} placeholder="https://dana.link/…" className={inputClass} />
                  </Field>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field label="Trakteer">
                      <input value={trakteer} onChange={(e) => setTrakteer(e.target.value)} placeholder="https://trakteer.id/…" className={inputClass} />
                    </Field>
                    <Field label="Tako">
                      <input value={tako} onChange={(e) => setTako(e.target.value)} placeholder="https://tako.id/…" className={inputClass} />
                    </Field>
                  </div>
                  <Field label="Lainnya">
                    <input value={lain} onChange={(e) => setLain(e.target.value)} placeholder="https://…" className={inputClass} />
                  </Field>
                </div>
              </Panel>

              <Panel>
                <PanelHead
                  title="Kontak Discord"
                  desc="Dipakai admin untuk menghubungi tim saat review."
                  right={
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[var(--muted-soft)]">
                      <FiLock size={11} /> Privat
                    </span>
                  }
                />
                <div className="p-4">
                  <Field label="Username Discord" hint="tanpa @">
                    <input value={cDc} onChange={(e) => setCDc(e.target.value)} placeholder="username" className={inputClass} />
                  </Field>
                </div>
              </Panel>

              <Button type="submit" disabled={savingProfile} className="min-h-[44px] w-full">
                <FiSave size={13} /> {savingProfile ? "Menyimpan…" : "Simpan perubahan"}
              </Button>
            </form>
          )}
        </section>
      </div>

      {/* Modal: Riwayat revisi chapter */}
      {historyChapter && (
        <div
          className="fixed inset-0 z-[130] flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => { if (e.target === e.currentTarget) setHistoryChapter(null); }}
        >
          <div className="max-h-[80vh] w-full max-w-md overflow-hidden rounded-t-xl border border-[var(--line-soft)] bg-[var(--surface-1)] sm:rounded-xl">
            <div className="flex items-center justify-between border-b border-[var(--line-soft)] px-4 py-3">
              <div>
                <p className="text-[13px] font-bold text-[var(--foreground)]">Riwayat · Ch. {historyChapter.number}</p>
                <p className="text-[11px] text-[var(--muted-soft)]">{historyChapter.items.length} catatan terakhir</p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryChapter(null)}
                aria-label="Tutup"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                <FiX size={16} />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              {historyChapter.items.length === 0 ? (
                <p className="py-10 text-center text-[12px] text-[var(--muted-soft)]">Belum ada catatan revisi.</p>
              ) : (
                <ul className="divide-y divide-[var(--line-soft)]">
                  {historyChapter.items.map((r) => {
                    const label =
                      r.action === "edit_pages" ? "Ganti halaman"
                      : r.action === "edit_title" ? "Ubah judul"
                      : r.action === "approve" ? "Disetujui admin"
                      : r.action === "reject" ? "Ditolak admin"
                      : r.action === "delete" ? "Chapter dihapus"
                      : "Dibuat";
                    const pages = (r.after?.pages ?? r.before?.pages) as number | undefined;
                    return (
                      <li key={r.id} className="px-4 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-[var(--foreground)]">{label}</span>
                          <span className="shrink-0 text-[11px] text-[var(--muted-soft)]">
                            {new Date(r.created_at).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        {pages !== undefined && (
                          <p className="mt-0.5 text-[11px] text-[var(--muted-soft)]">
                            {r.before?.pages !== undefined && r.action === "edit_pages"
                              ? `${r.before.pages} → ${pages} gambar`
                              : `${pages} gambar`}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Editor halaman chapter */}
      {editChapter && (
        <div className="fixed inset-0 z-[130] flex flex-col bg-[var(--surface-0)]" role="dialog" aria-modal="true">
          <div className="flex items-center justify-between border-b border-[var(--line-soft)] bg-[var(--surface-1)] px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-[var(--foreground)]">Edit halaman · Ch. {editChapter.number}</p>
              <p className="text-[11px] text-[var(--muted-soft)]">{editChapter.images.length} gambar · tarik atau pakai panah</p>
            </div>
            <button
              type="button"
              onClick={() => setEditChapter(null)}
              aria-label="Tutup"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              <FiX size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3">
            <div className="mx-auto grid max-w-2xl grid-cols-3 gap-2 sm:grid-cols-4">
              {editChapter.images.map((url, i) => (
                <div
                  key={`${url}-${i}`}
                  draggable
                  onDragStart={() => setDragIndex(i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => { if (dragIndex !== null) moveEditImage(dragIndex, i); setDragIndex(null); }}
                  onDragEnd={() => setDragIndex(null)}
                  className={`relative overflow-hidden rounded-lg border ${dragIndex === i ? "border-[var(--accent)]" : "border-[var(--line-soft)]"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={withBust(url, editBust)} alt={`Halaman ${i + 1}`} loading="lazy" draggable={false} className="aspect-[3/4] w-full object-cover" />
                  <span className="absolute left-1 top-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">{i + 1}</span>
                  <button
                    type="button"
                    onClick={() => setEditChapter((prev) => (prev ? { ...prev, images: prev.images.filter((_, idx) => idx !== i) } : prev))}
                    aria-label={`Hapus halaman ${i + 1}`}
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded bg-black/75 text-rose-300"
                  >
                    <FiX size={12} />
                  </button>
                  <div className="absolute inset-x-0 bottom-0 flex">
                    <button type="button" onClick={() => moveEditImage(i, i - 1)} disabled={i === 0} aria-label="Geser kiri" className="flex h-7 flex-1 items-center justify-center bg-black/65 text-white disabled:opacity-25">
                      <FiChevronLeft size={13} />
                    </button>
                    <button type="button" onClick={() => moveEditImage(i, i + 1)} disabled={i === editChapter.images.length - 1} aria-label="Geser kanan" className="flex h-7 flex-1 items-center justify-center bg-black/65 text-white disabled:opacity-25">
                      <FiChevronRight size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--line-soft)] bg-[var(--surface-1)] px-4 py-3">
            <div className="mx-auto flex max-w-2xl gap-2">
              <Button variant="ghost" onClick={() => setEditChapter(null)} className="flex-1">Batal</Button>
              <Button onClick={() => void saveChapterPages()} disabled={savingPages} className="flex-1">
                <FiSave size={13} /> {savingPages ? "Menyimpan…" : "Simpan halaman"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Pratinjau baca chapter */}
      {previewChapter && (
        <div className="fixed inset-0 z-[130] flex flex-col bg-black" role="dialog" aria-modal="true">
          <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-black px-4 py-3 text-white">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold">
                Ch. {previewChapter.number}{previewChapter.title ? ` · ${previewChapter.title}` : ""}
              </p>
              <p className="text-[11px] text-white/45">{previewChapter.images.length} gambar · pratinjau</p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewChapter(null)}
              aria-label="Tutup"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white"
            >
              <FiX size={16} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y">
            <div className="mx-auto max-w-2xl">
              {previewChapter.images.map((url, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={`${url}-${i}`}
                  src={withBust(url, previewBust)}
                  alt={`Halaman ${i + 1}`}
                  loading={i < 3 ? "eager" : "lazy"}
                  decoding="async"
                  className="block w-full select-none"
                />
              ))}
              {previewChapter.images.length === 0 && (
                <p className="py-16 text-center text-[12px] text-white/40">Belum ada gambar.</p>
              )}
              {previewChapter.images.length > 0 && (
                <p className="py-8 text-center text-[11px] text-white/35">Akhir chapter · {previewChapter.images.length} halaman</p>
              )}
            </div>
          </div>

          <div className="shrink-0 border-t border-white/10 bg-black px-4 py-2.5 text-white">
            <div className="mx-auto flex max-w-2xl items-center justify-between gap-2">
              <span className="text-[11px] text-white/45">Pratinjau · tidak dihitung sebagai tayangan</span>
              <button
                type="button"
                onClick={() => setPreviewChapter(null)}
                className="min-h-[34px] rounded-lg border border-white/15 px-3.5 text-[11.5px] font-bold text-white/80"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>,
    true,
  );
}
