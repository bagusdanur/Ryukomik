"use client";

import UserAvatar from "@/components/UserAvatar";

import dynamicImport from "next/dynamic";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { FiBookOpen, FiClock, FiFolder, FiBookmark, FiGift, FiPackage, FiSearch, FiUsers } from "react-icons/fi";
import CommunityNotifications from "@/components/social/CommunityNotifications";
import ShardsBadge from "@/components/rewards/ShardsBadge";
import { socialFetch } from "@/lib/social/client";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";

type FilesTab = "timeline" | "shards" | "scanlator" | "favorite" | "history" | "collections" | "stats";
type MiniProfile = { id: string; username: string; avatar_url?: string | null;
  avatar_border?: string | null; level?: number };

const TabLoading = () => (
  <div className="rk-card-soft rounded-2xl py-10 text-center text-sm text-white/50">
    Loading...
  </div>
);

const FavoriteTab = dynamicImport(() => import("./FavoriteTab"), {
  loading: TabLoading,
  ssr: false,
});
const HistoryTab = dynamicImport(() => import("./HistoryTab"), {
  loading: TabLoading,
  ssr: false,
});
const CollectionTab = dynamicImport(() => import("./CollectionTab"), {
  loading: TabLoading,
  ssr: false,
});
const SocialTimeline = dynamicImport(() => import("@/components/social/SocialTimeline"), { loading: TabLoading, ssr: false });
const StatsPanel = dynamicImport(() => import("@/components/stats/StatsPanel"), { loading: TabLoading, ssr: false });
const ScanlatorGroupsPanel = dynamicImport(() => import("@/components/scanlator/ScanlatorGroupsPanel"), { loading: TabLoading, ssr: false });
const ShardsPanel = dynamicImport(() => import("@/components/rewards/ShardsPanel"), { loading: TabLoading, ssr: false });

function normalizeTab(value: string | null): FilesTab {
  if (value === "download") return "collections";
  if (value === "timeline" || value === "shards" || value === "scanlator" || value === "favorite" || value === "history" || value === "collections" || value === "stats") {
    return value;
  }
  return "timeline";
}

