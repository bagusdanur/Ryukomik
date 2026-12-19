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
] as const;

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
      const res = await socialFetch<{ items: SocialReportItem[]; summary?: SocialSummary }>(
        `/api/social/moderation/reports?status=${encodeURIComponent(status)}`,
      );
      setItems(Array.isArray(res.items) ? res.items : []);
      if (res.summary) setSummary(res.summary);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal memuat laporan sosial.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  const loadLiveChat = useCallback(async () => {
    setChatLoading(true);
    setError("");
    try {
      const res = await socialFetch<{ messages: LiveChatMessage[] }>("/api/social/live-chat");
      setChatMessages(Array.isArray(res.messages) ? [...res.messages].reverse() : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal memuat pesan Live Chat.");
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
      setError(err instanceof Error ? err.message : "Gagal memproses laporan.");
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
      setError(err instanceof Error ? err.message : "Gagal menghapus pesan Live Chat.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a997ff]">
            Sistem Sosial &amp; Moderasi
          </p>
          <h1 className="mt-0.5 text-lg font-black text-white">
            Laporan Pengguna &amp; Live Chat
          </h1>
        </div>
        <button
          type="button"
          onClick={() => (section === "reports" ? void loadReports() : void loadLiveChat())}
          className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#13131a] px-3 py-2 text-xs font-bold text-white/75 transition hover:border-white/20 hover:text-white"
        >
          <FiRefreshCw size={13} className={loading || chatLoading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Ringkasan Angka Sosial */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-lg border border-white/[.06] bg-[#13131a] p-3.5">
          <div className="flex items-center justify-between text-rose-400">
            <FiFlag size={15} />
            <span className="text-[10px] font-bold uppercase text-white/35">Open</span>
          </div>
          <p className="mt-2 text-2xl font-black text-white">{summary.openReports}</p>
          <p className="text-[11px] text-white/40">Laporan Terbuka ({summary.totalReports} total)</p>
        </div>

        <div className="rounded-lg border border-white/[.06] bg-[#13131a] p-3.5">
          <div className="flex items-center justify-between text-cyan-400">
            <FiMessageSquare size={15} />
            <span className="text-[10px] font-bold uppercase text-white/35">Timeline</span>
          </div>
          <p className="mt-2 text-2xl font-black text-white">{summary.totalPosts}</p>
          <p className="text-[11px] text-white/40">Post Komunitas</p>
        </div>

        <div className="rounded-lg border border-white/[.06] bg-[#13131a] p-3.5">
          <div className="flex items-center justify-between text-violet-400">
            <FiUsers size={15} />
            <span className="text-[10px] font-bold uppercase text-white/35">Relasi</span>
          </div>
          <p className="mt-2 text-2xl font-black text-white">{summary.totalFollows}</p>
          <p className="text-[11px] text-white/40">Ikuti ({summary.totalBlocks} blokir)</p>
        </div>

        <div className="rounded-lg border border-white/[.06] bg-[#13131a] p-3.5">
          <div className="flex items-center justify-between text-emerald-400">
            <FiShield size={15} />
            <span className="text-[10px] font-bold uppercase text-white/35">Live</span>
          </div>
          <p className="mt-2 text-2xl font-black text-white">{summary.totalLiveChat}</p>
          <p className="text-[11px] text-white/40">Pesan Live Chat</p>
        </div>
      </div>

      {/* Sub-tab switch */}
      <div className="flex items-center gap-2 border-b border-white/[.07] pb-2">
        <button
          type="button"
          onClick={() => setSection("reports")}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            section === "reports"
              ? "bg-[#7c5cfc] text-white"
              : "bg-[#13131a] text-white/55 hover:text-white"
          }`}
        >
          <FiFlag size={13} />
          Laporan Pengguna
          {summary.openReports > 0 && (
            <span className="rounded bg-black/25 px-1.5 py-0.5 text-[10px] font-black">
              {summary.openReports}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSection("livechat")}
          className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
            section === "livechat"
              ? "bg-[#7c5cfc] text-white"
              : "bg-[#13131a] text-white/55 hover:text-white"
          }`}
        >
          <FiMessageSquare size={13} />
          Moderasi Live Chat
        </button>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
          {error}
        </div>
      )}

      {/* ── SECTION: LAPORAN PENGGUNA ── */}
      {section === "reports" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatus(tab.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  status === tab.id
                    ? "border-[#7c5cfc]/60 bg-[#7c5cfc]/15 text-[#c4b5fd]"
                    : "border-white/[.07] bg-[#13131a] text-white/45 hover:text-white/80"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="rounded-lg border border-white/[.06] bg-[#13131a] py-12 text-center text-xs text-white/40">
              Memuat daftar laporan...
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-white/[.06] bg-[#13131a] py-12 text-center text-xs text-white/40">
              Tidak ada laporan pada status ini.
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.map((item) => {
                const targetHref =
                  item.target_type === "post"
                    ? `/post/${item.target_id}`
                    : item.target_username
                      ? `/u/${encodeURIComponent(item.target_username)}`
                      : null;

                return (
                  <article
                    key={item.id}
                    className="rounded-lg border border-white/[.07] bg-[#13131a] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white/80">
                          #{item.id} · {item.target_type}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            item.status === "open"
                              ? "bg-rose-500/15 text-rose-300"
                              : item.status === "actioned"
                                ? "bg-amber-500/15 text-amber-300"
                                : "bg-white/[.06] text-white/50"
                          }`}
                        >
                          {item.status}
                        </span>
                        <span className="text-[11px] text-white/45">
                          Pelapor:{" "}
                          <b className="text-white/80">{item.reporter_name || "Anonim"}</b>
                        </span>
                        {item.target_username && (
                          <span className="text-[11px] text-white/45">
                            Target:{" "}
                            <b className="text-cyan-300">@{item.target_username}</b>
                          </span>
                        )}
                      </div>
                      <time className="text-[10.5px] text-white/35">
                        {new Date(item.created_at).toLocaleString("id-ID")}
                      </time>
                    </div>

                    <div className="rounded-md border border-white/[.06] bg-black/25 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-white/35">
                        Alasan Laporan
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-white/85">{item.reason}</p>
                      {item.target_excerpt && (
                        <p className="mt-2 border-t border-white/[.06] pt-2 text-[11px] text-white/50">
                          Isi post: &ldquo;{item.target_excerpt}&rdquo;
                        </p>
                      )}
                    </div>

                    {item.moderator_note && (
                      <p className="text-[11px] text-white/50">
                        Catatan moderator: <span className="text-white/75">{item.moderator_note}</span>
                      </p>
                    )}

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={notes[item.id] ?? item.moderator_note ?? ""}
                        onChange={(e) =>
                          setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Catatan moderator (opsional)..."
                        className="h-9 flex-1 rounded-md border border-white/10 bg-[#0c0c10] px-3 text-xs text-white placeholder:text-white/30 focus:border-[#7c5cfc] focus:outline-none"
                      />

                      <div className="flex flex-wrap items-center gap-1.5">
                        {targetHref && (
                          <Link
                            href={targetHref}
                            target="_blank"
                            className="flex h-9 items-center gap-1 rounded-md border border-white/10 bg-white/[.04] px-2.5 text-xs font-semibold text-white/75 hover:bg-white/10 hover:text-white"
                          >
                            <FiExternalLink size={12} />
                            Lihat
                          </Link>
                        )}
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void decideReport(item, "reviewed")}
                          className="flex h-9 items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
                        >
                          <FiCheckCircle size={12} />
                          Tinjau
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void decideReport(item, "dismissed")}
                          className="flex h-9 items-center gap-1 rounded-md border border-white/10 bg-white/[.04] px-2.5 text-xs font-bold text-white/65 hover:bg-white/10 disabled:opacity-40"
                        >
                          <FiXCircle size={12} />
                          Tolak
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() =>
                            void decideReport(item, "actioned", item.target_type === "post")
                          }
                          className="flex h-9 items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/15 px-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/25 disabled:opacity-40"
                        >
                          <FiTrash2 size={12} />
                          {item.target_type === "post" ? "Tindak & Hapus" : "Tindak"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── SECTION: MODERASI LIVE CHAT ── */}
      {section === "livechat" && (
        <div className="space-y-2">
          {chatLoading ? (
            <div className="rounded-lg border border-white/[.06] bg-[#13131a] py-12 text-center text-xs text-white/40">
              Memuat pesan Live Chat terbaru...
            </div>
          ) : chatMessages.length === 0 ? (
            <div className="rounded-lg border border-white/[.06] bg-[#13131a] py-12 text-center text-xs text-white/40">
              Belum ada pesan di Live Chat.
            </div>
          ) : (
            <div className="divide-y divide-white/[.06] overflow-hidden rounded-lg border border-white/[.07] bg-[#13131a]">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-white/[.02]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/u/${encodeURIComponent(msg.username)}`}
                        target="_blank"
                        className="text-xs font-bold text-white hover:underline"
                      >
                        {msg.username}
                      </Link>
                      <span className="text-[10px] text-white/35">
                        {new Date(msg.createdAt).toLocaleString("id-ID")}
                      </span>
                      {msg.mediaType && (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-cyan-300">
                          {msg.mediaType}
                        </span>
                      )}
                    </div>
                    {msg.body && (
                      <p className="mt-1 break-words text-xs text-white/80">{msg.body}</p>
                    )}
                    {msg.mediaUrl && (
                      <img
                        src={msg.mediaUrl}
                        alt="Media Live Chat"
                        className="mt-1.5 h-16 w-16 rounded border border-white/10 object-cover"
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={busyId === msg.id}
                    onClick={() => void deleteLiveChatMsg(msg.id)}
                    className="flex shrink-0 items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
                  >
                    <FiTrash2 size={12} />
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
