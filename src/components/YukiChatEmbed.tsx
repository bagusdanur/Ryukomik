"use client";

import { useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { FiMessageCircle, FiUsers, FiX } from "react-icons/fi";
import { AuthContext } from "@/components/auth/AuthProvider";
import LiveChatPanel, { LIVE_CHAT_SEEN_SEQ_KEY } from "@/components/LiveChatPanel";
import QuestWindowPanel from "@/components/rewards/QuestWindowPanel";
import ShardIcon from "@/components/rewards/ShardIcon";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { getSession } from "@/lib/auth/getSession";
import { socialRead } from "@/lib/social/client";

const YUKI_EMBED_URL = "https://yuki.ryukomik.com/embed.html";
const YUKI_ORIGIN = "https://yuki.ryukomik.com";
const YUKI_CTX_MAX = 200;

type ActiveTab = "quest" | "live" | "yuki";

type StorageAccessDocument = Document & {
  requestStorageAccessForOrigin?: (origin: string) => Promise<void>;
};

function cleanPageTitle(value: string | null | undefined) {
  return (value || "")
    .replace(/\s+/g, " ")
    .replace(/\s*\|\s*Ryukomik\s*$/i, "")
    .replace(/\s*[–—-]\s*Ryukomik\s*$/i, "")
    .replace(/\s+Bahasa Indonesia(?:\s*[–—-].*)?$/i, "")
    .replace(/^Baca\s+/i, "")
    .replace(/^(Ryukomik\s*[-|]\s*)/i, "")
    .trim();
}

function humanizeSlug(value: string | null | undefined) {
  return decodeURIComponent(value || "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function chapterLabelFromPath(pathname: string) {
  const normalizedPath = decodeURIComponent(pathname);
  const match = /(?:^|\/)(?:chapter|ch)[-_/ ]?(\d+(?:\.\d+)?)(?:$|\/)/i.exec(normalizedPath);
  if (!match) return "";
  return `Chapter ${match[1]}`;
}

function resolveYukiContext(pathname: string) {
  const heading = document.querySelector("h1")?.textContent?.trim();
  const cleanTitle = cleanPageTitle(heading) || cleanPageTitle(document.title);

  const segments = pathname.split("/").filter(Boolean);
  const slug = segments[segments.length - 1];
  let title = cleanTitle;
  if (!title || /^ryukomik$/i.test(title)) {
    title = humanizeSlug(slug);
  }

  const chapterLabel = chapterLabelFromPath(pathname);
  if (
    chapterLabel &&
    pathname.startsWith("/chapter/") &&
    !new RegExp(chapterLabel.replace(".", "\\."), "i").test(title)
  ) {
    title = `${title} ${chapterLabel}`.trim();
  }

  return title.slice(0, YUKI_CTX_MAX).trim();
}

export default function YukiChatEmbed() {
  const pathname = usePathname();
  const { user: localUser } = useContext(AuthContext);
  const { user: supaUser } = useSupabaseUser();
  const user = localUser || supaUser;

  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("live");
  const [embedContext, setEmbedContext] = useState("");
  const [liveOnline, setLiveOnline] = useState<number>(0);
  const [unreadReplies, setUnreadReplies] = useState<number>(0);
  const [questActionCount, setQuestActionCount] = useState<number>(0);

  const hasMobileCommunityComposer =
    pathname === "/feed" || pathname === "/komunitas" || pathname === "/files";

  // Cek jumlah misi siap klaim + absen harian secara ringan saat panel Quest tertutup.
  useEffect(() => {
    if (!user?.id) {
      setQuestActionCount(0);
      return;
    }
    if (open && activeTab === "quest") return;
    let active = true;

    const checkQuestActions = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const { data } = await getSession();
        const token = data.session?.access_token;
        if (!token || !active) return;
        const res = await fetch("/api/rewards/summary?lite=1", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const json = (await res.json()) as {
          wallet?: { checked_in_today?: boolean };
          claimableCount?: number;
          quests?: Array<{ claimable?: boolean }>;
          achievements?: Array<{ claimable?: boolean }>;
        };
        const checkinNeeded = json.wallet?.checked_in_today === false ? 1 : 0;
        const claimable =
          typeof json.claimableCount === "number"
            ? json.claimableCount
            : (json.quests?.filter((q) => q.claimable).length ?? 0) +
              (json.achievements?.filter((a) => a.claimable).length ?? 0);
        if (active) setQuestActionCount(checkinNeeded + claimable);
      } catch {
        /* non-fatal */
      }
    };

    void checkQuestActions();
    const onRewardsUpdated = () => void checkQuestActions();
    window.addEventListener("rk-rewards-updated", onRewardsUpdated);
    const timer = window.setInterval(() => void checkQuestActions(), 90_000);
    return () => {
      active = false;
      window.removeEventListener("rk-rewards-updated", onRewardsUpdated);
      window.clearInterval(timer);
    };
  }, [user?.id, open, activeTab]);

  // Izinkan komponen lain membuka Jendela Quest lewat custom event.
  useEffect(() => {
    const onOpenQuest = () => {
      setActiveTab("quest");
      setOpen(true);
    };
    window.addEventListener("rk-open-quest-panel", onOpenQuest);
    return () => window.removeEventListener("rk-open-quest-panel", onOpenQuest);
  }, []);

  // Cek jumlah balasan Live Chat yang belum dibaca secara ringan saat panel tertutup.
  useEffect(() => {
    if (!user?.id || (open && activeTab === "live")) return;
    let active = true;

    const checkUnread = () => {
      if (document.visibilityState === "hidden") return;
      let sinceSeq = 0;
      try {
        sinceSeq = Number(localStorage.getItem(LIVE_CHAT_SEEN_SEQ_KEY) || "0");
      } catch {
        sinceSeq = 0;
      }
      socialRead<{ unreadReplies?: number }>(
        `/api/social/live-chat?unreadOnly=1&sinceSeq=${Math.max(0, Math.floor(sinceSeq))}`,
      )
        .then((res) => {
          if (active && typeof res.unreadReplies === "number") {
            setUnreadReplies(res.unreadReplies);
          }
        })
        .catch(() => undefined);
    };

    checkUnread();
    const timer = window.setInterval(checkUnread, 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user?.id, open, activeTab]);

  useEffect(() => {
    if (!open) return;
    if (activeTab === "yuki") {
      setEmbedContext(resolveYukiContext(pathname));
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);

    const isMobile = window.innerWidth < 640;
    const prevOverflow = document.body.style.overflow;
    if (isMobile) document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      if (isMobile) document.body.style.overflow = prevOverflow;
    };
  }, [open, activeTab, pathname]);

  const openPanel = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === "live") {
      setUnreadReplies(0);
    } else if (tab === "yuki") {
      setEmbedContext(resolveYukiContext(pathname));
      const storageDocument = document as StorageAccessDocument;
      storageDocument.requestStorageAccessForOrigin?.(YUKI_ORIGIN).catch(() => {});
    }
    setOpen(true);
  };

  const embedUrl = embedContext
    ? `${YUKI_EMBED_URL}?ctx=${encodeURIComponent(embedContext)}`
    : YUKI_EMBED_URL;

  if (
    pathname.startsWith("/chapter") ||
    pathname.startsWith("/novel/chapter") ||
    pathname.startsWith("/game/arena") ||
    pathname.startsWith("/scanlator") ||
    pathname.startsWith("/aturan")
  ) {
    return null;
  }

  if (open) {
    return (
      <>
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[69] bg-black/60 backdrop-blur-[2px] sm:hidden"
        />

        <aside className="fixed inset-x-0 bottom-0 z-[70] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:z-[55]">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={
              activeTab === "quest"
                ? "Jendela Misi dan Shards"
                : activeTab === "live"
                  ? "Live Chat Ryukomik"
                  : "Chat dengan Yuki"
            }
            className="flex h-[84dvh] w-full flex-col overflow-hidden rounded-t-lg border-t border-[var(--line-soft)] bg-[var(--surface-0)] pb-[env(safe-area-inset-bottom)] shadow-[0_-16px_50px_rgba(0,0,0,0.55)] sm:h-[min(78vh,680px)] sm:w-[420px] sm:rounded-lg sm:border sm:pb-0 sm:shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
          >
            <div className="flex shrink-0 justify-center bg-[var(--surface-1)] pt-2 pb-1 sm:hidden">
              <span className="h-1 w-9 rounded-full bg-[var(--line-strong)]" />
            </div>

            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--line-soft)] bg-[var(--surface-1)] px-3 py-2.5">
              <div className="flex flex-1 items-center gap-1 rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] p-1 sm:flex-initial">
                <button
                  type="button"
                  onClick={() => openPanel("quest")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded px-2.5 py-2 text-xs font-bold transition sm:flex-initial sm:px-3 sm:py-1.5 ${
                    activeTab === "quest"
                      ? "bg-[var(--accent)] text-[var(--accent-fg,#ffffff)]"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <ShardIcon
                    size={13}
                    className={activeTab === "quest" ? "text-[var(--accent-fg,#ffffff)]" : "text-amber-500"}
                  />
                  <span>Quest</span>
                  {questActionCount > 0 && (
                    <span
                      className={`rounded px-1.5 py-[1px] text-[10px] font-black ${
                        activeTab === "quest"
                          ? "bg-black/20 text-[var(--accent-fg,#ffffff)]"
                          : "bg-rose-500 text-white"
                      }`}
                    >
                      {questActionCount > 9 ? "9+" : questActionCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openPanel("live")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded px-2.5 py-2 text-xs font-bold transition sm:flex-initial sm:px-3 sm:py-1.5 ${
                    activeTab === "live"
                      ? "bg-[var(--accent)] text-[var(--accent-fg,#ffffff)]"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      activeTab === "live" ? "bg-emerald-500" : "bg-emerald-400"
                    }`}
                  />
                  <span className="sm:hidden">Chat</span>
                  <span className="hidden sm:inline">Live Chat</span>
                  {liveOnline > 0 && (
                    <span
                      className={`rounded px-1.5 py-[1px] text-[10px] font-black ${
                        activeTab === "live"
                          ? "bg-black/15 text-[var(--accent-fg,#ffffff)]"
                          : "bg-[var(--surface-2)] text-[var(--muted)]"
                      }`}
                    >
                      {liveOnline}
                    </span>
                  )}
                  {activeTab !== "live" && unreadReplies > 0 && (
                    <span className="rounded bg-rose-500 px-1.5 py-[1px] text-[10px] font-black text-white">
                      {unreadReplies > 9 ? "9+" : unreadReplies}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openPanel("yuki")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded px-2.5 py-2 text-xs font-bold transition sm:flex-initial sm:px-3 sm:py-1.5 ${
                    activeTab === "yuki"
                      ? "bg-[var(--accent)] text-[var(--accent-fg,#ffffff)]"
                      : "text-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <FiMessageCircle size={13} />
                  <span>Yuki</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup jendela"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--line-soft)] bg-[var(--surface-0)] text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--foreground)] sm:h-8 sm:w-8"
              >
                <FiX size={17} />
              </button>
            </header>

            {activeTab === "quest" ? (
              <div className="min-h-0 flex-1">
                <QuestWindowPanel
                  onActionCountChange={setQuestActionCount}
                  onClose={() => setOpen(false)}
                />
              </div>
            ) : activeTab === "live" ? (
              <div className="min-h-0 flex-1">
                <LiveChatPanel
                  onOnlineChange={setLiveOnline}
                  onUnreadRepliesChange={setUnreadReplies}
                  onNavigateProfile={() => setOpen(false)}
                />
              </div>
            ) : (
              <div className="relative min-h-0 flex-1 bg-[var(--background)]">
                <div className="absolute inset-0 flex items-center justify-center text-xs text-[var(--muted-soft)]">
                  Menyiapkan Yuki...
                </div>
                <div className="absolute inset-0 z-[1] overflow-hidden bg-[var(--background)]">
                  <iframe
                    src={embedUrl}
                    title="Yuki"
                    loading="lazy"
                    allow="clipboard-write"
                    className="h-[113.637%] w-[113.637%] origin-top-left scale-[0.88] border-0 bg-[var(--background)] sm:h-[108.696%] sm:w-[108.696%] sm:scale-[0.92]"
                  />
                </div>
              </div>
            )}
          </section>
        </aside>
      </>
    );
  }

  return (
    <aside
      className={`fixed right-2.5 z-[55] sm:bottom-5 sm:right-5 ${
        hasMobileCommunityComposer
          ? "bottom-[calc(8.5rem+env(safe-area-inset-bottom))]"
          : "bottom-[calc(5.1rem+env(safe-area-inset-bottom))]"
      }`}
    >
      {/* Split Pill Ikon-Only: Quest, Live Chat & Yuki AI sangat ringkas untuk mobile & desktop */}
      <div
        role="group"
        aria-label="Akses cepat Misi Shards, Live Chat, dan Yuki AI"
        className="flex h-10 items-stretch overflow-hidden rounded-lg border border-[var(--line-strong)] bg-[var(--surface-1)]/95 text-[var(--foreground)] shadow-lg backdrop-blur-md"
      >
        <button
          type="button"
          onClick={() => openPanel("quest")}
          aria-label="Buka Jendela Misi & Shards"
          title={
            questActionCount > 0
              ? `Misi & Shards (${questActionCount} siap diklaim)`
              : "Misi & Shards"
          }
          className="relative grid h-10 w-10 place-items-center transition hover:bg-[var(--surface-2)] active:scale-95"
        >
          <ShardIcon size={15} className="text-amber-500" />
          {questActionCount > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded bg-rose-500 px-1 text-[9px] font-black leading-none text-white">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 animate-ping rounded bg-rose-500 opacity-50"
              />
              <span className="relative">
                {questActionCount > 9 ? "9+" : questActionCount}
              </span>
            </span>
          )}
        </button>

        <span aria-hidden="true" className="my-2 w-px bg-[var(--line-soft)]" />

        <button
          type="button"
          onClick={() => openPanel("live")}
          aria-label="Buka Live Chat"
          title={unreadReplies > 0 ? `Live Chat (${unreadReplies} balasan baru)` : "Live Chat"}
          className="relative grid h-10 w-10 place-items-center transition hover:bg-[var(--surface-2)] active:scale-95"
        >
          <FiUsers size={16} className="text-[var(--foreground)]" />
          {unreadReplies > 0 ? (
            <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded bg-rose-500 px-1 text-[9px] font-black leading-none text-white">
              {unreadReplies > 9 ? "9+" : unreadReplies}
            </span>
          ) : (
            <span className="absolute right-1.5 top-1.5 flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-65" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
          )}
        </button>

        <span aria-hidden="true" className="my-2 w-px bg-[var(--line-soft)]" />

        <button
          type="button"
          onClick={() => openPanel("yuki")}
          aria-label="Buka chat Yuki AI"
          title="Yuki AI"
          className="grid h-10 w-10 place-items-center transition hover:bg-[var(--surface-2)] active:scale-95"
        >
          <span
            className="grid h-7 w-7 place-items-center rounded-md"
            style={{
              background: "var(--accent)",
              color: "var(--accent-fg, #ffffff)",
            }}
          >
            <FiMessageCircle size={14} />
          </span>
        </button>
      </div>
    </aside>
  );
}