export default function FilesClient() {
  const { user } = useSupabaseUser();
  const searchParams = useSearchParams();
  const initialTab = normalizeTab(searchParams.get("tab"));

  const [tab, setTab] = useState(initialTab);
  const [search, setSearch] = useState("");
  const [profile, setProfile] = useState<MiniProfile | null>(null);

  useEffect(() => {
    if (!user) return;
    socialFetch<{ profile: MiniProfile | null }>("/api/social/me/profile")
      .then((result) => setProfile(result.profile))
      .catch(() => undefined);
  }, [user]);

  // ⬅️ update tab kalau URL berubah
  useEffect(() => {
    const t = searchParams.get("tab");
    const id = requestAnimationFrame(() => setTab(normalizeTab(t)));
    return () => cancelAnimationFrame(id);
  }, [searchParams]);

  function changeTab(id: FilesTab) {
    if (id === tab) return;
    setTab(id);
    window.history.replaceState(null, "", `/komunitas?tab=${id}`);
  }

 

  return (
    <div className="rk-page overflow-x-clip px-3 pb-28 pt-3 text-white sm:px-5 sm:pt-20">
      <div className="rk-shell min-w-0 max-w-4xl">
        <div className="mb-4 space-y-3 sm:mb-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent-2)]/80">Social &amp; Library</p>
              <h1 className="truncate text-2xl font-black sm:text-3xl">Komunitas</h1>
              <p className="mt-0.5 hidden text-xs text-white/40 sm:block sm:text-sm">
                Timeline, notifikasi, Shards, dan semua bacaan tersimpan.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden items-center gap-2 sm:flex">
                <ShardsBadge onClick={() => changeTab("shards")} />
                <Link
                  href="/border"
                  aria-label="Inventaris kosmetik"
                  title="Inventaris"
                  className="grid h-10 w-10 place-items-center rounded-full border border-[var(--line-soft)] text-amber-400/85 transition hover:border-[var(--line-strong)] hover:bg-[var(--surface-2)] hover:text-amber-400"
                >
                  <FiPackage size={16} />
                </Link>
                <Link
                  href="/connections"
                  aria-label="Koneksi sosial"
                  title="Koneksi sosial"
                  className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-white/55 transition hover:bg-white/5 hover:text-white"
                >
                  <FiUsers />
                </Link>
              </div>
              <CommunityNotifications />
              <Link
                href={profile?.username ? `/u/${encodeURIComponent(profile.username)}` : "/social-settings"}
                aria-label="Buka profil sosial"
                title="Profil sosial"
                className="shrink-0"
              >
                <UserAvatar src={profile?.avatar_url} name={profile?.username} size={38} border={profile?.avatar_border} />
              </Link>
            </div>
          </div>

          {/* Mobile quick actions bar — aman di 320px–390px, avatar tidak pernah kepotong */}
          <div className="flex flex-wrap items-center gap-2 sm:hidden">
            <ShardsBadge onClick={() => changeTab("shards")} className="h-9 px-2.5 text-[11.5px]" />
            <Link
              href="/border"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 text-[11.5px] font-bold text-amber-400"
            >
              <FiPackage size={12} /> Inventaris
            </Link>
            <Link
              href="/connections"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--line-soft)] bg-[var(--surface-1)] px-3 text-[11.5px] font-bold text-white/70"
            >
              <FiUsers size={12} /> Koneksi
            </Link>
          </div>
        </div>
        {/* TAB HEADER — 6 kolom sejajar, semua terlihat langsung di mobile tanpa scroll samping */}
        <div className="mb-5 grid grid-cols-6 border-b border-[var(--line-soft)]">
          {[
            { id: "timeline", label: "Timeline", icon: FiBookOpen },
            { id: "shards", label: "Shards", icon: FiGift },
            { id: "scanlator", label: "Scanlator", icon: FiUsers },
            { id: "favorite", label: "Bookmark", icon: FiBookmark },
            { id: "history", label: "Riwayat", icon: FiClock },
            { id: "collections", label: "Koleksi", icon: FiFolder },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => changeTab(t.id as FilesTab)}
                className={`relative flex min-w-0 flex-col items-center justify-center gap-1 px-0.5 py-2 text-[10px] font-bold transition-colors sm:flex-row sm:gap-1.5 sm:px-2 sm:py-2.5 sm:text-xs ${
                  active
                    ? "text-white"
                    : "text-white/45 hover:text-white/80"
                }`}
              >
                <Icon className={`shrink-0 text-[15px] sm:text-[14px] ${active ? "text-[var(--accent-2)]" : ""}`} />
                <span className="max-w-full truncate leading-none">{t.label}</span>
                {active && (
                  <span className="absolute inset-x-1.5 bottom-0 h-[2px] bg-[var(--accent)]" />
                )}
              </button>
            );
          })}
        </div>

        {/* SEARCH */}
        {(tab === "favorite" || tab === "history" || tab === "collections") && <div className="relative mb-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari bacaan tersimpan..."
            className="rk-input w-full rounded-lg px-3.5 py-2.5 pr-10 text-sm"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40">
            <FiSearch />
          </span>
        </div>}

        {/* CONTENT */}
        {tab === "timeline" && <SocialTimeline />}
        {tab === "shards" && <ShardsPanel />}
        {tab === "scanlator" && <ScanlatorGroupsPanel />}
        {tab === "favorite" && <FavoriteTab search={search} />}
        {tab === "history" && <HistoryTab search={search} />}
        {tab === "collections" && <CollectionTab search={search} />}
        {tab === "stats" && <StatsPanel />}
      </div>
    </div>
  );
}
