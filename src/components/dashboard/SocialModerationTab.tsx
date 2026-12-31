"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  FiCheckCircle,
  FiExternalLink,
  FiFlag,
  FiMessageSquare,
  FiRefreshCw,
  FiShield,
  FiTrash2,
  FiUsers,
  FiXCircle,
} from "react-icons/fi";
import { socialFetch } from "@/lib/social/client";
import type { LiveChatMessage } from "@/lib/social/liveChatBus";
import {
  DashBadge,
  DashBtn,
  DashCard,
  DashEmpty,
  DashFilterBar,
  DashIconBtn,
  DashInput,
  DashNotice,
  DashPageHeader,
  DashStat,
  DashTabs,
} from "./ui";

type SocialReportItem = {
  id: number;
  reporter_id: string | null;
  reporter_name: string | null;
  target_type: "post" | "profile" | string;
  target_id: string;
  target_username: string | null;
  target_excerpt: string | null;
  reason: string;
  status: string;
  moderator_note: string | null;
  resolved_at: string | null;
  created_at: string;
};

type SocialSummary = {
  openReports: number;
  totalReports: number;
  totalPosts: number;
  totalFollows: number;
  totalBlocks: number;
  totalLiveChat: number;
};

const STATUS_TABS = [
  { id: "open", label: "Terbuka" },
  { id: "reviewed", label: "Ditinjau" },
  { id: "actioned", label: "Ditindak" },
  { id: "dismissed", label: "Ditolak" },
  { id: "all", label: "Semua" },
];

