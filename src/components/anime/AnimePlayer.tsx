"use client";

/**
 * AnimePlayer — "ryu-lokal" versi anime.
 *
 * Pola ini meniru HentaiPlayer (nekopoi/streampoi): kalau server yang dipilih
 * didukung resolver kita, videonya diambil LANGSUNG dari player dan diputar
 * memakai <video> sendiri. Efeknya iklan hilang total, karena iklan player
 * tidak ikut terbawa (di filedon, iklan terpisah dari file video).
 *
 * Untuk server yang belum didukung (vidhide/mega/blogs/odstream), komponen ini
 * otomatis jatuh kembali ke <iframe> seperti sebelumnya.
 *
 * Catatan: filedon menyajikan MP4 (bukan HLS), jadi tidak butuh hls.js.
 * Kalau nanti resolver HLS ditambahkan, tinggal pakai pola HentaiPlayer.
 */

import { useEffect, useRef, useState } from "react";
import {
  FaPlay,
  FaPause,
  FaVolumeUp,
  FaVolumeMute,
  FaExpand,
  FaCompress,
} from "react-icons/fa";
import type { NobarSyncReason } from "@/lib/social/nobarShared";

const API_BASE = "https://apiv2.ryukomik.com";

type ResolvedStream = {
  success?: boolean;
  provider?: string;
  url?: string;
  url_proxy?: string;
  filename?: string;
  size?: number;
  mimeType?: string;
  /** true bila stream berupa HLS (.m3u8) — diputar lewat hls.js, bukan <video src>. */
  isHls?: boolean;
  /** true bila harus diputar langsung dari URL asli, TANPA proxy VPS.
   *  Dipakai player googlevideo yang menolak IP datacenter (403). */
  direct?: boolean;
};

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
} & Partial<T>;

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return "00:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
}

