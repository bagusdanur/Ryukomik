"use client";
import ComicCard from "@/components/terbaru/ComicCard";
import SkeletonCard from "@/components/terbaru/SkeletonCard";
import FilterPanel from "@/components/terbaru/FilterPanel";
import HeaderBar from "@/components/terbaru/HeaderBar";
import NotificationDropdown from "@/components/terbaru/NotificationDropdown";
import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import LoginModal from "@/components/LoginModal";
import { useRouter } from "next/navigation";
import AgeModal from "@/components/AgeModal";
import {
  TITLE_RUSH_EVENT_TYPE,
} from "@/utils/titleRushNotification";
import { fetchCachedNotifications, markNotificationsRead } from "@/utils/notificationFetch";
import { useHistoryStore } from "@/store/historyStore";
import { isAdultHidden } from "@/utils/adultFilter";
import { isAdultProject } from "@/lib/adultGenres";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import type { NotificationItem, SourceId, TerbaruFilters, UpdateItem } from "@/types/content";
import type { ReadHistoryItem } from "@/types/user";
import ComicDetailSkeleton from "@/components/ComicDetailSkeleton";

type FetchOptions = RequestInit & {
  signal?: AbortSignal;
};

interface TerbaruClientProps {
  initialData?: UpdateItem[];
  initialFilters?: TerbaruFilters | null;
  initialSource?: SourceId;
}

interface SourceResponse {
  data?: unknown;
  hasMore?: boolean;
  meta?: {
    hasNextPage?: boolean;
  };
}