export default function SocialModerationTab() {
  const [section, setSection] = useState<"reports" | "livechat">("reports");
  const [status, setStatus] = useState<string>("open");
  const [items, setItems] = useState<SocialReportItem[]>([]);
  const [summary, setSummary] = useState<SocialSummary>({
    openReports: 0,
    totalReports: 0,
    totalPosts: 0,
    totalFollows: 0,
    totalBlocks: 0,
    totalLiveChat: 0,
  });
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [chatMessages, setChatMessages] = useState<LiveChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await socialFetch<{
        items: SocialReportItem[];
        summary?: SocialSummary;
      }>(`/api/social/moderation/reports?status=${encodeURIComponent(status)}`);
      setItems(Array.isArray(res.items) ? res.items : []);
      if (res.summary) setSummary(res.summary);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat laporan sosial.",
      );
    } finally {
      setLoading(false);
    }
  }, [status]);

  const loadLiveChat = useCallback(async () => {
    setChatLoading(true);
    setError("");
    try {
      const res = await socialFetch<{ messages: LiveChatMessage[] }>(
        "/api/social/live-chat",
      );
      setChatMessages(
        Array.isArray(res.messages) ? [...res.messages].reverse() : [],
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat pesan Live Chat.",
      );
    } finally {
      setChatLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  useEffect(() => {
    if (section === "livechat") void loadLiveChat();
  }, [section, loadLiveChat]);

  const decideReport = async (
    item: SocialReportItem,
    decision: "reviewed" | "dismissed" | "actioned",
    removeTarget = false,
  ) => {
    setBusyId(item.id);
    setNotice("");
    setError("");
    try {
      await socialFetch("/api/social/moderation/reports", {
        method: "PATCH",
        body: JSON.stringify({
          id: item.id,
          status: decision,
          note: notes[item.id] || "",
          removeTarget,
        }),
      });
      setNotice(
        removeTarget
          ? `Laporan #${item.id} ditindak & target dihapus.`
          : `Laporan #${item.id} diperbarui menjadi "${decision}".`,
      );
      await loadReports();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Gagal memproses laporan.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const deleteLiveChatMsg = async (id: string) => {
    setBusyId(id);
    setError("");
    try {
      await socialFetch(`/api/social/live-chat?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      setChatMessages((prev) => prev.filter((m) => m.id !== id));
      setSummary((prev) => ({
        ...prev,
        totalLiveChat: Math.max(0, prev.totalLiveChat - 1),
      }));
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Gagal menghapus pesan Live Chat.",
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <DashPageHeader
        eyebrow="User & Moderasi"
        title="Sosial & Live Chat"
        description="Tindak laporan post/profil komunitas dan moderasi pesan Live Chat."
        actions={
          <DashIconBtn
            onClick={() =>
              section === "reports" ? void loadReports() : void loadLiveChat()
            }
            disabled={loading || chatLoading}
            aria-label="Muat ulang"
          >
            <FiRefreshCw
              size={15}
              className={loading || chatLoading ? "animate-spin" : ""}
            />
          </DashIconBtn>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <DashStat
          label="Laporan Terbuka"
          value={summary.openReports}
          detail={`${summary.totalReports} total laporan`}
          tone={summary.openReports > 0 ? "bad" : "neutral"}
          icon={<FiFlag size={15} />}
        />
        <DashStat
          label="Post Komunitas"
          value={summary.totalPosts.toLocaleString("id-ID")}
          detail="Timeline sosial"
          icon={<FiMessageSquare size={15} />}
        />
        <DashStat
          label="Relasi Ikuti"
          value={summary.totalFollows.toLocaleString("id-ID")}
          detail={`${summary.totalBlocks} blokir`}
          icon={<FiUsers size={15} />}
        />
        <DashStat
          label="Pesan Live Chat"
          value={summary.totalLiveChat.toLocaleString("id-ID")}
          detail="Tersimpan"
          icon={<FiShield size={15} />}
        />
      </div>

      <DashCard className="overflow-hidden">
        <div className="px-3 pt-1">
          <DashTabs
            active={section}
            onChange={(id) => setSection(id)}
            tabs={[
              {
                id: "reports",
                label: "Laporan Pengguna",
                count: summary.openReports,
              },
              {
                id: "livechat",
                label: "Moderasi Live Chat",
                count: summary.totalLiveChat,
              },
            ]}
          />
        </div>
        {section === "reports" && (
          <div className="p-3.5">
            <DashFilterBar
              value={status}
              onChange={setStatus}
              options={STATUS_TABS}
            />
          </div>
        )}
      </DashCard>

      {notice && <DashNotice tone="ok">{notice}</DashNotice>}
      {error && <DashNotice tone="bad">{error}</DashNotice>}

      {section === "reports" && (
        <div className="space-y-2.5">
          {loading ? (
            <div className="py-12 text-center text-[13px] text-[var(--muted-soft)]">
              Memuat daftar laporan...
            </div>
          ) : items.length === 0 ? (
            <DashEmpty
              icon={<FiFlag size={20} />}
              title="Tidak ada laporan"
              description="Belum ada laporan pengguna pada status ini."
            />
          ) : (
            items.map((item) => {
              const targetHref =
                item.target_type === "post"
                  ? `/post/${item.target_id}`
                  : item.target_username
                    ? `/u/${encodeURIComponent(item.target_username)}`
                    : null;

              return (
                <DashCard key={item.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <DashBadge tone="neutral">
                        #{item.id} · {item.target_type}
                      </DashBadge>
                      <DashBadge
                        tone={
                          item.status === "open"
                            ? "bad"
                            : item.status === "actioned"
                              ? "warn"
                              : "neutral"
                        }
                      >
                        {item.status}
                      </DashBadge>
                      <span className="text-[12px] text-[var(--muted-soft)]">
                        Pelapor:{" "}
                        <strong className="text-[var(--foreground)]">
                          {item.reporter_name || "Anonim"}
                        </strong>
                      </span>
                      {item.target_username && (
                        <span className="text-[12px] text-[var(--muted-soft)]">
                          Target:{" "}
                          <strong className="text-[var(--foreground)]">
                            @{item.target_username}
                          </strong>
                        </span>
                      )}
                    </div>
                    <time className="text-[11px] tabular-nums text-[var(--muted-soft)]">
                      {new Date(item.created_at).toLocaleString("id-ID")}
                    </time>
                  </div>

                  <div className="rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] p-3">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--muted-soft)]">
                      Alasan Laporan
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--foreground)]">
                      {item.reason}
                    </p>
                    {item.target_excerpt && (
                      <p className="mt-2 border-t border-[var(--line-soft)] pt-2 text-[12px] text-[var(--muted-soft)]">
                        Isi post: &ldquo;{item.target_excerpt}&rdquo;
                      </p>
                    )}
                  </div>

                  {item.moderator_note && (
                    <p className="text-[12px] text-[var(--muted-soft)]">
                      Catatan moderator:{" "}
                      <span className="text-[var(--foreground)]">
                        {item.moderator_note}
                      </span>
                    </p>
                  )}

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <DashInput
                      type="text"
                      value={notes[item.id] ?? item.moderator_note ?? ""}
                      onChange={(e) =>
                        setNotes((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder="Catatan moderator (opsional)..."
                      className="flex-1"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      {targetHref && (
                        <Link
                          href={targetHref}
                          target="_blank"
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-[var(--line-soft)] bg-[var(--surface-2)] px-3 text-[12px] font-semibold text-[var(--foreground)] hover:border-[var(--line-strong)]"
                        >
                          <FiExternalLink size={13} /> Lihat
                        </Link>
                      )}
                      <DashBtn
                        size="sm"
                        variant="ghost"
                        disabled={busyId === item.id}
                        onClick={() => void decideReport(item, "reviewed")}
                      >
                        <FiCheckCircle size={13} /> Tinjau
                      </DashBtn>
                      <DashBtn
                        size="sm"
                        variant="subtle"
                        disabled={busyId === item.id}
                        onClick={() => void decideReport(item, "dismissed")}
                      >
                        <FiXCircle size={13} /> Tolak
                      </DashBtn>
                      <DashBtn
                        size="sm"
                        variant="danger"
                        disabled={busyId === item.id}
                        onClick={() =>
                          void decideReport(
                            item,
                            "actioned",
                            item.target_type === "post",
                          )
                        }
                      >
                        <FiTrash2 size={13} />
                        {item.target_type === "post"
                          ? "Tindak & Hapus"
                          : "Tindak"}
                      </DashBtn>
                    </div>
                  </div>
                </DashCard>
              );
            })
          )}
        </div>
      )}

      {section === "livechat" && (
        <div>
          {chatLoading ? (
            <div className="py-12 text-center text-[13px] text-[var(--muted-soft)]">
              Memuat pesan Live Chat terbaru...
            </div>
          ) : chatMessages.length === 0 ? (
            <DashEmpty
              icon={<FiMessageSquare size={20} />}
              title="Belum ada pesan Live Chat"
            />
          ) : (
            <DashCard className="divide-y divide-[var(--line-soft)] overflow-hidden">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="flex items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/u/${encodeURIComponent(msg.username)}`}
                        target="_blank"
                        className="text-[13px] font-semibold text-[var(--foreground)] hover:underline"
                      >
                        {msg.username}
                      </Link>
                      <span className="text-[11px] tabular-nums text-[var(--muted-soft)]">
                        {new Date(msg.createdAt).toLocaleString("id-ID")}
                      </span>
                      {msg.mediaType && (
                        <DashBadge tone="info">{msg.mediaType}</DashBadge>
                      )}
                    </div>
                    {msg.body && (
                      <p className="mt-1 break-words text-[13px] text-[var(--muted)]">
                        {msg.body}
                      </p>
                    )}
                    {msg.mediaUrl && (
                      <img
                        src={msg.mediaUrl}
                        alt="Media Live Chat"
                        className="mt-2 h-16 w-16 rounded-lg border border-[var(--line-soft)] object-cover"
                      />
                    )}
                  </div>
                  <DashBtn
                    size="sm"
                    variant="danger"
                    disabled={busyId === msg.id}
                    onClick={() => void deleteLiveChatMsg(msg.id)}
                  >
                    <FiTrash2 size={13} /> Hapus
                  </DashBtn>
                </div>
              ))}
            </DashCard>
          )}
        </div>
      )}
    </div>
  );
}
