"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { useState, useEffect, useCallback, FormEvent, useRef, useMemo } from "react";
import {
  FiBookOpen as FiBookOpenIcon,
  FiPlus as FiPlusIcon,
  FiImage as FiImageIcon,
  FiUploadCloud as FiUploadCloudIcon,
  FiTrash2 as FiTrash2Icon,
  FiChevronLeft as FiChevronLeftIcon,
  FiSave as FiSaveIcon,
  FiEdit2 as FiEdit2Icon,
  FiSearch as FiSearchIcon,
  FiCheck as FiCheckIcon,
  FiX as FiXIcon,
  FiEye as FiEyeIcon,
  FiDownloadCloud as FiDownloadCloudIcon,
  FiExternalLink as FiExternalLinkIcon,
  FiAlertTriangle as FiAlertTriangleIcon,
  FiClock as FiClockIcon,
  FiLink as FiLinkIcon,
} from "react-icons/fi";
import { MANGA_SOURCES } from "@/config/sources";
import ChapterLockControls, { ChapterLockBadge } from './ChapterLockControls';
import ProjectStorageCard from "./ProjectStorageCard";
import CustomSelect from "@/components/ui/CustomSelect";
import { ALT_STORAGE_BASE, PRIMARY_STORAGE_BASE, THIRD_STORAGE_BASE, isStorageHost } from "@/lib/storageHosts";

type StorageAccountId = "primary" | "alt" | "third";
const THIRD_ACCOUNT_ENABLED = Boolean(THIRD_STORAGE_BASE);
const hostLabel = (base: string) => base.replace(/^https?:\/\//, "");
const STORAGE_ACCOUNT_OPTIONS: { id: StorageAccountId; label: string; host: string }[] = [
  { id: "primary", label: "Akun 1", host: hostLabel(PRIMARY_STORAGE_BASE) },
  { id: "alt", label: "Akun 2", host: hostLabel(ALT_STORAGE_BASE) },
  ...(THIRD_ACCOUNT_ENABLED
    ? [{ id: "third" as const, label: "Akun 3", host: hostLabel(THIRD_STORAGE_BASE) }]
    : []),
];

function parseSourceInput(
  raw: string,
  fallbackSource: string,
  mode: "detail" | "chapter"
): { source: string; slug: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const parts = url.pathname.split("/").filter(Boolean);
      const prefix = mode === "detail" ? "komik" : "chapter";
      if (parts[0] === prefix && parts.length >= 3) {
        return { source: parts[1], slug: parts.slice(2).join("/") };
      }
    } catch {
      // Bukan URL valid — perlakukan sebagai slug mentah di bawah
    }
  }

  return { source: fallbackSource, slug: trimmed.replace(/^\/+|\/+$/g, "") };
}

type SourceSearchItem = { slug: string; title: string; image?: string };
type ThunderMetadata = {
  slug: string;
  title: string;
  cover_url?: string;
  description?: string;
  author?: string;
  status?: string;
  type?: string;
  genres?: string[];
};
const PROJECT_METADATA_SOURCES = ["thunder", "mgeko", "demon", "evascan"] as const;
type SourceChapterItem = { slug: string; label: string };
type AutoImportCandidate = { number: number; slug: string; label: string };
type AutoImportDiff = { missing: AutoImportCandidate[]; existingCount: number; unparsedCount: number };
type AutoImportProgress = { done: number; total: number; success: number; failed: number; currentLabel: string };

function extractChapterNumber(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  const match = String(raw ?? "").match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = parseFloat(match[1]);
  return Number.isFinite(num) ? num : null;
}

function extractSourceItemSlug(item: Record<string, unknown>): string {
  if (item.slug) return String(item.slug);
  const link = String(item.detail_link || item.link || "");
  const parts = link.split("/").filter(Boolean);
  return parts.at(-1) || parts.at(-2) || "";
}

function normalizeSourceSearchItems(items: unknown, sourceId: string): SourceSearchItem[] {
  if (!Array.isArray(items)) return [];
  const prefix = `${sourceId}-`;
  return items
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item) => {
      let slug = extractSourceItemSlug(item);
      if (slug.startsWith(prefix)) slug = slug.slice(prefix.length);
      return {
        slug,
        title: String(item.title || slug),
        image: item.image ? String(item.image) : undefined,
      };
    })
    .filter((item) => item.slug);
}

type Manga = {
  id: string;
  slug: string;
  title: string;
  cover_url?: string;
  description?: string;
  author?: string;
  status: string;
  type: string;
  genres: string[];
  is_published: boolean;
  is_spotlight?: boolean;
  is_adult?: boolean;
  view_count?: number;
  scanlator_handle?: string | null;
  scanlator_team?: string | null;
  created_at: string;
  deleted_at?: string | null;
};

type Chapter = {
  id: string;
  manga_slug: string;
  chapter_number: number | string;
  title?: string;
  image_urls: string[];
  uploaded_at: string;
  is_published: boolean;
  view_count?: number;
  premium_lock_started_at?: string | null;
  premium_lock_until?: string | null;
};

type MangaConfirmation = {
  action: "publish" | "draft" | "delete";
  manga: Manga;
};

type ProjectViewStats = {
  readersToday: number;
  readers7d: number;
  bySlug: Record<string, number>;
  byChapter?: Record<string, Record<string, number>>;
  content?: { total: number; published: number; drafts: number; views: number | string };
};
type ProjectActivity = { id: number; action: string; entity_type: string; manga_slug?: string | null; detail?: { title?: string }; created_at: string };

async function runInBatches<T>(items: T[], worker: (item: T) => Promise<void>, size = 4) {
  const failures: T[] = [];
  for (let index = 0; index < items.length; index += size) {
    await Promise.all(items.slice(index, index + size).map(async (item) => {
      try { await worker(item); } catch { failures.push(item); }
    }));
  }
  if (failures.length) throw new Error(`${failures.length} operasi gagal. Data berhasil dimuat ulang; silakan coba lagi.`);
}

interface ProjectTabProps {
  getAdminToken: () => Promise<string>;
}