const SOURCE_API_BASE_URL = "https://api.ryukomik.com";
const LISTING_CACHE_PREFIX = "rk_terbaru_listing_v4";
const GLOBAL_STATE_CACHE_KEY = "rk_terbaru_global_state_v1";
const LISTING_CACHE_TTL = 5 * 60 * 1000;
import { VALID_SOURCE_IDS, DEFAULT_SOURCE, sourceHasFilter } from "@/config/sources";
import { getAndClearPendingSource } from "@/store/pendingSource";
const VALID_SOURCES = VALID_SOURCE_IDS;
async function fetchJson<T = unknown>(url: string, options: FetchOptions = {}): Promise<T> {
  const res = await fetch(url, options);
  const contentType = res.headers.get("content-type") || "";

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} saat fetch ${url}`);
  }

  if (!contentType.includes("application/json")) {
    throw new Error(`Response bukan JSON saat fetch ${url}`);
  }

  return res.json();
}

function buildSourceUrl(source: SourceId, endpoint: string, params?: URLSearchParams) {
  const path = `${source}/${endpoint}`;
  const query = params?.toString();
  return `${SOURCE_API_BASE_URL}/${path}${query ? `?${query}` : ""}`;
}

function normalizeStoredSource(value: string | null, fallback: SourceId): SourceId {
  // Migrasikan pilihan aktif lama; rute konten Ikiru tetap dapat dibuka secara langsung.
  if (value === "ikiru") return "josei";
  return VALID_SOURCES.has(value as SourceId) ? (value as SourceId) : fallback;
}

function normalizeListingItems(items: unknown, source: SourceId): UpdateItem[] {
  if (!Array.isArray(items)) return [];

  return items
    .map((item): UpdateItem | null => {
      if (!item || typeof item !== "object") return null;
      const entry = item as Partial<UpdateItem>;
      const slug = typeof entry.slug === "string" ? entry.slug.trim() : "";
      const title = typeof entry.title === "string" ? entry.title.trim() : "";
      if (!slug || !title) return null;

      const itemSource = normalizeStoredSource(
        typeof entry.source === "string" ? entry.source : null,
        source,
      );

      return {
        slug,
        title,
        source: itemSource,
        image: typeof entry.image === "string" ? entry.image : "",
        info: typeof entry.info === "string" ? entry.info : "",
        type_genre: typeof entry.type_genre === "string" ? entry.type_genre : "",
        is_adult: entry.is_adult === true,
        chapter_terbaru:
          typeof entry.chapter_terbaru === "string" ? entry.chapter_terbaru : "",
      };
    })
    .filter((item): item is UpdateItem => Boolean(item));
}

type ProjectOwner = "all" | "ryukomik" | "scanlator";

function getListingCacheKey(
  source: SourceId,
  page: number,
  orderby: string,
  tipe: string,
  genre: string,
  genre2: string,
  status: string,
  owner?: string,
) {
  return [
    LISTING_CACHE_PREFIX,
    source,
    page,
    orderby || "-",
    tipe || "-",
    genre || "-",
    genre2 || "-",
    status || "-",
    owner || "-",
  ].join(":");
}

function isValidListingCache(data: unknown, source: SourceId): data is UpdateItem[] {
  return (
    Array.isArray(data) &&
    data.length > 0 &&
    data.every((item) => {
      if (!item || typeof item !== "object") return false;
      const entry = item as Partial<UpdateItem>;
      return (
        typeof entry.slug === "string" &&
        entry.slug.length > 0 &&
        typeof entry.title === "string" &&
        entry.title.length > 0 &&
        (!entry.source || entry.source === source)
      );
    })
  );
}

function readListingCache(key: string, source: SourceId): UpdateItem[] | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: number; data?: UpdateItem[] };
    if (!parsed.at || Date.now() - parsed.at > LISTING_CACHE_TTL) {
      sessionStorage.removeItem(key);
      return null;
    }
    if (!isValidListingCache(parsed.data, source)) {
      sessionStorage.removeItem(key);
      return null;
    }
    return normalizeListingItems(parsed.data, source);
  } catch {
    return null;
  }
}

function writeListingCache(key: string, source: SourceId, data?: UpdateItem[]) {
  const normalized = normalizeListingItems(data, source);
  if (!isValidListingCache(normalized, source)) return;
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data: normalized }));
  } catch {
    // Storage penuh/private mode: abaikan, network tetap jalan normal.
  }
}

export default function TerbaruPage({
  initialData = [],
  initialFilters = null,
  initialSource = DEFAULT_SOURCE,
}: TerbaruClientProps) {
  const initialListing = useMemo(
    () => normalizeListingItems(initialData, initialSource),
    [initialData, initialSource],
  );
  const [data, setData] = useState<UpdateItem[]>(initialListing);
  const [page, setPage] = useState(1);
  const pageRef = useRef(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const history = useHistoryStore((state) => state.history);
  const loadingRef = useRef(false);
  const { user } = useSupabaseUser();
  const userId = user?.id || null;
  const [showLogin, setShowLogin] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotif, setShowNotif] = useState(false);
  const router = useRouter();

  // ✅ REFS untuk dedupe & cleanup
  const abortRef = useRef<AbortController | null>(null);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);
  const restoredSourceRef = useRef<SourceId | null>(null);
  const restoredScrollYRef = useRef<number | null>(null);
  const skipNextStateSaveRef = useRef(false);
  const [navigatingHref, setNavigatingHref] = useState<string | null>(null);

  const [source, setSource] = useState<SourceId>(() => normalizeStoredSource(initialSource ?? null, DEFAULT_SOURCE));

  // ✅ AUTH: dedupe session fetch
  // ✅ NOTIFIKASI: cleanup channel saat unmount / user change
  const fetchNotifications = useCallback(async () => {
    if (!userId) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    try {
      const nextNotifications = await fetchCachedNotifications(userId);
      setNotifications(nextNotifications);
      setUnreadCount(nextNotifications.filter((n) => !n.is_read).length || 0);
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    }
  }, [userId]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchNotifications();
    }, 0);
    return () => window.clearTimeout(id);
  }, [fetchNotifications]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") void fetchNotifications();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [fetchNotifications]);

  const markAsRead = useCallback(async (tab: "notif" | "info" = "notif") => {
    if (unreadCount === 0 || !user?.id) return;

    try {
      if (tab === "info") {
        const announcementIds = notifications
          .filter((notification) => !notification.is_read && notification.type === "announcement")
          .map((notification) => notification.id);
        if (announcementIds.length) await markNotificationsRead(user.id, announcementIds);
        setNotifications((prev) => {
          const next = prev.map((notification) =>
            notification.type === TITLE_RUSH_EVENT_TYPE || notification.type === "announcement"
              ? { ...notification, is_read: true }
              : notification,
          );
          setUnreadCount(next.filter((notification) => !notification.is_read).length);
          return next;
        });
        return;
      }

      const unreadRegularIds = notifications
        .filter(
          (notification) =>
            !notification.is_read &&
            notification.type !== TITLE_RUSH_EVENT_TYPE &&
            notification.type !== "announcement" &&
            !String(notification.id).startsWith("title-rush-event-"),
        )
        .map((notification) => notification.id);

      if (!unreadRegularIds.length) return;

      await markNotificationsRead(user.id, unreadRegularIds);
      setNotifications((prev) => {
        const readIds = new Set(unreadRegularIds);
        const next = prev.map((notification) =>
          readIds.has(notification.id) ? { ...notification, is_read: true } : notification,
        );
        setUnreadCount(next.filter((notification) => !notification.is_read).length);
        return next;
      });
    } catch (error) {
      console.error("Failed to mark notifications as read:", error);
    }
  }, [notifications, unreadCount, user]);

  const [targetSource, setTargetSource] = useState<SourceId | null>(null);
  const [showFilter, setShowFilter] = useState(false);
  const [filters, setFilters] = useState<TerbaruFilters | null>(initialFilters);
  const [orderby, setOrderby] = useState("modified");
  const [tipe, setTipe] = useState("");
  const [genre, setGenre] = useState("");
  const [genre2, setGenre2] = useState("");
  const [status, setStatus] = useState("");
  // Pemisah katalog Project: semua / milik Ryukomik / milik scanlator.
  const [projectOwner, setProjectOwner] = useState<ProjectOwner>("all");
  const initialListingUsedRef = useRef(initialListing.length > 0);
  const dataLengthRef = useRef(initialListing.length);

  useEffect(() => {
    dataLengthRef.current = data.length;
  }, [data.length]);

  // ✅ RESTORE GLOBAL STATE ON MOUNT
  useEffect(() => {
    try {
      // 1. Pending source from home page "View All" buttons (highest priority)
      const pending = getAndClearPendingSource();
      if (pending && VALID_SOURCES.has(pending as SourceId)) {
        localStorage.setItem("source", pending);
        sessionStorage.removeItem(GLOBAL_STATE_CACHE_KEY);
        return; // Skip sessionStorage restore — init useEffect will handle source switch
      }

      // 2. Fall back to sessionStorage cache
      const cachedState = sessionStorage.getItem(GLOBAL_STATE_CACHE_KEY);
      if (cachedState) {
        const parsed = JSON.parse(cachedState);
        const age = Date.now() - parsed.timestamp;

        const cachedSource = normalizeStoredSource(parsed.source ?? null, source);
        const asString = (value: unknown, fallback: string) =>
          typeof value === "string" ? value : fallback;
        // Restore apa adanya selama cache masih segar — JANGAN dibandingkan
        // dengan state saat ini. Dulu ada syarat `parsed.genre === genre` dsb.;
        // di mount pertama semua state masih default (""), jadi syarat itu selalu
        // gagal tiap kali kembali dari halaman komik: genre pilihan, daftar
        // tersaring, dan posisi scroll ikut batal direstore, lalu cache ditimpa
        // state default sehingga filter benar-benar hilang.
        if (age < LISTING_CACHE_TTL && parsed.data && Array.isArray(parsed.data)) {
          const restoredData = normalizeListingItems(parsed.data, cachedSource);
          const restoredPage = Number(parsed.page) || 1;
          restoredSourceRef.current = cachedSource;
          restoredScrollYRef.current = Math.max(0, Number(parsed.scrollY) || 0);
          skipNextStateSaveRef.current = true;
          setSource(cachedSource);
          setData(restoredData);
          setPage(restoredPage);
          pageRef.current = restoredPage;
          dataLengthRef.current = restoredData.length;
          // Filter ikut dipulihkan dengan setter mentah (tanpa resetListing) supaya
          // tidak memicu refetch — data hasil filter sudah tersimpan di cache.
          setOrderby(asString(parsed.orderby, "modified"));
          setTipe(asString(parsed.tipe, ""));
          setGenre(asString(parsed.genre, ""));
          setGenre2(asString(parsed.genre2, ""));
          setStatus(asString(parsed.status, ""));
        }
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run only on mount

  // ✅ SCROLL SETELAH DATA SELESAI DIRENDER
  // ✅ SAVE SCROLL POSITION
  // ✅ SAVE GLOBAL STATE WHEN IT CHANGES
  useEffect(() => {
    if (data.length === 0) return;
    if (skipNextStateSaveRef.current) {
      skipNextStateSaveRef.current = false;
      return;
    }
    try {
      const state = {
        data,
        page,
        source,
        orderby,
        tipe,
        genre,
        genre2,
        status,
        scrollY: window.scrollY,
        timestamp: Date.now()
      };
      sessionStorage.setItem(GLOBAL_STATE_CACHE_KEY, JSON.stringify(state));
    } catch {}
  }, [data, page, source, orderby, tipe, genre, genre2, status]);

  // Filter selalu mengikuti source aktif. Source tanpa endpoint filter tidak
  // menampilkan pilihan milik source lain.
  useEffect(() => {
    const controller = new AbortController();
    // Jangan pernah tampilkan opsi milik source sebelumnya sambil menunggu
    // endpoint filter source yang baru selesai dimuat.
    setFilters(null);

    async function getFilters() {
      try {
        if (!sourceHasFilter(source)) {
          return;
        }
        const url = source === "project"
          ? "/api/project/filters"
          : buildSourceUrl(source, "filters");
        const json = await fetchJson<{ data?: TerbaruFilters }>(url, {
          signal: controller.signal,
        });
        setFilters(json.data ?? null);
      } catch (e) {
        if (!(e instanceof DOMException && e.name === "AbortError")) {
          console.error("Gagal ambil filter:", e);
        }
      }
    }

    getFilters();
    return () => controller.abort();
  }, [source]);

  const extractChapter = useCallback((text?: string, slug?: string) => {
    let raw = "";

    // 1. Ambil dari text dulu jika mengandung kata "Chapter" atau "Ch"
    if (text) {
      const match = text.match(/(?:chapter|ch)\s*(\d+(\.\d+)?)/i);
      if (match) {
        raw = match[1];
      } else {
        // Jika text hanya mengandung angka di akhir (biasanya "Judul 01")
        const endMatch = text.match(/(\d+(\.\d+)?)$/);
        if (endMatch) {
          raw = endMatch[1];
        }
      }
    }

    // 2. Fallback dari slug
    if (!raw && slug) {
      // Cari pola "chapter-X" atau "ch-X"
      const match = slug.match(/(?:chapter|ch)[-/](\d+(\.\d+)?)/i);
      if (match) {
        raw = match[1];
      } else {
        // Fallback: ambil angka terakhir di slug jika ada
        const lastNumMatch = slug.match(/(\d+)(?!.*\d)/);
        if (lastNumMatch) {
          raw = lastNumMatch[1];
        }
      }
    }

    // 🔥 POTONG ANGKA SETELAH TITIK
    if (raw.includes(".")) {
      raw = raw.split(".")[0];
    }

    // Hapus leading zero (misal "01" -> "1")
    if (raw) {
      const num = parseInt(raw, 10);
      if (!isNaN(num)) {
        return `Ch. ${num}`;
      }
    }

    return raw ? `Ch. ${raw}` : "Ch. 1";
  }, []);

  // ✅ MEMOIZE getLastRead
  const getLastRead = useCallback((comicSlug: string) => {
    const item = history.find((h) => h.comicSlug === comicSlug);
    if (!item) return null;
    return {
      ...item,
      lastChapter: extractChapter(item.lastChapter, item.lastChapterSlug),
    };
  }, [history, extractChapter]);

  const handleComicNavigate = useCallback((href: string) => {
    setNavigatingHref(href);
    try {
      sessionStorage.setItem(GLOBAL_STATE_CACHE_KEY, JSON.stringify({
        data,
        page,
        source,
        orderby,
        tipe,
        genre,
        genre2,
        status,
        scrollY: window.scrollY,
        timestamp: Date.now(),
      }));
    } catch {}
  }, [data, page, source, orderby, tipe, genre, genre2, status]);

  // Pulihkan posisi hanya setelah snapshot daftar selesai dirender dan tinggi
  // dokumen cukup. Ini membuat Back dari detail konsisten untuk semua source.
  useEffect(() => {
    const targetY = restoredScrollYRef.current;
    if (targetY === null || data.length === 0) return;

    let frame = 0;
    let raf = 0;
    const restore = () => {
      const canReachTarget = document.documentElement.scrollHeight >= targetY + window.innerHeight;
      if (canReachTarget || frame >= 60) {
        window.scrollTo({ top: targetY, left: 0, behavior: "instant" });
        restoredScrollYRef.current = null;
        return;
      }
      frame += 1;
      raf = window.requestAnimationFrame(restore);
    };
    raf = window.requestAnimationFrame(restore);
    return () => window.cancelAnimationFrame(raf);
  }, [data, source]);

  const resetListing = useCallback(() => {
    setData([]);
    setPage(1);
    pageRef.current = 1;
    setHasMore(true);
  }, []);

  useEffect(() => {
    if (initialListing.length === 0) return;
    const key = getListingCacheKey(
      initialSource,
      1,
      "modified",
      "",
      "",
      "",
      "",
    );
    writeListingCache(key, initialSource, initialListing);
  }, [initialListing, initialSource]);

  const isInitialized = useRef(false);

  // ✅ FETCH DATA: cache + abort + dedupe
  const fetchData = useCallback(async (p: number, currentSource: SourceId = source) => {
    if (p !== 1 && loadingRef.current) return;

    const cacheKey = getListingCacheKey(
      currentSource,
      p,
      orderby,
      tipe,
      genre,
      genre2,
      status,
      currentSource === "project" ? projectOwner : "-",
    );
    // Cache listing Project bisa berisi seri 18+ (dibuat saat toggle mati),
    // jadi jangan dipakai saat filter 18+ aktif.
    const cached =
      currentSource === "project" && isAdultHidden()
        ? null
        : readListingCache(cacheKey, currentSource);
    if (cached?.length) {
      setData((prev) => {
        if (p === 1) return cached;
        const existingSlugs = new Set(prev.map((item) => item.slug));
        const newData = cached.filter((item) => !existingSlugs.has(item.slug));
        return [...prev, ...newData];
      });
      setHasMore(true);
      setLoading(false);
      loadingRef.current = false;
      return;
    }

    // Abort request sebelumnya
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    abortRef.current = controller;

    loadingRef.current = true;
    setLoading(true);
    setError(false);

    try {
      let url = "";
      const params = new URLSearchParams();
      params.append("page", String(p));
      const filterActive = Boolean(
        tipe || genre || genre2 || status || (orderby && orderby !== "modified")
      );
      if (sourceHasFilter(currentSource)) {
        if (orderby) params.append("orderby", orderby);
        if (tipe) params.append("tipe", tipe);
        if (genre) params.append("genre", genre);
        if (genre2) params.append("genre2", genre2);
        if (status) params.append("status", status);
      }
      // Project: pisahkan katalog Ryukomik vs scanlator.
      if (currentSource === "project" && projectOwner !== "all") {
        params.set("owner", projectOwner);
      }

      switch (currentSource) {
        case "komiku":
          url = buildSourceUrl("komiku", "pustaka-filter", params);
          break;
        case "komikid":
          url = buildSourceUrl("komikid", filterActive ? "pustaka-filter" : "pustaka", params);
          break;
        case "josei":
          url = buildSourceUrl("josei", filterActive ? "pustaka-filter" : "pustaka", params);
          break;
        case "kiryuu":
          // pustaka-filter tidak membawa chapter_terbaru (hanya field WP REST),
          // jadi tanpa filter pakai pustaka yang punya info chapter di kartu.
          url = buildSourceUrl("kiryuu", filterActive ? "pustaka-filter" : "pustaka", params);
          break;
        case "luvyaa":
          url = buildSourceUrl("luvyaa", filterActive ? "pustaka-filter" : "pustaka", params);
          break;
        case "vt":
          url = buildSourceUrl("vt", filterActive ? "pustaka-filter" : "pustaka", params);
          break;
        case "sekte":
          url = buildSourceUrl("sekte", "pustaka-filter", params);
          break;
        case "doujindesu":
          url = buildSourceUrl("doujindesu", "pustaka-filter", params);
          break;
        case "meionovels":
          url = buildSourceUrl("meionovels", "pustaka", params);
          break;
        case "project":
          url = `/api/project/pustaka?${params.toString()}`;
          break;
        default:
          console.error("Unknown source:", currentSource);
          loadingRef.current = false;
          setLoading(false);
          return;
      }

      const json = await fetchJson<SourceResponse>(url, {
        signal: controller.signal,
      });

      if (requestId !== requestIdRef.current) return;

      // Seri Project menandai dewasa lewat genre (18+/Mature/Ecchi). Saring
      // sebelum dinormalisasi supaya kartu 18+ tidak muncul saat toggle aktif.
      const hideAdultNow = isAdultHidden();
      const rawData = Array.isArray(json.data) ? json.data : [];
      const visibleRaw =
        currentSource === "project" && hideAdultNow
          ? rawData.filter((row: Record<string, unknown>) => !isAdultProject(row))
          : rawData;

      const nextData = normalizeListingItems(visibleRaw as never, currentSource);

      if (nextData.length > 0) {
        if (!(currentSource === "project" && hideAdultNow)) {
          writeListingCache(cacheKey, currentSource, nextData);
        }
        setData((prev) => {
          if (p === 1) return nextData;
          const existingSlugs = new Set(prev.map((item) => item.slug));
          const newData = nextData.filter((item) => !existingSlugs.has(item.slug));
          return [...prev, ...newData];
        });
        setHasMore(json.hasMore ?? json.meta?.hasNextPage ?? nextData.length > 0);
      } else {
        setHasMore(false);
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        console.error("Fetch error:", e);
        setError(true);
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        loadingRef.current = false;
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    }
  }, [source, orderby, tipe, genre, genre2, status, projectOwner]);

  // ✅ SCROLL: debounce + cleanup
  useEffect(() => {
    const handleScroll = () => {
      if (scrollTimeoutRef.current) return;

      scrollTimeoutRef.current = setTimeout(() => {
        scrollTimeoutRef.current = null;

        const bottom =
          window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 200;

        if (bottom && !loadingRef.current && hasMore && !error) {
          const nextPage = pageRef.current + 1;
          pageRef.current = nextPage;
          setPage(nextPage);
          fetchData(nextPage);
        }
      }, 150); // Debounce 150ms
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, [hasMore, fetchData, error]);

  // ✅ RESET & FETCH saat filter/source berubah
  useEffect(() => {
    let activeSource = source;

    if (!isInitialized.current) {
      isInitialized.current = true;
      if (restoredSourceRef.current) {
        activeSource = restoredSourceRef.current;
        if (source !== activeSource) setSource(activeSource);
      } else {
        const savedSource = normalizeStoredSource(localStorage.getItem("source"), initialSource);
        if (savedSource !== initialSource) {
          activeSource = savedSource;
          resetListing();
          setSource(savedSource || DEFAULT_SOURCE);
        }
      }
    }

    if (
      restoredSourceRef.current === activeSource &&
      dataLengthRef.current > 0
    ) {
      restoredSourceRef.current = null;
      initialListingUsedRef.current = false;
      return;
    }

    const canUseInitialListing =
      initialListingUsedRef.current &&
      dataLengthRef.current > 0 &&
      activeSource === initialSource &&
      orderby === "modified" &&
      !tipe &&
      !genre &&
      !genre2 &&
      !status;

    if (canUseInitialListing) {
      initialListingUsedRef.current = false;
      return;
    }

    initialListingUsedRef.current = false;

    fetchData(1, activeSource);

    // Cleanup abort saat unmount/dependency change
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
    };
  }, [source, initialSource, orderby, tipe, genre, genre2, status, projectOwner, fetchData, resetListing]);

  // ✅ LOCALSTORAGE
  useEffect(() => {
    localStorage.setItem("source", source);
  }, [source]);

  useEffect(() => {
    const clearPendingNavigation = () => {
      setNavigatingHref(null);
    };
    clearPendingNavigation();
    window.addEventListener("pageshow", clearPendingNavigation);
    window.addEventListener("popstate", clearPendingNavigation);
    return () => {
      window.removeEventListener("pageshow", clearPendingNavigation);
      window.removeEventListener("popstate", clearPendingNavigation);
    };
  }, []);

  const [showAgeModal, setShowAgeModal] = useState(false);
  const [isAdult, setIsAdult] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsAdult(localStorage.getItem("isAdult") === "true");
    }
  }, []);

  const handleAgeConfirm = () => {
    localStorage.setItem("isAdult", "true");
    setIsAdult(true);
    setShowAgeModal(false);

    if (!user) {
      setShowLogin(true);
      return;
    }

    if (targetSource) {
      if (targetSource === source) {
        if (data.length === 0 && !loadingRef.current) {
          fetchData(1, targetSource);
        }
      } else {
        resetListing();
        setSource(targetSource);
      }
      setTargetSource(null);
    }
  };

  // ✅ FIX: changeSource tidak didefinisikan sebelumnya, ganti dengan setSource
  useEffect(() => {
    if (user && targetSource) {
      const timer = setTimeout(() => {
        if (targetSource === source) {
          if (dataLengthRef.current === 0 && !loadingRef.current) {
            fetchData(1, targetSource);
          }
        } else {
          resetListing();
          setSource(targetSource);
        }
        setTargetSource(null);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [user, targetSource, source, fetchData, resetListing]);

  const resetFilterState = useCallback(() => {
    setOrderby("modified");
    setTipe("");
    setGenre("");
    setGenre2("");
    setStatus("");
  }, []);

  const handleSourceChange = useCallback((nextSource: SourceId) => {
    if (nextSource === source) {
      if (dataLengthRef.current === 0 && !loadingRef.current) {
        fetchData(1, nextSource);
      }
      return;
    }

    resetFilterState();
    resetListing();
    restoredScrollYRef.current = null;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    setSource(nextSource);
  }, [fetchData, resetFilterState, resetListing, source]);

  return (
    <div className="rk-page rk-app-surface">
      <HeaderBar
        user={user}
        showFilter={showFilter}
        setShowFilter={setShowFilter}
        setShowLogin={setShowLogin}
        onSearch={(e) => {
          e.preventDefault();
          const searchInput = e.currentTarget.elements.namedItem("search");
          const q = searchInput instanceof HTMLInputElement ? searchInput.value.trim() : "";
          if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
        }}
        source={source}
        setSource={handleSourceChange}
        setShowAgeModal={setShowAgeModal}
        isAdult={isAdult}
        setTargetSource={setTargetSource}
      >
        <NotificationDropdown
          user={user}
          notifications={notifications}
          unreadCount={unreadCount}
          showNotif={showNotif}
          setShowNotif={setShowNotif}
          markAsRead={markAsRead}
          refreshNotifications={fetchNotifications}
        />
      </HeaderBar>

      {showAgeModal && (
        <AgeModal
          onConfirm={handleAgeConfirm}
          onClose={() => setShowAgeModal(false)}
        />
      )}

      {navigatingHref && <ComicDetailSkeleton overlay />}

      <main className="rk-shell px-4 pt-20 pb-24">
      <FilterPanel
        showFilter={showFilter}
        filters={filters || {}}
        tipe={tipe}
        status={status}
        genre={genre}
        genre2={genre2}
        setTipe={(nextTipe) => {
          resetListing();
          setTipe(nextTipe);
          setShowFilter(false);
        }}
        setStatus={(nextStatus) => {
          resetListing();
          setStatus(nextStatus);
          setShowFilter(false);
        }}
        setGenre={(nextGenre) => {
          resetListing();
          setGenre(nextGenre);
          setShowFilter(false);
        }}
        setGenre2={(nextGenre2) => {
          resetListing();
          setGenre2(nextGenre2);
          setShowFilter(false);
        }}
        setOrderby={(nextOrderby) => {
          resetListing();
          setOrderby(nextOrderby);
          setShowFilter(false);
        }}
        setPage={setPage}
        setData={setData}
        setHasMore={setHasMore}
        fetchData={fetchData}
      />

      {/* Project: pisahkan katalog Ryukomik (upload sendiri) vs scanlator */}
      {source === "project" && (
        <div className="mb-3 flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 text-[11px] font-bold">
          {([
            ["all", "Semua Project"],
            ["ryukomik", "Ryukomik"],
            ["scanlator", "Scanlator"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (projectOwner === id) return;
                resetListing();
                setProjectOwner(id);
              }}
              className={`flex-1 rounded-lg px-3 py-2 transition active:scale-[0.98] ${
                projectOwner === id
                  ? "bg-[var(--accent-2)] text-black"
                  : "text-white/45 hover:text-white/70"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div
        key={`${source}:${orderby}:${tipe}:${genre}:${genre2}:${status}:${projectOwner}`}
        className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6"
      >
        {data.map((item, i) => (
          <ComicCard
            key={`${item.source || source}:${item.slug || i}`}
            item={item}
            lastRead={getLastRead(item.slug)}
            source={source}
            onNavigate={handleComicNavigate}
          />
        ))}

        {loading &&
          Array.from({ length: 9 }).map((_, i) => <SkeletonCard key={i} />)}

        {error && (
          <div className="col-span-full py-8 text-center flex flex-col items-center justify-center">
            <p className="text-red-400 mb-3">Gagal memuat data. Silakan coba lagi.</p>
            <button
              onClick={() => fetchData(page, source)}
              className="px-4 py-2 bg-red-500/10 text-red-500 rounded-lg hover:bg-red-500/20 font-medium transition-colors"
            >
              Coba Lagi
            </button>
          </div>
        )}
      </div>

      {!loading && !error && data.length === 0 && (
         <div className="py-12 text-center text-white/50">
           Data tidak ditemukan
         </div>
      )}
      </main>

      {showNotif && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowNotif(false)}
        />
      )}

      {showLogin && <LoginModal close={() => setShowLogin(false)} />}
    </div>
  );
}
