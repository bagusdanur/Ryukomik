"use client";


import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { loadCachedRole } from "@/utils/roleCache";
import { clearLocalSessionCache } from "@/lib/auth/getSession";
import { clearCachedProfile } from "@/utils/profileCache";
import {
  FiActivity,
  FiAward,
  FiBell,
  FiBookOpen,
  FiDatabase,
  FiExternalLink,
  FiFlag,
  FiGift,
  FiGrid,
  FiHardDrive,
  FiHome,
  FiKey,
  FiLogOut,
  FiMenu,
  FiMessageCircle,
  FiPenTool,
  FiSearch,
  FiShield,
  FiSmartphone,
  FiUsers,
  FiVolume2,
  FiX,
  FiZap,
} from "react-icons/fi";
import DashboardHomeTab from "@/components/dashboard/DashboardHomeTab";
import SourceHealthTab from "@/components/dashboard/SourceHealthTab";
import UsersTab from "@/components/dashboard/UsersTab";
import PremiumCodesTab from "@/components/dashboard/PremiumCodesTab";
import RequestsTab from "@/components/dashboard/RequestsTab";
import MarathonTab from "@/components/dashboard/MarathonTab";
import CommentsModerationTab from "@/components/dashboard/CommentsModerationTab";
import EventRewardsTab, {
  type TitleRushWinner,
} from "@/components/dashboard/EventRewardsTab";
import ApkSettingsTab, {
  type ApkSettingsForm,
} from "@/components/dashboard/ApkSettingsTab";
import QuickAdsTab, {
  type AdsConfigForm,
} from "@/components/dashboard/QuickAdsTab";
import ProjectTab from "@/components/dashboard/ProjectTab";
import ProjectDbTab from "@/components/dashboard/ProjectDbTab";
import BackupTab from "@/components/dashboard/BackupTab";
import ScanlatorTab from "@/components/dashboard/ScanlatorTab";
import RewardsTab from "@/components/dashboard/RewardsTab";
import AnnouncementsTab from "@/components/dashboard/AnnouncementsTab";
import SocialModerationTab from "@/components/dashboard/SocialModerationTab";
import { Avatar } from "@/components/dashboard/dashboardUtils";
import { getSession } from "@/lib/auth/getSession";
import { logoutEverywhere } from "@/lib/auth/logout";


// ── constants ──────────────────────────────────────────────────────────────
const PER_PAGE = 20;

type DashboardPage =
  | "dashboard"
  | "users"
  | "requests"
  | "source-health"
  | "comments"
  | "events"
  | "apk"
  | "quick-ads"
  | "codes"
  | "project"
  | "announcements"
  | "marathon"
  | "project-db"
  | "backup"
  | "scanlator"
  | "rewards"
  | "social";

const DASHBOARD_PAGES: DashboardPage[] = ["dashboard", "users", "requests", "source-health", "comments", "events", "apk", "quick-ads", "codes", "project", "announcements", "marathon", "project-db", "backup", "scanlator", "rewards", "social"];


type AdminUser = User & {
  role?: string | null;
  username?: string | null;
  avatar_url?: string | null;
};

type PremiumCode = {
  id: string;
  code: string;
  used?: boolean;
  duration_days: number;
  created_at: string;
  used_at?: string | null;
  used_by?: string | null;
};

type DashboardUser = {
  id: string;
  username?: string | null;
  avatar_url?: string | null;
  is_premium?: boolean;
  role?: string | null;
  level?: number | null;
  xp?: number | null;
  created_at?: string | null;
  premium_until?: string | null;
};

type PremiumRequest = {
  id: string;
  user_id?: string | null;
  status: string;
  name?: string | null;
  proof_url: string;
  package_name?: string | null;
  duration_days?: number | null;
  amount?: number | null;
  sk_agreed?: boolean | null;
  sk_agreed_at?: string | null;
  created_at: string;
  profiles?: {
    username?: string | null;
    avatar_url?: string | null;
  } | null;
};

export type PaymentTransaction = {
  id: string;
  order_id: string;
  amount: number;
  status: string;
  payment_method?: string | null;
  package_name: string;
  duration_days: number;
  created_at: string;
  profiles?: {
    username?: string | null;
    avatar_url?: string | null;
  } | null;
};

type ModeratedComment = {
  id: string;
  content?: string | null;
  slug?: string | null;
  chapter?: string | number | null;
  author_name?: string | null;
  avatar_url?: string | null;
  created_at?: string | null;
  is_spoiler?: boolean;
  user_id?: string | null;
};

type SourceHealth = {
  checkedAt?: string;
  degraded?: number;
  sources?: Array<{
    id: string;
    label: string;
    ok?: boolean;
    imageProxy?: string;
    status?: string | number;
    latencyMs?: number;
    itemCount?: number;
    empty?: boolean;
    error?: string;
    endpoint: string;
  }>;
  error?: string;
};

type ActivityToday = {
  recent: unknown[];
  topChapters: Array<{ slug: string; count: number }>;
  topUsers: Array<{
    userId: string;
    count: number;
    profile?: { username?: string | null; avatar_url?: string | null } | null;
  }>;
};

