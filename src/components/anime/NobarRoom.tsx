"use client";

/**
 * NobarRoom — ruang nonton bareng.
 *
 * Realtime = polling delta 2,5 detik, berhenti total saat tab disembunyikan.
 * Data dari PostgreSQL VPS; Supabase hanya untuk auth (verifikasi JWT lokal).
 * Sinkronisasi video hanya jalan bila server diputar lewat <video> kita
 * (Ryu-lokal); server iframe lain otomatis mode chat saja.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Send, Copy, Check, X, Users, MessageCircle, Radio, Share2, RefreshCw } from "lucide-react";
import AnimePlayer, {
  type AnimePlayerSyncMetrics,
  type AnimePlayerSyncState,
} from "@/components/anime/AnimePlayer";
import { socialFetch, socialRead } from "@/lib/social/client";
import { relativeTime } from "@/lib/social/relativeTime";
import { NOBAR_EMOJIS, MAX_SYNC_STALE_S, type NobarSyncReason } from "@/lib/social/nobarShared";
import { playerDisplayName } from "@/lib/anime/playerName";
import { thumbUrl } from "@/lib/anime/thumb";
import { getSession } from "@/lib/auth/getSession";

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = m < 10 ? `0${m}` : `${m}`;
  const ss = s < 10 ? `0${s}` : `${s}`;
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

type Player = { name?: string; iframe?: string; streamUrl?: string };
type Member = { userId: string; name: string; avatarUrl: string | null; isHost: boolean };
type Message = { id: string; userId: string; name: string; body: string; createdAt: string; seq: number };
type Reaction = { emoji: string; count: number };
type Room = {
  id: string;
  episodeSlug: string;
  episodeTitle: string | null;
  animeTitle?: string | null;
  thumbnail?: string | null;
  hostId: string;
  hostName: string;
  playerLabel: string | null;
  playerUrl: string | null;
  isPlaying: boolean;
  positionSeconds: number;
  playbackUpdatedAt: string;
  endedAt: string | null;
};

type Poll = {
  room: Room;
  members: Member[];
  reactions: Reaction[];
  messages: Message[];
  viewerId: string | null;
  serverNow: string;
};

export default function NobarRoom({
  roomId,
  episode,
  episodeSlug,
}: {
  roomId: string;
  episode: { title?: string; players?: Player[] };
  episodeSlug: string;
}) {
  const [room, setRoom] = useState<Room | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareNote, setShareNote] = useState("");
  const [shareSending, setShareSending] = useState(false);
  const [shareError, setShareError] = useState("");
  const [sharedPostId, setSharedPostId] = useState<string | null>(null);
  const [tab, setTab] = useState<"chat" | "members">("chat");
  const [syncCapable, setSyncCapable] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  // Titik acuan sinkron: posisi video (detik) pada saat data diterima, plus jam
  // KLIEN saat itu. AnimePlayer menambah (Date.now() - atClientMs) sendiri.
  const [syncPoint, setSyncPoint] = useState<{
    basePosition: number;
    atClientMs: number;
    seq?: number;
    reason?: NobarSyncReason;
  } | null>(null);
  const [syncMetrics, setSyncMetrics] = useState<AnimePlayerSyncMetrics | null>(null);
  const [forceSyncTick, setForceSyncTick] = useState(0);
  const [forceSyncedFlash, setForceSyncedFlash] = useState(false);
  const [snapToLiveTick, setSnapToLiveTick] = useState(0);
  const [liveClockSec, setLiveClockSec] = useState<number | null>(null);
  // Menandai host baru memilih server: AnimePlayer akan langsung memutar.
  const [hostAutoPlay, setHostAutoPlay] = useState(false);

  const cursorRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastPlaybackUpdatedMsRef = useRef<number>(0);
  const lastAppliedRoomRef = useRef<{ isPlaying: boolean; playerUrl: string | null } | null>(null);
  const lastHostPosRef = useRef<number>(0);
  const isHost = Boolean(room && viewerId && room.hostId === viewerId);

  const players = useMemo(
    () => (episode.players || []).filter((p) => p.iframe || p.streamUrl),
    [episode.players],
  );

  useEffect(() => {
    getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);

  const applyPoll = useCallback((data: Poll, halfRttMs = 0) => {
    setRoom(data.room);
    setMembers(data.members);
    setReactions(data.reactions);
    setViewerId(data.viewerId);

    // Posisi host "saat respons server dibuat":
    //   base = positionSeconds + (serverNow - playbackUpdatedAt) bila diputar.
    // Keduanya jam SERVER, jadi selisihnya konsisten. Lalu dicatat pada jam
    // KLIEN dikurangi estimasi half-RTT supaya detik viewer benar-benar sejajar.
    //
    // GUARD 1: kalau playbackUpdatedAt sudah basi (>20 dtk), bekukan di posisi terakhir.
    // GUARD 2: jangan timpa syncPoint dari poll presence/reaksi jika timestamp
    // playback server belum lebih baru dari event SSE terakhir (anti-jitter).
    const serverNowMs = new Date(data.serverNow).getTime();
    const updatedMs = new Date(data.room.playbackUpdatedAt).getTime();
    const prevRoom = lastAppliedRoomRef.current;
    const stateChanged =
      !prevRoom ||
      prevRoom.isPlaying !== data.room.isPlaying ||
      prevRoom.playerUrl !== data.room.playerUrl;
    lastAppliedRoomRef.current = {
      isPlaying: data.room.isPlaying,
      playerUrl: data.room.playerUrl,
    };

    if (
      Number.isFinite(serverNowMs) &&
      Number.isFinite(updatedMs) &&
      (stateChanged || updatedMs > lastPlaybackUpdatedMsRef.current || lastPlaybackUpdatedMsRef.current === 0)
    ) {
      lastPlaybackUpdatedMsRef.current = Math.max(lastPlaybackUpdatedMsRef.current, updatedMs);
      const raw = (serverNowMs - updatedMs) / 1000;
      const elapsed = data.room.isPlaying && raw <= MAX_SYNC_STALE_S ? Math.max(0, raw) : 0;
      const basePos = data.room.positionSeconds + elapsed;
      if (Number.isFinite(basePos)) lastHostPosRef.current = basePos;
      setSyncPoint({
        basePosition: basePos,
        atClientMs: Date.now() - halfRttMs,
        seq: updatedMs,
      });
    }

    if (data.messages.length) {
      setMessages((current) => {
        const seen = new Set(current.map((m) => m.id));
        const fresh = data.messages.filter((m) => !seen.has(m.id));
        const next = [...current, ...fresh];
        const last = next.at(-1);
        if (last) cursorRef.current = String(last.seq);
        return next;
      });
    }
  }, []);

  const poll = useCallback(async () => {
    try {
      const query = cursorRef.current ? `?since=${encodeURIComponent(cursorRef.current)}` : "";
      const t0 = typeof performance !== "undefined" ? performance.now() : 0;
      const data = await socialRead<Poll>(`/api/social/nobar/${roomId}${query}`);
      const halfRttMs =
        typeof performance !== "undefined" ? Math.min(800, Math.max(0, (performance.now() - t0) / 2)) : 0;
      applyPoll(data, halfRttMs);
      setError("");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Gagal memuat ruang.");
    }
  }, [roomId, applyPoll]);

  // ── Realtime SSE ──
  // Satu koneksi menggantung; server mendorong chat/putar/reaksi/peserta
  // SEKETIKA. Ini menggantikan polling 2,5s (lebih cepat & lebih hemat).
  // Kalau SSE gagal/terputus, otomatis jatuh ke polling lambat sebagai jaring
  // pengaman supaya ruang tetap berfungsi.
  const sseRef = useRef<EventSource | null>(null);
  useEffect(() => {
    let closed = false;
    let fallback: ReturnType<typeof setInterval> | null = null;

    const startFallback = () => {
      if (fallback) return;
      void poll();
      fallback = setInterval(() => void poll(), 3000);
    };
    const stopFallback = () => {
      if (fallback) clearInterval(fallback);
      fallback = null;
    };

    const applyPlayback = (p: {
      isPlaying: boolean;
      positionSeconds: number;
      playerLabel: string | null;
      playerUrl: string | null;
      playbackUpdatedAt: string;
      serverNow: string;
      seq?: number;
      reason?: NobarSyncReason;
    }) => {
      setRoom((current) =>
        current
          ? {
              ...current,
              isPlaying: p.isPlaying,
              positionSeconds: p.positionSeconds,
              playerLabel: p.playerLabel,
              playerUrl: p.playerUrl,
              playbackUpdatedAt: p.playbackUpdatedAt,
            }
          : current,
      );
      const prevApplied = lastAppliedRoomRef.current;
      const playStateChanged =
        !prevApplied ||
        prevApplied.isPlaying !== p.isPlaying ||
        prevApplied.playerUrl !== p.playerUrl;
      lastAppliedRoomRef.current = { isPlaying: p.isPlaying, playerUrl: p.playerUrl };
      // Elapsed dihitung dari DUA nilai jam SERVER (serverNow - playbackUpdatedAt),
      // lalu dikompensasi ~150ms (estimasi transit Host->Server->SSE).
      // Anti-jitter: untuk heartbeat rutin saat status play/server sama, abaikan
      // perbedaan kecil (<0.65 dtk) agar jam penonton tidak bergoyang tiap 5 detik.
      const serverMs = new Date(p.serverNow).getTime();
      const updatedMs = new Date(p.playbackUpdatedAt).getTime();
      if (Number.isFinite(serverMs) && Number.isFinite(updatedMs)) {
        lastPlaybackUpdatedMsRef.current = Math.max(lastPlaybackUpdatedMsRef.current, updatedMs);
        const raw = (serverMs - updatedMs) / 1000;
        const elapsed = p.isPlaying && raw <= MAX_SYNC_STALE_S ? Math.max(0, raw) : 0;
        const basePos = p.positionSeconds + elapsed;
        if (Number.isFinite(basePos)) lastHostPosRef.current = basePos;
        const atMs = Date.now() - 150;
        setSyncPoint((prev) => {
          if (
            prev &&
            !playStateChanged &&
            p.reason === "heartbeat" &&
            p.isPlaying
          ) {
            const predictedNow = prev.basePosition + Math.max(0, (Date.now() - prev.atClientMs) / 1000);
            const incomingNow = basePos + Math.max(0, (Date.now() - atMs) / 1000);
            if (Math.abs(incomingNow - predictedNow) < 0.65) {
              return prev;
            }
          }
          return {
            basePosition: basePos,
            atClientMs: atMs,
            seq: p.seq ?? Date.now(),
            reason: p.reason,
          };
        });
      }
    };

    void poll(); // muat awal (pesan lama, peserta, reaksi)

    try {
      const es = new EventSource(`/api/social/nobar/${roomId}/events`);
      sseRef.current = es;

      es.addEventListener("ready", () => {
        stopFallback(); // SSE sehat: tak perlu polling cepat
      });

      es.addEventListener("chat", (event) => {
        try {
          const message = JSON.parse((event as MessageEvent).data) as Message;
          setMessages((current) => {
            if (current.some((m) => m.id === message.id)) return current;
            const next = [...current, message];
            const last = next.at(-1);
            if (last) cursorRef.current = String(last.seq);
            return next;
          });
        } catch {
          /* abaikan payload rusak */
        }
      });

      es.addEventListener("playback", (event) => {
        try {
          applyPlayback(JSON.parse((event as MessageEvent).data));
        } catch {
          /* abaikan */
        }
      });

      // Reaksi & kehadiran: cukup segarkan ringan (frekuensinya rendah).
      es.addEventListener("reaction", () => void poll());
      es.addEventListener("presence", () => void poll());
      es.addEventListener("closed", () => {
        setRoom((current) =>
          current
            ? { ...current, endedAt: current.endedAt || new Date().toISOString(), isPlaying: false }
            : current,
        );
      });

      es.onerror = () => {
        // EventSource otomatis mencoba menyambung ulang; selama itu pakai
        // polling lambat supaya ruang tetap hidup.
        startFallback();
      };
    } catch {
      startFallback();
    }

    // Saat tab kembali aktif: pastikan data segar & SSE masih hidup.
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void poll();
        if (sseRef.current?.readyState === EventSource.CLOSED) {
          startFallback();
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      closed = true;
      void closed;
      document.removeEventListener("visibilitychange", onVisibility);
      stopFallback();
      sseRef.current?.close();
      sseRef.current = null;
    };
  }, [roomId, poll]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, tab]);

  // Jam siaran langsung yang berdetak tiap 500ms supaya Host & Penonton melihat
  // detik yang persis sama di info bar.
  useEffect(() => {
    if (!room || !syncPoint) {
      setLiveClockSec(null);
      return;
    }
    const compute = () => {
      const elapsed = room.isPlaying ? Math.max(0, (Date.now() - syncPoint.atClientMs) / 1000) : 0;
      setLiveClockSec(Math.max(0, syncPoint.basePosition + elapsed));
    };
    compute();
    if (!room.isPlaying || room.endedAt) return;
    const timer = setInterval(compute, 500);
    return () => clearInterval(timer);
  }, [room?.isPlaying, room?.endedAt, syncPoint]);

  // Titik acuan sinkron untuk AnimePlayer (sudah dihitung di applyPoll / SSE).
  const syncState: AnimePlayerSyncState | null =
    room && syncPoint
      ? {
          isPlaying: room.isPlaying,
          basePosition: syncPoint.basePosition,
          atClientMs: syncPoint.atClientMs,
          seq: syncPoint.seq,
          reason: syncPoint.reason,
        }
      : null;

  const patchRoom = useCallback(
    async (body: Record<string, unknown>) => {
      await socialFetch(`/api/social/nobar/${roomId}`, { method: "PATCH", body: JSON.stringify(body) });
    },
    [roomId],
  );

  const onHostState = useCallback(
    (state: { isPlaying: boolean; positionSeconds: number; reason?: NobarSyncReason }) => {
      lastHostPosRef.current = state.positionSeconds;
      // Update state lokal host seketika agar jam & badge di info bar langsung akurat.
      setRoom((current) =>
        current
          ? { ...current, isPlaying: state.isPlaying, positionSeconds: state.positionSeconds }
          : current,
      );
      setSyncPoint({
        basePosition: state.positionSeconds,
        atClientMs: Date.now(),
        seq: Date.now(),
        reason: state.reason,
      });
      void patchRoom({
        isPlaying: state.isPlaying,
        positionSeconds: state.positionSeconds,
        reason: state.reason,
      }).catch(() => {});
    },
    [patchRoom],
  );

  const triggerForceSync = useCallback(() => {
    setForceSyncTick((v) => v + 1);
    setForceSyncedFlash(true);
    setTimeout(() => setForceSyncedFlash(false), 1800);
  }, []);

  const sync = useMemo(
    () => ({
      role: (isHost ? "host" : "viewer") as "host" | "viewer",
      state: syncState,
      // Host auto-mulai setelah memilih server (ala "go live"), supaya tidak
      // perlu tekan play manual lagi.
      autoPlay: isHost && hostAutoPlay,
      forceSyncTick,
      snapToLiveTick,
      onHostState,
      onCapable: setSyncCapable,
      onSyncMetrics: setSyncMetrics,
    }),
    [isHost, syncState, onHostState, hostAutoPlay, forceSyncTick, snapToLiveTick],
  );

  async function send(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await socialFetch(`/api/social/nobar/${roomId}/messages`, {
        method: "POST",
        body: JSON.stringify({ body }),
      });
      setDraft("");
      await poll();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Gagal mengirim pesan.");
    } finally {
      setBusy(false);
    }
  }

  async function react(emoji: string) {
    if (!signedIn) return;
    try {
      await socialFetch(`/api/social/nobar/${roomId}/reactions`, {
        method: "POST",
        body: JSON.stringify({ emoji }),
      });
      await poll();
    } catch {
      /* diabaikan */
    }
  }

  async function pickPlayer(player: Player) {
    // Nama server diseragamkan dengan halaman episode ("Ryu-lokal 480p").
    const label = playerDisplayName(player);
    // Host memilih server -> langsung putar dan pertahankan posisi detik terakhir.
    setHostAutoPlay(true);
    await patchRoom({
      playerUrl: player.iframe || player.streamUrl || "",
      playerLabel: label,
      positionSeconds: lastHostPosRef.current,
      reason: "server",
    }).catch(() => {});
    await poll();
  }

  async function closeRoom() {
    setConfirmClose(false);
    await socialFetch(`/api/social/nobar/${roomId}`, { method: "DELETE" }).catch(() => {});
    await poll();
  }

  function copyLink() {
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  }

  const displayTitle =
    episode.title?.replace(" Sub Indo", "") || room?.episodeTitle || room?.animeTitle || "Ruang Nobar";

  async function shareToCommunity(event: FormEvent) {
    event.preventDefault();
    if (!signedIn || shareSending) return;
    setShareSending(true);
    setShareError("");
    try {
      const nobarUrl = `https://ryukomik.com/anime/nobar/${encodeURIComponent(roomId)}`;
      const body = shareNote.trim();
      const content = `Lagi nobar ${displayTitle}${body ? `\n\n${body}` : ""}\n\n${nobarUrl}`.slice(0, 500);
      const mediaUrl = room?.thumbnail && /^https:\/\//i.test(room.thumbnail) ? room.thumbnail : null;
      const result = await socialFetch<{ post: { id: string } }>("/api/social/posts", {
        method: "POST",
        body: JSON.stringify({ content, image_url: mediaUrl, visibility: "public", is_sensitive: false }),
      });
      setSharedPostId(result.post.id);
    } catch (failure) {
      setShareError(failure instanceof Error ? failure.message : "Gagal membagikan nobar ke komunitas.");
    } finally {
      setShareSending(false);
    }
  }

  const ended = Boolean(room?.endedAt);

  return (
    <div className="mx-auto max-w-6xl px-3 pb-24 pt-5 text-white sm:px-4">
      {/* ── Header ── */}
      <div className="mb-4 flex min-w-0 items-center gap-3">
        {thumbUrl(room?.thumbnail) ? (
          <span className="relative h-12 w-[34px] shrink-0 overflow-hidden rounded-lg border border-white/10 bg-white/[0.06]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thumbUrl(room?.thumbnail)!}
              alt={room?.animeTitle || "Anime"}
              className="h-full w-full object-cover"
            />
          </span>
        ) : (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-rose-400/30 bg-rose-500/15">
            <Radio className="text-rose-200" size={17} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[.2em] text-rose-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" /> Nobar
            </span>
            {room && !ended && (
              <span className="text-[10px] font-bold text-white/55">
                {members.length} di ruangan
              </span>
            )}
          </div>
          <h1 className="mt-0.5 truncate text-[15px] font-black leading-tight text-white sm:text-base">
            {episode.title?.replace(" Sub Indo", "") || room?.episodeTitle || "Ruang Nobar"}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {!ended && (
            <button
              type="button"
              onClick={() => {
                setShareError("");
                setSharedPostId(null);
                setShareOpen(true);
              }}
              title="Bagikan nobar ke komunitas"
              className="flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-[11px] font-bold text-rose-200 transition hover:bg-rose-500/25 hover:text-white"
            >
              <Share2 size={14} />
              <span className="hidden sm:inline">Komunitas</span>
            </button>
          )}
          <button
            type="button"
            onClick={copyLink}
            title={copied ? "Link tersalin" : "Salin link nobar"}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] font-bold text-white/75 transition hover:bg-white/[0.1] hover:text-white"
          >
            {copied ? <Check size={14} className="text-[var(--accent-2)]" /> : <Copy size={14} />}
            <span className="hidden sm:inline">{copied ? "Tersalin" : "Salin"}</span>
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_350px]">
        {/* ── Video ── */}
        <div className="min-w-0">
          <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-black">
            {room?.playerUrl ? (
              <AnimePlayer key={room.playerUrl} src={room.playerUrl} sync={sync} />
            ) : (
              <div className="relative w-full" style={{ paddingTop: "56.25%" }}>
                <div className="absolute inset-0 grid place-items-center px-6 text-center">
                  <p className="text-xs font-bold text-white/60">
                    {isHost ? "Pilih server di bawah untuk mulai menonton" : "Menunggu host memilih server..."}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Info bar */}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3">
            <div className="min-w-0">
              <p className="text-[9.5px] font-black uppercase tracking-[.14em] text-white/55">Host</p>
              <p className="truncate text-[12px] font-bold text-white/90">{room?.hostName || "-"}</p>
            </div>
            {room?.playerLabel && (
              <div className="min-w-0 border-l border-white/10 pl-4">
                <p className="text-[9.5px] font-black uppercase tracking-[.14em] text-white/55">Server</p>
                <p className="truncate text-[12px] font-bold text-white/90">{room.playerLabel}</p>
              </div>
            )}
            {syncCapable && liveClockSec !== null && !ended && (
              <div className="min-w-0 border-l border-white/10 pl-4">
                <p className="text-[9.5px] font-black uppercase tracking-[.14em] text-white/55">Waktu LIVE</p>
                <p className="font-mono text-[12px] font-black tabular-nums text-white">
                  {formatClock(liveClockSec)}
                </p>
              </div>
            )}
            <div className="min-w-0 border-l border-white/10 pl-4">
              <p className="text-[9.5px] font-black uppercase tracking-[.14em] text-white/55">Sinkron</p>
              {ended ? (
                <p className="text-[12px] font-bold text-rose-300">Ruang ditutup</p>
              ) : !syncCapable ? (
                <p className="flex items-center gap-1.5 text-[12px] font-bold text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                  Chat saja
                </p>
              ) : isHost ? (
                <p
                  className={`flex items-center gap-1.5 text-[12px] font-bold ${
                    room?.isPlaying ? "text-rose-300" : "text-amber-300"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      room?.isPlaying ? "animate-pulse bg-rose-400" : "bg-amber-400"
                    }`}
                  />
                  {room?.isPlaying ? "LIVE · Host" : "Jeda · Host"}
                </p>
              ) : (
                <p
                  className={`flex items-center gap-1.5 text-[12px] font-bold ${
                    syncMetrics?.status === "live"
                      ? "text-emerald-300"
                      : syncMetrics?.status === "catching"
                        ? "text-[var(--accent-2)]"
                        : "text-amber-300"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      syncMetrics?.status === "live"
                        ? "animate-pulse bg-emerald-400"
                        : syncMetrics?.status === "catching"
                          ? "animate-pulse bg-[var(--accent-2)]"
                          : "bg-amber-400"
                    }`}
                  />
                  {syncMetrics?.status === "live"
                    ? "LIVE · Sinkron"
                    : syncMetrics?.status === "catching"
                      ? "Menyelaraskan..."
                      : syncMetrics?.status === "buffering"
                        ? "Buffering..."
                        : room?.isPlaying
                          ? "Menghubungkan..."
                          : "Host menjeda"}
                </p>
              )}
            </div>

            {syncCapable && !ended && (
              <div className="ml-auto flex items-center gap-2">
                {isHost ? (
                  <button
                    type="button"
                    onClick={triggerForceSync}
                    className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-bold text-white/85 transition hover:border-[var(--accent)]/50 hover:bg-[var(--accent)]/15 hover:text-white active:scale-95"
                    title="Kirim detik presisi ke semua penonton sekarang"
                  >
                    {forceSyncedFlash ? (
                      <>
                        <Check size={12} className="text-emerald-300" />
                        <span className="text-emerald-300">Tersinkron</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw size={12} />
                        <span>Sinkronkan</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSnapToLiveTick((v) => v + 1)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-black transition active:scale-95 ${
                      Math.abs(syncMetrics?.drift ?? 0) > 1.5 || syncMetrics?.status === "catching"
                        ? "border-rose-400/50 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
                        : "border-white/12 bg-white/[0.05] text-white/75 hover:bg-white/[0.1] hover:text-white"
                    }`}
                    title="Lompat seketika ke detik LIVE host"
                  >
                    <RefreshCw size={12} />
                    <span>Ke LIVE</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {!syncCapable && room?.playerUrl && !ended && (
            <p className="mt-2 text-[11px] leading-relaxed text-white/55">
              Server ini tidak bisa disinkronkan otomatis, jadi tonton sendiri-sendiri sambil ngobrol. Pilih server
              &ldquo;Ryu-lokal&rdquo; untuk nonton bareng yang benar-benar sinkron.
            </p>
          )}

          {/* Host: pilih server */}
          {isHost && !ended && players.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-[10px] font-black uppercase tracking-[.15em] text-white/40">
                Server untuk semua orang
              </p>
              <div className="flex flex-wrap gap-1.5">
                {players.map((player, index) => {
                  const url = player.iframe || player.streamUrl || "";
                  const active = url === room?.playerUrl;
                  return (
                    <button
                      key={index}
                      onClick={() => void pickPlayer(player)}
                      className={`max-w-full truncate rounded-xl border px-3 py-2 text-[11px] font-bold transition ${
                        active
                          ? "border-[var(--accent)]/55 bg-[var(--accent)]/15 text-white"
                          : "border-[var(--line-soft)] bg-[var(--surface-1)] text-white/65 hover:border-[var(--line-strong)] hover:text-white"
                      }`}
                    >
                      {playerDisplayName(player)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Reaksi */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] font-black uppercase tracking-[.15em] text-white/35">Reaksi</span>
            {NOBAR_EMOJIS.map((emoji) => {
              const count = reactions.find((r) => r.emoji === emoji)?.count || 0;
              return (
                <button
                  key={emoji}
                  onClick={() => void react(emoji)}
                  disabled={!signedIn || ended}
                  title={signedIn ? "Kirim reaksi" : "Masuk dulu untuk bereaksi"}
                  className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-sm transition disabled:opacity-40 ${
                    count > 0
                      ? "border-[var(--accent)]/40 bg-[var(--accent)]/12"
                      : "border-[var(--line-soft)] bg-[var(--surface-1)] hover:bg-[var(--surface-2)]"
                  }`}
                >
                  <span>{emoji}</span>
                  {count > 0 && <span className="text-[11px] font-black text-[var(--accent-2)]">{count}</span>}
                </button>
              );
            })}
            {isHost && !ended && (
              confirmClose ? (
                <div className="ml-auto flex items-center gap-1.5">
                  <button
                    onClick={() => void closeRoom()}
                    className="rounded-xl bg-rose-500 px-3 py-1.5 text-[11px] font-black text-white transition hover:bg-rose-400"
                  >
                    Ya, tutup
                  </button>
                  <button
                    onClick={() => setConfirmClose(false)}
                    className="rounded-xl border border-[var(--line-soft)] px-2.5 py-1.5 text-[11px] font-bold text-white/65 hover:text-white"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmClose(true)}
                  className="ml-auto flex items-center gap-1.5 rounded-xl border border-[var(--line-soft)] px-3 py-1.5 text-[11px] font-bold text-white/55 transition hover:border-rose-400/40 hover:text-rose-300"
                >
                  <X size={13} /> Tutup ruang
                </button>
              )
            )}
          </div>
        </div>

        {/* ── Panel ── */}
        <div className="flex min-h-[440px] min-w-0 flex-col overflow-hidden rounded-xl border border-[var(--line-soft)] bg-[var(--surface-1)] lg:min-h-0">
          <div className="flex shrink-0 border-b border-[var(--line-soft)]">
            {(
              [
                ["chat", "Obrolan", MessageCircle],
                ["members", `Peserta`, Users],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`flex flex-1 items-center justify-center gap-1.5 py-3 text-[11px] font-black uppercase tracking-wider transition ${
                  tab === key
                    ? "border-b-2 border-[var(--accent)] text-[var(--accent-2)]"
                    : "text-white/45 hover:text-white/75"
                }`}
              >
                <Icon size={13} /> {label}
                {key === "members" && members.length > 0 && (
                  <span className="rounded-md bg-white/10 px-1.5 text-[9px] text-white/60">{members.length}</span>
                )}
              </button>
            ))}
          </div>

          {tab === "chat" ? (
            <>
              <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3.5 py-3.5">
                {!messages.length && (
                  <p className="py-10 text-center text-xs text-white/55">Belum ada obrolan. Sapa yang lain!</p>
                )}
                {messages.map((message) => (
                  <div key={message.id} className="min-w-0">
                    <div className="flex min-w-0 items-baseline gap-2">
                      <span className="max-w-[10rem] truncate text-[11px] font-black text-[var(--accent-2)]">{message.name}</span>
                      <span className="shrink-0 text-[9.5px] font-medium text-white/50">{relativeTime(message.createdAt)}</span>
                    </div>
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-white/85">
                      {message.body}
                    </p>
                  </div>
                ))}
              </div>
              {signedIn === false ? (
                <p className="shrink-0 border-t border-[var(--line-soft)] px-3.5 py-3.5 text-center text-[11px] text-white/60">
                  <Link href="/login" className="font-black text-[var(--accent-2)] hover:underline">
                    Masuk
                  </Link>{" "}
                  untuk ikut ngobrol.
                </p>
              ) : (
                <form onSubmit={send} className="flex shrink-0 items-center gap-2 border-t border-[var(--line-soft)] px-3 py-3">
                  <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value.slice(0, 300))}
                    disabled={busy || ended}
                    placeholder={ended ? "Ruang sudah ditutup" : "Tulis pesan..."}
                    className="min-w-0 flex-1 rounded-lg border border-[var(--line-soft)] bg-[var(--surface-0)] px-3.5 py-2 text-[13px] text-white outline-none placeholder:text-white/45 focus:border-[var(--accent)]/60"
                  />
                  <button
                    disabled={!draft.trim() || busy || ended}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-white transition hover:brightness-110 disabled:opacity-35"
                    aria-label="Kirim"
                  >
                    <Send size={15} />
                  </button>
                </form>
              )}
            </>
          ) : (
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2.5 py-2.5">
              {members.map((member) => (
                <div key={member.userId} className="flex min-w-0 items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-white/[0.04]">
                  <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-white/10 bg-white/[0.06] text-[11px] font-black text-white/70">
                    {member.avatarUrl ? (
                      <img src={member.avatarUrl} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      (member.name || "U")[0]?.toUpperCase()
                    )}
                  </span>
                  <Link
                    href={`/u/${encodeURIComponent(member.name)}`}
                    className="min-w-0 flex-1 truncate text-[13px] font-bold text-white/85 hover:text-[var(--accent-2)]"
                  >
                    {member.name}
                  </Link>
                  {member.isHost && (
                    <span className="shrink-0 rounded-md bg-[var(--accent)]/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[var(--accent-2)]">
                      Host
                    </span>
                  )}
                </div>
              ))}
              {!members.length && <p className="py-10 text-center text-xs text-white/35">Belum ada peserta.</p>}
            </div>
          )}
        </div>
      </div>

      {error && <p className="mt-3 text-center text-xs text-rose-300">{error}</p>}
      <p className="mt-5 text-center text-[11px] text-white/35">
        <Link href={`/anime/episode/${episodeSlug}`} className="font-bold hover:text-[var(--accent-2)]">
          ← Kembali ke episode
        </Link>
      </p>

      {shareOpen && (
        <div className="fixed inset-0 z-[90] grid place-items-end bg-black/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-4">
          <button
            type="button"
            aria-label="Tutup"
            onClick={() => setShareOpen(false)}
            className="absolute inset-0"
          />
          <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-t-xl border border-white/12 bg-[var(--surface-1)] shadow-2xl sm:rounded-xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-rose-300/80">
                  Posting ke RyuSpace
                </p>
                <h2 className="mt-0.5 line-clamp-1 font-black">Ajak Nobar di Komunitas</h2>
              </div>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-lg bg-white/5 text-white/70 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            {sharedPostId ? (
              <div className="p-6 text-center">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-[var(--accent)]/15 text-[var(--accent-2)]">
                  <Check size={20} />
                </div>
                <h3 className="mt-3 text-lg font-black">Nobar dibagikan ke komunitas</h3>
                <p className="mt-1 text-sm text-white/60">
                  Pembaca lain sekarang bisa langsung klik Gabung Nobar dari timeline.
                </p>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShareOpen(false)}
                    className="rounded-lg border border-white/10 py-2.5 text-xs font-bold text-white/75"
                  >
                    Tetap di nobar
                  </button>
                  <Link
                    href={`/post/${sharedPostId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg bg-white py-2.5 text-xs font-black text-black"
                  >
                    Lihat postingan
                  </Link>
                </div>
              </div>
            ) : signedIn ? (
              <form onSubmit={shareToCommunity} className="p-4">
                <div className="flex gap-3 rounded-xl border border-rose-400/20 bg-rose-500/[0.06] p-3">
                  {thumbUrl(room?.thumbnail) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumbUrl(room?.thumbnail)!}
                      alt=""
                      className="h-20 w-14 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="grid h-20 w-14 shrink-0 place-items-center rounded-lg bg-white/5 text-rose-300">
                      <Radio size={20} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 rounded bg-rose-600/90 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider text-white">
                      Live Nobar
                    </span>
                    <p className="mt-1 line-clamp-2 text-sm font-black">{displayTitle}</p>
                    <p className="mt-0.5 text-[11px] text-white/60">Host: {room?.hostName || "-"}</p>
                  </div>
                </div>
                <textarea
                  value={shareNote}
                  onChange={(event) => setShareNote(event.target.value.slice(0, 320))}
                  disabled={shareSending}
                  rows={4}
                  autoFocus
                  placeholder="Tulis ajakan singkat (opsional), misal: Yuk gas nobar bareng..."
                  className="rk-input mt-3 w-full resize-none rounded-lg p-3.5 text-sm"
                />
                <div className="mt-1 flex justify-between text-[10.5px] text-white/55">
                  <span>Kartu & tombol Gabung Nobar ditambahkan otomatis</span>
                  <span>{shareNote.length}/320</span>
                </div>
                {shareError && (
                  <p className="mt-3 rounded-lg border border-red-400/20 bg-red-400/5 p-3 text-xs text-red-200">
                    {shareError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={shareSending}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-rose-500 py-3 text-sm font-black text-white transition hover:bg-rose-400 disabled:opacity-50"
                >
                  <Send size={15} className={shareSending ? "animate-pulse" : ""} />
                  {shareSending ? "Membagikan..." : "Bagikan ke Komunitas"}
                </button>
              </form>
            ) : (
              <div className="p-6 text-center">
                <h3 className="font-black">Masuk untuk membagikan nobar</h3>
                <p className="mt-2 text-sm text-white/60">
                  Gunakan akun Ryukomik kamu untuk membuat postingan ajakan nobar di komunitas.
                </p>
                <Link
                  href="/setting"
                  className="mt-5 block rounded-lg bg-white py-2.5 text-sm font-black text-black"
                >
                  Masuk ke akun
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