export default function ProjectTab({ getAdminToken }: ProjectTabProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  type ProjectView = "mangaList" | "mangaForm" | "chapterList" | "chapterForm" | "chapterPreview";
  const [view, setViewState] = useState<ProjectView>(() => searchParams.get("projectView") === "chapterList" ? "chapterList" : "mangaList");

  // Data
  const [mangaList, setMangaList] = useState<Manga[]>([]);
  // Pisahkan project internal Ryukomik dari kiriman Scanlator. Nilainya dikirim
  // ke server supaya pagination dan hitungan tetap benar per kategori.
  const [mangaOwner, setMangaOwner] = useState<"ryukomik" | "scanlator">("ryukomik");
  const [ownerCounts, setOwnerCounts] = useState<{ ryukomik: number; scanlator: number }>({ ryukomik: 0, scanlator: 0 });
  const [activeManga, setActiveManga] = useState<Manga | null>(null);
  const [chapterList, setChapterList] = useState<Chapter[]>([]);
  const [viewStats, setViewStats] = useState<ProjectViewStats>({
    readersToday: 0,
    readers7d: 0,
    bySlug: {},
  });

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dataError, setDataError] = useState("");
  const [activityOpen, setActivityOpen] = useState(false);
  const [activities, setActivities] = useState<ProjectActivity[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);

  // Forms
  const [mangaForm, setMangaForm] = useState<Partial<Manga>>({ is_published: false });
  const [chapterForm, setChapterForm] = useState<Partial<Chapter>>({ is_published: false });
  const [previewImageAccess, setPreviewImageAccess] = useState<"idle" | "loading" | "ready" | "error">("idle");

  useEffect(() => {
    if (
      (view !== "chapterPreview" && view !== "chapterForm") ||
      !activeManga?.slug ||
      chapterForm.chapter_number === undefined
    ) {
      return;
    }
    let stopped = false;
    const issueImageAccess = async () => {
      if (!stopped) setPreviewImageAccess("loading");
      try {
        const token = await getAdminToken();
        const response = await fetch("/api/image-session", {
          method: "POST", credentials: "include", cache: "no-store",
          headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
          body: JSON.stringify({ context: "dashboard-preview", chapter: `${activeManga.slug}/chapter-${chapterForm.chapter_number}` }),
        });
        if (!response.ok) throw new Error(`image session ${response.status}`);
        if (!stopped) setPreviewImageAccess("ready");
      } catch {
        if (!stopped) setPreviewImageAccess("error");
      }
    };
    void issueImageAccess();
    const refresh = window.setInterval(() => { if (!stopped) void issueImageAccess(); }, 90 * 60 * 1000);
    return () => { stopped = true; window.clearInterval(refresh); };
  }, [activeManga?.slug, chapterForm.chapter_number, getAdminToken, view]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadStats, setUploadStats] = useState<{ success: number; failed: number } | null>(null);
  // Akun R2 tujuan upload baru (dipilih admin, disimpan di browser).
  const [storageAccount, setStorageAccount] = useState<StorageAccountId>(
    THIRD_ACCOUNT_ENABLED ? "third" : "alt",
  );

  useEffect(() => {
    const saved = window.localStorage.getItem("rk-upload-account");
    if (saved === "primary" || saved === "alt") setStorageAccount(saved);
    else if (saved === "third" && THIRD_ACCOUNT_ENABLED) setStorageAccount(saved);
  }, []);

  const changeStorageAccount = (value: StorageAccountId) => {
    setStorageAccount(value);
    window.localStorage.setItem("rk-upload-account", value);
  };

  // Import dari source
  const [importCoverSource, setImportCoverSource] = useState(MANGA_SOURCES[0]?.id || "komiku");
  const [importCoverSlug, setImportCoverSlug] = useState("");
  const [importingCover, setImportingCover] = useState(false);
  const [importChapterSource, setImportChapterSource] = useState(MANGA_SOURCES[0]?.id || "komiku");
  const [importChapterSlug, setImportChapterSlug] = useState("");
  const [importingChapterImages, setImportingChapterImages] = useState(false);

  // Search dropdown untuk import cover
  const [coverSearchFocused, setCoverSearchFocused] = useState(false);
  const [coverSearchResults, setCoverSearchResults] = useState<SourceSearchItem[]>([]);
  const [coverSearchLoading, setCoverSearchLoading] = useState(false);

  // Autofill metadata Project baru dari backend Thunder.
  const [metadataSource, setMetadataSource] = useState<(typeof PROJECT_METADATA_SOURCES)[number]>("thunder");
  const [thunderQuery, setThunderQuery] = useState("");
  const [thunderResults, setThunderResults] = useState<SourceSearchItem[]>([]);
  const [thunderSearchLoading, setThunderSearchLoading] = useState(false);
  const [thunderDetailLoading, setThunderDetailLoading] = useState(false);
  const [thunderMetadata, setThunderMetadata] = useState<ThunderMetadata | null>(null);
  const [thunderError, setThunderError] = useState("");

  // Search dropdown + pemilihan chapter untuk import gambar chapter
  const [chapterSearchFocused, setChapterSearchFocused] = useState(false);
  const [chapterSearchResults, setChapterSearchResults] = useState<SourceSearchItem[]>([]);
  const [chapterSearchLoading, setChapterSearchLoading] = useState(false);
  const [chapterPickerManga, setChapterPickerManga] = useState<{ slug: string; title: string } | null>(null);
  const [chapterPickerList, setChapterPickerList] = useState<SourceChapterItem[]>([]);
  const [chapterPickerLoading, setChapterPickerLoading] = useState(false);

  // Auto-import sisa chapter dari source (bulk, dari Chapter List view)
  const [autoImportOpen, setAutoImportOpen] = useState(false);
  const [autoImportSource, setAutoImportSource] = useState(MANGA_SOURCES[0]?.id || "komiku");
  const [autoImportSlug, setAutoImportSlug] = useState("");
  const [autoImportSearchFocused, setAutoImportSearchFocused] = useState(false);
  const [autoImportSearchResults, setAutoImportSearchResults] = useState<SourceSearchItem[]>([]);
  const [autoImportSearchLoading, setAutoImportSearchLoading] = useState(false);
  const [autoImportManga, setAutoImportManga] = useState<{ slug: string; title: string } | null>(null);
  const [autoImportComparing, setAutoImportComparing] = useState(false);
  const [autoImportDiff, setAutoImportDiff] = useState<AutoImportDiff | null>(null);
  const [autoImportRunning, setAutoImportRunning] = useState(false);
  const [autoImportProgress, setAutoImportProgress] = useState<AutoImportProgress | null>(null);
  const [autoImportSummary, setAutoImportSummary] = useState<{ success: number; failed: number } | null>(null);
  const autoImportAbortRef = useRef(false);

  // Drag and drop
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  // Search
  const [chapterSearch, setChapterSearch] = useState("");
  const [mangaSearch, setMangaSearch] = useState("");
  const [debouncedMangaSearch, setDebouncedMangaSearch] = useState("");
  const [debouncedChapterSearch, setDebouncedChapterSearch] = useState("");
  const [mangaStatus, setMangaStatus] = useState("all");
  const [mangaSort, setMangaSort] = useState("updated_desc");
  const [chapterStatus, setChapterStatus] = useState("all");
  const [mangaPage, setMangaPage] = useState(1);
  const [chapterPage, setChapterPage] = useState(1);
  const [mangaTotal, setMangaTotal] = useState(0);
  const [chapterTotal, setChapterTotal] = useState(0);
  // Jumlah chapter berstatus draft di project aktif (semua halaman) + progres batch publish.
  const [draftChapterCount, setDraftChapterCount] = useState(0);
  const [publishingDrafts, setPublishingDrafts] = useState(false);
  const [publishDraftProgress, setPublishDraftProgress] = useState<{ done: number; total: number } | null>(null);
  const mangaPageSize = 24;
  const chapterPageSize = 30;

  // Bulk delete
  const [selectedManga, setSelectedManga] = useState<Set<string>>(new Set());
  const [selectedChapters, setSelectedChapters] = useState<Set<string>>(new Set());
  const [bulkMode, setBulkMode] = useState(false);
  const [mangaConfirmation, setMangaConfirmation] = useState<MangaConfirmation | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const mangaDraftLoadedRef = useRef(false);
  const chapterDraftLoadedRef = useRef(false);

  useEffect(() => {
    if (view !== "mangaForm") { mangaDraftLoadedRef.current = false; return; }
    if (!mangaForm.id && !mangaDraftLoadedRef.current) {
      mangaDraftLoadedRef.current = true;
      try {
        const saved = localStorage.getItem("ryukomik:project:manga-draft");
        if (saved) setMangaForm(JSON.parse(saved));
      } catch { localStorage.removeItem("ryukomik:project:manga-draft"); }
    }
    if (mangaForm.id) return;
    const timer = window.setTimeout(() => localStorage.setItem("ryukomik:project:manga-draft", JSON.stringify(mangaForm)), 400);
    return () => window.clearTimeout(timer);
  }, [mangaForm, view]);

  useEffect(() => {
    if (view !== "chapterForm") { chapterDraftLoadedRef.current = false; return; }
    const key = activeManga?.slug ? `ryukomik:project:chapter-draft:${activeManga.slug}` : "";
    if (!key) return;
    if (!chapterForm.id && !chapterDraftLoadedRef.current) {
      chapterDraftLoadedRef.current = true;
      try {
        const saved = localStorage.getItem(key);
        if (saved) setChapterForm(JSON.parse(saved));
      } catch { localStorage.removeItem(key); }
    }
    if (chapterForm.id) return;
    const timer = window.setTimeout(() => localStorage.setItem(key, JSON.stringify(chapterForm)), 400);
    return () => window.clearTimeout(timer);
  }, [activeManga?.slug, chapterForm, view]);

  const setView = useCallback((nextView: ProjectView, slugOverride?: string) => {
    setViewState(nextView);
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", "project");
    if (nextView === "mangaList") {
      params.delete("projectView");
      params.delete("slug");
    } else {
      params.set("projectView", nextView);
      const slug = slugOverride || activeManga?.slug || params.get("slug");
      if (slug) params.set("slug", slug);
    }
    router.push(`/dashboard?${params.toString()}`, { scroll: false });
  }, [activeManga?.slug, router, searchParams]);

  useEffect(() => {
    const urlView = searchParams.get("projectView");
    const views: ProjectView[] = ["mangaList", "mangaForm", "chapterList", "chapterForm", "chapterPreview"];
    const safeView: ProjectView = views.includes(urlView as ProjectView) ? urlView as ProjectView : "mangaList";
    setViewState((current) => current === safeView ? current : safeView);
  }, [searchParams]);

  useEffect(() => {
    const slug = searchParams.get("slug");
    if (view === "mangaList" || activeManga || !slug) return;
    let cancelled = false;
    void (async () => {
      try {
        const token = await getAdminToken();
        const params = new URLSearchParams({ search: slug, limit: "10" });
        const response = await fetch(`/api/admin/project/manga?${params}`, { headers: { Authorization: `Bearer ${token}` } });
        const payload = await response.json();
        const manga = (payload.data as Manga[] | undefined)?.find((item) => item.slug === slug);
        if (!cancelled && manga) setActiveManga(manga);
        if (!cancelled && !manga) setView("mangaList");
      } catch {
        if (!cancelled) setView("mangaList");
      }
    })();
    return () => { cancelled = true; };
  }, [activeManga, getAdminToken, searchParams, setView, view]);

  // â”€â”€â”€ FILTERED DATA â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const filteredManga = mangaList;
  const filteredChapters = chapterList;

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedMangaSearch(mangaSearch.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [mangaSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedChapterSearch(chapterSearch.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [chapterSearch]);

  useEffect(() => setMangaPage(1), [debouncedMangaSearch, mangaStatus, mangaSort]);
  useEffect(() => setChapterPage(1), [debouncedChapterSearch, chapterStatus]);

  const publicationSummary = useMemo(() => ({
    published: Number(viewStats.content?.published) || 0,
    drafts: Number(viewStats.content?.drafts) || 0,
  }), [viewStats.content]);

  const totalViews = useMemo(
    () => Number(viewStats.content?.views) || 0,
    [viewStats.content],
  );

  // â”€â”€â”€ SEARCH DARI SOURCE (autocomplete pengganti input slug manual) â”€â”€â”€
  useEffect(() => {
    const query = importCoverSlug.trim();
    if (!coverSearchFocused || query.length < 2 || /^https?:\/\//i.test(query)) {
      setCoverSearchResults([]);
      setCoverSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setCoverSearchLoading(true);
      try {
        const apiSource = importCoverSource === "kiryuu" ? "komikid" : importCoverSource;
        const res = await fetch(`https://api.ryukomik.com/${apiSource}/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        const json = await res.json();
        const items = Array.isArray(json) ? json : json?.data;
        setCoverSearchResults(normalizeSourceSearchItems(items, importCoverSource));
      } catch {
        if (!controller.signal.aborted) setCoverSearchResults([]);
      } finally {
        if (!controller.signal.aborted) setCoverSearchLoading(false);
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [importCoverSlug, importCoverSource, coverSearchFocused]);

  useEffect(() => {
    const query = thunderQuery.trim();
    if (view !== "mangaForm" || mangaForm.id || query.length < 2 || thunderMetadata) {
      setThunderResults([]);
      setThunderSearchLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setThunderSearchLoading(true);
      setThunderError("");
      try {
        const token = await getAdminToken();
        const response = await fetch(`/api/admin/project/source-metadata?source=${metadataSource}&q=${encodeURIComponent(query)}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || `Gagal mencari ${metadataSource}`);
        if (!controller.signal.aborted) setThunderResults(payload.data || []);
      } catch (error) {
        if (!controller.signal.aborted) {
          setThunderResults([]);
          setThunderError(error instanceof Error ? error.message : `Gagal mencari ${metadataSource}`);
        }
      } finally {
        if (!controller.signal.aborted) setThunderSearchLoading(false);
      }
    }, 450);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [getAdminToken, mangaForm.id, metadataSource, thunderMetadata, thunderQuery, view]);

  const pickThunderMetadata = async (item: SourceSearchItem) => {
    setThunderResults([]);
    setThunderDetailLoading(true);
    setThunderError("");
    try {
      const token = await getAdminToken();
      const response = await fetch(`/api/admin/project/source-metadata?source=${metadataSource}&slug=${encodeURIComponent(item.slug)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || `Gagal mengambil detail ${metadataSource}`);
      setThunderMetadata(payload.data);
      setThunderQuery(item.title);
    } catch (error) {
      setThunderError(error instanceof Error ? error.message : `Gagal mengambil detail ${metadataSource}`);
    } finally {
      setThunderDetailLoading(false);
    }
  };

  const applyThunderMetadata = () => {
    if (!thunderMetadata) return;
    setMangaForm((current) => ({
      ...current,
      slug: thunderMetadata.slug,
      title: thunderMetadata.title,
      cover_url: thunderMetadata.cover_url || current.cover_url || "",
      description: thunderMetadata.description || current.description || "",
      author: thunderMetadata.author || current.author || "",
      status: thunderMetadata.status || current.status || "ongoing",
      type: thunderMetadata.type || current.type || "manga",
      genres: thunderMetadata.genres?.length ? thunderMetadata.genres : current.genres || [],
      is_published: current.is_published ?? false,
    }));
    setThunderMetadata(null);
    setThunderQuery("");
  };

  useEffect(() => {
    const query = importChapterSlug.trim();
    if (!chapterSearchFocused || chapterPickerManga || query.length < 2 || /^https?:\/\//i.test(query)) {
      setChapterSearchResults([]);
      setChapterSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setChapterSearchLoading(true);
      try {
        const apiSource = importChapterSource === "kiryuu" ? "komikid" : importChapterSource;
        const res = await fetch(`https://api.ryukomik.com/${apiSource}/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        const json = await res.json();
        const items = Array.isArray(json) ? json : json?.data;
        setChapterSearchResults(normalizeSourceSearchItems(items, importChapterSource));
      } catch {
        if (!controller.signal.aborted) setChapterSearchResults([]);
      } finally {
        if (!controller.signal.aborted) setChapterSearchLoading(false);
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [importChapterSlug, importChapterSource, chapterSearchFocused, chapterPickerManga]);

  useEffect(() => {
    const query = autoImportSlug.trim();
    if (!autoImportSearchFocused || autoImportManga || query.length < 2 || /^https?:\/\//i.test(query)) {
      setAutoImportSearchResults([]);
      setAutoImportSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setAutoImportSearchLoading(true);
      try {
        const apiSource = autoImportSource === "kiryuu" ? "komikid" : autoImportSource;
        const res = await fetch(`https://api.ryukomik.com/${apiSource}/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        const json = await res.json();
        const items = Array.isArray(json) ? json : json?.data;
        setAutoImportSearchResults(normalizeSourceSearchItems(items, autoImportSource));
      } catch {
        if (!controller.signal.aborted) setAutoImportSearchResults([]);
      } finally {
        if (!controller.signal.aborted) setAutoImportSearchLoading(false);
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [autoImportSlug, autoImportSource, autoImportSearchFocused, autoImportManga]);

  const pickAutoImportManga = async (item: SourceSearchItem) => {
    setAutoImportSearchResults([]);
    setAutoImportSearchFocused(false);
    setAutoImportManga({ slug: item.slug, title: item.title });
    setAutoImportDiff(null);
    setAutoImportSummary(null);
    setAutoImportComparing(true);
    try {
      const apiSource = autoImportSource === "kiryuu" ? "komikid" : autoImportSource;
      const res = await fetch(`https://api.ryukomik.com/${apiSource}/detail/${encodeURIComponent(item.slug)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const detail = json?.data ?? (json?.success ? json : null);
      const chapters = Array.isArray(detail?.chapters) ? detail.chapters : [];

      const existingNumbers = new Set(chapterList.map((c) => c.chapter_number));
      const seen = new Set<number>();
      const missing: AutoImportCandidate[] = [];
      let unparsedCount = 0;

      for (const raw of chapters as Record<string, unknown>[]) {
        const slug = String(raw.slug || "");
        if (!slug) continue;
        const number = extractChapterNumber(raw.chapter_number ?? raw.chapter ?? raw.title ?? slug);
        if (number === null) {
          unparsedCount += 1;
          continue;
        }
        if (seen.has(number)) continue; // source kadang punya entry duplikat
        seen.add(number);
        if (existingNumbers.has(number)) continue;
        const label = raw.chapter_number
          ? `Chapter ${raw.chapter_number}`
          : String(raw.chapter || raw.title || slug);
        missing.push({ number, slug, label });
      }

      missing.sort((a, b) => a.number - b.number);
      setAutoImportDiff({ missing, existingCount: chapterList.length, unparsedCount });
      if (chapters.length === 0) alert("Manga ini belum punya chapter di source.");
    } catch (err: any) {
      alert(`Gagal ambil daftar chapter: ${err.message || "Terjadi kesalahan"}`);
      setAutoImportManga(null);
    } finally {
      setAutoImportComparing(false);
    }
  };

  const closeAutoImport = () => {
    if (autoImportRunning) return;
    setAutoImportOpen(false);
    setAutoImportManga(null);
    setAutoImportDiff(null);
    setAutoImportSlug("");
    setAutoImportSummary(null);
    setAutoImportProgress(null);
  };

  const resetAutoImportTarget = () => {
    setAutoImportManga(null);
    setAutoImportDiff(null);
    setAutoImportSummary(null);
    setAutoImportSlug("");
  };

  const stopAutoImport = () => {
    autoImportAbortRef.current = true;
  };

  const runAutoImport = async () => {
    if (!activeManga || !autoImportDiff?.missing.length) return;
    const items = autoImportDiff.missing;
    const apiSource = autoImportSource === "kiryuu" ? "komikid" : autoImportSource;

    autoImportAbortRef.current = false;
    setAutoImportRunning(true);
    setAutoImportSummary(null);
    setAutoImportProgress({ done: 0, total: items.length, success: 0, failed: 0, currentLabel: items[0]?.label || "" });

    const token = await getAdminToken();
    let success = 0;
    let failed = 0;

    for (let i = 0; i < items.length; i++) {
      if (autoImportAbortRef.current) break;
      const item = items[i];
      setAutoImportProgress({ done: i, total: items.length, success, failed, currentLabel: item.label });

      try {
        const chapRes = await fetch(`https://api.ryukomik.com/${apiSource}/chapter/${item.slug}`);
        if (!chapRes.ok) throw new Error(`HTTP ${chapRes.status}`);
        const chapJson = await chapRes.json();
        if (!chapJson?.success) throw new Error("Chapter tidak ditemukan di source");
        const images: string[] = Array.isArray(chapJson.images)
          ? chapJson.images.filter((u: unknown): u is string => typeof u === "string" && /^https?:\/\//.test(u))
          : [];
        if (images.length === 0) throw new Error("Tidak ada gambar ditemukan");

        const saveRes = await fetch("/api/admin/project/chapter", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            manga_slug: activeManga.slug,
            chapter_number: item.number,
            image_urls: images,
            is_published: false,
          }),
        });
        if (!saveRes.ok) {
          const errJson = await saveRes.json().catch(() => ({}));
          throw new Error(errJson?.error || `HTTP ${saveRes.status}`);
        }
        success += 1;
      } catch (err) {
        failed += 1;
        console.error(`[auto-import] Gagal chapter ${item.number} (${item.slug})`, err);
      }

      setAutoImportProgress({ done: i + 1, total: items.length, success, failed, currentLabel: item.label });

      if (i < items.length - 1 && !autoImportAbortRef.current) {
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    }

    setAutoImportSummary({ success, failed });
    setAutoImportRunning(false);
    await fetchChapters(activeManga.slug);
  };

  const bulkPublishChapters = async () => {
    if (selectedChapters.size === 0) return;
    if (!confirm(`Publish ${selectedChapters.size} chapter terpilih?`)) return;
    setLoading(true);
    try {
      const token = await getAdminToken();
      const targets = chapterList.filter((c) => selectedChapters.has(c.id));
      await runInBatches(targets, async (chap) => {
          const response = await fetch("/api/admin/project/chapter", {
            method: "PATCH",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ id: chap.id, is_published: true }),
          });
          if (!response.ok) throw new Error("Gagal publish chapter");
      });
      setSelectedChapters(new Set());
      setBulkMode(false);
      await fetchChapters(activeManga!.slug);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal publish chapter");
      await fetchChapters(activeManga!.slug);
    } finally {
      setLoading(false);
    }
  };

  // Pilih / lepas semua chapter di halaman yang sedang tampil (tanpa klik satu-satu).
  const toggleSelectAllChaptersOnPage = () => {
    const allSelected = chapterList.length > 0 && chapterList.every((c) => selectedChapters.has(c.id));
    setSelectedChapters(allSelected ? new Set() : new Set(chapterList.map((c) => c.id)));
  };

  // Publish SEMUA chapter draft milik project aktif (lintas halaman daftar). Tetap
  // memakai PATCH per chapter supaya banner, event Discord, dan revalidasi cache
  // berjalan sama seperti publish manual.
  const publishAllDraftChapters = async () => {
    if (!activeManga || publishingDrafts || draftChapterCount === 0) return;
    if (!confirm(`Publikasikan SEMUA ${draftChapterCount} chapter draft di "${activeManga.title}"?`)) return;
    setPublishingDrafts(true);
    setPublishDraftProgress({ done: 0, total: draftChapterCount });
    let doneCount = 0;
    let totalTargets = draftChapterCount;
    try {
      const token = await getAdminToken();
      const headers = { Authorization: `Bearer ${token}` };

      // Kumpulkan semua chapter draft (daftar di UI hanya 30/halaman).
      const drafts: Chapter[] = [];
      const limit = 100;
      let page = 1;
      let totalDrafts = draftChapterCount;
      while (drafts.length < totalDrafts && page <= 50) {
        const res = await fetch(
          `/api/admin/project/chapter?manga_slug=${encodeURIComponent(activeManga.slug)}&page=${page}&limit=${limit}&status=draft`,
          { headers },
        );
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || "Gagal memuat chapter draft");
        const rows: Chapter[] = Array.isArray(json.data) ? json.data : [];
        if (!rows.length) break;
        drafts.push(...rows);
        totalDrafts = Number(json.total) || totalDrafts;
        page += 1;
      }

      const targets = drafts.filter((c) => !c.is_published);
      totalTargets = targets.length;
      setPublishDraftProgress({ done: 0, total: totalTargets });
      if (!targets.length) {
        alert("Tidak ada chapter draft yang bisa dipublikasikan.");
        return;
      }

      await runInBatches(targets, async (chap) => {
        const response = await fetch("/api/admin/project/chapter", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...headers },
          body: JSON.stringify({ id: chap.id, is_published: true }),
        });
        if (!response.ok) {
          const errJson = await response.json().catch(() => null);
          throw new Error(errJson?.error || `Gagal publish chapter ${chap.chapter_number}`);
        }
        doneCount += 1;
        setPublishDraftProgress({ done: doneCount, total: targets.length });
      });

      alert(`${doneCount} chapter draft berhasil dipublikasikan.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal publish chapter draft";
      alert(`Publish massal selesai sebagian (${doneCount}/${totalTargets} berhasil). ${msg}`);
    } finally {
      setPublishingDrafts(false);
      setPublishDraftProgress(null);
      await fetchChapters(activeManga.slug);
    }
  };

  const pickChapterManga = async (item: SourceSearchItem) => {
    setChapterSearchResults([]);
    setChapterSearchFocused(false);
    setChapterPickerManga({ slug: item.slug, title: item.title });
    setChapterPickerList([]);
    setChapterPickerLoading(true);
    try {
      const apiSource = importChapterSource === "kiryuu" ? "komikid" : importChapterSource;
      const res = await fetch(`https://api.ryukomik.com/${apiSource}/detail/${encodeURIComponent(item.slug)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const detail = json?.data ?? (json?.success ? json : null);
      const chapters = Array.isArray(detail?.chapters) ? detail.chapters : [];
      const list: SourceChapterItem[] = chapters
        .map((c: Record<string, unknown>) => ({
          slug: String(c.slug || ""),
          label: c.chapter_number
            ? `Chapter ${c.chapter_number}`
            : String(c.chapter || c.title || c.slug || ""),
        }))
        .filter((c: SourceChapterItem) => c.slug);
      setChapterPickerList(list);
      if (list.length === 0) alert("Manga ini belum punya chapter di source.");
    } catch (err: any) {
      alert(`Gagal ambil daftar chapter: ${err.message || "Terjadi kesalahan"}`);
      setChapterPickerManga(null);
    } finally {
      setChapterPickerLoading(false);
    }
  };

  // â”€â”€â”€ MANGA ACTIONS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const fetchManga = useCallback(async () => {
    setLoading(true);
    setDataError("");
    try {
      const token = await getAdminToken();
      const headers = { Authorization: `Bearer ${token}` };
      const params = new URLSearchParams({ page: String(mangaPage), limit: String(mangaPageSize), status: mangaStatus, sort: mangaSort, owner: mangaOwner });
      if (debouncedMangaSearch) params.set("search", debouncedMangaSearch);
      const [res, statsRes] = await Promise.all([
        fetch(`/api/admin/project/manga?${params}`, { headers }),
        fetch("/api/admin/project/view-stats", { headers }),
      ]);
      const [json, statsJson] = await Promise.all([res.json(), statsRes.json()]);
      if (!res.ok) throw new Error(json?.error || "Gagal memuat project");
      setMangaList(json.data || []);
      setMangaTotal(Number(json.total) || 0);
      if (json.owners) {
        setOwnerCounts({
          ryukomik: Number(json.owners.ryukomik) || 0,
          scanlator: Number(json.owners.scanlator) || 0,
        });
      }
      if (statsRes.ok) {
        setViewStats({
          readersToday: Number(statsJson.readersToday) || 0,
          readers7d: Number(statsJson.readers7d) || 0,
          bySlug: statsJson.bySlug || {},
          byChapter: statsJson.byChapter || {},
          content: statsJson.content,
        });
      }
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "Gagal memuat project");
    } finally {
      setLoading(false);
    }
  }, [getAdminToken, mangaPage, mangaStatus, mangaSort, mangaOwner, debouncedMangaSearch]);

  useEffect(() => {
    if (view === "mangaList") fetchManga();
  }, [view, fetchManga]);

  useEffect(() => {
    if (view !== "mangaList" && view !== "chapterList") return;
    let cancelled = false;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const token = await getAdminToken();
        const response = await fetch("/api/admin/project/view-stats", {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
        const payload = await response.json();
        if (!cancelled && response.ok) {
          setViewStats({
            readersToday: Number(payload.readersToday) || 0,
            readers7d: Number(payload.readers7d) || 0,
            bySlug: payload.bySlug || {},
            byChapter: payload.byChapter || {},
            content: payload.content,
          });
        }
      } catch {
        // Statistik tidak boleh mengganggu pengelolaan konten.
      }
    };
    const timer = window.setInterval(() => void refresh(), 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [view, getAdminToken]);

  useEffect(() => {
    if (!activityOpen) return;
    let cancelled = false;
    setActivityLoading(true);
    void (async () => {
      try {
        const token = await getAdminToken();
        const response = await fetch("/api/admin/project/activity", { headers: { Authorization: `Bearer ${token}` } });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Gagal memuat aktivitas");
        if (!cancelled) setActivities(payload.data || []);
      } catch (error) { if (!cancelled) setDataError(error instanceof Error ? error.message : "Gagal memuat aktivitas"); }
      finally { if (!cancelled) setActivityLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [activityOpen, getAdminToken]);

  const saveManga = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const token = await getAdminToken();
      const method = mangaForm.id ? "PATCH" : "POST";
      // Kirim hanya field yang diedit. Kalau objek form dikirim utuh, nilai
      // is_published / review_status hasil list yang basi bisa menimpa status
      // asli project (project balik ke draft atau masuk antrean review lagi).
      const payload = mangaForm.id
        ? {
            id: mangaForm.id,
            slug: mangaForm.slug,
            title: mangaForm.title,
            cover_url: mangaForm.cover_url,
            description: mangaForm.description,
            author: mangaForm.author,
            status: mangaForm.status,
            type: mangaForm.type,
            genres: mangaForm.genres,
            is_spotlight: mangaForm.is_spotlight,
            is_adult: mangaForm.is_adult,
          }
        : mangaForm;
      const res = await fetch("/api/admin/project/manga", {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Gagal menyimpan manga");
      if (!mangaForm.id) localStorage.removeItem("ryukomik:project:manga-draft");
      setView("mangaList");
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const deleteManga = async (id: string) => {
    const manga = mangaList.find((m) => m.id === id);
    const title = manga?.title || "ini";
    if (
      !confirm(
        `âš ï¸ HAPUS PERMANEN?\n\n"${title}"\n\nYang akan dihapus:\nâ€¢ Data manga dari database\nâ€¢ Semua chapter terkait\nâ€¢ Cover image dari R2 storage\nâ€¢ Semua gambar chapter dari R2\n\nTindakan ini TIDAK BISA dibatalkan!`
      )
    )
      return;
    try {
      const token = await getAdminToken();
      await fetch(`/api/admin/project/manga?id=${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchManga();
    } catch (err) {
      alert("Gagal menghapus manga");
    }
  };

  const togglePublishManga = async (manga: Manga) => {
    const nextPublished = !manga.is_published;
    const action = nextPublished ? "mempublikasikan" : "menjadikan draft";
    if (!confirm(`Yakin ingin ${action} "${manga.title}"?`)) return;

    setLoading(true);
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/project/manga", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: manga.id, is_published: nextPublished }),
      });
      if (!res.ok) throw new Error("Gagal mengubah publikasi manga");
      await fetchManga();
    } catch (err: any) {
      alert(err.message || "Gagal mengubah publikasi manga");
    } finally {
      setLoading(false);
    }
  };

  const toggleSpotlight = async (manga: Manga) => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/project/manga", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: manga.id, is_spotlight: !manga.is_spotlight }),
      });
      if (!res.ok) throw new Error("Gagal mengubah spotlight");
      await fetchManga();
    } catch (err: any) {
      alert(err.message || "Gagal mengubah spotlight");
    } finally {
      setLoading(false);
    }
  };

  const performDeleteManga = async (id: string) => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      const res = await fetch(`/api/admin/project/manga?id=${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Gagal menghapus manga");
      await fetchManga();
    } catch (err: any) {
      alert(err.message || "Gagal menghapus manga");
    } finally {
      setLoading(false);
    }
  };

  const restoreManga = async (manga: Manga) => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      const response = await fetch("/api/admin/project/manga", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ id: manga.id, restore: true }) });
      if (!response.ok) throw new Error("Gagal memulihkan project");
      await fetchManga();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Gagal memulihkan project");
    } finally { setLoading(false); }
  };

  const performPublicationChange = async (manga: Manga) => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/project/manga", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: manga.id, is_published: !manga.is_published }),
      });
      if (!res.ok) throw new Error("Gagal mengubah publikasi manga");
      await fetchManga();
    } catch (err: any) {
      alert(err.message || "Gagal mengubah publikasi manga");
    } finally {
      setLoading(false);
    }
  };

  const confirmMangaAction = async () => {
    if (!mangaConfirmation) return;
    const { action, manga } = mangaConfirmation;
    setMangaConfirmation(null);
    if (action === "delete") {
      await performDeleteManga(manga.id);
      return;
    }
    await performPublicationChange(manga);
  };

  const bulkDeleteManga = async () => {
    if (selectedManga.size === 0) return;
    if (
      !confirm(
        `âš ï¸ HAPUS ${selectedManga.size} MANGA?\n\nSemua manga terpilih, chapter, dan R2 files akan dihapus permanen!`
      )
    )
      return;
    setLoading(true);
    try {
      const token = await getAdminToken();
      await runInBatches(Array.from(selectedManga), async (id) => {
          const response = await fetch(`/api/admin/project/manga?id=${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!response.ok) throw new Error("Gagal menghapus project");
      });
      setSelectedManga(new Set());
      setBulkMode(false);
      fetchManga();
    } catch (err) {
      alert("Gagal menghapus manga");
    } finally {
      setLoading(false);
    }
  };

  /**
   * Upload cadangan lewat server kalau browser tidak bisa PUT langsung ke R2
   * (mis. bucket baru belum punya CORS policy). Server menulis ke bucket aktif.
   */
  const serverFallbackUpload = async (
    token: string,
    file: File,
    slug: string,
    type: "cover" | "chapter",
    account: StorageAccountId,
    chapterNumber?: string,
  ): Promise<string> => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("manga_slug", slug);
    fd.append("type", type);
    fd.append("storage_account", account);
    if (chapterNumber) fd.append("chapter_number", chapterNumber);
    const res = await fetch("/api/admin/project/upload-image", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: fd,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
    return String(json.url);
  };

  const uploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    const file = e.target.files[0];
    if (!file.type.startsWith("image/")) {
      alert("File harus berupa gambar!");
      return;
    }

    setUploading(true);
    try {
      const token = await getAdminToken();

      // 1. Minta presigned URL dari server (hanya kirim metadata, bukan file)
      const presignRes = await fetch("/api/admin/project/presign-upload", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          mangaSlug: mangaForm.slug || "new-manga",
          type: "cover",
          storageAccount,
        }),
      });
      const presignData = await presignRes.json();
      if (!presignRes.ok) {
        alert(`Gagal upload cover: ${presignData?.error || `HTTP ${presignRes.status}`}`);
        return;
      }

      // 2. Upload file langsung ke R2 dari browser (bypass Next.js — tidak ada 413).
      // Kalau bucket belum punya CORS, PUT diblokir browser → fallback ke server.
      let publicUrl = presignData.publicUrl as string;
      let directOk = false;
      try {
        const uploadRes = await fetch(presignData.presignedUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        });
        directOk = uploadRes.ok;
      } catch {
        directOk = false;
      }
      if (!directOk) {
        publicUrl = await serverFallbackUpload(token, file, mangaForm.slug || "new-manga", "cover", storageAccount);
      }

      // 3. Set URL publik ke form
      // Penting: object key cover selalu sama (`covers/<slug>/cover.<ext>`) dan
      // storage mengirim `Cache-Control: immutable, max-age=31536000`. Tanpa
      // versi di URL, browser/CDN terus menyajikan cover lama walau file sudah
      // ditimpa — gejalanya "sudah ganti tapi tidak berubah". Tambahkan ?v=
      // supaya URL-nya baru dan file baru benar-benar diambil.
      const versionedUrl = publicUrl
        ? `${publicUrl}${publicUrl.includes("?") ? "&" : "?"}v=${Date.now()}`
        : publicUrl;
      setMangaForm({ ...mangaForm, cover_url: versionedUrl });
    } catch (err: any) {
      alert(`Gagal upload cover: ${err.message || "Network error"}`);
    } finally {
      setUploading(false);
    }
  };

  const importCoverFromSource = async (directSlug?: string) => {
    const parsed = directSlug
      ? { source: importCoverSource, slug: directSlug }
      : parseSourceInput(importCoverSlug, importCoverSource, "detail");
    if (!parsed || !parsed.slug) {
      alert("Cari judul atau isi slug/link source dulu");
      return;
    }

    setImportingCover(true);
    try {
      const apiSource = parsed.source === "kiryuu" ? "komikid" : parsed.source;
      const res = await fetch(`https://api.ryukomik.com/${apiSource}/detail/${encodeURIComponent(parsed.slug)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const detail = json?.data ?? (json?.success ? json : null);
      const cover = detail?.thumbnail || detail?.image;
      if (!cover || typeof cover !== "string") throw new Error("Source tidak mengembalikan gambar cover");
      setMangaForm((prev) => ({ ...prev, cover_url: cover }));
    } catch (err: any) {
      alert(`Gagal import cover: ${err.message || "Terjadi kesalahan"}`);
    } finally {
      setImportingCover(false);
    }
  };

  const pickCoverResult = (item: SourceSearchItem) => {
    setCoverSearchResults([]);
    setCoverSearchFocused(false);
    setImportCoverSlug(item.slug);
    if (item.image) {
      setMangaForm((prev) => ({ ...prev, cover_url: item.image! }));
    } else {
      importCoverFromSource(item.slug);
    }
  };

  // â”€â”€â”€ CHAPTER ACTIONS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const fetchChapters = useCallback(
    async (slug: string) => {
      setLoading(true);
      setDataError("");
      try {
        const token = await getAdminToken();
        const params = new URLSearchParams({ manga_slug: slug, page: String(chapterPage), limit: String(chapterPageSize), status: chapterStatus });
        if (debouncedChapterSearch) params.set("search", debouncedChapterSearch);
        const res = await fetch(`/api/admin/project/chapter?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || "Gagal memuat chapter");
        setChapterList(json.data || []);
        setSelectedChapters(new Set());
        setChapterTotal(Number(json.total) || 0);
        // Hitung total chapter draft (semua halaman) untuk tombol Publish Draft.
        fetch(`/api/admin/project/chapter?manga_slug=${encodeURIComponent(slug)}&page=1&limit=1&status=draft`, {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => { if (j) setDraftChapterCount(Number(j.total) || 0); })
          .catch(() => {});
      } catch (error) {
        setDataError(error instanceof Error ? error.message : "Gagal memuat chapter");
      } finally {
        setLoading(false);
      }
    },
    [getAdminToken, chapterPage, chapterStatus, debouncedChapterSearch]
  );

  useEffect(() => {
    if (view === "chapterList" && activeManga) fetchChapters(activeManga.slug);
  }, [view, activeManga, fetchChapters]);

  const openChapters = (manga: Manga) => {
    setActiveManga(manga);
    setChapterPage(1);
    setView("chapterList", manga.slug);
    setChapterSearch("");
    setBulkMode(false);
    setSelectedChapters(new Set());
  };

  const saveChapter = async (e: FormEvent) => {
    e.preventDefault();
    const normalizedChapterNumber = Number(String(chapterForm.chapter_number ?? "").replace(",", "."));
    if (!Number.isFinite(normalizedChapterNumber) || normalizedChapterNumber < 0) {
      alert("Nomor chapter tidak valid. Gunakan format seperti 0.5, 2.5, atau 12.");
      return;
    }
    setLoading(true);
    try {
      const token = await getAdminToken();
      const method = chapterForm.id ? "PATCH" : "POST";
      const payload = {
        ...chapterForm,
        chapter_number: normalizedChapterNumber,
        manga_slug: activeManga?.slug,
      };

      const res = await fetch("/api/admin/project/chapter", {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Gagal menyimpan chapter");

      if (!chapterForm.id && activeManga?.slug) localStorage.removeItem(`ryukomik:project:chapter-draft:${activeManga.slug}`);

      setView("chapterList");
      fetchChapters(activeManga!.slug);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const togglePublishChapter = async (chapter: Chapter) => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      const res = await fetch("/api/admin/project/chapter", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id: chapter.id, is_published: !chapter.is_published }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status chapter");
      await fetchChapters(activeManga!.slug);
    } catch (err: any) {
      alert(err.message || "Gagal mengubah status chapter");
    } finally {
      setLoading(false);
    }
  };

  const copyDraftPreviewLink = async (chapter: Chapter) => {
    try {
      const token = await getAdminToken();
      const response = await fetch("/api/admin/project/preview-link", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ chapterId: chapter.id }),
      });
      const json = await response.json() as { url?: string; error?: string };
      if (!response.ok || !json.url) throw new Error(json.error || "Gagal membuat link preview");

      try {
        await navigator.clipboard.writeText(json.url);
        alert("Link preview draft disalin. Link berlaku selama 7 hari.");
      } catch {
        window.prompt("Salin link preview draft berikut:", json.url);
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Gagal membuat link preview");
    }
  };

  const deleteChapter = async (id: string) => {
    const chap = chapterList.find((c) => c.id === id);
    const label = chap ? `Chapter ${chap.chapter_number}` : "ini";
    if (
      !confirm(
        `âš ï¸ HAPUS PERMANEN?\n\n"${label}"\n\nYang akan dihapus:\nâ€¢ Data chapter dari database\nâ€¢ Semua gambar chapter dari R2 storage\n\nTindakan ini TIDAK BISA dibatalkan!`
      )
    )
      return;
    try {
      const token = await getAdminToken();
      await fetch(`/api/admin/project/chapter?id=${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchChapters(activeManga!.slug);
    } catch (err) {
      alert("Gagal menghapus chapter");
    }
  };

  const bulkDeleteChapters = async () => {
    if (selectedChapters.size === 0) return;
    if (
      !confirm(
        `âš ï¸ HAPUS ${selectedChapters.size} CHAPTER?\n\nSemua chapter terpilih dan gambar R2 akan dihapus permanen!`
      )
    )
      return;
    setLoading(true);
    try {
      const token = await getAdminToken();
      await runInBatches(Array.from(selectedChapters), async (id) => {
          const response = await fetch(`/api/admin/project/chapter?id=${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!response.ok) throw new Error("Gagal menghapus chapter");
      });
      setSelectedChapters(new Set());
      setBulkMode(false);
      fetchChapters(activeManga!.slug);
    } catch (err) {
      alert("Gagal menghapus chapter");
    } finally {
      setLoading(false);
    }
  };

  const toggleMangaSelect = (id: string) => {
    setSelectedManga((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleChapterSelect = (id: string) => {
    setSelectedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const uploadChapterImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length || !activeManga || chapterForm.chapter_number == null) {
      alert("Isi nomor chapter dulu sebelum upload gambar!");
      return;
    }

    const files = Array.from(e.target.files).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
    );
    const invalid = files.filter((f) => !f.type.startsWith("image/"));
    if (invalid.length > 0) {
      alert(`File berikut bukan gambar:\n${invalid.map((f) => f.name).join("\n")}`);
      return;
    }

    const token = await getAdminToken();
    const urls: string[] = [];
    const failedFiles: string[] = [];
    let lastError = "";

    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);
    setUploadStats(null);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        try {
          // 1. Minta presigned URL dari server (hanya metadata, bukan file body)
          const presignRes = await fetch("/api/admin/project/presign-upload", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({
              filename: file.name,
              contentType: file.type,
              mangaSlug: activeManga.slug,
              chapterNumber: String(chapterForm.chapter_number),
              type: "chapter",
              storageAccount,
            }),
          });

          const presignData = await presignRes.json();
          if (!presignRes.ok) {
            failedFiles.push(file.name);
            lastError = presignData?.error || `HTTP ${presignRes.status}`;
            console.error(`[upload] Gagal presign: ${file.name} â€” ${lastError}`);
            setUploadProgress(Math.round(((i + 1) / files.length) * 100));
            continue;
          }

                    // 2. Upload langsung ke R2 dari browser; kalau bucket belum punya
          // CORS, browser memblokir PUT → fallback menulis lewat server.
          let chapterUrl = presignData.publicUrl as string;
          let directOk = false;
          try {
            const uploadRes = await fetch(presignData.presignedUrl, {
              method: "PUT",
              headers: { "Content-Type": file.type },
              body: file,
            });
            directOk = uploadRes.ok;
          } catch {
            directOk = false;
          }

          if (!directOk) {
            try {
              chapterUrl = await serverFallbackUpload(
                token,
                file,
                activeManga.slug,
                "chapter",
                storageAccount,
                String(chapterForm.chapter_number),
              );
              console.warn(`[upload] ${file.name}: PUT langsung gagal, tersimpan lewat server`);
            } catch (fallbackErr: any) {
              failedFiles.push(file.name);
              lastError = fallbackErr?.message || "Upload fallback gagal";
              console.error(`[upload] fallback gagal: ${file.name}`, fallbackErr);
              setUploadProgress(Math.round(((i + 1) / files.length) * 100));
              continue;
            }
          }
          urls.push(chapterUrl);
        } catch (fetchErr: any) {
          failedFiles.push(file.name);
          lastError = fetchErr.message || "Network error";
          console.error(`[upload] Network error: ${file.name}`, fetchErr);
        }

        setUploadProgress(Math.round(((i + 1) / files.length) * 100));
      }

      // Tambahkan URL yang berhasil ke form
      if (urls.length > 0) {
        setChapterForm((prev) => ({
          ...prev,
          image_urls: [...(prev.image_urls || []), ...urls],
        }));
      }

      // Tampilkan ringkasan hasil upload
      setUploadStats({ success: urls.length, failed: failedFiles.length });
      if (failedFiles.length > 0) {
        setUploadError(
          `${failedFiles.length} gambar gagal diupload.\nError: ${lastError}\nFile: ${failedFiles.slice(0, 3).join(", ")}${failedFiles.length > 3 ? ` (+${failedFiles.length - 3} lainnya)` : ""}`
        );
      }
    } catch (err: any) {
      setUploadError(err.message || "Terjadi kesalahan saat upload");
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const importChapterImagesFromSource = async (directSlug?: string) => {
    if (chapterForm.chapter_number == null) {
      alert("Isi nomor chapter dulu sebelum import gambar!");
      return;
    }
    const parsed = directSlug
      ? { source: importChapterSource, slug: directSlug }
      : parseSourceInput(importChapterSlug, importChapterSource, "chapter");
    if (!parsed || !parsed.slug) {
      alert("Cari chapter atau isi slug/link source dulu");
      return;
    }

    setImportingChapterImages(true);
    try {
      const apiSource = parsed.source === "kiryuu" ? "komikid" : parsed.source;
      const res = await fetch(`https://api.ryukomik.com/${apiSource}/chapter/${parsed.slug}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json?.success) throw new Error("Chapter tidak ditemukan di source");
      const images: string[] = Array.isArray(json.images)
        ? json.images.filter((u: unknown): u is string => typeof u === "string" && /^https?:\/\//.test(u))
        : [];
      if (images.length === 0) throw new Error("Tidak ada gambar ditemukan di chapter ini");
      setChapterForm((prev) => ({ ...prev, image_urls: [...(prev.image_urls || []), ...images] }));
      setImportChapterSlug("");
      setChapterPickerManga(null);
      setChapterPickerList([]);
    } catch (err: any) {
      alert(`Gagal import gambar: ${err.message || "Terjadi kesalahan"}`);
    } finally {
      setImportingChapterImages(false);
    }
  };

  const pickChapterSlug = (slug: string) => {
    setImportChapterSlug(slug);
    importChapterImagesFromSource(slug);
  };

  // â”€â”€â”€ MANGA FORM VIEW â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (view === "mangaForm") {
    return (
      <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl border border-white/[.07] bg-[#111116] shadow-2xl shadow-black/20">
        <div className="mb-0 flex items-center gap-3 border-b border-white/[.06] bg-gradient-to-r from-[#7c5cfc]/14 via-[#17151f] to-[#111116] px-4 py-5 sm:px-6 lg:px-8">
          <button
            onClick={() => setView("mangaList")}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[.08] bg-white/[.05] text-white/60 transition hover:bg-white/[.1] hover:text-white"
          >
            <FiChevronLeftIcon />
          </button>
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[.16em] text-[#b5a8ff]">Project editor</p>
            <h2 className="text-xl font-black tracking-tight sm:text-2xl">
              {mangaForm.id ? "Edit Project Manga" : "Tambah Project Baru"}
            </h2>
            <p className="mt-1 text-xs text-white/45">
              {mangaForm.id ? "Perbarui informasi manga" : "Upload karya mandiri kamu ke Ryukomik"}
            </p>
          </div>
        </div>

        <form onSubmit={saveManga} className="grid grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:p-8">
          {/* Cover */}
          <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="aspect-[3/4] w-full rounded-2xl border-2 border-dashed border-white/10 bg-white/5 overflow-hidden flex flex-col items-center justify-center relative group">
              {mangaForm.cover_url ? (
                <>
                  <img src={mangaForm.cover_url} alt="Cover" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/45 md:bg-black/60 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 backdrop-blur-[2px] md:backdrop-blur-sm">
                    <button
                      type="button"
                      onClick={() => coverInputRef.current?.click()}
                      className="px-4 py-2 bg-white/20 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-white/30 text-white"
                    >
                      <FiUploadCloudIcon /> Ganti Cover
                    </button>
                    <button
                      type="button"
                      onClick={() => setMangaForm({ ...mangaForm, cover_url: "" })}
                      className="px-4 py-2 bg-rose-500/20 text-rose-400 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-rose-500/30"
                    >
                      <FiTrash2Icon /> Hapus
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="flex flex-col items-center justify-center text-white/30 hover:text-white/60 transition-colors p-6"
                >
                  {uploading ? (
                    <div className="w-8 h-8 border-2 border-[#7c5cfc] border-t-transparent rounded-full animate-spin mb-2" />
                  ) : (
                    <FiImageIcon size={32} className="mb-2 opacity-50" />
                  )}
                  <span className="text-sm font-medium">{uploading ? "Mengunggah..." : "Upload Cover"}</span>
                  <span className="text-[10px] mt-1 text-center">JPEG/PNG max 2MB, rasio 3:4</span>
                </button>
              )}
              <input type="file" ref={coverInputRef} className="hidden" accept="image/*" onChange={uploadCover} />
              <div className="mt-2 flex items-center gap-1 rounded-lg border border-white/10 bg-white/[.03] p-1 text-[10px]">
                {STORAGE_ACCOUNT_OPTIONS.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => changeStorageAccount(acc.id)}
                    className={`flex-1 rounded-md px-2 py-1 font-bold transition ${
                      storageAccount === acc.id ? "bg-[#7c5cfc] text-white" : "text-white/40 hover:text-white/70"
                    }`}
                    title={acc.host}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-white/40 uppercase tracking-wider mb-1 block">
                Atau URL Gambar
              </label>
              <input
                value={mangaForm.cover_url || ""}
                onChange={(e) => setMangaForm({ ...mangaForm, cover_url: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#7c5cfc]/50 transition-colors"
                placeholder="https://..."
              />
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[.03] p-3 space-y-2">
              <label className="text-[11px] font-semibold text-white/40 uppercase tracking-wider block">
                Import Cover dari Source
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <CustomSelect
                  size="sm"
                  value={importCoverSource}
                  onChange={setImportCoverSource}
                  ariaLabel="Sumber import cover"
                  className="sm:w-32"
                  options={MANGA_SOURCES.map((s) => ({ value: s.id, label: s.label || s.id, badge: s.id }))}
                />
                <div className="relative flex-1 min-w-0">
                  <input
                    value={importCoverSlug}
                    onChange={(e) => setImportCoverSlug(e.target.value)}
                    onFocus={() => setCoverSearchFocused(true)}
                    onBlur={() => setTimeout(() => setCoverSearchFocused(false), 150)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-2.5 text-xs outline-none focus:border-[#7c5cfc]/50"
                    placeholder="Cari judul, atau tempel slug/link..."
                  />
                  {coverSearchFocused && (coverSearchLoading || coverSearchResults.length > 0) && (
                    <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-white/10 bg-[#17171f] shadow-xl shadow-black/40">
                      {coverSearchLoading && (
                        <div className="px-3 py-3 text-xs text-white/40 flex items-center gap-2">
                          <div className="w-3 h-3 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
                          Mencari...
                        </div>
                      )}
                      {!coverSearchLoading && coverSearchResults.map((item) => (
                        <button
                          key={item.slug}
                          type="button"
                          onClick={() => pickCoverResult(item)}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-white/[.06] transition-colors min-h-[44px]"
                        >
                          {item.image ? (
                            <img src={item.image} alt="" className="h-9 w-7 flex-shrink-0 rounded object-cover bg-white/10" />
                          ) : (
                            <div className="h-9 w-7 flex-shrink-0 rounded bg-white/10" />
                          )}
                          <span className="text-xs text-white/80 truncate">{item.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => importCoverFromSource()}
                disabled={importingCover || !importCoverSlug.trim()}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-white/[.06] px-3 py-2.5 text-xs font-bold text-white/80 transition hover:bg-white/[.1] disabled:opacity-50"
              >
                {importingCover ? (
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <FiDownloadCloudIcon size={14} />
                )}
                {importingCover ? "Mengambil..." : "Ambil Cover"}
              </button>
            </div>
          </div>

          {/* Details */}
          <div className="space-y-5 rounded-2xl border border-white/[.07] bg-white/[.025] p-4 sm:p-5 lg:p-6">
            {!mangaForm.id && (
              <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/[.055] p-4">
                <div className="mb-3 flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                    <FiDownloadCloudIcon size={17} />
                  </div>
                  <div>
                    <p className="text-sm font-black text-cyan-100">Isi otomatis dari Source</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/45">
                      Cari judul, periksa metadata, lalu isi form. Project tetap draft sampai disimpan manual.
                    </p>
                  </div>
                </div>

                <div className="mb-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {PROJECT_METADATA_SOURCES.map((source) => (
                    <button
                      key={source}
                      type="button"
                      onClick={() => {
                        setMetadataSource(source);
                        setThunderQuery("");
                        setThunderResults([]);
                        setThunderMetadata(null);
                        setThunderError("");
                      }}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-black capitalize transition ${
                        metadataSource === source
                          ? "border-cyan-300/35 bg-cyan-400/15 text-cyan-200"
                          : "border-white/[.08] bg-white/[.035] text-white/45 hover:bg-white/[.07] hover:text-white/75"
                      }`}
                    >
                      {source}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#111116] px-3 focus-within:border-cyan-300/40">
                    <FiSearchIcon className="shrink-0 text-white/35" />
                    <input
                      value={thunderQuery}
                      onChange={(event) => {
                        setThunderQuery(event.target.value);
                        setThunderMetadata(null);
                        setThunderError("");
                      }}
                      className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none placeholder:text-white/25"
                      placeholder={`Cari judul di ${metadataSource}...`}
                    />
                    {(thunderSearchLoading || thunderDetailLoading) && (
                      <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-cyan-200/20 border-t-cyan-200" />
                    )}
                  </div>

                  {thunderResults.length > 0 && (
                    <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-72 overflow-y-auto rounded-xl border border-white/10 bg-[#17171f] p-1 shadow-2xl shadow-black/50">
                      {thunderResults.map((item) => (
                        <button
                          key={item.slug}
                          type="button"
                          onClick={() => void pickThunderMetadata(item)}
                          className="flex min-h-[52px] w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition hover:bg-white/[.07]"
                        >
                          {item.image ? (
                            <img src={item.image} alt="" className="h-11 w-8 shrink-0 rounded object-cover bg-white/10" />
                          ) : (
                            <div className="h-11 w-8 shrink-0 rounded bg-white/10" />
                          )}
                          <span className="line-clamp-2 text-xs font-semibold text-white/80">{item.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {thunderError && <p className="mt-2 text-xs text-rose-300">{thunderError}</p>}

                {thunderMetadata && (
                  <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
                    <div className="flex gap-3">
                      {thunderMetadata.cover_url && (
                        <img src={thunderMetadata.cover_url} alt="" className="h-24 w-16 shrink-0 rounded-lg object-cover bg-white/10" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-bold text-white">{thunderMetadata.title}</p>
                        <p className="mt-1 truncate text-[11px] text-white/35">/{thunderMetadata.slug}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold uppercase tracking-wide">
                          <span className="rounded-md bg-white/[.07] px-2 py-1 text-white/60">{thunderMetadata.type || "manga"}</span>
                          <span className="rounded-md bg-emerald-400/10 px-2 py-1 text-emerald-300">{thunderMetadata.status || "ongoing"}</span>
                          {!!thunderMetadata.genres?.length && (
                            <span className="rounded-md bg-cyan-400/10 px-2 py-1 text-cyan-200">
                              {thunderMetadata.genres.length} genre
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setThunderMetadata(null);
                          setThunderQuery("");
                        }}
                        className="rounded-lg px-3 py-2 text-xs font-bold text-white/45 transition hover:bg-white/[.06] hover:text-white"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={applyThunderMetadata}
                        className="flex items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-xs font-black text-[#041014] transition hover:bg-cyan-300"
                      >
                        <FiCheckIcon /> Isi Form
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between border-b border-white/[.06] pb-4">
              <div>
                <p className="text-sm font-bold">Informasi manga</p>
                <p className="mt-0.5 text-xs text-white/40">Data ini ditampilkan pada halaman detail karya.</p>
              </div>
              <span className={`rounded-lg px-2.5 py-1 text-[10px] font-black tracking-wide ${mangaForm.is_published ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-200"}`}>
                {mangaForm.is_published ? "PUBLIK" : "DRAFT"}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="text-[11px] font-semibold text-white/40 uppercase tracking-wider mb-1 block">
                  Judul Manga *
                </label>
                <input
                  required
                  value={mangaForm.title || ""}
                  onChange={(e) => {
                    const title = e.target.value;
                    const slug = title
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/(^-|-$)/g, "");
                    setMangaForm({ ...mangaForm, title, slug: mangaForm.id ? mangaForm.slug : slug });
                  }}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#7c5cfc]/50 transition-colors"
                  placeholder="Judul karya kamu..."
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-semibold text-white/40 uppercase tracking-wider mb-1 block">
                  URL Slug *
                </label>
                <input
                  required
                  value={mangaForm.slug || ""}
                  onChange={(e) => setMangaForm({ ...mangaForm, slug: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#7c5cfc]/50 transition-colors"
                  placeholder="url-karya-kamu"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 sm:col-span-1">
                <label className="text-[11px] font-semibold text-white/40 uppercase tracking-wider mb-1 block">
                  Author
                </label>
                <input
                  value={mangaForm.author || ""}
                  onChange={(e) => setMangaForm({ ...mangaForm, author: e.target.value })}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#7c5cfc]/50 transition-colors"
                  placeholder="Nama Author"
                />
              </div>
              <div className="col-span-2 sm:col-span-1 grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-white/40 uppercase tracking-wider mb-1 block">
                    Tipe
                  </label>
                  <CustomSelect
                    value={mangaForm.type || "manga"}
                    onChange={(val) => setMangaForm({ ...mangaForm, type: val })}
                    ariaLabel="Tipe manga"
                    options={[
                      { value: "manga", label: "Manga" },
                      { value: "manhwa", label: "Manhwa" },
                      { value: "manhua", label: "Manhua" },
                      { value: "comic", label: "Comic" },
                      { value: "18+", label: "18+", dotColor: "#f43f5e" },
                    ]}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-white/40 uppercase tracking-wider mb-1 block">
                    Status
                  </label>
                  <CustomSelect
                    value={mangaForm.status || "ongoing"}
                    onChange={(val) => setMangaForm({ ...mangaForm, status: val })}
                    ariaLabel="Status manga"
                    options={[
                      { value: "ongoing", label: "Ongoing", dotColor: "#34d399" },
                      { value: "completed", label: "Completed", dotColor: "#38bdf8" },
                      { value: "hiatus", label: "Hiatus", dotColor: "#fbbf24" },
                      { value: "dropped", label: "Dropped", dotColor: "#f43f5e" },
                      { value: "cancelled", label: "Cancelled", dotColor: "#94a3b8" },
                    ]}
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-white/40 uppercase tracking-wider mb-1 block">
                Genre (Pisahkan koma)
              </label>
              <input
                value={mangaForm.genres?.join(", ") || ""}
                onChange={(e) =>
                  setMangaForm({
                    ...mangaForm,
                    genres: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#7c5cfc]/50 transition-colors"
                placeholder="Action, Fantasy, Comedy, Romance"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-white/40 uppercase tracking-wider mb-1 block">
                Sinopsis
              </label>
              <textarea
                value={mangaForm.description || ""}
                onChange={(e) => setMangaForm({ ...mangaForm, description: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm h-28 resize-none outline-none focus:border-[#7c5cfc]/50 transition-colors"
                placeholder="Tuliskan sinopsis singkat..."
              />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[.06] px-4 py-3">
              <div className="flex min-w-0 items-start gap-3">
                <FiAlertTriangleIcon size={16} className="mt-0.5 shrink-0 text-rose-300" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-rose-100">Tandai 18+</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-white/45">
                    Seri ini disembunyikan dari pengunjung yang mengaktifkan filter 18+ di Setting.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(mangaForm.is_adult)}
                aria-label="Tandai 18+"
                onClick={() => setMangaForm({ ...mangaForm, is_adult: !mangaForm.is_adult })}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${mangaForm.is_adult ? "bg-rose-500" : "bg-white/15"}`}
              >
                <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${mangaForm.is_adult ? "left-6" : "left-1"}`} />
              </button>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-white/[.06] pt-5">
              <button type="button" onClick={() => setView("mangaList")} className="rounded-xl px-4 py-3 text-sm font-bold text-white/50 transition hover:bg-white/[.06] hover:text-white">Batal</button>
              <button
                disabled={loading}
                type="submit"
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7c5cfc] to-[#9b83fc] px-5 py-3 text-sm font-black text-white shadow-lg shadow-[#7c5cfc]/20 transition-all hover:from-[#6b4ae6] hover:to-[#8a72ec] disabled:opacity-50"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <FiSaveIcon /> Simpan Project Manga
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // â”€â”€â”€ CHAPTER LIST VIEW â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (view === "chapterList") {
    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setView("mangaList")}
            className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10"
          >
            <FiChevronLeftIcon />
          </button>
          <div className="flex-1 min-w-0">
            <h2 className="font-bold text-base sm:text-lg leading-tight truncate">{activeManga?.title}</h2>
            <p className="text-xs text-white/40">
              {chapterTotal} chapter
              {bulkMode && selectedChapters.size > 0 && ` â€¢ ${selectedChapters.size} dipilih`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {bulkMode ? (
              <>
                <button
                  onClick={toggleSelectAllChaptersOnPage}
                  disabled={chapterList.length === 0}
                  className="px-3 py-2 bg-white/5 text-white/70 rounded-xl text-xs font-bold disabled:opacity-40"
                >
                  {chapterList.length > 0 && chapterList.every((c) => selectedChapters.has(c.id))
                    ? "Batal pilih"
                    : "Pilih semua"}
                </button>
                <button
                  onClick={bulkPublishChapters}
                  disabled={selectedChapters.size === 0}
                  className="px-3 py-2 bg-emerald-500/20 text-emerald-300 rounded-xl text-xs font-bold disabled:opacity-50"
                >
                  Publish ({selectedChapters.size})
                </button>
                <ChapterLockControls chapters={chapterList.filter(chapter => selectedChapters.has(chapter.id))} getAdminToken={getAdminToken} onChanged={async () => { setSelectedChapters(new Set()); await fetchChapters(activeManga.slug); }} />
                <button
                  onClick={bulkDeleteChapters}
                  disabled={selectedChapters.size === 0}
                  className="px-3 py-2 bg-rose-500/20 text-rose-400 rounded-xl text-xs font-bold disabled:opacity-50"
                >
                  Hapus ({selectedChapters.size})
                </button>
                <button
                  onClick={() => {
                    setBulkMode(false);
                    setSelectedChapters(new Set());
                  }}
                  className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/50 hover:text-white"
                >
                  <FiXIcon size={14} />
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setBulkMode(true)}
                  className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/50 hover:text-white"
                  title="Pilih banyak"
                >
                  <FiCheckIcon size={14} />
                </button>
                {(draftChapterCount > 0 || publishingDrafts) && (
                  <button
                    onClick={() => void publishAllDraftChapters()}
                    disabled={publishingDrafts}
                    title="Publikasikan semua chapter berstatus draft (semua halaman)"
                    className="px-3 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-60"
                  >
                    {publishingDrafts ? (
                      <span className="w-4 h-4 border-2 border-emerald-300/40 border-t-emerald-300 rounded-full animate-spin" />
                    ) : (
                      <FiCheckIcon />
                    )}
                    <span className="sm:hidden">
                      {publishingDrafts && publishDraftProgress
                        ? `${publishDraftProgress.done}/${publishDraftProgress.total}`
                        : draftChapterCount}
                    </span>
                    <span className="hidden sm:inline">
                      {publishingDrafts && publishDraftProgress
                        ? `Memproses ${publishDraftProgress.done}/${publishDraftProgress.total}`
                        : `Publish Draft (${draftChapterCount})`}
                    </span>
                  </button>
                )}
                <button
                  onClick={() => setAutoImportOpen((v) => !v)}
                  className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1 ${autoImportOpen ? "bg-emerald-400/20 text-emerald-300" : "bg-white/5 text-white/70 hover:bg-white/10"}`}
                  title="Auto-import sisa chapter dari source"
                >
                  <FiDownloadCloudIcon /> <span className="hidden sm:inline">Auto-Import</span>
                </button>
                <button
                  onClick={() => {
                    setChapterForm({ image_urls: [], is_published: false });
                    setView("chapterForm");
                  }}
                  className="px-3 py-2 bg-[#7c5cfc] hover:bg-[#6b4ae6] rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1"
                >
                  <FiPlusIcon /> <span className="hidden sm:inline">Tambah</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Panel Auto-Import Sisa Chapter dari Source */}
        {autoImportOpen && (
          <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[.04] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-emerald-200">Auto-Import Sisa Chapter</p>
                <p className="text-[10px] text-white/40 mt-0.5">
                  Bandingkan chapter project ini dengan source, lalu import semua yang belum ada (masuk sebagai draft).
                </p>
              </div>
              <button
                onClick={closeAutoImport}
                disabled={autoImportRunning}
                className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/50 hover:text-white disabled:opacity-30"
              >
                <FiXIcon size={14} />
              </button>
            </div>

            {!autoImportManga && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <CustomSelect
                  size="sm"
                  value={autoImportSource}
                  onChange={setAutoImportSource}
                  ariaLabel="Sumber auto-import chapter"
                  className="sm:w-32"
                  options={MANGA_SOURCES.map((s) => ({ value: s.id, label: s.label || s.id, badge: s.id }))}
                />
                <div className="relative flex-1 min-w-0">
                  <input
                    value={autoImportSlug}
                    onChange={(e) => setAutoImportSlug(e.target.value)}
                    onFocus={() => setAutoImportSearchFocused(true)}
                    onBlur={() => setTimeout(() => setAutoImportSearchFocused(false), 150)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-2.5 text-xs outline-none focus:border-emerald-400/50"
                    placeholder="Cari judul manga di source ini..."
                  />
                  {autoImportSearchFocused && (autoImportSearchLoading || autoImportSearchResults.length > 0) && (
                    <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-white/10 bg-[#17171f] shadow-xl shadow-black/40">
                      {autoImportSearchLoading && (
                        <div className="px-3 py-3 text-xs text-white/40 flex items-center gap-2">
                          <div className="w-3 h-3 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
                          Mencari...
                        </div>
                      )}
                      {!autoImportSearchLoading && autoImportSearchResults.map((item) => (
                        <button
                          key={item.slug}
                          type="button"
                          onClick={() => pickAutoImportManga(item)}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-white/[.06] transition-colors min-h-[44px]"
                        >
                          {item.image ? (
                            <img src={item.image} alt="" className="h-9 w-7 flex-shrink-0 rounded object-cover bg-white/10" />
                          ) : (
                            <div className="h-9 w-7 flex-shrink-0 rounded bg-white/10" />
                          )}
                          <span className="text-xs text-white/80 truncate">{item.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {autoImportManga && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 flex-1 truncate text-xs text-white/70">
                    <span className="text-white/40">Source: </span>{autoImportManga.title}
                  </p>
                  {!autoImportRunning && (
                    <button
                      onClick={resetAutoImportTarget}
                      className="flex-shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold text-white/40 hover:bg-white/[.06] hover:text-white/70"
                    >
                      Ganti
                    </button>
                  )}
                </div>

                {autoImportComparing && (
                  <div className="flex items-center gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[.06] px-3 py-3">
                    <div className="w-5 h-5 flex-shrink-0 border-2 border-emerald-400/30 border-t-emerald-300 rounded-full animate-spin" />
                    <div>
                      <p className="text-xs font-bold text-emerald-200">Mengambil daftar chapter dari source...</p>
                      <p className="text-[10px] text-white/40 mt-0.5">
                        Sedang jalan, bukan macet — untuk manga dengan banyak chapter ini bisa makan waktu beberapa detik.
                      </p>
                    </div>
                  </div>
                )}

                {autoImportDiff && !autoImportRunning && !autoImportSummary && (
                  <div className="space-y-3">
                    <p className="text-xs text-white/60">
                      <span className="font-bold text-emerald-300">{autoImportDiff.missing.length} chapter baru</span> ditemukan
                      {autoImportDiff.missing.length > 0 && (
                        <> (Chapter {autoImportDiff.missing[0].number}–{autoImportDiff.missing[autoImportDiff.missing.length - 1].number})</>
                      )}
                      {" "}&bull; {autoImportDiff.existingCount} sudah ada di project
                      {autoImportDiff.unparsedCount > 0 && <> &bull; {autoImportDiff.unparsedCount} tidak bisa diproses</>}
                    </p>
                    <button
                      onClick={runAutoImport}
                      disabled={autoImportDiff.missing.length === 0}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-bold text-black transition hover:bg-emerald-300 disabled:opacity-40 disabled:hover:bg-emerald-400"
                    >
                      <FiDownloadCloudIcon size={14} />
                      {autoImportDiff.missing.length === 0 ? "Tidak ada chapter baru" : `Import ${autoImportDiff.missing.length} Chapter`}
                    </button>
                  </div>
                )}

                {autoImportProgress && (autoImportRunning || autoImportSummary) && (
                  <div className="space-y-2">
                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-all"
                        style={{ width: `${autoImportProgress.total ? Math.round((autoImportProgress.done / autoImportProgress.total) * 100) : 0}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-white/50">
                      {autoImportProgress.done}/{autoImportProgress.total}
                      {" "}&bull; berhasil {autoImportProgress.success} &bull; gagal {autoImportProgress.failed}
                      {autoImportRunning && <> &bull; proses: {autoImportProgress.currentLabel}</>}
                    </p>
                    {autoImportRunning ? (
                      <button
                        onClick={stopAutoImport}
                        className="w-full rounded-xl bg-rose-500/20 px-4 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/30"
                      >
                        Stop
                      </button>
                    ) : (
                      autoImportSummary && (
                        <div className="space-y-2">
                          <p className="text-xs text-white/70">
                            Selesai &bull; <span className="text-emerald-300 font-bold">{autoImportSummary.success} berhasil</span>
                            {autoImportSummary.failed > 0 && <span className="text-rose-300 font-bold"> &bull; {autoImportSummary.failed} gagal</span>}
                            {" "}&mdash; masuk sebagai draft, review lalu publish lewat mode pilih.
                          </p>
                          <button
                            onClick={closeAutoImport}
                            className="w-full rounded-xl bg-white/[.06] px-4 py-2.5 text-xs font-bold text-white/80 hover:bg-white/[.1]"
                          >
                            Tutup
                          </button>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Search and filters */}
        <div className="flex flex-col gap-2 rounded-2xl border border-white/[.06] bg-[#13131a] p-3 sm:flex-row">
          <div className="relative flex-1">
            <FiSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" size={14} />
            <input value={chapterSearch} onChange={(e) => setChapterSearch(e.target.value)} className="w-full rounded-xl border border-white/10 bg-black/20 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-400/50" placeholder="Cari nomor atau judul chapter..." />
          </div>
          <CustomSelect
            size="sm"
            value={chapterStatus}
            onChange={setChapterStatus}
            ariaLabel="Filter status chapter"
            className="sm:w-44"
            options={[
              { value: "all", label: "Semua chapter" },
              { value: "published", label: "Publik", dotColor: "#34d399" },
              { value: "draft", label: "Draft", dotColor: "#fbbf24" },
              { value: "premium", label: "Premium terkunci", dotColor: "#c084fc" },
            ]}
          />
        </div>

        {dataError && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-400/20 bg-rose-400/[.08] p-3 text-xs text-rose-200">
            <span>{dataError}</span><button onClick={() => activeManga && fetchChapters(activeManga.slug)} className="rounded-lg bg-rose-400/15 px-3 py-2 font-bold">Coba lagi</button>
          </div>
        )}

        {/* Chapter List */}
        <div className="bg-[#13131a] border border-white/[.06] rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-white/30 text-sm">Memuat chapter...</div>
          ) : filteredChapters.length === 0 ? (
            <div className="p-8 text-center text-white/30 text-sm">
              {chapterSearch ? "Chapter tidak ditemukan" : "Belum ada chapter."}
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {filteredChapters.map((chap) => (
                <div key={chap.id} className="p-3 sm:p-4 flex flex-wrap items-center gap-3 hover:bg-white/[.02] transition-colors">
                  {bulkMode && (
                    <button
                      onClick={() => toggleChapterSelect(chap.id)}
                      className={`w-5 h-5 rounded border flex items-center justify-center flex-shrink-0 ${
                        selectedChapters.has(chap.id)
                          ? "bg-[#7c5cfc] border-[#7c5cfc]"
                          : "border-white/20"
                      }`}
                    >
                      {selectedChapters.has(chap.id) && <FiCheckIcon size={10} className="text-white" />}
                    </button>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-sm">Chapter {chap.chapter_number}</p>
                      <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${chap.is_published ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-200"}`}>
                        {chap.is_published ? "PUBLIK" : "DRAFT"}
                      </span>
                    </div>
                    <ChapterLockBadge chapter={chap} />
                    <p className="text-[10px] text-white/40 mt-0.5">
                      {chap.image_urls.length} gambar{chap.title ? ` â€¢ ${chap.title}` : ""}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-sky-300/75">
                      <FiEyeIcon size={11} />
                      {(viewStats.byChapter?.[chap.manga_slug]?.[String(chap.chapter_number)] || chap.view_count || 0).toLocaleString("id-ID")} views
                    </p>
                  </div>
                  {!bulkMode && (
                    <div className="ml-auto flex max-w-full flex-wrap items-center gap-2">
                      <ChapterLockControls chapters={[chap]} getAdminToken={getAdminToken} onChanged={() => fetchChapters(activeManga.slug)} />
                      <button
                        onClick={() => { setChapterForm(chap); setView("chapterPreview"); }}
                        className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center hover:bg-sky-500/20"
                        title="Preview scroll"
                      >
                        <FiEyeIcon size={14} />
                      </button>
                      {!chap.is_published && (
                        <button
                          onClick={() => void copyDraftPreviewLink(chap)}
                          className="flex h-8 items-center gap-1.5 rounded-lg bg-violet-500/10 px-2.5 text-[10px] font-bold text-violet-300 hover:bg-violet-500/20"
                          title="Salin link preview publik (7 hari)"
                        >
                          <FiLinkIcon size={13} /> Link
                        </button>
                      )}
                      <button
                        onClick={() => togglePublishChapter(chap)}
                        className={`rounded-lg px-2.5 h-8 text-[10px] font-bold ${chap.is_published ? "bg-amber-500/10 text-amber-300" : "bg-emerald-500/10 text-emerald-300"}`}
                      >
                        {chap.is_published ? "Draft" : "Publish"}
                      </button>
                      <button
                        onClick={() => {
                          setChapterForm(chap);
                          setView("chapterForm");
                        }}
                        className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center hover:bg-emerald-500/20"
                      >
                        <FiEdit2Icon size={14} />
                      </button>
                      <button
                        onClick={() => deleteChapter(chap.id)}
                        className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center hover:bg-rose-500/20"
                      >
                        <FiTrash2Icon size={14} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        {chapterTotal > chapterPageSize && (
          <div className="flex items-center justify-between rounded-2xl border border-white/[.06] bg-[#13131a] px-4 py-3">
            <p className="text-xs text-white/40">Halaman {chapterPage} dari {Math.ceil(chapterTotal / chapterPageSize)}</p>
            <div className="flex gap-2">
              <button disabled={chapterPage === 1 || loading} onClick={() => setChapterPage((page) => Math.max(1, page - 1))} className="rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-white/60 disabled:opacity-30">Sebelumnya</button>
              <button disabled={chapterPage >= Math.ceil(chapterTotal / chapterPageSize) || loading} onClick={() => setChapterPage((page) => page + 1)} className="rounded-xl bg-emerald-400 px-3 py-2 text-xs font-black text-black disabled:opacity-30">Berikutnya</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // â”€â”€â”€ CHAPTER FORM VIEW â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (view === "chapterPreview") {
    return (
      <div className="min-h-screen bg-black">
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-black/90 px-3 py-3 backdrop-blur">
          <button onClick={() => setView("chapterList")} className="flex items-center gap-2 text-sm font-bold text-white/70 hover:text-white">
            <FiChevronLeftIcon /> Kembali
          </button>
          <div className="text-right">
            <p className="text-sm font-bold">Chapter {chapterForm.chapter_number}</p>
            <p className="text-[10px] text-amber-300">Preview draft - {chapterForm.image_urls?.length || 0} halaman</p>
          </div>
        </div>
        <div className="mx-auto max-w-4xl">
          {previewImageAccess === "loading" && (
            <div className="flex min-h-[45vh] items-center justify-center gap-2 text-sm text-white/50">
              <FiClockIcon className="animate-pulse text-cyan-300" /> Menyiapkan akses gambar preview...
            </div>
          )}
          {previewImageAccess === "error" && (
            <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3 px-6 text-center">
              <FiAlertTriangleIcon size={24} className="text-amber-300" />
              <p className="text-sm text-white/60">Tiket gambar gagal dibuat. Tutup preview lalu coba kembali.</p>
            </div>
          )}
          {previewImageAccess === "ready" && chapterForm.image_urls?.map((url, index) => {
            let src = url;
            try {
              const parsed = new URL(url);
              if (isStorageHost(parsed.hostname)) {
                src = `/api/image?url=${encodeURIComponent(url)}`;
              }
            } catch {}
            return <img key={url + index} src={src} alt={`Halaman ${index + 1}`} className="block h-auto w-full" loading={index < 2 ? "eager" : "lazy"} />;
          })}
          {previewImageAccess === "ready" && !chapterForm.image_urls?.length && <p className="p-12 text-center text-sm text-white/40">Belum ada gambar untuk dipreview.</p>}
        </div>
      </div>
    );
  }

  if (view === "chapterForm") {
    return (
      <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-white/[.07] bg-[#111116] shadow-2xl shadow-black/20">
        <div className="border-b border-white/[.06] bg-gradient-to-r from-emerald-500/[.12] via-[#15171a] to-[#111116] px-4 py-5 sm:px-6">
        <button
          onClick={() => setView("chapterList")}
          className="mb-4 flex items-center gap-2 text-sm font-bold text-white/50 transition hover:text-white"
        >
          <FiChevronLeftIcon /> Batal
        </button>

        <h2 className="flex items-center gap-2 text-xl font-black tracking-tight text-white">
          {chapterForm.id ? "Edit Chapter" : "Upload Chapter Baru"}
        </h2>
        <p className="mt-1 text-xs text-white/45">Tambahkan detail chapter, lalu unggah halaman secara berurutan.</p>
        </div>

        <form onSubmit={saveChapter} className="space-y-5 p-4 sm:p-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-white/40 mb-1 block">Nomor Chapter</label>
              <input
                required
                type="text"
                inputMode="decimal"
                pattern="[0-9]+([.,][0-9]+)?"
                value={chapterForm.chapter_number ?? ""}
                onChange={(e) => {
                  const value = e.target.value.replace(",", ".");
                  if (/^\d*(?:\.\d*)?$/.test(value)) {
                    setChapterForm({ ...chapterForm, chapter_number: value });
                  }
                }}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm"
                placeholder="Contoh: 2.5"
              />
            </div>
            <div>
              <label className="text-xs text-white/40 mb-1 block">Judul (Opsional)</label>
              <input
                value={chapterForm.title || ""}
                onChange={(e) => setChapterForm({ ...chapterForm, title: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm"
                placeholder="Awal Baru"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 rounded-2xl border border-white/[.08] bg-white/[.025] p-4">
            <div>
              <p className="text-sm font-bold">Status publikasi</p>
              <p className="mt-1 text-[10px] text-white/40">Biarkan draft selama pengecekan scroll dan revisi.</p>
            </div>
            <input type="checkbox" checked={Boolean(chapterForm.is_published)} onChange={(e) => setChapterForm({ ...chapterForm, is_published: e.target.checked })} className="h-5 w-5 accent-emerald-500" />
          </label>

          <div className="rounded-2xl border border-white/[.08] bg-white/[.025] p-4 sm:p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="font-bold text-sm">Gambar Chapter</p>
                <p className="text-[10px] text-white/40 mt-1">Upload file berurutan. Diurutkan otomatis.</p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[.03] p-1 text-[10px]">
                  {STORAGE_ACCOUNT_OPTIONS.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => changeStorageAccount(acc.id)}
                      className={`rounded-md px-2 py-1 font-bold transition ${
                        storageAccount === acc.id ? "bg-emerald-400/20 text-emerald-200" : "text-white/40 hover:text-white/70"
                      }`}
                      title={acc.host}
                    >
                      {acc.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading || chapterForm.chapter_number == null}
                  className="flex items-center gap-2 rounded-xl bg-emerald-400/[.12] px-4 py-2.5 text-sm font-bold text-emerald-300 transition hover:bg-emerald-400/[.2] disabled:opacity-50"
                >
                  {uploading ? `${uploadProgress}%` : <><FiUploadCloudIcon /> Pilih</>}
                </button>
              </div>
              <input type="file" multiple accept="image/*" ref={fileInputRef} className="hidden" onChange={uploadChapterImages} />
            </div>

            <div className="mb-4 rounded-xl border border-white/10 bg-white/[.03] p-3 space-y-2">
              <label className="text-[11px] font-semibold text-white/40 uppercase tracking-wider block">
                Import Gambar dari Source
              </label>

              {chapterPickerManga ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 flex-1 truncate text-xs text-white/70">
                      <span className="text-white/40">Manga: </span>{chapterPickerManga.title}
                    </p>
                    <button
                      type="button"
                      onClick={() => { setChapterPickerManga(null); setChapterPickerList([]); }}
                      className="flex-shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold text-white/40 hover:bg-white/[.06] hover:text-white/70"
                    >
                      Ganti
                    </button>
                  </div>
                  {chapterPickerLoading ? (
                    <div className="flex items-center gap-2 px-1 py-2 text-xs text-white/40">
                      <div className="w-3 h-3 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
                      Memuat daftar chapter...
                    </div>
                  ) : (
                    <div className="max-h-48 overflow-y-auto rounded-lg border border-white/10 divide-y divide-white/5">
                      {chapterPickerList.map((c) => (
                        <button
                          key={c.slug}
                          type="button"
                          onClick={() => pickChapterSlug(c.slug)}
                          disabled={importingChapterImages}
                          className="flex w-full min-h-[44px] items-center justify-between px-3 py-2.5 text-left text-xs text-white/80 transition-colors hover:bg-white/[.06] disabled:opacity-50"
                        >
                          {c.label}
                          {importingChapterImages && importChapterSlug === c.slug ? (
                            <div className="w-3 h-3 flex-shrink-0 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          ) : (
                            <FiDownloadCloudIcon size={12} className="flex-shrink-0 opacity-40" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <CustomSelect
                      size="sm"
                      value={importChapterSource}
                      onChange={setImportChapterSource}
                      ariaLabel="Sumber import chapter"
                      className="sm:w-32"
                      options={MANGA_SOURCES.map((s) => ({ value: s.id, label: s.label || s.id, badge: s.id }))}
                    />
                    <div className="relative flex-1 min-w-0">
                      <input
                        value={importChapterSlug}
                        onChange={(e) => setImportChapterSlug(e.target.value)}
                        onFocus={() => setChapterSearchFocused(true)}
                        onBlur={() => setTimeout(() => setChapterSearchFocused(false), 150)}
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-2.5 text-xs outline-none focus:border-[#7c5cfc]/50"
                        placeholder="Cari judul, atau tempel link chapter..."
                      />
                      {chapterSearchFocused && (chapterSearchLoading || chapterSearchResults.length > 0) && (
                        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-white/10 bg-[#17171f] shadow-xl shadow-black/40">
                          {chapterSearchLoading && (
                            <div className="px-3 py-3 text-xs text-white/40 flex items-center gap-2">
                              <div className="w-3 h-3 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
                              Mencari...
                            </div>
                          )}
                          {!chapterSearchLoading && chapterSearchResults.map((item) => (
                            <button
                              key={item.slug}
                              type="button"
                              onClick={() => pickChapterManga(item)}
                              className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-white/[.06] transition-colors min-h-[44px]"
                            >
                              {item.image ? (
                                <img src={item.image} alt="" className="h-9 w-7 flex-shrink-0 rounded object-cover bg-white/10" />
                              ) : (
                                <div className="h-9 w-7 flex-shrink-0 rounded bg-white/10" />
                              )}
                              <span className="text-xs text-white/80 truncate">{item.title}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => importChapterImagesFromSource()}
                      disabled={importingChapterImages || !importChapterSlug.trim() || !chapterForm.chapter_number}
                      className="flex items-center justify-center gap-2 rounded-lg bg-white/[.06] px-3 py-2.5 text-xs font-bold text-white/80 transition hover:bg-white/[.1] disabled:opacity-50 whitespace-nowrap"
                    >
                      {importingChapterImages ? (
                        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <FiDownloadCloudIcon size={14} />
                      )}
                      {importingChapterImages ? "Mengambil..." : "Ambil"}
                    </button>
                  </div>
                  <p className="text-[10px] text-white/30">Cari judul untuk pilih chapter otomatis, atau tempel slug/link chapter langsung. Gambar hotlink dari source asli.</p>
                </>
              )}
            </div>

            {uploading && (
              <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden mb-4">
                <div
                  className="bg-emerald-400 h-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {chapterForm.image_urls?.map((url, i) => {
                const filename = url.split('/').pop() || `Page ${i + 1}`;
                return (
                  <div 
                    key={i} 
                    className={`flex items-center justify-between bg-black/40 border ${dragOverIdx === i ? 'border-emerald-500 scale-[1.02]' : 'border-white/10'} rounded-lg p-2 group cursor-move transition-all duration-200`}
                    draggable
                    onDragStart={(e) => {
                      setDraggedIdx(i);
                      if (e.dataTransfer) {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", i.toString());
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverIdx(i);
                    }}
                    onDragLeave={() => {
                      if (dragOverIdx === i) setDragOverIdx(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedIdx !== null && draggedIdx !== i) {
                        const urls = [...(chapterForm.image_urls || [])];
                        const itemToMove = urls[draggedIdx];
                        urls.splice(draggedIdx, 1);
                        urls.splice(i, 0, itemToMove);
                        setChapterForm({ ...chapterForm, image_urls: urls });
                      }
                      setDraggedIdx(null);
                      setDragOverIdx(null);
                    }}
                    onDragEnd={() => {
                      setDraggedIdx(null);
                      setDragOverIdx(null);
                    }}
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded">
                        {i + 1}
                      </span>
                      <span className="text-xs text-white/70 truncate" title={decodeURIComponent(filename)}>
                        {decodeURIComponent(filename)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <a
                        href={(() => {
                          // URL storage tidak boleh dibuka langsung: worker guard
                          // membalas gambar promo untuk request tanpa cookie.
                          try {
                            const parsed = new URL(url);
                            if (isStorageHost(parsed.hostname)) {
                              return `/api/image?url=${encodeURIComponent(url)}`;
                            }
                          } catch {}
                          return url;
                        })()}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 hover:bg-white/10 rounded text-[var(--accent-2)] opacity-50 hover:opacity-100 transition-opacity"
                        title="Preview"
                      >
                        <FiEyeIcon size={14} />
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          const urls = [...(chapterForm.image_urls || [])];
                          urls.splice(i, 1);
                          setChapterForm({ ...chapterForm, image_urls: urls });
                        }}
                        className="p-1.5 hover:bg-rose-500/20 rounded text-rose-400 opacity-50 hover:opacity-100 transition-opacity"
                        title="Hapus"
                      >
                        <FiTrash2Icon size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {chapterForm.image_urls?.length === 0 && !uploading && (
              <div className="py-8 text-center text-white/20 text-xs border border-dashed border-white/10 rounded-xl flex flex-col items-center">
                <FiImageIcon size={24} className="mb-2 opacity-50" />
                Belum ada gambar
              </div>
            )}
          </div>

          {/* Upload result notice */}
          {uploadStats && !uploading && (
            <div className={`rounded-xl px-4 py-3 text-sm flex items-start gap-2 ${
              uploadStats.failed > 0
                ? "bg-rose-500/10 border border-rose-500/20 text-rose-400"
                : "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
            }`}>
              <span className="text-base leading-none mt-0.5">{uploadStats.failed > 0 ? "âš ï¸" : "âœ…"}</span>
              <div>
                <p className="font-semibold">
                  {uploadStats.success} gambar berhasil
                  {uploadStats.failed > 0 && `, ${uploadStats.failed} gagal`}
                </p>
                {uploadError && (
                  <p className="text-xs mt-1 opacity-80 whitespace-pre-line">{uploadError}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => { setUploadStats(null); setUploadError(null); }}
                className="ml-auto text-white/30 hover:text-white/60"
              >
                <FiXIcon size={14} />
              </button>
            </div>
          )}

          <div className="flex justify-end border-t border-white/[.06] pt-5">
            <button
              disabled={loading || uploading}
              type="submit"
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-black text-white shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              <FiSaveIcon /> Simpan Chapter
            </button>
          </div>
        </form>
      </div>
    );
  }

  // â”€â”€â”€ MANGA LIST VIEW (Default) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-emerald-400/10 bg-gradient-to-br from-emerald-500/[.11] via-[#13131a] to-[#13131a] p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300/70">Content studio</p>
            <h2 className="flex items-center gap-2 text-xl font-black tracking-tight sm:text-2xl">
              <FiBookOpenIcon className="text-emerald-400" /> Project manga
            </h2>
            <p className="mt-1 text-xs text-white/45">Kelola judul, chapter, dan status publikasi dalam satu tempat.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dashboard?page=project-db" className="rounded-xl border border-emerald-400/20 bg-emerald-400/[.1] px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-400/[.18]">Database &amp; Backup</Link>
            <button onClick={() => setActivityOpen((open) => !open)} className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-bold text-white/65 transition hover:bg-white/[.08]"><FiClockIcon /> Aktivitas</button>
            <span className="rounded-xl border border-sky-400/15 bg-sky-400/[.08] px-3 py-2 text-xs font-bold text-sky-200">{totalViews.toLocaleString("id-ID")} views</span>
            <span className="rounded-xl border border-violet-400/15 bg-violet-400/[.08] px-3 py-2 text-xs font-bold text-violet-200">{viewStats.readers7d.toLocaleString("id-ID")} pembaca / 7 hari</span>
            <span className="rounded-xl border border-white/10 bg-white/[.04] px-3 py-2 text-xs font-bold text-white/65">{viewStats.readersToday.toLocaleString("id-ID")} hari ini</span>
            <span className="rounded-xl border border-emerald-400/15 bg-emerald-400/[.08] px-3 py-2 text-xs font-bold text-emerald-300">{publicationSummary.published} publik</span>
            <span className="rounded-xl border border-amber-300/15 bg-amber-300/[.08] px-3 py-2 text-xs font-bold text-amber-200">{publicationSummary.drafts} draft</span>
          </div>
        </div>
      </div>

      <ProjectStorageCard getAdminToken={getAdminToken} />

      {/* Pemisah project internal Ryukomik dan kiriman Scanlator */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/[.06] bg-[#13131a]/80 p-2">
        {([
          { key: "ryukomik", label: "Project Ryukomik", count: ownerCounts.ryukomik },
          { key: "scanlator", label: "Project Scanlator", count: ownerCounts.scanlator },
        ] as const).map((tab) => {
          const active = mangaOwner === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => { setMangaOwner(tab.key); setMangaPage(1); }}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? "bg-emerald-400/15 text-emerald-200 ring-1 ring-emerald-400/30"
                  : "text-white/50 hover:bg-white/[.05] hover:text-white/80"
              }`}
            >
              {tab.label}
              <span className={`rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${
                active ? "bg-emerald-400/20 text-emerald-100" : "bg-white/[.07] text-white/45"
              }`}>
                {tab.count}
              </span>
            </button>
          );
        })}
        <p className="ml-auto pr-2 text-[10px] text-white/35">
          {mangaOwner === "scanlator"
            ? "Judul kiriman tim Scanlator lewat Studio."
            : "Judul internal Ryukomik."}
        </p>
      </div>

      {activityOpen && (
        <div className="rounded-2xl border border-white/[.07] bg-[#13131a] p-4">
          <div className="mb-3 flex items-center justify-between"><div><p className="text-sm font-black">Aktivitas terbaru</p><p className="text-[10px] text-white/40">Perubahan penting pada Source Project.</p></div><button onClick={() => setActivityOpen(false)} className="rounded-lg p-2 text-white/40 hover:bg-white/[.06] hover:text-white"><FiXIcon /></button></div>
          {activityLoading ? <p className="py-5 text-center text-xs text-white/35">Memuat aktivitas...</p> : activities.length === 0 ? <p className="py-5 text-center text-xs text-white/35">Belum ada aktivitas tercatat.</p> : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{activities.map((item) => <div key={item.id} className="rounded-xl border border-white/[.06] bg-black/20 p-3"><p className="text-xs font-bold capitalize text-white/75">{item.action.replaceAll("_", " ")} · {item.detail?.title || item.manga_slug || item.entity_type}</p><p className="mt-1 text-[10px] text-white/35">{new Date(item.created_at).toLocaleString("id-ID")}</p></div>)}</div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-white/[.06] bg-[#13131a]/80 p-3 sm:flex-row sm:items-center sm:p-4">
        <div className="relative flex-1">
          <FiSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" size={15} />
          <input
            value={mangaSearch}
            onChange={(e) => setMangaSearch(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-black/20 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-emerald-400/45 focus:bg-black/30"
            placeholder="Cari judul, slug, atau author..."
          />
        </div>
        <CustomSelect
          size="sm"
          value={mangaStatus}
          onChange={setMangaStatus}
          ariaLabel="Filter status manga"
          className="sm:w-40"
          options={[
            { value: "all", label: "Semua status" },
            { value: "published", label: "Publik", dotColor: "#34d399" },
            { value: "draft", label: "Draft", dotColor: "#fbbf24" },
            { value: "ongoing", label: "Ongoing", dotColor: "#38bdf8" },
            { value: "completed", label: "Completed", dotColor: "#a78bfa" },
            { value: "dropped", label: "Dropped", dotColor: "#f43f5e" },
            { value: "trash", label: "Trash", dotColor: "#64748b" },
          ]}
        />
        <CustomSelect
          size="sm"
          value={mangaSort}
          onChange={setMangaSort}
          ariaLabel="Urutkan manga"
          className="sm:w-44"
          options={[
            { value: "updated_desc", label: "Terbaru diubah" },
            { value: "created_desc", label: "Terbaru dibuat" },
            { value: "title_asc", label: "Judul A-Z" },
            { value: "views_desc", label: "Views terbanyak" },
          ]}
        />
        <div className="flex items-center gap-2">
          <span className="mr-auto whitespace-nowrap text-xs text-white/40 sm:mr-1">{mangaTotal} manga</span>
          {bulkMode ? (
            <>
              <button onClick={bulkDeleteManga} disabled={selectedManga.size === 0} className="rounded-xl bg-rose-500/15 px-3 py-2.5 text-xs font-bold text-rose-400 transition hover:bg-rose-500/25 disabled:opacity-50">Hapus ({selectedManga.size})</button>
              <button onClick={() => { setBulkMode(false); setSelectedManga(new Set()); }} className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[.06] text-white/50 hover:text-white"><FiXIcon size={15} /></button>
            </>
          ) : (
            <>
              <button onClick={() => setBulkMode(true)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[.08] bg-white/[.04] text-white/55 transition hover:bg-white/[.09] hover:text-white" title="Pilih banyak"><FiCheckIcon size={15} /></button>
              <button onClick={() => { setMangaForm({ is_published: false }); setView("mangaForm"); }} className="flex items-center gap-1.5 rounded-xl bg-[#7c5cfc] px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-[#7c5cfc]/20 transition hover:bg-[#6b4ae6]"><FiPlusIcon size={15} /> Tambah manga</button>
            </>
          )}
        </div>
      </div>

      <div className="hidden">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-bold text-base sm:text-lg flex items-center gap-2">
            <FiBookOpenIcon className="text-emerald-400" /> Project
          </h2>
          <p className="text-[11px] text-white/40 mt-1">
            {mangaList.length} manga{bulkMode && selectedManga.size > 0 ? ` â€¢ ${selectedManga.size} dipilih` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {bulkMode ? (
            <>
              <button
                onClick={bulkDeleteManga}
                disabled={selectedManga.size === 0}
                className="px-3 py-2 bg-rose-500/20 text-rose-400 rounded-xl text-xs font-bold disabled:opacity-50"
              >
                Hapus ({selectedManga.size})
              </button>
              <button
                onClick={() => {
                  setBulkMode(false);
                  setSelectedManga(new Set());
                }}
                className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/50 hover:text-white"
              >
                <FiXIcon size={14} />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setBulkMode(true)}
                className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-white/50 hover:text-white"
                title="Pilih banyak"
              >
                <FiCheckIcon size={14} />
              </button>
              <button
                onClick={() => {
                  setMangaForm({ is_published: false });
                  setView("mangaForm");
                }}
                className="px-3 py-2 bg-[#7c5cfc] hover:bg-[#6b4ae6] rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1"
              >
                <FiPlusIcon /> <span className="hidden sm:inline">Tambah</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <FiSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" size={14} />
        <input
          value={mangaSearch}
          onChange={(e) => setMangaSearch(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-sm outline-none focus:border-[#7c5cfc]/50 transition-colors"
          placeholder="Cari manga..."
        />
      </div>
      </div>

      {dataError && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-400/20 bg-rose-400/[.08] p-3 text-xs text-rose-200">
          <span>{dataError}</span><button onClick={() => void fetchManga()} className="rounded-lg bg-rose-400/15 px-3 py-2 font-bold">Coba lagi</button>
        </div>
      )}

      {/* Manga Grid */}
      {loading && mangaList.length === 0 ? (
        <div className="p-8 text-center text-white/30 text-sm">Memuat data...</div>
      ) : filteredManga.length === 0 ? (
        <div className="bg-[#13131a] border border-white/[.06] rounded-2xl p-8 text-center flex flex-col items-center">
          <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4 text-white/20">
            <FiBookOpenIcon size={24} />
          </div>
          <p className="text-white/40 mb-1">{mangaSearch ? "Manga tidak ditemukan" : "Belum ada project"}</p>
          {!mangaSearch && <p className="text-xs text-white/30">Klik tombol Tambah untuk memulai</p>}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {filteredManga.map((manga) => (
            <div key={manga.id} className="group overflow-hidden rounded-2xl border border-white/[.07] bg-[#13131a] shadow-sm transition duration-200 hover:-translate-y-1 hover:border-emerald-400/30 hover:shadow-xl hover:shadow-black/25">
              <div className="relative aspect-[4/5] cursor-pointer overflow-hidden" onClick={() => !bulkMode && !manga.deleted_at && openChapters(manga)}>
                {manga.cover_url ? (
                  <img src={manga.cover_url} alt={manga.title} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                ) : (
                  <div className="w-full h-full bg-white/5 flex items-center justify-center text-white/10">
                    <FiImageIcon size={32} />
                  </div>
                )}
                {bulkMode && (
                  <div className="absolute top-2 left-2 z-10">
                    <button disabled={Boolean(manga.deleted_at)}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleMangaSelect(manga.id);
                      }}
                      className={`w-6 h-6 rounded-md border flex items-center justify-center ${
                        selectedManga.has(manga.id)
                          ? "bg-[#7c5cfc] border-[#7c5cfc]"
                          : "bg-black/50 border-white/30"
                      }`}
                    >
                      {selectedManga.has(manga.id) && <FiCheckIcon size={12} className="text-white" />}
                    </button>
                  </div>
                )}
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#0d0d12] via-[#0d0d12]/15 to-transparent p-3.5">
                  <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); toggleSpotlight(manga); }}
                      className={`flex items-center justify-center rounded-full w-6 h-6 text-[11px] transition ${
                        manga.is_spotlight
                          ? "bg-yellow-500/90 text-black shadow-lg"
                          : "bg-black/50 text-white/40 hover:text-yellow-300"
                      }`}
                      title={manga.is_spotlight ? "Hapus dari spotlight" : "Jadikan spotlight"}
                    >
                      ★
                    </button>
                    {manga.is_adult && (
                      <span className="rounded-full bg-rose-500/90 px-1.5 py-0.5 text-[9px] font-black text-white">
                        18+
                      </span>
                    )}
                    <span className="flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-sm px-2 py-1 text-[9px] font-bold text-white/80">
                      <FiEyeIcon size={10} />
                      {(manga.view_count || 0).toLocaleString("id-ID")}
                    </span>
                    <span className={`rounded-full px-2 py-1 text-[9px] font-black tracking-wide shadow-lg ${
                      manga.deleted_at ? "bg-rose-500/90 text-white" : manga.is_published
                        ? "bg-emerald-500/90 text-white"
                        : "bg-amber-400/90 text-black"
                    }`}>
                      {manga.deleted_at ? "TRASH" : manga.is_published ? "PUBLIK" : "DRAFT"}
                    </span>
                  </div>
                  <h3 className="line-clamp-2 text-sm font-black leading-tight text-white sm:text-[15px]">{manga.title}</h3>
                  <p className="mt-1 text-[10px] font-medium text-white/65 capitalize">
                    {manga.type} • {manga.status}
                  </p>
                  {(!manga.cover_url || !manga.type || !manga.status) && (
                    <p className="mt-1 flex items-center gap-1 text-[9px] font-bold text-amber-300"><FiAlertTriangleIcon size={10} /> Metadata belum lengkap</p>
                  )}
                </div>
              </div>
              {!bulkMode && manga.deleted_at ? (
                <div className="border-t border-white/[.05] bg-[#101015] p-2.5">
                  <button onClick={() => void restoreManga(manga)} className="w-full rounded-xl bg-emerald-400/[.12] px-3 py-2.5 text-[11px] font-black text-emerald-300 transition hover:bg-emerald-400/[.2]">Pulihkan dari Trash</button>
                </div>
              ) : !bulkMode && (
                <div className="grid grid-cols-2 gap-2 border-t border-white/[.05] bg-[#101015] p-2.5">
                  <button
                    onClick={() => openChapters(manga)}
                    className="rounded-xl bg-emerald-400/[.1] px-3 py-2.5 text-[11px] font-black text-emerald-300 transition hover:bg-emerald-400/[.18]"
                  >
                    Kelola chapter
                  </button>
                  <button
                    onClick={() => setMangaConfirmation({ action: manga.is_published ? "draft" : "publish", manga })}
                    className={`rounded-xl px-2 py-2.5 text-[11px] font-black transition ${
                      manga.is_published
                        ? "bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                        : "bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                    }`}
                  >
                    {manga.is_published ? "Jadikan draft" : "Publikasikan"}
                  </button>
                  <button
                    onClick={() => {
                      setMangaForm(manga);
                      setView("mangaForm");
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[.07] bg-white/[.04] px-3 py-2.5 text-[11px] font-bold text-white/60 transition hover:bg-white/[.1] hover:text-white"
                  >
                    <FiEdit2Icon size={13} /> Edit
                  </button>
                  {manga.is_published && (
                    <Link href={`/komik/project/${manga.slug}`} target="_blank" className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/10 bg-sky-400/[.07] px-3 py-2.5 text-[11px] font-bold text-sky-300 transition hover:bg-sky-400/[.14]">
                      <FiExternalLinkIcon size={13} /> Lihat publik
                    </Link>
                  )}
                  <button
                    onClick={() => setMangaConfirmation({ action: "delete", manga })}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/10 px-3 py-2.5 text-[11px] font-bold text-rose-300 transition hover:bg-rose-500/20"
                  >
                    <FiTrash2Icon size={13} /> Hapus
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {mangaTotal > mangaPageSize && (
        <div className="flex items-center justify-between rounded-2xl border border-white/[.06] bg-[#13131a] px-4 py-3">
          <p className="text-xs text-white/40">Halaman {mangaPage} dari {Math.ceil(mangaTotal / mangaPageSize)}</p>
          <div className="flex gap-2">
            <button disabled={mangaPage === 1 || loading} onClick={() => setMangaPage((page) => Math.max(1, page - 1))} className="rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-white/60 disabled:opacity-30">Sebelumnya</button>
            <button disabled={mangaPage >= Math.ceil(mangaTotal / mangaPageSize) || loading} onClick={() => setMangaPage((page) => page + 1)} className="rounded-xl bg-emerald-400 px-3 py-2 text-xs font-black text-black disabled:opacity-30">Berikutnya</button>
          </div>
        </div>
      )}

      {mangaConfirmation && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[#16161d] shadow-2xl shadow-black/60">
            <div className={`h-1.5 ${mangaConfirmation.action === "delete" ? "bg-rose-500" : mangaConfirmation.action === "publish" ? "bg-emerald-400" : "bg-amber-400"}`} />
            <div className="p-5 sm:p-6">
              <div className={`mb-4 flex h-11 w-11 items-center justify-center rounded-2xl ${mangaConfirmation.action === "delete" ? "bg-rose-500/12 text-rose-300" : mangaConfirmation.action === "publish" ? "bg-emerald-400/12 text-emerald-300" : "bg-amber-400/12 text-amber-200"}`}>
                {mangaConfirmation.action === "delete" ? <FiTrash2Icon size={19} /> : <FiCheckIcon size={20} />}
              </div>
              <p className="text-lg font-black tracking-tight">
                {mangaConfirmation.action === "delete"
                  ? "Hapus project ini?"
                  : mangaConfirmation.action === "publish"
                    ? "Publikasikan project?"
                    : "Jadikan project sebagai draft?"}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-white/55">
                <span className="font-bold text-white/85">{mangaConfirmation.manga.title}</span>{" "}
                {mangaConfirmation.action === "delete"
                  ? "akan dipindahkan ke Trash dan disembunyikan dari halaman publik. Chapter serta gambar R2 tetap aman dan dapat dipulihkan."
                  : mangaConfirmation.action === "publish"
                    ? "akan langsung tampil pada listing, pencarian, dan halaman publik Ryukomik."
                    : "tidak lagi tampil pada listing, pencarian, detail, maupun reader publik."}
              </p>
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button onClick={() => setMangaConfirmation(null)} className="rounded-xl px-4 py-2.5 text-sm font-bold text-white/55 transition hover:bg-white/[.06] hover:text-white">Batal</button>
                <button
                  onClick={confirmMangaAction}
                  className={`rounded-xl px-4 py-2.5 text-sm font-black text-white transition ${mangaConfirmation.action === "delete" ? "bg-rose-500 hover:bg-rose-400" : mangaConfirmation.action === "publish" ? "bg-emerald-500 hover:bg-emerald-400" : "bg-amber-400 text-black hover:bg-amber-300"}`}
                >
                  {mangaConfirmation.action === "delete" ? "Pindahkan ke Trash" : mangaConfirmation.action === "publish" ? "Ya, publikasikan" : "Ya, jadikan draft"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