// ── helpers ────────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user: authUser, loading: authLoading } = useSupabaseUser();
  const [authed, setAuthed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [page, setPage] = useState<DashboardPage>(() => {
    const urlPage = searchParams.get("page");
    const validPages = DASHBOARD_PAGES;
    return validPages.includes(urlPage as DashboardPage) ? (urlPage as DashboardPage) : "dashboard";
  });
  const [premiumCodes, setPremiumCodes] = useState<PremiumCode[]>([]);
  const [codeDays, setCodeDays] = useState(30);
  const [codesLoading, setCodesLoading] = useState(false);
  const [copied, setCopied] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [menuSearch, setMenuSearch] = useState("");

  // comments moderation
  const [comments, setComments] = useState<ModeratedComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentFilter, setCommentFilter] = useState("all"); // all | spoiler
  const [commentSearch, setCommentSearch] = useState("");
  const [commentPage, setCommentPage] = useState(1);
  const [commentTotal, setCommentTotal] = useState(0);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);

  // stats
  const [stats, setStats] = useState({
    totalUsers: 0,
    premiumUsers: 0,
    commentsToday: 0, // ← tambah ini
    readsToday: 0, // ← tambah ini
    totalComments: 0, // ← opsional (untuk sub-label)
    totalReads: 0,
  });

  // users table
  const [users, setUsers] = useState<DashboardUser[]>([]);
  const [userTotal, setUserTotal] = useState(0);
  const [userPage, setUserPage] = useState(1);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [usersLoading, setUsersLoading] = useState(false);

  // premium requests
  const [requests, setRequests] = useState<PremiumRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [requestFilter, setRequestFilter] = useState("all");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [proofModal, setProofModal] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  // auto transactions
  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransaction[]>([]);
  const [paymentTransactionsLoading, setPaymentTransactionsLoading] = useState(false);
  const [paymentTransactionsError, setPaymentTransactionsError] = useState<string | null>(null);
  const [paymentTransactionsFilter, setPaymentTransactionsFilter] = useState("all");

  const [sourceHealth, setSourceHealth] = useState<SourceHealth | null>(null);
  const [sourceHealthLoading, setSourceHealthLoading] = useState(false);
  const [healthNotice, setHealthNotice] = useState("");
  const [imageProxyTestUrl, setImageProxyTestUrl] = useState("");
  const [cacheSourcePath, setCacheSourcePath] = useState("/api/source/sekte/pustaka?page=1");
  const [chapterRefreshPath, setChapterRefreshPath] = useState(
    "/chapter/komiku/solo-leveling-chapter-152",
  );
  const [chapterRefreshLoading, setChapterRefreshLoading] = useState(false);
  const [activityToday, setActivityToday] = useState<ActivityToday>({
    recent: [],
    topChapters: [],
    topUsers: [],
  });
  const [activityLoading, setActivityLoading] = useState(false);
  const [eventWinners, setEventWinners] = useState<TitleRushWinner[]>([]);
  const [eventWeekStart, setEventWeekStart] = useState("");
  const [eventCurrentWeek, setEventCurrentWeek] = useState("");
  const [eventWeeks, setEventWeeks] = useState<string[]>([]);
  const [eventLoading, setEventLoading] = useState(false);
  const [eventAwarding, setEventAwarding] = useState(false);
  const [eventDeleting, setEventDeleting] = useState(false);
  const [eventNotice, setEventNotice] = useState("");
  const [eventDebugAward, setEventDebugAward] = useState(false);
  const [titleRushEnabled, setTitleRushEnabled] = useState(true);
  const [titleRushStatusLoading, setTitleRushStatusLoading] = useState(false);
  const [apkSettings, setApkSettings] = useState<ApkSettingsForm>({
    downloadUrl: "",
    version: "",
    changelog: "",
    enabled: true,
    updated_at: null,
  });
  const [apkSettingsLoading, setApkSettingsLoading] = useState(false);
  const [apkSettingsSaving, setApkSettingsSaving] = useState(false);
  const [apkSettingsNotice, setApkSettingsNotice] = useState("");

  const [adsConfig, setAdsConfig] = useState<AdsConfigForm>({
    masterEnabled: true,
    validationMode: "bebas",
    allowedHosts: [],
    providers: [],
    updatedAt: null,
    updatedBy: null,
    hasPrevious: false,
  });
  const [adsLoading, setAdsLoading] = useState(false);
  const [adsSaving, setAdsSaving] = useState(false);
  const [adsRolling, setAdsRolling] = useState(false);
  const [adsNotice, setAdsNotice] = useState("");

  const getAdminToken = useCallback(async () => {
    const { data } = await getSession();
    return data.session?.access_token || "";
  }, []);

  const fetchDashboardSummary = useCallback(async () => {
    const token = await getAdminToken();
    if (!token) return;

    const res = await fetch("/api/admin/dashboard-summary", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error || "Gagal memuat dashboard.");

    setStats(json.stats);
    setPendingCount(json.pendingCount || 0);
    setActivityToday(json.activityToday || { recent: [], topChapters: [], topUsers: [] });
  }, [getAdminToken]);

  const fetchStats = useCallback(async () => {
    await fetchDashboardSummary();
  }, [fetchDashboardSummary]);

  // ── init ──────────────────────────────────────────────────────────────
  const init = useCallback(async () => {
    if (authLoading) return;

    // Ambil sesi TERBARU dari server. Cache 4 menit bisa menyimpan akun lama
    // setelah logout/ganti akun — itu yang membuat admin tetap ditolak.
    clearLocalSessionCache();
    const { data: freshSession } = await getSession().catch(() => ({ data: { session: null } }));
    const currentUser = freshSession.session?.user ?? authUser;
    if (!currentUser) return setLoading(false);

    const role = await loadCachedRole(currentUser.id, { force: true }).catch(() => null);
    if (!role?.isAdmin) return setLoading(false);

    setAdminUser({
      ...currentUser,
      role: role.role,
      username:
        currentUser.user_metadata?.username ||
        currentUser.user_metadata?.full_name ||
        currentUser.user_metadata?.name ||
        currentUser.email ||
        "Admin",
      avatar_url: currentUser.user_metadata?.avatar_url || null,
    });
    setAuthed(true);
    await fetchDashboardSummary();
    setLoading(false);
  }, [authLoading, authUser, fetchDashboardSummary]);

  useEffect(() => {
    init();
  }, [init]);

  // Sync page state with URL on back/forward navigation
  useEffect(() => {
    const validPages = DASHBOARD_PAGES;
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const urlPage = params.get("page");
      const resolved = validPages.includes(urlPage as DashboardPage) ? (urlPage as DashboardPage) : "dashboard";
      setPage(resolved);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Keep the selected dashboard tab in sync with the URL, including hard refreshes
  // and navigation performed by Next.js rather than the browser history.
  useEffect(() => {
    const urlPage = searchParams.get("page");
    const validPages = DASHBOARD_PAGES;
    const resolved = validPages.includes(urlPage as DashboardPage) ? (urlPage as DashboardPage) : "dashboard";
    setPage((current) => current === resolved ? current : resolved);
  }, [searchParams]);

  const fetchComments = useCallback(async () => {
    setCommentsLoading(true);
    try {
      const token = await getAdminToken();
      if (!token) return;

      const params = new URLSearchParams({
        page: String(commentPage),
        filter: commentFilter,
      });
      const trimmedSearch = commentSearch.trim();
      if (trimmedSearch) params.set("search", trimmedSearch);

      const res = await fetch(`/api/admin/comments?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat komentar.");

      setComments(json?.comments ?? []);
      setCommentTotal(json?.total ?? 0);
    } finally {
      setCommentsLoading(false);
    }
  }, [commentPage, commentFilter, commentSearch, getAdminToken]);

  useEffect(() => {
    if (authed && page === "comments") fetchComments();
  }, [authed, page, fetchComments]);

  async function deleteComment(id: string) {
    if (!confirm("Hapus komentar ini?")) return;
    setDeleteLoading(id);
    try {
      // Hapus lewat API server (bukan langsung ke Supabase dari browser) supaya
      // cache komentar per-slug di server ikut di-invalidasi — kalau tidak,
      // komentar hasil moderasi bisa tampil basi sampai TTL cache habis.
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      const res = await fetch("/api/comments", {
        method: "DELETE",
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ id }),
      });
      const payload = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        alert("Gagal hapus: " + (payload?.error || res.statusText));
        return;
      }
      await fetchComments();
    } finally {
      setDeleteLoading(null);
    }
  }

  // ── stats ─────────────────────────────────────────────────────────────
  const fetchActivityToday = useCallback(async () => {
    setActivityLoading(true);
    try {
      await fetchDashboardSummary();
    } finally {
      setActivityLoading(false);
    }
  }, [fetchDashboardSummary]);

  useEffect(() => {
    if (authed && page === "dashboard") fetchActivityToday();
  }, [authed, page, fetchActivityToday]);

  const fetchEventWinners = useCallback(async (weekStart?: string) => {
    setEventLoading(true);
    setEventNotice("");
    try {
      const token = await getAdminToken();
      if (!token) {
        setEventNotice("Login admin diperlukan.");
        return;
      }

      const selectedWeek = weekStart || eventWeekStart;
      const endpoint = selectedWeek
        ? `/api/admin/title-rush-rewards?week_start=${encodeURIComponent(selectedWeek)}`
        : "/api/admin/title-rush-rewards";
      const res = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = await res.json();

      if (!res.ok) {
        setEventNotice(json?.error || "Gagal mengambil pemenang.");
        return;
      }

      setEventWinners(Array.isArray(json?.winners) ? json.winners : []);
      setEventWeeks(Array.isArray(json?.weeks) ? json.weeks : []);
      setEventWeekStart(json?.weekStart || json?.week_start || "");
      setEventCurrentWeek(json?.current_week || "");
    } catch (error) {
      setEventNotice(error instanceof Error ? error.message : "Gagal mengambil pemenang.");
    } finally {
      setEventLoading(false);
    }
  }, [eventWeekStart, getAdminToken]);

  const fetchTitleRushStatus = useCallback(async () => {
    setTitleRushStatusLoading(true);
    try {
      const token = await getAdminToken();
      if (!token) return;

      const res = await fetch("/api/admin/title-rush-status", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = await res.json();

      if (res.ok) {
        setTitleRushEnabled(json?.enabled !== false);
      } else if (json?.error) {
        setEventNotice(json.error);
      }
    } finally {
      setTitleRushStatusLoading(false);
    }
  }, [getAdminToken]);

  const toggleTitleRushStatus = useCallback(async () => {
    setTitleRushStatusLoading(true);
    setEventNotice("");
    try {
      const nextEnabled = !titleRushEnabled;
      const token = await getAdminToken();
      if (!token) {
        setEventNotice("Login admin diperlukan.");
        return;
      }

      const res = await fetch("/api/admin/title-rush-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      const json = await res.json();

      if (!res.ok) {
        setEventNotice(json?.error || "Gagal update status event.");
        return;
      }

      setTitleRushEnabled(json?.enabled !== false);
      setEventNotice(json?.message || "Status event diperbarui.");
    } catch (error) {
      setEventNotice(error instanceof Error ? error.message : "Gagal update status event.");
    } finally {
      setTitleRushStatusLoading(false);
    }
  }, [getAdminToken, titleRushEnabled]);

  const selectEventWeek = useCallback((weekStart: string) => {
    setEventWeekStart(weekStart);
    void fetchEventWinners(weekStart);
  }, [fetchEventWinners]);

  const awardEventWinners = useCallback(async () => {
    setEventAwarding(true);
    setEventNotice("");
    try {
      const token = await getAdminToken();
      if (!token) {
        setEventNotice("Login admin diperlukan.");
        return;
      }

      const res = await fetch("/api/admin/title-rush-rewards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          week_start: eventWeekStart,
          debug: eventDebugAward,
        }),
      });
      const json = await res.json();

      if (!res.ok) {
        setEventNotice(json?.error || "Gagal memberi hadiah.");
        return;
      }

      setEventNotice(json?.message || "Hadiah berhasil diberikan.");
      setEventWinners(Array.isArray(json?.awarded) ? json.awarded : []);
      setEventWeeks(Array.isArray(json?.weeks) ? json.weeks : eventWeeks);
      setEventWeekStart(json?.week_start || eventWeekStart);
      setEventCurrentWeek(json?.current_week || eventCurrentWeek);
      await fetchStats();
    } catch (error) {
      setEventNotice(error instanceof Error ? error.message : "Gagal memberi hadiah.");
    } finally {
      setEventAwarding(false);
    }
  }, [
    eventCurrentWeek,
    eventDebugAward,
    eventWeekStart,
    eventWeeks,
    fetchStats,
    getAdminToken,
  ]);

  const deleteCurrentEventWeek = useCallback(async () => {
    setEventDeleting(true);
    setEventNotice("");
    try {
      const token = await getAdminToken();
      if (!token) {
        setEventNotice("Login admin diperlukan.");
        return;
      }

      const res = await fetch("/api/admin/title-rush-rewards", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ week_start: eventWeekStart }),
      });
      const json = await res.json();

      if (!res.ok) {
        setEventNotice(json?.error || "Gagal menghapus leaderboard.");
        return;
      }

      setEventWinners([]);
      setEventWeeks(Array.isArray(json?.weeks) ? json.weeks : eventWeeks);
      setEventWeekStart(json?.week_start || eventWeekStart);
      setEventCurrentWeek(json?.current_week || eventCurrentWeek);
      setEventNotice(json?.message || "Data leaderboard minggu ini dihapus.");
    } catch (error) {
      setEventNotice(error instanceof Error ? error.message : "Gagal menghapus leaderboard.");
    } finally {
      setEventDeleting(false);
    }
  }, [eventCurrentWeek, eventWeekStart, eventWeeks, getAdminToken]);

  const fetchApkSettings = useCallback(async () => {
    setApkSettingsLoading(true);
    setApkSettingsNotice("");
    try {
      const token = await getAdminToken();
      if (!token) {
        setApkSettingsNotice("Login admin diperlukan.");
        return;
      }

      const res = await fetch("/api/admin/apk-settings", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = await res.json();

      if (!res.ok) {
        setApkSettingsNotice(json?.error || "Gagal mengambil setting APK.");
        return;
      }

      setApkSettings({
        downloadUrl: json?.downloadUrl || "",
        version: json?.version || "",
        changelog: Array.isArray(json?.changelog) ? json.changelog.join("\n") : "",
        enabled: json?.enabled !== false,
        updated_at: json?.updated_at || null,
      });
    } catch (error) {
      setApkSettingsNotice(
        error instanceof Error ? error.message : "Gagal mengambil setting APK.",
      );
    } finally {
      setApkSettingsLoading(false);
    }
  }, [getAdminToken]);

  const saveApkSettings = useCallback(async (nextSettings?: ApkSettingsForm) => {
    const settingsToSave = nextSettings || apkSettings;

    setApkSettingsSaving(true);
    setApkSettingsNotice("");
    try {
      const token = await getAdminToken();
      if (!token) {
        setApkSettingsNotice("Login admin diperlukan.");
        return;
      }

      const res = await fetch("/api/admin/apk-settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          downloadUrl: settingsToSave.downloadUrl,
          version: settingsToSave.version,
          changelog: settingsToSave.changelog,
          enabled: settingsToSave.enabled,
        }),
      });
      const json = await res.json();

      if (!res.ok) {
        setApkSettingsNotice(json?.error || "Gagal menyimpan setting APK.");
        if (nextSettings) void fetchApkSettings();
        return;
      }

      setApkSettings({
        downloadUrl: json?.downloadUrl || settingsToSave.downloadUrl,
        version: json?.version || settingsToSave.version,
        changelog: Array.isArray(json?.changelog)
          ? json.changelog.join("\n")
          : settingsToSave.changelog,
        enabled: json?.enabled !== false,
        updated_at: json?.updated_at || null,
      });
      setApkSettingsNotice(json?.message || "Setting APK berhasil disimpan.");
    } catch (error) {
      setApkSettingsNotice(
        error instanceof Error ? error.message : "Gagal menyimpan setting APK.",
      );
    } finally {
      setApkSettingsSaving(false);
    }
  }, [apkSettings, fetchApkSettings, getAdminToken]);

  useEffect(() => {
    if (authed && page === "apk") void fetchApkSettings();
  }, [authed, page, fetchApkSettings]);

  const fetchAdsSettings = useCallback(async () => {
    setAdsLoading(true);
    setAdsNotice("");
    try {
      const token = await getAdminToken();
      if (!token) {
        setAdsNotice("Login admin diperlukan.");
        return;
      }

      const res = await fetch("/api/admin/ads-settings", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const json = await res.json();

      if (!res.ok) {
        setAdsNotice(json?.error || "Gagal mengambil konfigurasi iklan.");
        return;
      }

      setAdsConfig({
        masterEnabled: json?.masterEnabled !== false,
        validationMode: json?.validationMode === "terkunci" ? "terkunci" : "bebas",
        allowedHosts: Array.isArray(json?.allowedHosts) ? json.allowedHosts : [],
        providers: Array.isArray(json?.providers)
          ? json.providers.map((p: Record<string, unknown>) => ({
              id: String(p.id || ""),
              name: String(p.name || ""),
              enabled: p.enabled !== false,
              scriptUrl: String(p.scriptUrl || ""),
              zoneId: String(p.zoneId || ""),
              imageUrl: String(p.imageUrl || ""),
              targetUrl: String(p.targetUrl || ""),
            }))
          : [],
        updatedAt: json?.updatedAt || null,
        updatedBy: json?.updatedBy || null,
        hasPrevious: Boolean(json?.previous),
      });
    } catch (error) {
      setAdsNotice(
        error instanceof Error ? error.message : "Gagal mengambil konfigurasi iklan.",
      );
    } finally {
      setAdsLoading(false);
    }
  }, [getAdminToken]);

  const saveAdsSettings = useCallback(
    async (nextSettings?: AdsConfigForm) => {
      const toSave = nextSettings || adsConfig;

      setAdsSaving(true);
      setAdsNotice("");
      try {
        const token = await getAdminToken();
        if (!token) {
          setAdsNotice("Login admin diperlukan.");
          return;
        }

        const res = await fetch("/api/admin/ads-settings", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            masterEnabled: toSave.masterEnabled,
            validationMode: toSave.validationMode,
            allowedHosts: toSave.allowedHosts,
            providers: toSave.providers.map((p) => ({
              id: p.id,
              name: p.name,
              enabled: p.enabled,
              scriptUrl: p.scriptUrl,
              zoneId: p.zoneId,
              imageUrl: p.imageUrl,
              targetUrl: p.targetUrl,
            })),
          }),
        });
        const json = await res.json();

        if (!res.ok) {
          setAdsNotice(json?.error || "Gagal menyimpan konfigurasi iklan.");
          if (nextSettings) void fetchAdsSettings();
          return;
        }

        setAdsConfig({
          masterEnabled: json?.masterEnabled !== false,
          validationMode: json?.validationMode === "terkunci" ? "terkunci" : "bebas",
          allowedHosts: Array.isArray(json?.allowedHosts) ? json.allowedHosts : [],
          providers: Array.isArray(json?.providers)
            ? json.providers.map((p: Record<string, unknown>) => ({
                id: String(p.id || ""),
                name: String(p.name || ""),
                enabled: p.enabled !== false,
                scriptUrl: String(p.scriptUrl || ""),
                zoneId: String(p.zoneId || ""),
                imageUrl: String(p.imageUrl || ""),
                targetUrl: String(p.targetUrl || ""),
              }))
            : toSave.providers,
          updatedAt: json?.updatedAt || null,
          updatedBy: json?.updatedBy || null,
          hasPrevious: Boolean(json?.previous),
        });

        const newHosts = Array.isArray(json?.newHosts) ? json.newHosts : [];
        setAdsNotice(
          newHosts.length
            ? `Tersimpan. Domain baru: ${newHosts.join(", ")}`
            : json?.message || "Konfigurasi iklan berhasil disimpan.",
        );
      } catch (error) {
        setAdsNotice(
          error instanceof Error ? error.message : "Gagal menyimpan konfigurasi iklan.",
        );
      } finally {
        setAdsSaving(false);
      }
    },
    [adsConfig, fetchAdsSettings, getAdminToken],
  );

  const rollbackAdsSettings = useCallback(async () => {
    setAdsRolling(true);
    setAdsNotice("");
    try {
      const token = await getAdminToken();
      if (!token) {
        setAdsNotice("Login admin diperlukan.");
        return;
      }

      const res = await fetch("/api/admin/ads-settings/rollback", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();

      if (!res.ok) {
        setAdsNotice(json?.error || "Gagal memulihkan konfigurasi.");
        return;
      }

      setAdsConfig({
        masterEnabled: json?.masterEnabled !== false,
        validationMode: json?.validationMode === "terkunci" ? "terkunci" : "bebas",
        allowedHosts: Array.isArray(json?.allowedHosts) ? json.allowedHosts : [],
        providers: Array.isArray(json?.providers)
          ? json.providers.map((p: Record<string, unknown>) => ({
              id: String(p.id || ""),
              name: String(p.name || ""),
              enabled: p.enabled !== false,
              scriptUrl: String(p.scriptUrl || ""),
              zoneId: String(p.zoneId || ""),
              imageUrl: String(p.imageUrl || ""),
              targetUrl: String(p.targetUrl || ""),
            }))
          : [],
        updatedAt: json?.updatedAt || null,
        updatedBy: json?.updatedBy || null,
        hasPrevious: Boolean(json?.previous),
      });
      setAdsNotice(json?.message || "Konfigurasi sebelumnya berhasil dipulihkan.");
    } catch (error) {
      setAdsNotice(
        error instanceof Error ? error.message : "Gagal memulihkan konfigurasi.",
      );
    } finally {
      setAdsRolling(false);
    }
  }, [getAdminToken]);

  useEffect(() => {
    if (authed && page === "quick-ads") void fetchAdsSettings();
  }, [authed, page, fetchAdsSettings]);

  useEffect(() => {
    if (authed && page === "events") void fetchEventWinners();
  }, [authed, page, fetchEventWinners]);

  useEffect(() => {
    if (authed && page === "events") void fetchTitleRushStatus();
  }, [authed, page, fetchTitleRushStatus]);

  // ── pending count untuk badge notif ───────────────────────────────────
  async function fetchPendingCount() {
    await fetchDashboardSummary();
  }

  // ── users table ───────────────────────────────────────────────────────
  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const token = await getAdminToken();
      if (!token) return;

      const params = new URLSearchParams({
        page: String(userPage),
        filter,
      });
      const trimmedSearch = search.trim();
      if (trimmedSearch) params.set("search", trimmedSearch);

      const res = await fetch(`/api/admin/users?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat user.");

      setUsers(json?.users ?? []);
      setUserTotal(json?.total ?? 0);
    } finally {
      setUsersLoading(false);
    }
  }, [userPage, filter, search, getAdminToken]);

  useEffect(() => {
    if (authed && page === "users") fetchUsers();
  }, [authed, page, fetchUsers]);

  // ── premium requests — JOIN dengan profiles untuk username & avatar ────
  const fetchRequests = useCallback(async () => {
    setRequestsLoading(true);
    setRequestsError(null);
    try {
      const token = await getAdminToken();
      if (!token) return;

      const params = new URLSearchParams({ filter: requestFilter });
      const res = await fetch(`/api/admin/premium-requests?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(15_000),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat request premium.");

      setRequests((json?.requests ?? []) as PremiumRequest[]);
    } catch (error) {
      // Never leave the spinner running: a hung request used to leave
      // requestsLoading=true forever.
      const timedOut =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      setRequestsError(
        timedOut
          ? "Server tidak merespons (timeout 15 detik). Coba lagi."
          : error instanceof Error
            ? error.message
            : "Gagal memuat request premium.",
      );
    } finally {
      setRequestsLoading(false);
    }
  }, [requestFilter, getAdminToken]);

  useEffect(() => {
    if (authed && page === "requests") fetchRequests();
  }, [authed, page, fetchRequests]);

  // ── payment transactions ────
  const fetchPaymentTransactions = useCallback(async () => {
    setPaymentTransactionsLoading(true);
    setPaymentTransactionsError(null);
    try {
      const token = await getAdminToken();
      if (!token) return;

      const params = new URLSearchParams({ filter: paymentTransactionsFilter });
      const res = await fetch(`/api/admin/payment-transactions?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(15_000),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat transaksi otomatis.");

      setPaymentTransactions((json?.transactions ?? []) as PaymentTransaction[]);
    } catch (error) {
      const timedOut =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      setPaymentTransactionsError(
        timedOut
          ? "Server tidak merespons (timeout 15 detik). Coba lagi."
          : error instanceof Error
            ? error.message
            : "Gagal memuat transaksi otomatis.",
      );
    } finally {
      setPaymentTransactionsLoading(false);
    }
  }, [paymentTransactionsFilter, getAdminToken]);

  useEffect(() => {
    if (authed && page === "requests") fetchPaymentTransactions();
  }, [authed, page, fetchPaymentTransactions]);

  const fetchSourceHealth = useCallback(async () => {
    setSourceHealthLoading(true);
    try {
      const res = await fetch("/api/source-health", { cache: "no-store" });
      const json = await res.json();
      setSourceHealth(json);
    } catch (err) {
      setSourceHealth({
        checkedAt: new Date().toISOString(),
        degraded: 1,
        sources: [],
        error: err instanceof Error ? err.message : "Gagal mengecek source",
      });
    } finally {
      setSourceHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authed && page === "source-health") fetchSourceHealth();
  }, [authed, page, fetchSourceHealth]);

  const copyText = useCallback(async (text: string, message = "Disalin") => {
    try {
      await navigator.clipboard.writeText(text);
      setHealthNotice(message);
      setTimeout(() => setHealthNotice(""), 1800);
    } catch {
      setHealthNotice("Gagal menyalin");
      setTimeout(() => setHealthNotice(""), 1800);
    }
  }, []);

  const copyHealthReport = useCallback(() => {
    if (!sourceHealth) return;
    copyText(JSON.stringify(sourceHealth, null, 2), "Report disalin");
  }, [sourceHealth, copyText]);

  const openSourceEndpoint = useCallback((endpoint?: string) => {
    if (!endpoint) return;
    window.open(endpoint, "_blank", "noopener,noreferrer");
  }, []);

  const openImageProxyTest = useCallback(() => {
    const url = imageProxyTestUrl.trim();
    if (!url) return;
    window.open(
      `/api/image?url=${encodeURIComponent(url)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }, [imageProxyTestUrl]);

  const openCacheSourceTest = useCallback(() => {
    if (!cacheSourcePath.trim()) return;
    window.open(cacheSourcePath.trim(), "_blank", "noopener,noreferrer");
  }, [cacheSourcePath]);

  const refreshChapterCache = useCallback(async () => {
    const path = chapterRefreshPath.trim();
    if (!path) return;

    setChapterRefreshLoading(true);
    setHealthNotice("");
    try {
      const token = await getAdminToken();
      if (!token) {
        setHealthNotice("Login admin diperlukan.");
        return;
      }

      const res = await fetch("/api/admin/revalidate-chapter", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ path }),
      });
      const json = await res.json();

      if (!res.ok) {
        setHealthNotice(json?.error || "Gagal refresh cache.");
        return;
      }

      setHealthNotice(json?.message || "Cache chapter di-refresh.");
    } catch (error) {
      setHealthNotice(error instanceof Error ? error.message : "Gagal refresh cache.");
    } finally {
      setChapterRefreshLoading(false);
      setTimeout(() => setHealthNotice(""), 2200);
    }
  }, [chapterRefreshPath, getAdminToken]);

  const handleRequestAction = async (id: string, action: "approve" | "reject") => {
    setActionLoading(id + action);
    try {
      const token = await getAdminToken();
      if (!token) throw new Error("Sesi admin tidak tersedia.");
      const response = await fetch("/api/admin/premium-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.error || "Permintaan gagal diproses.");
      const req = requests.find((item) => item.id === id);
      if (req?.user_id) clearCachedProfile(req.user_id);
      await Promise.all([fetchRequests(), fetchPendingCount(), fetchStats()]);
      if (action === "approve" && result.premium_until) {
        alert(`Premium berhasil ditambahkan sampai ${new Date(result.premium_until).toLocaleString("id-ID")}.`);
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : "Permintaan gagal diproses.");
    } finally {
      setActionLoading(null);
    }
  };

  // ── premium actions ───────────────────────────────────────────────────
  async function givePremium(userId: string, days = 30) {
    try {
      const safeDays = Math.max(1, Math.min(3650, Math.floor(Number(days) || 30)));
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userId, action: "premium", days: safeDays }),
      });
      const payload = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        alert(`Error: ${payload?.error || res.statusText}`);
        return;
      }
      clearCachedProfile(userId);
      await Promise.all([fetchUsers(), fetchStats()]);
      alert(`Premium ${safeDays} hari berhasil ditambahkan.`);
    } catch (err) {
      alert("Gagal memberikan premium");
    }
  }

  async function removePremium(userId: string) {
    try {
      const { data: sessionData } = await getSession();
      const token = sessionData.session?.access_token;
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userId, action: "premium-remove" }),
      });
      const payload = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        alert(`Error: ${payload?.error || res.statusText}`);
        return;
      }
      clearCachedProfile(userId);
      await Promise.all([fetchUsers(), fetchStats()]);
      alert("✅ Premium dihapus!");
    } catch (err) {
      alert("❌ Gagal hapus premium");
    }
  }

  async function setUserRole(userId: string, role: string | null) {
    try {
      const token = await getAdminToken();
      if (!token) return;

      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId, role }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(`Error: ${json?.error || "Gagal mengubah role."}`);
        return;
      }
      clearCachedProfile(userId);
      await Promise.all([fetchUsers(), fetchStats()]);
      const label = role === "admin" ? "Admin" : role === "staff" ? "Staff" : "Member";
      alert(`✅ Role diubah ke ${label}.`);
    } catch {
      alert("❌ Gagal mengubah role.");
    }
  }

  // ── premium codes ─────────────────────────────────────────────────────
  const fetchPremiumCodes = useCallback(async () => {
    setCodesLoading(true);
    try {
      const token = await getAdminToken();
      if (!token) return;

      const res = await fetch("/api/admin/premium-codes", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Gagal memuat kode premium.");

      setPremiumCodes(json?.codes || []);
    } finally {
      setCodesLoading(false);
    }
  }, [getAdminToken]);

  async function generateCode() {
    const token = await getAdminToken();
    if (!token) return;
    const res = await fetch("/api/admin/premium-codes", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ days: codeDays, prefix: "RYUKO" }),
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      alert(json?.error || "Gagal membuat kode premium.");
      return;
    }
    fetchPremiumCodes();
  }

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(""), 2000);
  };

  async function deleteCode(id: string) {
    if (!confirm("Hapus kode ini?")) return;
    const token = await getAdminToken();
    if (!token) return;
    const res = await fetch("/api/admin/premium-codes", {
      method: "DELETE",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      alert(json?.error || "Gagal menghapus kode premium.");
      return;
    }
    fetchPremiumCodes();
  }

  useEffect(() => {
    if (authed && page === "codes") fetchPremiumCodes();
  }, [authed, page, fetchPremiumCodes]);

  // ── guards ────────────────────────────────────────────────────────────
  if (loading)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-4">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
          <p className="text-[13px] font-medium text-[var(--muted-soft)]">
            Memuat admin console...
          </p>
        </div>
      </div>
    );

  if (!authed)
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)] px-5">
        <div className="w-full max-w-sm rounded-2xl border border-[var(--line-soft)] bg-[var(--surface-1)] p-6 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-300">
            <FiShield size={22} />
          </div>
          <p className="text-[16px] font-bold text-[var(--foreground)]">
            Akses Ditolak
          </p>
          <p className="mt-1 text-[13px] text-[var(--muted-soft)]">
            Halaman ini hanya dapat dibuka oleh akun admin.
          </p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                clearLocalSessionCache();
                window.location.reload();
              }}
              className="min-h-[40px] flex-1 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-4 text-[12.5px] font-semibold text-[var(--foreground)] transition-colors hover:border-[var(--line-strong)]"
            >
              Muat ulang
            </button>
            <button
              type="button"
              onClick={() =>
                void logoutEverywhere().then(() => {
                  window.location.href = "/";
                })
              }
              className="min-h-[40px] flex-1 rounded-[10px] bg-[var(--accent)] px-4 text-[12.5px] font-semibold text-[var(--accent-fg)] transition-opacity hover:opacity-90"
            >
              Ganti akun
            </button>
          </div>
        </div>
      </div>
    );

  const totalPages = Math.max(1, Math.ceil(userTotal / PER_PAGE));
  const setDashboardPage = (nextPage: string) => {
    if (DASHBOARD_PAGES.includes(nextPage as DashboardPage)) {
      const target = nextPage as DashboardPage;
      setPage(target);
      setMobileMenuOpen(false);
      setMenuSearch("");
      const params = new URLSearchParams(searchParams.toString());
      if (target === "dashboard") {
        params.delete("page");
      } else {
        params.set("page", nextPage);
      }
      const qs = params.toString();
      router.push(`/dashboard${qs ? `?${qs}` : ""}`, { scroll: false });
    }
  };

  type NavItem = {
    id: DashboardPage;
    label: string;
    shortLabel?: string;
    icon: React.ReactNode;
    badge?: number;
  };
  type NavGroup = {
    title: string;
    items: NavItem[];
  };

  const navGroups: NavGroup[] = [
    {
      title: "Utama",
      items: [
        { id: "dashboard", label: "Ringkasan", shortLabel: "Home", icon: <FiHome size={16} /> },
      ],
    },
    {
      title: "Konten & Tim",
      items: [
        { id: "project", label: "Project & R2", shortLabel: "Project", icon: <FiBookOpen size={16} /> },
        { id: "scanlator", label: "Scanlator", icon: <FiPenTool size={16} /> },
        { id: "announcements", label: "Pengumuman", icon: <FiVolume2 size={16} /> },
      ],
    },
    {
      title: "User & Moderasi",
      items: [
        { id: "users", label: "Kelola User", shortLabel: "User", icon: <FiUsers size={16} /> },
        { id: "comments", label: "Komentar", icon: <FiMessageCircle size={16} /> },
        { id: "social", label: "Sosial & Laporan", icon: <FiFlag size={16} /> },
      ],
    },
    {
      title: "Monetisasi & Event",
      items: [
        {
          id: "requests",
          label: "Request Bayar",
          shortLabel: "Request",
          icon: <FiBell size={16} />,
          badge: pendingCount,
        },
        { id: "codes", label: "Kode Premium", icon: <FiKey size={16} /> },
        { id: "rewards", label: "Shards & Toko", icon: <FiGift size={16} /> },
        { id: "events", label: "Title Rush", icon: <FiAward size={16} /> },
        { id: "marathon", label: "Marathon", icon: <FiAward size={16} /> },
      ],
    },
    {
      title: "Sistem",
      items: [
        { id: "quick-ads", label: "Quick Ads", icon: <FiZap size={16} /> },
        { id: "apk", label: "Setting APK", icon: <FiSmartphone size={16} /> },
        { id: "source-health", label: "Source Health", icon: <FiActivity size={16} /> },
        { id: "project-db", label: "Project DB", icon: <FiDatabase size={16} /> },
        { id: "backup", label: "Backup", icon: <FiHardDrive size={16} /> },
      ],
    },
  ];

  const allNavItems = navGroups.flatMap((g) =>
    g.items.map((item) => ({ ...item, group: g.title })),
  );
  const activeMeta =
    allNavItems.find((i) => i.id === page) ?? {
      id: "dashboard" as DashboardPage,
      label: "Ringkasan",
      group: "Utama",
    };

  const mobilePrimaryNav: Array<{
    id: DashboardPage;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: "dashboard", label: "Home", icon: <FiHome size={18} /> },
    { id: "project", label: "Project", icon: <FiBookOpen size={18} /> },
    { id: "users", label: "User", icon: <FiUsers size={18} /> },
    {
      id: "requests",
      label: "Request",
      icon: <FiBell size={18} />,
      badge: pendingCount,
    },
  ];

  const mobileQuickIds = new Set<DashboardPage>([
    "dashboard",
    "project",
    "users",
    "requests",
  ]);
  const isOverflowPageActive = !mobileQuickIds.has(page);

  const normalizedMenuQuery = menuSearch.trim().toLowerCase();
  const filteredNavGroups = navGroups
    .map((group) => ({
      ...group,
      items: normalizedMenuQuery
        ? group.items.filter(
            (item) =>
              item.label.toLowerCase().includes(normalizedMenuQuery) ||
              group.title.toLowerCase().includes(normalizedMenuQuery),
          )
        : group.items,
    }))
    .filter((g) => g.items.length > 0);

  // ── render ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[var(--background)] text-[var(--foreground)] lg:pl-64">
      {/* ── DESKTOP SIDEBAR ── */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--line-soft)] bg-[var(--surface-0)] lg:flex">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--line-soft)] px-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--foreground)]">
              <FiShield size={15} />
            </span>
            <div className="leading-tight">
              <p className="text-[13.5px] font-bold tracking-tight text-[var(--foreground)]">
                Ryukomik
              </p>
              <p className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-soft)]">
                Admin Console
              </p>
            </div>
          </div>
          <Link
            href="/"
            title="Buka situs utama"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted-soft)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
          >
            <FiExternalLink size={13} />
          </Link>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-soft)]">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = page === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDashboardPage(item.id)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[38px] w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                        active
                          ? "bg-[var(--surface-2)] font-semibold text-[var(--foreground)] ring-1 ring-inset ring-[var(--line-strong)]"
                          : "font-medium text-[var(--muted)] hover:bg-[var(--surface-1)] hover:text-[var(--foreground)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={
                            active
                              ? "text-[var(--foreground)]"
                              : "text-[var(--muted-soft)]"
                          }
                        >
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="rounded-md border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-amber-300">
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-[var(--line-soft)] p-3">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] px-2.5 py-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar
                name={adminUser?.username || "Admin"}
                url={adminUser?.avatar_url || ""}
                size={30}
              />
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[12px] font-semibold text-[var(--foreground)]">
                  {adminUser?.username || "Admin"}
                </p>
                <p className="text-[10px] text-[var(--muted-soft)]">
                  {adminUser?.role || "admin"}
                </p>
              </div>
            </div>
            <button
              type="button"
              title="Keluar"
              aria-label="Keluar"
              onClick={() =>
                void logoutEverywhere().then(() => window.location.reload())
              }
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted)] transition-colors hover:border-rose-500/40 hover:text-rose-300"
            >
              <FiLogOut size={13} />
            </button>
          </div>
        </div>
      </aside>

      {/* ── TOPBAR ── */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[var(--line-soft)] bg-[var(--background)]/92 px-3.5 backdrop-blur sm:px-5 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Buka semua menu admin"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--foreground)] lg:hidden"
          >
            <FiMenu size={17} />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted-soft)]">
              <span className="font-mono uppercase tracking-[0.1em]">
                {activeMeta.group}
              </span>
            </div>
            <p className="truncate text-[14px] font-bold leading-tight text-[var(--foreground)]">
              {activeMeta.label}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/"
            className="hidden min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 text-[12px] font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)] sm:inline-flex"
          >
            <FiExternalLink size={13} />
            <span>Situs</span>
          </Link>
          <button
            type="button"
            onClick={() => setDashboardPage("requests")}
            aria-label="Permintaan pembayaran"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--foreground)]"
          >
            <FiBell size={15} />
            {pendingCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9.5px] font-bold text-black">
                {pendingCount > 9 ? "9+" : pendingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() =>
              void logoutEverywhere().then(() => window.location.reload())
            }
            aria-label="Keluar"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-1)] text-[var(--muted)] transition-colors hover:border-rose-500/40 hover:text-rose-300 lg:hidden"
          >
            <FiLogOut size={15} />
          </button>
        </div>
      </header>

      {/* ── CONTENT ── */}
      <main className="mx-auto w-full min-w-0 max-w-6xl overflow-x-clip space-y-3.5 px-3 py-3.5 pb-[calc(80px+env(safe-area-inset-bottom))] sm:space-y-4 sm:px-5 sm:py-5 lg:px-8 lg:py-6 lg:pb-12">
        {/* ══ DASHBOARD PAGE ══ */}
        {page === "dashboard" && (
          <DashboardHomeTab
            adminUser={adminUser}
            getAdminToken={getAdminToken}
            stats={stats}
            activityToday={activityToday}
            activityLoading={activityLoading}
            fetchActivityToday={fetchActivityToday}
            pendingCount={pendingCount}
            setPage={setDashboardPage}
            setFilter={setFilter}
          />
        )}
        {/* ══ SOURCE HEALTH ══ */}
        {page === "source-health" && (
          <SourceHealthTab
            sourceHealth={sourceHealth}
            sourceHealthLoading={sourceHealthLoading}
            healthNotice={healthNotice}
            imageProxyTestUrl={imageProxyTestUrl}
            setImageProxyTestUrl={setImageProxyTestUrl}
            cacheSourcePath={cacheSourcePath}
            setCacheSourcePath={setCacheSourcePath}
            chapterRefreshPath={chapterRefreshPath}
            setChapterRefreshPath={setChapterRefreshPath}
            chapterRefreshLoading={chapterRefreshLoading}
            fetchSourceHealth={fetchSourceHealth}
            copyHealthReport={copyHealthReport}
            openImageProxyTest={openImageProxyTest}
            openCacheSourceTest={openCacheSourceTest}
            refreshChapterCache={refreshChapterCache}
            openSourceEndpoint={openSourceEndpoint}
            copyText={copyText}
          />
        )}
        {/* ══ PROJECT PAGE ══ */}
        {page === "project" && <ProjectTab getAdminToken={getAdminToken} />}
        {page === "announcements" && (
          <AnnouncementsTab getAdminToken={getAdminToken} />
        )}
        {page === "project-db" && (
          <ProjectDbTab getAdminToken={getAdminToken} />
        )}
        {page === "backup" && <BackupTab getAdminToken={getAdminToken} />}
        {page === "scanlator" && <ScanlatorTab getAdminToken={getAdminToken} />}
        {page === "rewards" && <RewardsTab getAdminToken={getAdminToken} />}
        {page === "social" && <SocialModerationTab />}
        {page === "users" && (
          <UsersTab
            users={users}
            userTotal={userTotal}
            userPage={userPage}
            totalPages={totalPages}
            filter={filter}
            search={search}
            usersLoading={usersLoading}
            fetchUsers={fetchUsers}
            setFilter={setFilter}
            setSearch={setSearch}
            setUserPage={setUserPage}
            givePremium={givePremium}
            removePremium={removePremium}
            setUserRole={setUserRole}
          />
        )}
        {/* ══ CODES PAGE ══ */}
        {page === "codes" && (
          <PremiumCodesTab
            premiumCodes={premiumCodes}
            codeDays={codeDays}
            codesLoading={codesLoading}
            copied={copied}
            setCodeDays={setCodeDays}
            fetchPremiumCodes={fetchPremiumCodes}
            generateCode={generateCode}
            deleteCode={deleteCode}
            copyToClipboard={copyToClipboard}
          />
        )}
        {/* ══ REQUESTS PAGE ══ */}
        {page === "requests" && (
          <RequestsTab
            requests={requests}
            requestsLoading={requestsLoading}
            requestsError={requestsError}
            requestFilter={requestFilter}
            actionLoading={actionLoading}
            fetchRequests={fetchRequests}
            setRequestFilter={setRequestFilter}
            setProofModal={setProofModal}
            handleRequestAction={handleRequestAction}
            paymentTransactions={paymentTransactions}
            paymentTransactionsLoading={paymentTransactionsLoading}
            paymentTransactionsError={paymentTransactionsError}
            paymentTransactionsFilter={paymentTransactionsFilter}
            setPaymentTransactionsFilter={setPaymentTransactionsFilter}
            fetchPaymentTransactions={fetchPaymentTransactions}
          />
        )}
        {/* ══ EVENTS PAGE ══ */}
        {page === "events" && (
          <EventRewardsTab
            winners={eventWinners}
            weekStart={eventWeekStart}
            currentWeek={eventCurrentWeek}
            weeks={eventWeeks}
            loading={eventLoading}
            awarding={eventAwarding}
            deleting={eventDeleting}
            debugAward={eventDebugAward}
            notice={eventNotice}
            eventEnabled={titleRushEnabled}
            statusLoading={titleRushStatusLoading}
            fetchWinners={fetchEventWinners}
            awardWinners={awardEventWinners}
            deleteCurrentWeek={deleteCurrentEventWeek}
            selectWeek={selectEventWeek}
            setDebugAward={setEventDebugAward}
            toggleEventEnabled={toggleTitleRushStatus}
          />
        )}
        {page === "apk" && (
          <ApkSettingsTab
            loading={apkSettingsLoading}
            saving={apkSettingsSaving}
            notice={apkSettingsNotice}
            settings={apkSettings}
            fetchSettings={fetchApkSettings}
            saveSettings={saveApkSettings}
            setSettings={setApkSettings}
          />
        )}
        {page === "quick-ads" && (
          <QuickAdsTab
            loading={adsLoading}
            saving={adsSaving}
            rolling={adsRolling}
            notice={adsNotice}
            settings={adsConfig}
            fetchSettings={fetchAdsSettings}
            saveSettings={saveAdsSettings}
            rollbackSettings={rollbackAdsSettings}
            setSettings={setAdsConfig}
          />
        )}
        {page === "comments" && (
          <CommentsModerationTab
            comments={comments}
            commentsLoading={commentsLoading}
            commentFilter={commentFilter}
            commentSearch={commentSearch}
            commentPage={commentPage}
            commentTotal={commentTotal}
            deleteLoading={deleteLoading}
            fetchComments={fetchComments}
            setCommentFilter={setCommentFilter}
            setCommentSearch={setCommentSearch}
            setCommentPage={setCommentPage}
            deleteComment={deleteComment}
          />
        )}
        {page === "marathon" && <MarathonTab getAdminToken={getAdminToken} />}
      </main>

      {/* ── MOBILE BOTTOM NAV (5 ergonomic touch targets) ── */}
      <nav
        aria-label="Navigasi admin mobile"
        className="fixed bottom-0 inset-x-0 z-30 flex w-full max-w-[100vw] overflow-hidden border-t border-[var(--line-soft)] bg-[var(--surface-0)]/96 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {mobilePrimaryNav.map((nav) => {
          const active = page === nav.id && !mobileMenuOpen;
          return (
            <button
              key={nav.id}
              type="button"
              onClick={() => setDashboardPage(nav.id)}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 transition-colors ${
                active ? "text-[var(--foreground)]" : "text-[var(--muted-soft)]"
              }`}
            >
              {active && (
                <span className="absolute inset-x-3 top-0 h-[2px] rounded-full bg-[var(--foreground)]" />
              )}
              <span className="relative">
                {nav.icon}
                {nav.badge !== undefined && nav.badge > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-bold text-black">
                    {nav.badge > 9 ? "9+" : nav.badge}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate text-[10px] font-semibold leading-none">
                {nav.label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={`relative flex min-h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 transition-colors ${
            mobileMenuOpen || isOverflowPageActive
              ? "text-[var(--foreground)]"
              : "text-[var(--muted-soft)]"
          }`}
        >
          {(mobileMenuOpen || isOverflowPageActive) && (
            <span className="absolute inset-x-3 top-0 h-[2px] rounded-full bg-[var(--foreground)]" />
          )}
          <FiGrid size={18} />
          <span className="max-w-full truncate text-[10px] font-semibold leading-none">Menu</span>
        </button>
      </nav>

      {/* ── MOBILE ALL-MENU BOTTOM SHEET ── */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Semua menu admin"
          className="fixed inset-0 z-50 flex items-end bg-black/75 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-[var(--line-strong)] bg-[var(--surface-1)] pb-[env(safe-area-inset-bottom)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--line-soft)] px-4 py-3.5">
              <div>
                <p className="text-[14px] font-bold text-[var(--foreground)]">
                  Semua Menu Admin
                </p>
                <p className="text-[11px] text-[var(--muted-soft)]">
                  17 halaman operasional Ryukomik
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted)]"
              >
                <FiX size={16} />
              </button>
            </div>

            <div className="border-b border-[var(--line-soft)] px-4 py-2.5">
              <div className="relative">
                <FiSearch
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-soft)]"
                />
                <input
                  type="search"
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  placeholder="Cari menu (mis. ads, backup, scanlator)..."
                  className="min-h-[40px] w-full rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-0)] pl-9 pr-3 text-[13px] text-[var(--foreground)] placeholder:text-[var(--muted-soft)] outline-none focus:border-[var(--line-strong)]"
                />
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
              {filteredNavGroups.map((group) => (
                <div key={group.title}>
                  <p className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted-soft)]">
                    {group.title}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {group.items.map((item) => {
                      const active = page === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setDashboardPage(item.id)}
                          className={`flex min-h-[46px] items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-[12.5px] transition-colors ${
                            active
                              ? "border-[var(--accent)] bg-[var(--accent)] font-bold text-[var(--accent-fg)]"
                              : "border-[var(--line-soft)] bg-[var(--surface-0)] font-medium text-[var(--foreground)] hover:border-[var(--line-strong)]"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="shrink-0 opacity-85">
                              {item.icon}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.badge !== undefined && item.badge > 0 && (
                            <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-black">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex gap-2 border-t border-[var(--line-soft)] pt-3">
                <Link
                  href="/"
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--line-soft)] bg-[var(--surface-2)] text-[12.5px] font-semibold text-[var(--foreground)]"
                >
                  <FiExternalLink size={14} />
                  Buka Situs
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    void logoutEverywhere().then(() => window.location.reload())
                  }
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-[12.5px] font-semibold text-rose-300"
                >
                  <FiLogOut size={14} />
                  Keluar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL FOTO BUKTI ── */}
      {proofModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bukti pembayaran"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-[2px]"
          onClick={() => setProofModal(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--line-strong)] bg-[var(--surface-1)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--line-soft)] px-4 py-3">
              <p className="text-[13.5px] font-bold text-[var(--foreground)]">
                Bukti Pembayaran
              </p>
              <button
                type="button"
                onClick={() => setProofModal(null)}
                aria-label="Tutup"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line-soft)] bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                <FiX size={15} />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto bg-[var(--surface-0)] p-3">
              <img
                src={proofModal}
                alt="Bukti bayar"
                className="mx-auto max-h-[68vh] w-auto rounded-lg object-contain"
              />
            </div>
            <div className="border-t border-[var(--line-soft)] p-3">
              <button
                type="button"
                onClick={() => setProofModal(null)}
                className="min-h-[40px] w-full rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] text-[13px] font-semibold text-[var(--foreground)] hover:border-[var(--line-strong)]"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