function formatSize(bytes?: number) {
  if (!bytes || !Number.isFinite(bytes)) return "";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Sinkronisasi nobar (opsional). Hanya berlaku saat server diputar memakai
 * <video> milik kita (server "Ryu-lokal"); untuk iframe pihak ketiga tidak ada
 * yang bisa dikendalikan, jadi `onCapable(false)` dan nobar jalan mode chat.
 */
export type AnimePlayerSyncState = {
  isPlaying: boolean;
  /** Posisi (detik) pada saat state ini disusun di klien. */
  basePosition: number;
  /** Jam klien (Date.now()) saat basePosition disusun. */
  atClientMs: number;
  /** Urutan monotonik event untuk memicu koreksi segera tanpa menunggu interval. */
  seq?: number;
  /** Alasan update terakhir dari host (play/pause/seek/heartbeat/force/server). */
  reason?: NobarSyncReason;
};
export type AnimePlayerSyncMetrics = {
  drift: number;
  status: "live" | "catching" | "paused" | "buffering";
  targetTime: number;
};
export type AnimePlayerSync = {
  role: "host" | "viewer";
  state?: AnimePlayerSyncState | null;
  /** Mulai otomatis begitu stream siap (dipakai host setelah memilih server). */
  autoPlay?: boolean;
  /** Naikkan angka ini dari Host UI untuk memaksa kirim detik presisi sekarang juga. */
  forceSyncTick?: number;
  /** Naikkan angka ini dari Viewer UI untuk melompat seketika ke detik LIVE. */
  snapToLiveTick?: number;
  onHostState?: (state: { isPlaying: boolean; positionSeconds: number; reason?: NobarSyncReason }) => void;
  onCapable?: (capable: boolean) => void;
  onSyncMetrics?: (metrics: AnimePlayerSyncMetrics) => void;
};

export default function AnimePlayer({ src, sync }: { src?: string; sync?: AnimePlayerSync }) {
  const [loading, setLoading] = useState(false);
  const [stream, setStream] = useState<ResolvedStream | null>(null);
  const [failed, setFailed] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsTimer = useRef<NodeJS.Timeout | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [viewerSyncUi, setViewerSyncUi] = useState<AnimePlayerSyncMetrics>({
    drift: 0,
    status: "paused",
    targetTime: 0,
  });
  // Autoplay bersuara diblokir browser; kalau kita terpaksa mulai dalam keadaan
  // mute (supaya video tetap jalan otomatis saat join), tampilkan tombol untuk
  // menyalakan suara sekali ketuk.
  const [needsUnmute, setNeedsUnmute] = useState(false);
  // Sekali user memilih menyalakan suara, jangan pernah dibisukan lagi oleh
  // koreksi otomatis (dulu .catch() men-set muted=true kembali → tombol seperti
  // tidak berfungsi / berkedip).
  const userUnmutedRef = useRef(false);
  const barRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<{ destroy(): void } | null>(null);

  // ── Resolve stream: hanya untuk server yang didukung resolver ──
  useEffect(() => {
    if (!src) return;

    let mounted = true;
    setFailed(false);
    setStream(null);

    const run = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/stream/resolve?url=${encodeURIComponent(src)}`);
        const json = (await res.json()) as ApiResponse<ResolvedStream>;
        if (!mounted) return;

        // /stream/resolve membalas { success, url_proxy, ... } di root,
        // bukan dibungkus `data` seperti /animeid/*.
        const payload = (json.data ?? json) as ResolvedStream;
        if (json.success && payload?.url_proxy) {
          setStream(payload);
        } else {
          setFailed(true);
        }
      } catch {
        if (mounted) setFailed(true);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    run();
    return () => {
      mounted = false;
    };
  }, [src]);

  // ── HLS (vidhide): hls.js menempel ke <video> yang sama ──
  // CDN vidhide mengirim CORS `Access-Control-Allow-Origin: *`, jadi stream
  // diambil LANGSUNG dari browser tanpa lewat proxy VPS — hemat bandwidth.
  useEffect(() => {
    const v = videoRef.current;
    const url = stream?.isHls ? stream.url : null;
    if (!v || !url) return;

    // Safari/iOS sudah bisa putar HLS native — tidak perlu hls.js.
    if (v.canPlayType("application/vnd.apple.mpegurl")) {
      v.src = url;
      return () => {
        v.removeAttribute("src");
        v.load();
      };
    }

    let disposed = false;
    import("hls.js")
      .then(({ default: Hls }) => {
        if (disposed || !videoRef.current) return;
        if (!Hls.isSupported()) { setFailed(true); return; }
        const hls = new Hls({ enableWorker: true, maxBufferLength: 60 });
        hlsRef.current = hls;
        hls.on(Hls.Events.ERROR, (_ev: unknown, data: { fatal?: boolean; type?: string }) => {
          if (!data?.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
          else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
          else setFailed(true);
        });
        hls.loadSource(url);
        hls.attachMedia(videoRef.current!);
      })
      .catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      if (hlsRef.current) { hlsRef.current.destroy(); hlsRef.current = null; }
    };
  }, [stream?.isHls, stream?.url]);

  // ── Event video ──
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onTime = () => {
      if (!isDragging) setCurrentTime(v.currentTime);
    };
    const onMeta = () => setDuration(v.duration || 0);
    const onVol = () => {
      setVolume(v.volume);
      setIsMuted(v.muted);
    };
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => setIsBuffering(false);

    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("volumechange", onVol);
    v.addEventListener("waiting", onWaiting);
    v.addEventListener("playing", onPlaying);
    return () => {
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("loadedmetadata", onMeta);
      v.removeEventListener("volumechange", onVol);
      v.removeEventListener("waiting", onWaiting);
      v.removeEventListener("playing", onPlaying);
    };
  }, [stream, isDragging]);

  // ── Fullscreen ──
  useEffect(() => {
    const onFs = () => {
      const active = !!document.fullscreenElement;
      setIsFullscreen(active);
      if (active) {
        // Sebagian browser menolak lock saat promise requestFullscreen masih
        // berjalan; ulangi setelah event fullscreen benar-benar aktif.
        try {
          void (
            screen.orientation as unknown as {
              lock?: (mode: string) => Promise<void>;
            }
          )?.lock?.("landscape");
        } catch {
          // diabaikan
        }
      }
      if (!active) {
        try {
          (screen.orientation as unknown as { unlock?: () => void })?.unlock?.();
        } catch {
          // diabaikan
        }
      }
    };
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("webkitfullscreenchange", onFs as EventListener);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("webkitfullscreenchange", onFs as EventListener);
    };
  }, []);

  // ── Sinkronisasi nobar (hanya untuk <video> milik kita) ──
  // URL yang benar-benar diputar.
  // - HLS: URL ASLI (playlist anak memuat URL relatif yang menunjuk ke host
  //   aslinya, sehingga lewat proxy malah rusak; CDN-nya juga kirim CORS `*`).
  // - `direct` (googlevideo): proxy VPS ditolak 403 oleh IP datacenter, dan
  //   <video src> tanpa crossOrigin tidak butuh CORS — jadi langsung saja.
  // - Selain itu: proxy lokal supaya bebas CORS/hotlink.
  const streamUrl = stream ? (stream.isHls || stream.direct ? stream.url : stream.url_proxy) : null;

  // iOS Safari memakai fullscreen bawaan <video> (tidak memicu
  // `fullscreenchange`), jadi status fullscreen diambil dari event webkit.
  useEffect(() => {
    const video = videoRef.current as HTMLVideoElement | null;
    if (!video) return;
    const onBegin = () => setIsFullscreen(true);
    const onEnd = () => setIsFullscreen(false);
    video.addEventListener("webkitbeginfullscreen", onBegin);
    video.addEventListener("webkitendfullscreen", onEnd);
    return () => {
      video.removeEventListener("webkitbeginfullscreen", onBegin);
      video.removeEventListener("webkitendfullscreen", onEnd);
    };
  }, [streamUrl]);
  const syncCapable = Boolean(sync && streamUrl && !failed);
  const syncRole = sync?.role ?? null;
  // Callback & state disimpan di ref supaya effect tidak dipasang-ulang tiap
  // render (objek `sync` dibuat ulang oleh komponen induk).
  const syncRef = useRef(sync);
  syncRef.current = sync;

  // Hangatkan modul hls.js sejak halaman episode dibuka. Kalau ditunggu sampai
  // stream HLS tersedia, unduhan chunk ini ikut menambah jeda "video belum
  // muncul" — padahal waktu unduhnya bisa dipindah ke saat halaman dibuka.
  useEffect(() => {
    import("hls.js").catch(() => {});
  }, []);

  useEffect(() => {
    syncRef.current?.onCapable?.(syncCapable);
  }, [syncCapable]);

  // Host: begitu stream siap, langsung putar (tanpa perlu tekan play manual),
  // lalu laporkan state "playing" ke ruang supaya penonton ikut jalan.
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (syncRole !== "host" || !syncCapable || !syncRef.current?.autoPlay) return;
    if (autoStartedRef.current) return;
    const v = videoRef.current;
    if (!v) return;
    autoStartedRef.current = true;
    v.muted = true; // supaya autoplay diizinkan browser
    setNeedsUnmute(true);
    v.play()
      .then(() => {
        const current = syncRef.current;
        if (current?.onHostState) {
          current.onHostState({ isPlaying: true, positionSeconds: v.currentTime, reason: "play" });
        }
      })
      .catch(() => {});
  }, [syncRole, syncCapable]);

  // Host: laporkan play/pause/seek SEKETIKA, lalu heartbeat posisi tiap 3 detik
  // selama diputar agar penonton selalu punya titik acuan segar setara live.
  useEffect(() => {
    if (syncRole !== "host" || !syncCapable) return;
    const v = videoRef.current;
    if (!v) return;
    let buffering = false;
    const report = (reason: NobarSyncReason) => {
      const current = syncRef.current;
      if (!current?.onHostState || !Number.isFinite(v.currentTime)) return;
      // Saat host sedang buffering (waiting), laporkan isPlaying=false supaya
      // penonton ikut berhenti di detik yang sama, bukan maju lalu ketarik mundur.
      current.onHostState({
        isPlaying: !v.paused && !buffering,
        positionSeconds: v.currentTime,
        reason,
      });
    };
    const onPlay = () => report("play");
    const onPause = () => report("pause");
    const onSeeked = () => report("seek");
    const onWaiting = () => {
      if (buffering) return;
      buffering = true;
      report("pause");
    };
    const onPlaying = () => {
      if (!buffering) return;
      buffering = false;
      report("play");
    };
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("seeked", onSeeked);
    v.addEventListener("waiting", onWaiting);
    v.addEventListener("playing", onPlaying);
    const beat = setInterval(() => {
      if (!v.paused && !buffering && Number.isFinite(v.currentTime)) report("heartbeat");
    }, 5000);
    return () => {
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("seeked", onSeeked);
      v.removeEventListener("waiting", onWaiting);
      v.removeEventListener("playing", onPlaying);
      clearInterval(beat);
    };
  }, [syncRole, syncCapable]);

  // Host: paksa broadcast detik presisi ketika tombol "Sinkronkan" ditekan.
  const hostForceTick = sync?.forceSyncTick ?? 0;
  useEffect(() => {
    if (syncRole !== "host" || !syncCapable || !hostForceTick) return;
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.currentTime)) return;
    syncRef.current?.onHostState?.({
      isPlaying: !v.paused,
      positionSeconds: v.currentTime,
      reason: "force",
    });
  }, [syncRole, syncCapable, hostForceTick]);

  // Penonton: mesin sinkronisasi live 3-zona (anti-loop, mulus tanpa stutter).
  // - Zona 1 (|drift| <= 0.40s): terkunci 1.0x → LIVE.
  // - Zona 2 (0.40s < |drift| <= 2.2s): micro-catchup playbackRate 0.88x–1.15x
  //   (preservesPitch=true) supaya mengejar dalam beberapa detik tanpa buffering.
  //   Selama |drift| <= 1.25s, UI tetap menampilkan LIVE (karena <1 detik sudah
  //   setara siaran langsung) sambil mengejar diam-diam di latar belakang.
  // - Zona 3 (|drift| > 2.2s, join awal, atau host seek/force): snap instan +
  //   0.55s lead (menyerap waktu decode/keyframe) dengan cooldown 3.5 detik agar
  //   jaringan lambat tidak terjebak loop seek-buffering.
  const lastHandledSeqRef = useRef<number>(0);
  const initialSnappedRef = useRef(false);
  const viewerCorrectRef = useRef<((forceSnap?: boolean) => void) | null>(null);

  useEffect(() => {
    initialSnappedRef.current = false;
    lastHandledSeqRef.current = 0;
  }, [streamUrl]);

  useEffect(() => {
    if (syncRole !== "viewer" || !syncCapable) return;
    const v = videoRef.current as
      | (HTMLVideoElement & {
          preservesPitch?: boolean;
          mozPreservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
        })
      | null;
    if (!v) return;

    v.preservesPitch = true;
    if ("mozPreservesPitch" in v) v.mozPreservesPitch = true;
    if ("webkitPreservesPitch" in v) v.webkitPreservesPitch = true;

    let lastSeek = 0;
    const correct = (forceSnap = false) => {
      const st = syncRef.current?.state;
      if (!st) return;

      const elapsed = st.isPlaying ? Math.max(0, Date.now() - st.atClientMs) / 1000 : 0;
      const target = st.basePosition + elapsed;
      const upper =
        Number.isFinite(v.duration) && v.duration > 0
          ? Math.max(0, v.duration - 0.35)
          : Number.MAX_SAFE_INTEGER;
      const goal = Math.max(0, Math.min(target, upper));

      // Ikuti play/pause host segera.
      if (v.paused === st.isPlaying) {
        if (st.isPlaying) {
          v.play().catch(() => {
            if (userUnmutedRef.current) {
              v.play().catch(() => {});
              if (v.muted) setNeedsUnmute(true);
              return;
            }
            v.muted = true;
            setNeedsUnmute(true);
            v.play().catch(() => {});
          });
        } else {
          v.pause();
        }
      }

      const drift = goal - v.currentTime;
      const absDrift = Math.abs(drift);
      const now = Date.now();

      const emitMetrics = (status: AnimePlayerSyncMetrics["status"]) => {
        const next: AnimePlayerSyncMetrics = { drift, status, targetTime: goal };
        setViewerSyncUi(next);
        syncRef.current?.onSyncMetrics?.(next);
      };

      if (v.readyState < 1 || v.seeking) {
        emitMetrics("buffering");
        return;
      }

      // Join awal: langsung lompat ke detik live begitu metadata siap.
      if (!initialSnappedRef.current) {
        initialSnappedRef.current = true;
        if (absDrift > 0.6) {
          lastSeek = now;
          v.currentTime = Math.min(upper, goal + (st.isPlaying ? 0.55 : 0));
          emitMetrics("catching");
          return;
        }
      }

      // Host sedang pause: sejajarkan detik tanpa memutar.
      if (!st.isPlaying) {
        if (v.playbackRate !== 1) v.playbackRate = 1;
        if ((forceSnap || absDrift > 0.5) && now - lastSeek > 700) {
          lastSeek = now;
          v.currentTime = goal;
        }
        emitMetrics("paused");
        return;
      }

      if (v.paused) {
        emitMetrics("paused");
        return;
      }

      if (v.readyState < 2) {
        emitMetrics("buffering");
        return;
      }

      const isExplicitJump =
        forceSnap ||
        ((st.reason === "seek" || st.reason === "force" || st.reason === "server") &&
          st.seq !== undefined &&
          st.seq !== lastHandledSeqRef.current);

      if (st.seq !== undefined) lastHandledSeqRef.current = st.seq;

      // Zona 3: hard snap untuk selisih > 2.2s (cooldown 3.5s) atau seek/force eksplisit.
      if ((isExplicitJump && absDrift > 0.8) || (absDrift > 2.2 && now - lastSeek > 3500)) {
        lastSeek = now;
        v.playbackRate = 1;
        v.currentTime = Math.min(upper, goal + 0.55);
        emitMetrics("catching");
        return;
      }

      // Zona 2: micro-rate catchup halus (0.40s..2.2s) tanpa buffering seek.
      if (absDrift > 0.4) {
        const rate =
          drift > 1.2
            ? 1.15
            : drift > 0.4
              ? 1.08
              : drift < -1.2
                ? 0.88
                : 0.93;
        if (v.playbackRate !== rate) v.playbackRate = rate;
        // Selisih <= 1.25 dtk sudah terasa identik live; kejar diam-diam di latar.
        emitMetrics(absDrift > 1.25 ? "catching" : "live");
        return;
      }

      // Zona 1: sudah terkunci ketat (<= 0.30s histeresis) → 1.0x mulus.
      if (absDrift <= 0.3 && v.playbackRate !== 1) {
        v.playbackRate = 1;
      }
      emitMetrics("live");
    };

    viewerCorrectRef.current = correct;
    correct();
    const timer = setInterval(() => correct(false), 400);
    const onReady = () => correct(false);
    v.addEventListener("loadedmetadata", onReady);
    v.addEventListener("canplay", onReady);
    v.addEventListener("playing", onReady);
    return () => {
      viewerCorrectRef.current = null;
      clearInterval(timer);
      v.removeEventListener("loadedmetadata", onReady);
      v.removeEventListener("canplay", onReady);
      v.removeEventListener("playing", onReady);
    };
  }, [syncRole, syncCapable]);

  // Reaksi seketika saat SSE mendorong perubahan state dari host (play/pause/seek/force).
  const stateSeq = sync?.state?.seq;
  const statePlaying = sync?.state?.isPlaying;
  const stateBase = sync?.state?.basePosition;
  useEffect(() => {
    if (syncRole !== "viewer" || !syncCapable) return;
    viewerCorrectRef.current?.(false);
  }, [syncRole, syncCapable, stateSeq, statePlaying, stateBase]);

  // Penonton menekan tombol "Ke LIVE" dari UI luar.
  const viewerSnapTick = sync?.snapToLiveTick ?? 0;
  useEffect(() => {
    if (syncRole !== "viewer" || !syncCapable || !viewerSnapTick) return;
    viewerCorrectRef.current?.(true);
  }, [syncRole, syncCapable, viewerSnapTick]);

  const isViewerLocked = syncRole === "viewer" && syncCapable;

  const snapViewerToLive = () => {
    const v = videoRef.current;
    if (!v) return;
    userUnmutedRef.current = true;
    v.muted = false;
    if (v.volume === 0) v.volume = 1;
    setNeedsUnmute(false);
    viewerCorrectRef.current?.(true);
    if (syncRef.current?.state?.isPlaying) {
      v.play().catch(() => {});
    }
  };

  const togglePlay = () => {
    // Mode live penonton: tap video hanya tampilkan kontrol (tidak mem-pause siaran live).
    if (isViewerLocked) {
      showControlsTemporarily();
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    if (!v.muted) {
      userUnmutedRef.current = true;
      setNeedsUnmute(false);
    } else {
      userUnmutedRef.current = false;
    }
  };

  // Kunci orientasi ke landscape saat fullscreen. Hanya boleh dipanggil
  // setelah elemen benar-benar masuk fullscreen (syarat browser).
  const lockLandscape = async () => {
    try {
      const orientation = screen.orientation as unknown as {
        lock?: (mode: string) => Promise<void>;
      };
      await orientation?.lock?.("landscape");
    } catch {
      // iOS/desktop tidak mendukung; video tetap tampil penuh.
    }
  };

  const unlockOrientation = () => {
    try {
      (screen.orientation as unknown as { unlock?: () => void })?.unlock?.();
    } catch {
      // diabaikan
    }
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    const video = videoRef.current as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
      | null;

    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      unlockOrientation();
      return;
    }

    if (el?.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
      if (document.fullscreenElement) await lockLandscape();
      return;
    }

    // iOS Safari hanya mengizinkan fullscreen pada elemen <video>.
    video?.webkitEnterFullscreen?.();
  };

  const seekTo = (clientX: number) => {
    if (isViewerLocked) return;
    const bar = barRef.current;
    const v = videoRef.current;
    if (!bar || !v || !duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    setCurrentTime(ratio * duration);
    v.currentTime = ratio * duration;
  };

  const showControlsTemporarily = () => {
    setShowControls(true);
    if (controlsTimer.current) clearTimeout(controlsTimer.current);
    controlsTimer.current = setTimeout(() => {
      if (!videoRef.current?.paused) setShowControls(false);
    }, 3000);
  };

  // ── Belum pilih server ──
  if (!src) {
    return (
      <div
        className="relative w-full bg-black"
        style={{ paddingTop: "56.25%" }}
      >
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-full bg-[var(--accent)]/15 border border-[var(--accent)]/35 flex items-center justify-center">
            <FaPlay className="text-[var(--accent-2)] ml-0.5 text-xs" />
          </div>
          <p className="text-[9px] font-black text-white/30 tracking-[.18em] uppercase">
            Pilih server di bawah
          </p>
        </div>
      </div>
    );
  }

  // ── Fallback iframe (server tak didukung / resolver gagal) ──
  if (failed || !streamUrl) {
    // Saat masih loading, tampilkan spinner daripada iframe yang berkedip
    if (loading) {
      return (
        <div className="relative w-full bg-black" style={{ paddingTop: "56.25%" }}>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <div className="w-9 h-9 border-2 border-white/10 border-t-[var(--accent-2)] rounded-full animate-spin" />
            <span className="text-[9px] font-black uppercase tracking-[.22em] text-[var(--accent-2)]/80">
              Menyiapkan stream bersih...
            </span>
          </div>
        </div>
      );
    }
    return (
      <div className="relative w-full bg-black" style={{ paddingTop: "56.25%" }}>
        <iframe
          key={src}
          src={src}
          className="absolute inset-0 w-full h-full"
          allowFullScreen
          allow="autoplay; fullscreen"
          referrerPolicy="no-referrer"
          frameBorder="0"
        />

        {/* Embed pihak ketiga punya kontrolnya sendiri, tapi fullscreen-nya
            tidak mengunci landscape. Tombol ini memperbesar wrapper + lock. */}
        <button
          type="button"
          aria-label="Layar penuh"
          onClick={async (event) => {
            const wrapper = event.currentTarget.parentElement as HTMLElement | null;
            if (!wrapper) return;
            if (document.fullscreenElement) {
              await document.exitFullscreen().catch(() => {});
              return;
            }
            await wrapper.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
            if (document.fullscreenElement) {
              try {
                await (
                  screen.orientation as unknown as {
                    lock?: (mode: string) => Promise<void>;
                  }
                )?.lock?.("landscape");
              } catch {
                // orientasi tidak bisa dikunci (iOS) — fullscreen tetap jalan
              }
            }
          }}
          className="absolute bottom-2 right-2 z-30 flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 text-white/90 backdrop-blur transition hover:bg-black/80"
        >
          <FaExpand size={13} />
        </button>
      </div>
    );
  }

  // ── Pemutar "ryu-lokal" (video bersih, tanpa iklan) ──
  const pct = duration ? (currentTime / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      className={`relative w-full bg-black select-none group ${
        isFullscreen ? "" : "overflow-hidden"
      }`}
      style={{
        paddingTop: isFullscreen ? 0 : "56.25%",
        // 100dvh mengikuti tinggi viewport dinamis (address bar mobile),
        // 100vh membuat video terpotong saat landscape.
        height: isFullscreen ? "100dvh" : "auto",
      }}
      onMouseMove={showControlsTemporarily}
      onMouseLeave={() => !videoRef.current?.paused && setShowControls(false)}
      onTouchStart={showControlsTemporarily}
    >
      <div className="absolute inset-0 w-full h-full">
        <video
          ref={videoRef}
          // HLS di-handle hls.js (atau pemutar native Safari) lewat efek terpisah;
          // menyetel src di sini hanya akan bentrok dengannya.
          src={stream.isHls ? undefined : streamUrl}
          className="w-full h-full object-contain bg-black"
          playsInline
          preload="metadata"
          onClick={togglePlay}
        />

        {isBuffering && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/20">
            <div className="w-12 h-12 border-4 border-[var(--accent)]/25 border-t-[var(--accent-2)] rounded-full animate-spin" />
          </div>
        )}

        {/* Video mulai otomatis tapi dalam keadaan mute (autoplay bersuara
            diblokir browser). Ditaruh di TENGAH dengan z-30 supaya tidak
            tertutup overlay kontrol (yang muncul saat mouse bergerak). */}
        {needsUnmute && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const v = videoRef.current;
              if (!v) return;
              userUnmutedRef.current = true;
              v.muted = false;
              if (v.volume === 0) v.volume = 1;
              // Panggil play() LANGSUNG di dalam gesture handler: kalau ditunda,
              // izin gesture browser kedaluwarsa dan play bersuara ditolak.
              v.play().catch(() => {});
              setNeedsUnmute(false);
            }}
            className="absolute left-1/2 top-1/2 z-30 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-white shadow-2xl ring-2 ring-black/20 transition hover:brightness-110 active:scale-95"
          >
            <FaVolumeMute size={15} />
            <span className="text-[11px] font-black uppercase tracking-wider">Nyalakan suara</span>
          </button>
        )}

        {/* Badge LIVE di kiri atas saat Nobar aktif */}
        {syncCapable && (
          <div className="pointer-events-none absolute left-2 top-2 z-20 flex items-center gap-1.5 rounded-md border border-white/15 bg-black/70 px-2 py-1">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                syncRole === "host"
                  ? isPlaying
                    ? "animate-pulse bg-rose-500"
                    : "bg-amber-400"
                  : viewerSyncUi.status === "live"
                    ? "animate-pulse bg-rose-500"
                    : viewerSyncUi.status === "catching"
                      ? "bg-amber-400"
                      : "bg-white/40"
              }`}
            />
            <span className="text-[9px] font-black uppercase tracking-wider text-white">
              {syncRole === "host"
                ? isPlaying
                  ? "LIVE · HOST"
                  : "JEDA · HOST"
                : viewerSyncUi.status === "live"
                  ? "LIVE"
                  : viewerSyncUi.status === "catching"
                    ? "MENYELARASKAN"
                    : viewerSyncUi.status === "buffering"
                      ? "BUFFERING"
                      : "HOST JEDA"}
            </span>
          </div>
        )}

        {/* Badge: stream bersih */}
        <div className="absolute top-2 right-2 flex items-center gap-1.5 bg-black/65 border border-[var(--accent)]/35 rounded-lg px-2 py-1 pointer-events-none">
          <span className="text-[8px] font-black uppercase tracking-wider text-[var(--accent-2)]">
            ⚡ Ryu-Lokal
          </span>
          {stream.size ? (
            <span className="text-[8px] font-bold text-white/40">{formatSize(stream.size)}</span>
          ) : null}
        </div>

        {/* Overlay kontrol */}
        <div
          className={`absolute inset-x-0 bottom-0 pt-16 pb-2 px-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent transition-opacity duration-200 ${
            showControls || !isPlaying ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        >
          {/* Progress bar (read-only untuk penonton nobar supaya terkunci ke LIVE) */}
          <div
            ref={barRef}
            className={`relative h-6 flex items-center mb-1 ${isViewerLocked ? "cursor-default" : "cursor-pointer"}`}
            onClick={isViewerLocked ? undefined : (e) => seekTo(e.clientX)}
            onMouseDown={
              isViewerLocked
                ? undefined
                : (e) => {
                    setIsDragging(true);
                    seekTo(e.clientX);
                  }
            }
            onMouseMove={isViewerLocked ? undefined : (e) => isDragging && seekTo(e.clientX)}
            onMouseUp={isViewerLocked ? undefined : () => setIsDragging(false)}
            onMouseLeave={isViewerLocked ? undefined : () => setIsDragging(false)}
          >
            <div className="absolute inset-x-0 h-1 rounded-full bg-white/15">
              <div
                className={`h-full rounded-full ${isViewerLocked ? "bg-rose-500" : "bg-[var(--accent-2)]"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isViewerLocked ? (
              <button
                type="button"
                onClick={snapViewerToLive}
                title="Sinkronkan ke detik LIVE host"
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wider transition ${
                  viewerSyncUi.status === "live" && Math.abs(viewerSyncUi.drift) <= 1.5
                    ? "bg-rose-500/20 text-rose-300 border border-rose-500/35"
                    : "bg-rose-500 text-white hover:bg-rose-400"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {Math.abs(viewerSyncUi.drift) > 1.5 ? "Ke LIVE" : "LIVE"}
              </button>
            ) : (
              <button onClick={togglePlay} className="text-white/90 hover:text-[var(--accent-2)] transition-colors">
                {isPlaying ? <FaPause size={14} /> : <FaPlay size={14} />}
              </button>
            )}

            <button onClick={toggleMute} className="text-white/90 hover:text-[var(--accent-2)] transition-colors">
              {isMuted || volume === 0 ? <FaVolumeMute size={15} /> : <FaVolumeUp size={15} />}
            </button>

            <span className="text-[10px] font-bold text-white/60 tabular-nums">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>

            <div className="ml-auto flex items-center gap-2">
              {stream.provider && (
                <span className="text-[8px] font-black uppercase tracking-wider text-white/35 border border-white/10 rounded px-1.5 py-0.5">
                  {stream.provider}
                </span>
              )}
              <button onClick={toggleFullscreen} className="text-white/90 hover:text-[var(--accent-2)] transition-colors">
                {isFullscreen ? <FaCompress size={14} /> : <FaExpand size={14} />}
              </button>
            </div>
          </div>
        </div>

        {/* Tombol play besar saat pause (untuk Host / nonton biasa) atau label jeda untuk Penonton */}
        {!isPlaying && !isBuffering && !needsUnmute && (
          isViewerLocked ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="rounded-lg border border-white/15 bg-black/70 px-3.5 py-2 text-[11px] font-bold text-white/80 backdrop-blur-sm">
                {sync?.state?.isPlaying ? "Menyambung ke siaran LIVE..." : "Host sedang menjeda video"}
              </span>
            </div>
          ) : (
            <button
              onClick={togglePlay}
              className="absolute inset-0 flex items-center justify-center"
            >
              <span className="w-16 h-16 rounded-full bg-[var(--accent)]/20 backdrop-blur-sm border border-[var(--accent)]/45 flex items-center justify-center">
                <FaPlay className="text-white ml-1" size={22} />
              </span>
            </button>
          )
        )}
      </div>
    </div>
  );
}
