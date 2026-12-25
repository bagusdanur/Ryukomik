"use client";

import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  FiArrowLeft,
  FiAward,
  FiBookOpen,
  FiCheck,
  FiCopy,
  FiHelpCircle,
  FiLogIn,
  FiPlay,
  FiRefreshCw,
  FiSettings,
  FiShield,
  FiTarget,
  FiUsers,
  FiVolume2,
  FiVolumeX,
  FiX,
  FiZap,
} from "react-icons/fi";
import { FaCrown, FaFire, FaGamepad, FaTrophy } from "react-icons/fa";
import { AuthContext } from "@/components/auth/AuthProvider";
import UserAvatar from "@/components/UserAvatar";
import ShardIcon from "@/components/rewards/ShardIcon";
import { notifyRewardsUpdated } from "@/components/rewards/ShardsBadge";
import { announceShardGain } from "@/components/rewards/ShardsToastHost";
import { useSupabaseUser } from "@/hooks/useSupabaseUser";
import { getSession } from "@/lib/auth/getSession";
import {
  ARENA_CHARS,
  ARENA_CHAR_ORDER,
  ARENA_REWARDS,
  ARENA_TIPS,
  DEFAULT_ARENA_SETTINGS,
  loadArenaSettings,
  resolveArenaRank,
  saveArenaSettings,
  type ArenaCharId,
  type ArenaDifficulty,
  type ArenaFormat,
  type ArenaQuality,
  type ArenaRankTier,
  type ArenaSettings,
} from "@/lib/arena/constants";

type Screen =
  | "title"
  | "lobby"
  | "charSelect"
  | "setup"
  | "pvpLobby"
  | "versus"
  | "fight"
  | "leaderboard"
  | "howto"
  | "settings";

type MatchEndPayload = {
  mode: "arcade" | "training" | "pvp";
  won: boolean;
  p1Wins: number;
  p2Wins: number;
  p1Char: ArenaCharId;
  p2Char: ArenaCharId;
  localSide: number;
  damageDealt: number;
  maxCombo: number;
  maxComboDamage: number;
  perfectGuards: number;
  rounds: number;
  difficulty: ArenaDifficulty;
  pvpMatchId: string | null;
};

type ArenaEngineController = {
  preloadCharacters: (charIds: string[], onProgress?: (pct: number) => void) => Promise<boolean>;
  startArcade: (cfg: {
    charId: ArenaCharId;
    opponentId: ArenaCharId;
    difficulty: ArenaDifficulty;
    timerSeconds: number;
    playerName: string;
    stageLabel?: string;
    seed?: number;
  }) => void;
  startTraining: (cfg: { charId: ArenaCharId; opponentId: ArenaCharId; playerName: string }) => void;
  startPvp: (cfg: {
    localSide: number;
    p1Char: ArenaCharId;
    p2Char: ArenaCharId;
    p1Name: string;
    p2Name: string;
    seed: number;
    delayFrames: number;
    timerSeconds: number;
    matchId: string;
    onSendInput: (frame: number, mask: number) => void;
  }) => void;
  receiveRemoteInput: (frame: number, mask: number) => void;
  setPvpPing: (ms: number) => void;
  forcePvpResult: (winnerSide: 0 | 1) => void;
  stopMatch: () => void;
  setOverlayOpen: (open: boolean) => void;
  setPaused: (paused: boolean) => void;
  applySettings: (s: Partial<ArenaSettings> & { muted?: boolean }) => void;
  sfx: (name: string) => void;
  destroy: () => void;
};

declare global {
  interface Window {
    createRyukomikArenaEngine?: (
      rootEl: HTMLElement,
      hooks: {
        assetBase?: string;
        onPauseToggle?: () => void;
        onOpenMoveList?: () => void;
        onExitToMenu?: () => void;
        onMuteChange?: (muted: boolean) => void;
        onMatchEnd?: (payload: MatchEndPayload) => void;
      },
    ) => ArenaEngineController;
  }
}

type ArenaMeData = {
  user: {
    id: string;
    username: string;
    avatar_url: string | null;
    avatar_border: string | null;
    name_color: string | null;
    profile_title: string | null;
    level: number;
    isVip: boolean;
    shardsBalance: number;
  };
  arena: {
    elo: number;
    peakElo: number;
    rank: ArenaRankTier;
    pvpWins: number;
    pvpLosses: number;
    arcadeWins: number;
    arcadeLosses: number;
    ladderClears: number;
    winStreak: number;
    bestStreak: number;
    bestCombo: number;
    bestComboDamage: number;
    perfectGuards: number;
    favoriteChar: ArenaCharId;
    shardsEarnedTotal: number;
  };
  daily: {
    aiShards: number;
    aiCap: number;
    pvpShards: number;
    pvpCap: number;
  };
};

type LeaderboardRow = {
  position: number;
  userId: string;
  username: string;
  avatarUrl: string | null;
  avatarBorder: string | null;
  level: number;
  isVip: boolean;
  elo: number;
  rank: ArenaRankTier;
  pvpWins: number;
  pvpLosses: number;
  arcadeWins: number;
  bestStreak: number;
  bestCombo: number;
  favoriteChar: ArenaCharId;
};

type PvpRoomPlayer = {
  side: 0 | 1;
  userId: string;
  username: string;
  avatarUrl: string | null;
  elo: number;
  charId: ArenaCharId;
  ready: boolean;
};

type PvpRoomState = {
  code: string;
  mode: "pvp_room" | "pvp_ranked";
  localSide: 0 | 1;
  players: PvpRoomPlayer[];
  status: "waiting" | "starting" | "fighting" | "ended";
};

function buildLadderQueue(playerChar: ArenaCharId): ArenaCharId[] {
  const others = ARENA_CHAR_ORDER.filter((id) => id !== playerChar);
  return [others[0], others[1], playerChar];
}

const ARENA_ASSET_VERSION = "20261225-v24";

function getWsUrl(): string {
  if (typeof window === "undefined") return "";
  const custom = process.env.NEXT_PUBLIC_ARENA_WS_URL;
  if (custom) return custom;
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/arena-ws`;
}

export default function RyukomikArenaApp() {
  const { user: localUser } = useContext(AuthContext);
  const { user: supaUser } = useSupabaseUser();
  const authUser = localUser || supaUser;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ArenaEngineController | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const pingIntervalRef = useRef<number | null>(null);
  const sessionTokenRef = useRef<string | null>(null);
  const ladderQueueRef = useRef<ArenaCharId[]>([]);
  const ladderStageRef = useRef<number>(0);

  const [engineReady, setEngineReady] = useState(false);
  const [screen, setScreen] = useState<Screen>("title");
  const screenRef = useRef<Screen>("title");
  screenRef.current = screen;
  const lastRttRef = useRef<number>(50);
  const txBufRef = useRef<ArrayBuffer>(new ArrayBuffer(7));
  const txViewRef = useRef<DataView | null>(null);
  const [selectFlow, setSelectFlow] = useState<"arcade" | "training">("arcade");
  const [settingsReturn, setSettingsReturn] = useState<"lobby" | "pause">("lobby");
  const [settings, setSettings] = useState<ArenaSettings>(() => loadArenaSettings());
  const [opponentChoice, setOpponentChoice] = useState<"acak" | ArenaCharId>("acak");
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [moveListOpen, setMoveListOpen] = useState(false);
  const [moveListChar, setMoveListChar] = useState<ArenaCharId>("yuki");
  const [toast, setToast] = useState<string | null>(null);

  // Account + Shards + Rank state
  const [me, setMe] = useState<ArenaMeData | null>(null);
  const [meLoading, setMeLoading] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [lbLoading, setLbLoading] = useState(false);

  // Versus & Result state
  const [versusInfo, setVersusInfo] = useState<{
    p1Char: ArenaCharId;
    p2Char: ArenaCharId;
    p1Label: string;
    p2Label: string;
    subtitle: string;
    progress: number;
    tip: string;
  } | null>(null);

  const [matchResult, setMatchResult] = useState<
    (MatchEndPayload & {
      isChampion: boolean;
      hasNextStage: boolean;
      nextStageChar: ArenaCharId | null;
      stageIndex: number;
      stageTotal: number;
      shardsAwarded: number;
      xpAwarded: number;
      eloDelta: number;
      newBalance: number | null;
      rewardNote: string | null;
    }) | null
  >(null);

  // PVP Online state
  const [pvpStatus, setPvpStatus] = useState<"idle" | "connecting" | "connected" | "error">("idle");
  const [pvpError, setPvpError] = useState<string | null>(null);
  const [pvpSearching, setPvpSearching] = useState(false);
  const [pvpSearchSec, setPvpSearchSec] = useState(0);
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [pvpRoom, setPvpRoom] = useState<PvpRoomState | null>(null);
  const [pvpPing, setPvpPing] = useState<number | null>(null);
  const pvpRoomRef = useRef<PvpRoomState | null>(null);
  pvpRoomRef.current = pvpRoom;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const getBearer = useCallback(async () => {
    const { data } = await getSession();
    return data.session?.access_token || null;
  }, []);

  const loadMe = useCallback(async () => {
    if (!authUser?.id) {
      setMe(null);
      return;
    }
    setMeLoading(true);
    try {
      const token = await getBearer();
      if (!token) return;
      const res = await fetch("/api/game/arena/me", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as ArenaMeData;
      setMe(json);
    } catch {
      /* non-fatal */
    } finally {
      setMeLoading(false);
    }
  }, [authUser?.id, getBearer]);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  const loadLeaderboard = useCallback(async () => {
    setLbLoading(true);
    try {
      const res = await fetch("/api/game/arena/leaderboard?limit=30", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { items?: LeaderboardRow[] };
      setLeaderboard(Array.isArray(json.items) ? json.items : []);
    } catch {
      /* non-fatal */
    } finally {
      setLbLoading(false);
    }
  }, []);

  const playerDisplayName = useMemo(() => {
    if (me?.user.username) return me.user.username;
    if (authUser && "username" in authUser && typeof authUser.username === "string") {
      return authUser.username;
    }
    return "Kamu";
  }, [me?.user.username, authUser]);

  // Keep refs fresh for engine callbacks
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const authUserRef = useRef(authUser);
  authUserRef.current = authUser;

  // Handle Match End (Arcade, Training, or PVP)
  const handleMatchEnd = useCallback(
    async (payload: MatchEndPayload) => {
      if (payload.mode === "training") return;
      const isLadder =
        payload.mode === "arcade" &&
        settingsRef.current.format === "ladder" &&
        ladderQueueRef.current.length > 0;
      const stageIdx = ladderStageRef.current;
      const stageTotal = ladderQueueRef.current.length;
      const hasNextStage = isLadder && payload.won && stageIdx + 1 < stageTotal;
      const isChampion = isLadder && payload.won && stageIdx + 1 >= stageTotal;
      const nextStageChar = hasNextStage ? ladderQueueRef.current[stageIdx + 1] : null;

      setPaused(false);
      setMatchResult({
        ...payload,
        isChampion,
        hasNextStage,
        nextStageChar,
        stageIndex: stageIdx,
        stageTotal,
        shardsAwarded: 0,
        xpAwarded: 0,
        eloDelta: 0,
        newBalance: null,
        rewardNote: authUserRef.current?.id ? "Menyimpan hasil & menghitung Shards…" : "Masuk untuk klaim Shards & simpan Rank",
      });

      // Notify PVP server of match completion so server validates & credits both accounts!
      if (payload.mode === "pvp" && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: "match_end",
            matchId: payload.pvpMatchId,
            winnerSide: payload.p1Wins >= payload.p2Wins ? 1 : 2,
            p1Rounds: payload.p1Wins,
            p2Rounds: payload.p2Wins,
            maxCombo: payload.maxCombo,
            maxComboDamage: payload.maxComboDamage,
          }),
        );
        return;
      }

      // Submit Arcade result to server anti-cheat endpoint
      if (payload.mode === "arcade" && authUserRef.current?.id && sessionTokenRef.current) {
        const sessToken = sessionTokenRef.current;
        sessionTokenRef.current = null;
        try {
          const bearer = await getBearer();
          if (!bearer) return;
          const res = await fetch("/api/game/arena/finish", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${bearer}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              kind: "arcade",
              sessionToken: sessToken,
              won: payload.won,
              isChampion,
              p1Char: payload.p1Char,
              p2Char: payload.p2Char,
              p1Rounds: payload.p1Wins,
              p2Rounds: payload.p2Wins,
              maxCombo: payload.maxCombo,
              maxComboDamage: payload.maxComboDamage,
              perfectGuards: payload.perfectGuards,
              difficulty: payload.difficulty,
            }),
          });
          const json = (await res.json().catch(() => null)) as {
            ok?: boolean;
            shardsAwarded?: number;
            xpAwarded?: number;
            newBalance?: number;
            dailyAiRemaining?: number;
            dailyAiCap?: number;
            message?: string;
          } | null;

          if (res.ok && json?.ok) {
            const shards = Number(json.shardsAwarded ?? 0);
            const xp = Number(json.xpAwarded ?? 0);
            const bal = typeof json.newBalance === "number" ? json.newBalance : null;
            if (shards > 0) {
              announceShardGain({
                shards,
                xp,
                kicker: isChampion ? "ARENA CHAMPION" : "RYUKOMIK ARENA",
                title: isChampion ? "Menang Ladder 3 Stage" : "Menang Arcade VS AI",
              });
              if (bal !== null) notifyRewardsUpdated(bal);
            }
            setMatchResult((prev) =>
              prev
                ? {
                    ...prev,
                    shardsAwarded: shards,
                    xpAwarded: xp,
                    newBalance: bal,
                    rewardNote:
                      shards > 0
                        ? `Sisa kuota AI hari ini: ${json.dailyAiRemaining ?? 0}/${json.dailyAiCap ?? ARENA_REWARDS.AI_DAILY_CAP} Shards`
                        : payload.won
                          ? "Batas Shards AI harian sudah penuh (coba PVP Online!)"
                          : "Kalahkan lawan untuk mendapatkan Shards.",
                  }
                : prev,
            );
            void loadMe();
          } else {
            setMatchResult((prev) =>
              prev ? { ...prev, rewardNote: json?.message || "Hasil tercatat secara lokal." } : prev,
            );
          }
        } catch {
          setMatchResult((prev) =>
            prev ? { ...prev, rewardNote: "Gagal terhubung ke server Shards." } : prev,
          );
        }
      }
    },
    [getBearer, loadMe],
  );

  // Load stage CSS + arena-core.js dynamically once (zero main bundle bloat, zero iframe!)
  useEffect(() => {
    let cancelled = false;

    const ensureStyle = () => {
      const targetHref = `/games/arena/arena-stage.css?v=${ARENA_ASSET_VERSION}`;
      const existing = document.getElementById("rk-arena-stage-css") as HTMLLinkElement | null;
      if (existing) {
        if (!existing.href.includes(ARENA_ASSET_VERSION)) existing.href = targetHref;
        return;
      }
      const link = document.createElement("link");
      link.id = "rk-arena-stage-css";
      link.rel = "stylesheet";
      link.href = targetHref;
      document.head.appendChild(link);
    };

    const ensureScript = (): Promise<void> =>
      new Promise((resolve, reject) => {
        const targetSrc = `/games/arena/arena-core.js?v=${ARENA_ASSET_VERSION}`;
        const existing = document.getElementById("rk-arena-core-js") as HTMLScriptElement | null;
        if (window.createRyukomikArenaEngine && existing?.src.includes(ARENA_ASSET_VERSION)) {
          resolve();
          return;
        }
        if (existing && existing.src.includes(ARENA_ASSET_VERSION)) {
          existing.addEventListener("load", () => resolve(), { once: true });
          existing.addEventListener("error", () => reject(new Error("Gagal memuat engine")), { once: true });
          return;
        }
        if (existing) existing.remove();
        const script = document.createElement("script");
        script.id = "rk-arena-core-js";
        script.src = targetSrc;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Gagal memuat arena-core.js"));
        document.body.appendChild(script);
      });

    ensureStyle();
    ensureScript()
      .then(() => {
        if (cancelled || !stageRef.current || !window.createRyukomikArenaEngine) return;
        const ctrl = window.createRyukomikArenaEngine(stageRef.current, {
          assetBase: "/games/arena/assets/",
          onPauseToggle: () => {
            setPaused((prev) => {
              const next = !prev;
              ctrl.setPaused(next);
              return next;
            });
          },
          onOpenMoveList: () => {
            setMoveListChar(settingsRef.current.selectedChar);
            setMoveListOpen(true);
            ctrl.setPaused(true);
          },
          onExitToMenu: () => {
            ctrl.stopMatch();
            setPaused(false);
            setMatchResult(null);
            setScreen("lobby");
          },
          onMuteChange: (m) => setMuted(m),
          onMatchEnd: (payload) => void handleMatchEnd(payload),
        });
        ctrl.applySettings(settingsRef.current);
        engineRef.current = ctrl;
        setEngineReady(true);
      })
      .catch(() => {
        if (!cancelled) showToast("Gagal memuat engine Arena. Muat ulang halaman.");
      });

    return () => {
      cancelled = true;
      if (engineRef.current) {
        engineRef.current.destroy();
        engineRef.current = null;
      }
    };
  }, [handleMatchEnd, showToast]);

  // Sync overlayOpen to engine so background stage sleeps while menus are shown
  useEffect(() => {
    const isFighting = screen === "fight" && !paused && !moveListOpen && !matchResult;
    engineRef.current?.setOverlayOpen(!isFighting);
  }, [screen, paused, moveListOpen, matchResult]);

  // Apply & save settings changes
  const updateSettings = useCallback((patch: Partial<ArenaSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveArenaSettings(next);
      engineRef.current?.applySettings(next);
      return next;
    });
  }, []);

  // Resolve opponent for Arcade Quick / Training
  const resolveOpponent = useCallback((): ArenaCharId => {
    if (opponentChoice !== "acak") return opponentChoice;
    const others = ARENA_CHAR_ORDER.filter((id) => id !== settings.selectedChar);
    return others[Math.floor(Math.random() * others.length)] || "han";
  }, [opponentChoice, settings.selectedChar]);

  // Launch Arcade or Training match with real Versus preload
  const launchOfflineMatch = useCallback(
    async (mode: "arcade" | "training", opts?: { keepLadder?: boolean }) => {
      const eng = engineRef.current;
      if (!eng) {
        showToast("Engine masih dimuat…");
        return;
      }

      const p1Char = settings.selectedChar;
      let p2Char: ArenaCharId;
      let stageLabel: string | undefined;

      if (mode === "arcade" && settings.format === "ladder") {
        if (!opts?.keepLadder || ladderQueueRef.current.length === 0) {
          ladderQueueRef.current = buildLadderQueue(p1Char);
          ladderStageRef.current = 0;
        }
        p2Char = ladderQueueRef.current[ladderStageRef.current] || resolveOpponent();
        stageLabel = `Stage ${ladderStageRef.current + 1}/${ladderQueueRef.current.length}`;
      } else {
        ladderQueueRef.current = [];
        ladderStageRef.current = 0;
        p2Char = resolveOpponent();
      }

      const tip = ARENA_TIPS[Math.floor(Math.random() * ARENA_TIPS.length)];
      setMatchResult(null);
      setPaused(false);
      setVersusInfo({
        p1Char,
        p2Char,
        p1Label: playerDisplayName,
        p2Label:
          mode === "training"
            ? "Dummy · Training"
            : `${stageLabel ? `${stageLabel} · ` : ""}AI ${settings.selectedDifficulty.toUpperCase()}`,
        subtitle:
          mode === "training"
            ? "Mode Latihan · Frame Advantage & FPS Live"
            : settings.format === "ladder"
              ? `Arcade Ladder · ${stageLabel}`
              : "Arcade Quick 1v1 · Best of 3",
        progress: 0,
        tip,
      });
      setScreen("versus");

      // Request anti-cheat session token for logged-in Arcade players
      sessionTokenRef.current = null;
      if (mode === "arcade" && authUser?.id) {
        try {
          const bearer = await getBearer();
          if (bearer) {
            const res = await fetch("/api/game/arena/session", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${bearer}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                mode: settings.format === "ladder" ? "arcade_ladder" : "arcade_quick",
                difficulty: settings.selectedDifficulty,
                charId: p1Char,
                opponentId: p2Char,
              }),
            });
            const json = (await res.json().catch(() => null)) as { ok?: boolean; token?: string } | null;
            if (res.ok && json?.ok && json.token) sessionTokenRef.current = json.token;
          }
        } catch {
          /* non-fatal: local play still works */
        }
      }

      await eng.preloadCharacters([p1Char, p2Char], (pct) => {
        setVersusInfo((prev) => (prev ? { ...prev, progress: Math.round(pct * 100) } : prev));
      });

      await new Promise((r) => window.setTimeout(r, 420));
      setScreen("fight");
      if (mode === "training") {
        eng.startTraining({ charId: p1Char, opponentId: p2Char, playerName: playerDisplayName });
      } else {
        eng.startArcade({
          charId: p1Char,
          opponentId: p2Char,
          difficulty: settings.selectedDifficulty,
          timerSeconds: settings.timerSeconds,
          playerName: playerDisplayName,
          stageLabel,
        });
      }
    },
    [authUser?.id, getBearer, playerDisplayName, resolveOpponent, settings, showToast],
  );

  // ── PVP WebSocket Connection & Protocol ─────────────────────────────
  const closePvpSocket = useCallback(() => {
    if (pingIntervalRef.current) {
      window.clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        /* ignore */
      }
      wsRef.current = null;
    }
    setPvpStatus("idle");
    setPvpSearching(false);
    setPvpRoom(null);
    setPvpPing(null);
  }, []);

  useEffect(() => () => closePvpSocket(), [closePvpSocket]);

  useEffect(() => {
    if (!pvpSearching) {
      setPvpSearchSec(0);
      return;
    }
    const t = window.setInterval(() => setPvpSearchSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [pvpSearching]);

  const connectPvp = useCallback(async (): Promise<WebSocket | null> => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return wsRef.current;
    if (!authUser?.id) {
      setPvpError("Login ke akun Ryukomik dulu untuk main PVP Online.");
      return null;
    }
    const token = await getBearer();
    if (!token) {
      setPvpError("Sesi login tidak ditemukan. Silakan masuk ulang.");
      return null;
    }

    setPvpStatus("connecting");
    setPvpError(null);

    return new Promise((resolve) => {
      const ws = new WebSocket(`${getWsUrl()}?token=${encodeURIComponent(token)}`);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      const failTimer = window.setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          ws.close();
          setPvpStatus("error");
          setPvpError("Server PVP belum merespons. Coba lagi sebentar.");
          resolve(null);
        }
      }, 7000);

      ws.onopen = () => {
        window.clearTimeout(failTimer);
        setPvpStatus("connected");
        setPvpError(null);
        pingIntervalRef.current = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ping", t: Date.now(), lastRtt: lastRttRef.current }));
          }
        }, 2000);
        ws.send(JSON.stringify({ type: "ping", t: Date.now() }));
        resolve(ws);
      };

      ws.onerror = () => {
        window.clearTimeout(failTimer);
        setPvpStatus("error");
        setPvpError("Koneksi PVP terputus.");
        resolve(null);
      };

      ws.onclose = () => {
        window.clearTimeout(failTimer);
        if (pingIntervalRef.current) {
          window.clearInterval(pingIntervalRef.current);
          pingIntervalRef.current = null;
        }
        setPvpSearching(false);
        if (wsRef.current === ws) {
          wsRef.current = null;
          setPvpStatus("idle");
        }
      };

      ws.onmessage = (event) => {
        // Ultra-fast binary 7-byte input frame [0x49, u32 frame, u16 mask] — zero JSON, zero React re-render
        if (event.data instanceof ArrayBuffer) {
          if (event.data.byteLength >= 7) {
            const dv = new DataView(event.data);
            if (dv.getUint8(0) === 0x49) {
              engineRef.current?.receiveRemoteInput(dv.getUint32(1, true), dv.getUint16(5, true));
            }
          }
          return;
        }
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          if (msg.type === "pong" && typeof msg.t === "number") {
            const rtt = Math.max(1, Date.now() - msg.t);
            lastRttRef.current = rtt;
            engineRef.current?.setPvpPing(rtt);
            // Only update React state outside active fight to avoid 60Hz frame-drop re-renders
            if (screenRef.current !== "fight") {
              setPvpPing(rtt);
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: "rtt", ms: rtt }));
              }
            }
            return;
          }
          if (msg.type === "error") {
            setPvpError(String(msg.message || "Terjadi kesalahan PVP."));
            setPvpSearching(false);
            return;
          }
          if (msg.type === "queue_status") {
            setPvpSearching(Boolean(msg.searching));
            return;
          }
          if (msg.type === "room_state") {
            setPvpSearching(false);
            setPvpRoom({
              code: String(msg.code || ""),
              mode: msg.mode === "pvp_ranked" ? "pvp_ranked" : "pvp_room",
              localSide: msg.localSide === 1 ? 1 : 0,
              players: Array.isArray(msg.players) ? (msg.players as PvpRoomPlayer[]) : [],
              status: (msg.status as PvpRoomState["status"]) || "waiting",
            });
            return;
          }
          if (msg.type === "match_start") {
            const eng = engineRef.current;
            if (!eng) return;
            const p1Char = (msg.p1Char as ArenaCharId) || "yuki";
            const p2Char = (msg.p2Char as ArenaCharId) || "han";
            const p1Name = String(msg.p1Name || "Player 1");
            const p2Name = String(msg.p2Name || "Player 2");
            const localSide = msg.localSide === 1 ? 1 : 0;
            const seed = Number(msg.seed || 20261224);
            const delayFrames = Number(msg.delayFrames || 3);
            const matchId = String(msg.matchId || "");

            setMatchResult(null);
            setPaused(false);
            setVersusInfo({
              p1Char,
              p2Char,
              p1Label: p1Name,
              p2Label: p2Name,
              subtitle: msg.mode === "pvp_ranked" ? "PVP Ranked · Best of 3" : "PVP Room · Best of 3",
              progress: 0,
              tip: ARENA_TIPS[seed % ARENA_TIPS.length],
            });
            setScreen("versus");

            void eng
              .preloadCharacters([p1Char, p2Char], (pct) => {
                setVersusInfo((prev) => (prev ? { ...prev, progress: Math.round(pct * 100) } : prev));
              })
              .then(() => {
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({ type: "client_loaded", matchId }));
                }
              });
            return;
          }
          if (msg.type === "match_go") {
            const eng = engineRef.current;
            if (!eng) return;
            const localSide = msg.localSide === 1 ? 1 : 0;
            setScreen("fight");
            eng.startPvp({
              localSide,
              p1Char: (msg.p1Char as ArenaCharId) || "yuki",
              p2Char: (msg.p2Char as ArenaCharId) || "han",
              p1Name: String(msg.p1Name || "Player 1"),
              p2Name: String(msg.p2Name || "Player 2"),
              seed: Number(msg.seed || 20261224),
              delayFrames: Number(msg.delayFrames || 5),
              timerSeconds: Number(msg.timerSeconds || 60),
              matchId: String(msg.matchId || ""),
              onSendInput: (frame, mask) => {
                if (ws.readyState === WebSocket.OPEN) {
                  let dv = txViewRef.current;
                  if (!dv) {
                    dv = new DataView(txBufRef.current);
                    txViewRef.current = dv;
                  }
                  dv.setUint8(0, 0x49);
                  dv.setUint32(1, frame >>> 0, true);
                  dv.setUint16(5, mask & 0xffff, true);
                  ws.send(txBufRef.current);
                }
              },
            });
            return;
          }
          if (msg.type === "input") {
            engineRef.current?.receiveRemoteInput(Number(msg.f), Number(msg.m));
            return;
          }
          if (msg.type === "opponent_left") {
            showToast("Lawan keluar — kamu dinyatakan menang!");
            const side = pvpRoomRef.current?.localSide ?? 0;
            engineRef.current?.forcePvpResult(side);
            return;
          }
          if (msg.type === "pvp_rewards") {
            const shards = Number(msg.shardsAwarded ?? 0);
            const xp = Number(msg.xpAwarded ?? 0);
            const eloDelta = Number(msg.eloDelta ?? 0);
            const bal = typeof msg.newBalance === "number" ? msg.newBalance : null;
            if (shards > 0) {
              announceShardGain({
                shards,
                xp,
                kicker: "PVP ONLINE",
                title: eloDelta >= 0 ? `ELO +${eloDelta}` : `ELO ${eloDelta}`,
              });
              if (bal !== null) notifyRewardsUpdated(bal);
            }
            setMatchResult((prev) =>
              prev
                ? {
                    ...prev,
                    shardsAwarded: shards,
                    xpAwarded: xp,
                    eloDelta,
                    newBalance: bal,
                    rewardNote: `ELO ${eloDelta >= 0 ? `+${eloDelta}` : eloDelta} · Rank diperbarui`,
                  }
                : prev,
            );
            void loadMe();
          }
        } catch {
          /* ignore malformed packet */
        }
      };
    });
  }, [authUser?.id, getBearer, loadMe, showToast]);

  // Auto-open PVP room if invited via ?room=XXXXXX
  useEffect(() => {
    if (!engineReady || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const inviteCode = (params.get("room") || "").trim().toUpperCase();
    if (/^[A-Z0-9]{4,8}$/.test(inviteCode)) {
      setJoinCodeInput(inviteCode);
      setScreen("pvpLobby");
    }
  }, [engineReady]);

  const sendPvp = useCallback(
    async (payload: Record<string, unknown>) => {
      const ws = await connectPvp();
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      ws.send(JSON.stringify(payload));
    },
    [connectPvp],
  );

  const handleLogin = () => {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/api/auth/google/start?next=${next}`;
  };

  const activeCharDef = ARENA_CHARS[settings.selectedChar];
  const rankTier = me?.arena.rank ?? resolveArenaRank(1000);

  return (
    <div className="fixed inset-0 z-[60] h-[100dvh] w-full overflow-hidden bg-black text-zinc-100 select-none">
      {/* Native 60Hz WebGL / Canvas2D Stage — selalu ter-mount tanpa iframe */}
      <div ref={stageRef} className="h-full w-full" />

      {/* ── SCREEN: TITLE ── */}
      {screen === "title" && (
        <div
          onClick={() => {
            engineRef.current?.sfx("select");
            setScreen("lobby");
          }}
          className="fixed inset-0 z-20 flex flex-col justify-between bg-black"
        >
          <picture className="pointer-events-none absolute inset-0 h-full w-full">
            <source media="(min-width: 768px)" srcSet="/games/arena/assets/title-art-wide.webp" />
            <img
              src="/games/arena/assets/title-art.webp"
              alt="Ryukomik Arena"
              className="h-full w-full object-cover object-center opacity-85"
            />
          </picture>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/75 via-black/25 to-black/95" />

          <div className="relative z-10 flex items-center justify-between px-4 pt-4">
            <Link
              href="/game"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-black/70 px-3 text-xs font-bold text-zinc-200 backdrop-blur-md transition hover:border-white/35 hover:text-white"
            >
              <FiArrowLeft size={14} />
              <span>Ryukomik</span>
            </Link>
            <span className="rounded-md border border-white/15 bg-black/70 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-zinc-300 backdrop-blur-md">
              v2.4 · 4 Fighters + PVP
            </span>
          </div>

          <div className="relative z-10 mx-auto flex w-full max-w-md flex-col items-center px-5 pb-[max(2.25rem,env(safe-area-inset-bottom))] text-center">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-black/75 px-3 py-1 text-[11px] font-bold tracking-wider text-zinc-300 uppercase">
              <FaGamepad className="text-white" />
              <span>Ryukomik Official Fighting Game</span>
            </div>
            <h1 className="text-4xl font-black tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)] sm:text-5xl">
              RYUKOMIK <span className="text-zinc-300">ARENA</span>
            </h1>
            <p className="mt-1.5 text-xs font-medium text-zinc-300/90">
              Yuki · Caramel · Han · Ren — Arcade VS AI, Ladder 3 Stage &amp; PVP Online
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                engineRef.current?.sfx("select");
                setScreen("lobby");
              }}
              className="mt-6 inline-flex h-12 w-full max-w-[260px] items-center justify-center gap-2 rounded-lg bg-white px-6 text-sm font-black uppercase tracking-wider text-zinc-950 shadow-[0_0_32px_rgba(255,255,255,0.22)] transition hover:bg-zinc-200 active:scale-[0.98]"
            >
              <FiPlay size={15} />
              <span>Tap to Start</span>
            </button>
          </div>
        </div>
      )}

      {/* ── SCREEN: LOBBY / MAIN MENU ── */}
      {screen === "lobby" && (
        <div className="fixed inset-0 z-20 flex flex-col overflow-y-auto bg-black">
          <img
            src="/games/arena/assets/title-art.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 h-full w-full object-cover opacity-20"
          />
          <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-black/80 via-black/90 to-black" />

          <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-2">
              <Link
                href="/game"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-zinc-950/90 px-3 text-xs font-bold text-zinc-200 transition hover:border-white/30"
              >
                <FiArrowLeft size={14} />
                <span>Keluar</span>
              </Link>
              <div className="text-center">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
                  Ryukomik.com
                </p>
                <h2 className="text-sm font-black tracking-tight text-white">RYUKOMIK ARENA</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSettingsReturn("lobby");
                  setScreen("settings");
                }}
                aria-label="Pengaturan"
                className="grid h-9 w-9 place-items-center rounded-lg border border-white/12 bg-zinc-950/90 text-zinc-300 transition hover:border-white/30 hover:text-white"
              >
                <FiSettings size={15} />
              </button>
            </div>

            {/* Ryukomik Player Profile + Rank + Shards Card */}
            <div className="mt-4 rounded-lg border border-white/12 bg-zinc-950/95 p-3.5">
              {authUser?.id ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <UserAvatar
                        src={me?.user.avatar_url ?? null}
                        name={playerDisplayName}
                        size={42}
                        border={me?.user.avatar_border ?? undefined}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-black text-white">
                            {playerDisplayName}
                          </span>
                          {me?.user.isVip && (
                            <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-[1px] text-[9px] font-black text-amber-400">
                              VIP
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-bold">
                          <span className={rankTier.colorClass}>{rankTier.label}</span>
                          <span className="text-zinc-600">·</span>
                          <span className="tabular-nums text-zinc-300">
                            {me?.arena.elo ?? 1000} ELO
                          </span>
                          <span className="text-zinc-600">·</span>
                          <span className="text-zinc-400">Lv.{me?.user.level ?? 1}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end">
                      <div className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-black px-2.5 py-1 text-xs font-black tabular-nums text-white">
                        <ShardIcon size={13} className="text-amber-400" />
                        <span>
                          {meLoading && !me
                            ? "…"
                            : (me?.user.shardsBalance ?? 0).toLocaleString("id-ID")}
                        </span>
                      </div>
                      <span className="mt-1 text-[10px] font-semibold text-zinc-500">
                        AI {me?.daily.aiShards ?? 0}/{ARENA_REWARDS.AI_DAILY_CAP} · PVP{" "}
                        {me?.daily.pvpShards ?? 0}/{ARENA_REWARDS.PVP_DAILY_CAP}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-white/8 pt-2.5 text-center">
                    <div className="rounded-md bg-black/70 py-1.5">
                      <p className="text-sm font-black tabular-nums text-white">
                        {(me?.arena.pvpWins ?? 0) + (me?.arena.arcadeWins ?? 0)}
                      </p>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                        Menang
                      </p>
                    </div>
                    <div className="rounded-md bg-black/70 py-1.5">
                      <p className="inline-flex items-center justify-center gap-1 text-sm font-black tabular-nums text-white">
                        <FaFire className="text-amber-400" size={11} />
                        {me?.arena.winStreak ?? 0}
                      </p>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                        Streak
                      </p>
                    </div>
                    <div className="rounded-md bg-black/70 py-1.5">
                      <p className="text-sm font-black tabular-nums text-white">
                        {me?.arena.bestCombo ?? 0} hit
                      </p>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                        Best Combo
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-black text-white">Mode Tamu</p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      Masuk akun Ryukomik untuk main PVP Online, simpan Rank ELO, dan klaim Shards.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogin}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-black text-zinc-950 transition hover:bg-zinc-200"
                  >
                    <FiLogIn size={13} />
                    <span>Masuk</span>
                  </button>
                </div>
              )}
            </div>

            {/* Primary Play Modes */}
            <div className="mt-3.5 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.sfx("select");
                  setScreen("pvpLobby");
                  if (authUser?.id) void connectPvp();
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-white/25 bg-white px-4 py-3.5 text-left text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.99]"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-zinc-950 text-white">
                    <FiUsers size={18} />
                  </span>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-black uppercase tracking-tight">
                        PVP Online
                      </span>
                      <span className="rounded bg-emerald-600 px-1.5 py-[1px] text-[9px] font-black uppercase text-white">
                        LIVE
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold text-zinc-700">
                      Room Code &amp; Ranked Match · +{ARENA_REWARDS.PVP_WIN_SHARDS} Shards &amp; ELO
                    </p>
                  </div>
                </div>
                <FiPlay size={16} className="shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  engineRef.current?.sfx("ui");
                  setSelectFlow("arcade");
                  setScreen("charSelect");
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-white/14 bg-zinc-950/95 px-4 py-3.5 text-left transition hover:border-white/35 hover:bg-zinc-900 active:scale-[0.99]"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/12 bg-black text-white">
                    <FiTarget size={18} />
                  </span>
                  <div>
                    <p className="text-sm font-black uppercase tracking-tight text-white">
                      Arcade VS AI
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      Quick 1v1 &amp; Ladder 3 Stage · +{ARENA_REWARDS.AI_QUICK_WIN_SHARDS}/+{ARENA_REWARDS.AI_LADDER_CLEAR_SHARDS} Shards
                    </p>
                  </div>
                </div>
                <FiPlay size={15} className="shrink-0 text-zinc-400" />
              </button>

              <button
                type="button"
                onClick={() => {
                  engineRef.current?.sfx("ui");
                  setSelectFlow("training");
                  setScreen("charSelect");
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-white/12 bg-zinc-950/90 px-4 py-3 text-left transition hover:border-white/30 hover:bg-zinc-900 active:scale-[0.99]"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/10 bg-black text-zinc-300">
                    <FiZap size={17} />
                  </span>
                  <div>
                    <p className="text-sm font-black uppercase tracking-tight text-white">
                      Training Mode
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      Latih combo, Perfect Guard, frame advantage &amp; cek FPS live
                    </p>
                  </div>
                </div>
                <FiPlay size={15} className="shrink-0 text-zinc-500" />
              </button>
            </div>

            {/* Utility Grid */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.sfx("ui");
                  setScreen("leaderboard");
                  void loadLeaderboard();
                }}
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-950/90 px-3 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-white/30 hover:text-white"
              >
                <FaTrophy className="text-amber-400" size={13} />
                <span>Leaderboard</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.sfx("ui");
                  setMoveListChar(settings.selectedChar);
                  setMoveListOpen(true);
                }}
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-950/90 px-3 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-white/30 hover:text-white"
              >
                <FiBookOpen size={13} className="text-zinc-300" />
                <span>Move List</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.sfx("ui");
                  setScreen("howto");
                }}
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-950/90 px-3 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-white/30 hover:text-white"
              >
                <FiHelpCircle size={13} className="text-zinc-300" />
                <span>How to Play</span>
              </button>
              <Link
                href="/rewards?view=toko"
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-zinc-950/90 px-3 py-2.5 text-xs font-bold text-zinc-200 transition hover:border-white/30 hover:text-white"
              >
                <ShardIcon size={13} className="text-amber-400" />
                <span>Toko Shards</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── SCREEN: CHARACTER SELECT ── */}
      {screen === "charSelect" && (
        <div className="fixed inset-0 z-20 flex flex-col overflow-y-auto bg-black">
          <img
            src={activeCharDef.splash}
            alt=""
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 h-full w-full object-cover object-top opacity-25 transition-opacity duration-300"
          />
          <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-black/75 via-black/80 to-black" />

          <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setScreen("lobby")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-zinc-950/90 px-3 text-xs font-bold text-zinc-200"
              >
                <FiArrowLeft size={14} />
                <span>Lobby</span>
              </button>
              <div className="text-right">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
                  {selectFlow === "training" ? "Training" : "Arcade VS AI"}
                </p>
                <h2 className="text-base font-black text-white">Pilih Fighter</h2>
              </div>
            </div>

            {/* 4 Baseline-Aligned Character Cards (2x2 portrait, 4-col desktop) */}
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ARENA_CHAR_ORDER.map((cid) => {
                const c = ARENA_CHARS[cid];
                const selected = settings.selectedChar === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => {
                      engineRef.current?.sfx("ui");
                      updateSettings({ selectedChar: cid });
                    }}
                    className={`group relative flex flex-col overflow-hidden rounded-lg border text-left transition ${
                      selected
                        ? "border-white bg-zinc-900 shadow-[0_0_24px_rgba(255,255,255,0.14)]"
                        : "border-white/12 bg-zinc-950/85 hover:border-white/30"
                    }`}
                  >
                    <div className="relative flex h-32 items-end justify-center overflow-hidden bg-gradient-to-b from-zinc-900/40 to-black sm:h-40">
                      <img
                        src={c.keyart}
                        alt={c.name}
                        style={{
                          height: `${c.selectBoxHeightPct}%`,
                          marginBottom: `${c.selectBottomOffsetPx}px`,
                        }}
                        className="w-auto max-w-none object-contain object-bottom transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <div className="border-t border-white/10 p-2">
                      <p className="text-xs font-black uppercase text-white">{c.name}</p>
                      <p className={`text-[10px] font-bold ${c.accentClass}`}>{c.styleTag}</p>
                      <p className="mt-0.5 text-[10px] tabular-nums text-zinc-500">HP {c.hp}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Character Detail */}
            <div className="mt-3 rounded-lg border border-white/12 bg-zinc-950/95 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-black uppercase text-white">{activeCharDef.name}</h3>
                  <p className={`text-xs font-bold ${activeCharDef.accentClass}`}>
                    {activeCharDef.role} · HP {activeCharDef.hp}
                  </p>
                </div>
                <span className="rounded border border-white/12 bg-black px-2 py-0.5 text-[10px] font-bold text-zinc-300">
                  Ult: {activeCharDef.ultName}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">{activeCharDef.summary}</p>
              <div className="mt-2 rounded-md border border-white/10 bg-black/80 px-2.5 py-1.5 text-[11px]">
                <span className={`font-black ${activeCharDef.accentClass}`}>
                  Pasif · {activeCharDef.passiveName}:
                </span>{" "}
                <span className="text-zinc-300">{activeCharDef.passiveDesc}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
                {(
                  [
                    ["Power", activeCharDef.stats.power],
                    ["Speed", activeCharDef.stats.speed],
                    ["Range", activeCharDef.stats.range],
                    ["Tech", activeCharDef.stats.technique],
                  ] as const
                ).map(([lbl, val]) => (
                  <div key={lbl} className="flex items-center gap-2">
                    <span className="w-11 text-[10px] font-bold uppercase text-zinc-500">{lbl}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                      <div className="h-full rounded-full bg-white" style={{ width: `${val * 10}%` }} />
                    </div>
                    <span className="w-4 text-right text-[10px] font-bold tabular-nums text-zinc-300">
                      {val}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Opponent Selector */}
            <div className="mt-3 rounded-lg border border-white/12 bg-zinc-950/95 p-3">
              <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                Lawan {selectFlow === "training" ? "Dummy" : "AI (Quick 1v1)"}
              </p>
              <div className="mt-2 grid grid-cols-5 gap-1">
                {(["acak", ...ARENA_CHAR_ORDER] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      engineRef.current?.sfx("ui");
                      setOpponentChoice(opt);
                    }}
                    className={`rounded-md border py-2 text-xs font-bold capitalize transition ${
                      opponentChoice === opt
                        ? "border-white bg-white text-zinc-950"
                        : "border-white/12 bg-black text-zinc-300 hover:border-white/30"
                    }`}
                  >
                    {opt === "acak" ? "Acak" : ARENA_CHARS[opt].name}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-auto pt-4">
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.sfx("select");
                  if (selectFlow === "training") void launchOfflineMatch("training");
                  else setScreen("setup");
                }}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-white text-sm font-black uppercase tracking-wider text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.99]"
              >
                <FiPlay size={15} />
                <span>{selectFlow === "training" ? "Mulai Training" : "Lanjut ke Match Setup"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SCREEN: MATCH SETUP ── */}
      {screen === "setup" && (
        <div className="fixed inset-0 z-20 flex flex-col overflow-y-auto bg-black px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setScreen("charSelect")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-zinc-950 px-3 text-xs font-bold text-zinc-200"
              >
                <FiArrowLeft size={14} />
                <span>Fighter</span>
              </button>
              <h2 className="text-base font-black text-white">Match Setup</h2>
            </div>

            <div className="mt-4 space-y-3 rounded-lg border border-white/12 bg-zinc-950 p-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                  Format Pertandingan
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(
                    [
                      ["quick", "Quick 1v1", `+${ARENA_REWARDS.AI_QUICK_WIN_SHARDS} Shards`],
                      ["ladder", "Ladder 3 Stage", `+${ARENA_REWARDS.AI_LADDER_CLEAR_SHARDS} Shards`],
                    ] as const
                  ).map(([val, title, sub]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        engineRef.current?.sfx("ui");
                        updateSettings({ format: val as ArenaFormat });
                      }}
                      className={`rounded-lg border p-3 text-left transition ${
                        settings.format === val
                          ? "border-white bg-white text-zinc-950"
                          : "border-white/12 bg-black text-zinc-200 hover:border-white/30"
                      }`}
                    >
                      <p className="text-xs font-black">{title}</p>
                      <p
                        className={`mt-0.5 text-[10px] font-bold ${
                          settings.format === val ? "text-zinc-700" : "text-amber-400"
                        }`}
                      >
                        {sub}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                  Kesulitan AI (Anti-Spam)
                </p>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {(["mudah", "normal", "sulit"] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        engineRef.current?.sfx("ui");
                        updateSettings({ selectedDifficulty: d });
                      }}
                      className={`rounded-md border py-2 text-xs font-bold capitalize transition ${
                        settings.selectedDifficulty === d
                          ? "border-white bg-white text-zinc-950"
                          : "border-white/12 bg-black text-zinc-300 hover:border-white/30"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                  Timer Ronde (Best of 3)
                </p>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {([60, 99] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        engineRef.current?.sfx("ui");
                        updateSettings({ timerSeconds: sec });
                      }}
                      className={`rounded-md border py-2 text-xs font-bold transition ${
                        settings.timerSeconds === sec
                          ? "border-white bg-white text-zinc-950"
                          : "border-white/12 bg-black text-zinc-300 hover:border-white/30"
                      }`}
                    >
                      {sec} Detik
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-md border border-white/10 bg-black/80 px-3 py-2 text-[11px] text-zinc-400">
                <span className="font-bold text-amber-400">Hadiah Akun:</span> Menang{" "}
                {settings.format === "ladder" ? "Ladder 3 Stage" : "Quick 1v1"} memberi{" "}
                <b className="text-white">
                  +
                  {settings.format === "ladder"
                    ? ARENA_REWARDS.AI_LADDER_CLEAR_SHARDS
                    : ARENA_REWARDS.AI_QUICK_WIN_SHARDS}{" "}
                  Shards
                </b>{" "}
                (1.5× untuk VIP · cap {ARENA_REWARDS.AI_DAILY_CAP} Shards/hari).
              </div>
            </div>

            <div className="mt-auto grid grid-cols-3 gap-2 pt-4">
              <button
                type="button"
                onClick={() => {
                  setMoveListChar(settings.selectedChar);
                  setMoveListOpen(true);
                }}
                className="inline-flex h-12 items-center justify-center rounded-lg border border-white/14 bg-zinc-950 text-xs font-bold text-zinc-200"
              >
                Move List
              </button>
              <button
                type="button"
                onClick={() => void launchOfflineMatch("arcade")}
                className="col-span-2 inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white text-sm font-black uppercase tracking-wider text-zinc-950 transition hover:bg-zinc-200 active:scale-[0.99]"
              >
                <FiTarget size={16} />
                <span>Fight Sekarang</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SCREEN: PVP ONLINE LOBBY ── */}
      {screen === "pvpLobby" && (
        <div className="fixed inset-0 z-20 flex flex-col overflow-y-auto bg-black px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (pvpRoom) void sendPvp({ type: "leave_room" });
                  if (pvpSearching) void sendPvp({ type: "cancel_queue" });
                  setPvpRoom(null);
                  setPvpSearching(false);
                  setScreen("lobby");
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-zinc-950 px-3 text-xs font-bold text-zinc-200"
              >
                <FiArrowLeft size={14} />
                <span>Lobby</span>
              </button>
              <div className="flex items-center gap-2">
                {pvpPing !== null && (
                  <span className="rounded border border-white/12 bg-zinc-950 px-2 py-0.5 text-[10px] font-black tabular-nums text-emerald-400">
                    {pvpPing} ms
                  </span>
                )}
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-black uppercase ${
                    pvpStatus === "connected"
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                      : pvpStatus === "connecting"
                        ? "border-amber-500/40 bg-amber-500/15 text-amber-400"
                        : "border-white/15 bg-zinc-900 text-zinc-400"
                  }`}
                >
                  {pvpStatus === "connected"
                    ? "Online"
                    : pvpStatus === "connecting"
                      ? "Menyambung…"
                      : "Offline"}
                </span>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
                Real-Time 60Hz · VPS Indonesia
              </p>
              <h2 className="mt-0.5 text-2xl font-black text-white">PVP Online</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Menang <b className="text-amber-400">+{ARENA_REWARDS.PVP_WIN_SHARDS} Shards</b> ·
                Main <b className="text-zinc-200">+{ARENA_REWARDS.PVP_PLAY_SHARDS} Shards</b> +
                Peringkat ELO.
              </p>
            </div>

            {pvpError && (
              <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300">
                {pvpError}
              </div>
            )}

            {!authUser?.id ? (
              <div className="mt-4 rounded-lg border border-white/12 bg-zinc-950 p-4 text-center">
                <p className="text-sm font-bold text-white">Login Diperlukan untuk PVP Online</p>
                <p className="mt-1 text-xs text-zinc-400">
                  Masuk akun Ryukomik agar ELO, Rank, dan hadiah Shards PVP tercatat resmi.
                </p>
                <button
                  type="button"
                  onClick={handleLogin}
                  className="mt-3 inline-flex h-10 items-center gap-2 rounded-lg bg-white px-5 text-xs font-black text-zinc-950"
                >
                  <FiLogIn size={14} />
                  <span>Masuk dengan Google</span>
                </button>
              </div>
            ) : pvpRoom ? (
              /* ── IN-ROOM WAITING AREA ── */
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-white/15 bg-zinc-950 p-3.5">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                      Kode Room
                    </p>
                    <p className="mt-0.5 text-2xl font-black tracking-[0.2em] text-white">
                      {pvpRoom.code}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(pvpRoom.code);
                        showToast(`Kode ${pvpRoom.code} disalin!`);
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-md border border-white/15 bg-black px-2.5 text-xs font-bold text-zinc-200 hover:border-white/35"
                    >
                      <FiCopy size={12} />
                      <span>Kode</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const invite = `${window.location.origin}/game/arena?room=${pvpRoom.code}`;
                        void navigator.clipboard?.writeText(invite);
                        showToast("Link undangan PVP disalin!");
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-md bg-white px-2.5 text-xs font-black text-zinc-950"
                    >
                      <FiCopy size={12} />
                      <span>Link</span>
                    </button>
                  </div>
                </div>

                {/* Players Slots */}
                <div className="grid grid-cols-2 gap-2">
                  {[0, 1].map((side) => {
                    const pl = pvpRoom.players.find((x) => x.side === side);
                    const isMe = pvpRoom.localSide === side;
                    return (
                      <div
                        key={side}
                        className={`rounded-lg border p-3 ${
                          pl?.ready
                            ? "border-emerald-500/50 bg-emerald-950/20"
                            : "border-white/12 bg-zinc-950"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase text-zinc-500">
                            P{side + 1} {isMe ? "(Kamu)" : ""}
                          </span>
                          {pl && (
                            <span
                              className={`rounded px-1.5 py-[1px] text-[9px] font-black uppercase ${
                                pl.ready
                                  ? "bg-emerald-500 text-zinc-950"
                                  : "bg-zinc-800 text-zinc-400"
                              }`}
                            >
                              {pl.ready ? "Siap" : "Memilih"}
                            </span>
                          )}
                        </div>
                        {pl ? (
                          <div className="mt-2">
                            <div className="flex items-center gap-2">
                              <UserAvatar src={pl.avatarUrl} name={pl.username} size={32} />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-black text-white">
                                  {pl.username}
                                </p>
                                <p className="text-[10px] font-bold text-zinc-400">{pl.elo} ELO</p>
                              </div>
                            </div>
                            <p className="mt-2 rounded bg-black/80 px-2 py-1 text-center text-[11px] font-black uppercase text-zinc-200">
                              {ARENA_CHARS[pl.charId]?.name || pl.charId}
                            </p>
                          </div>
                        ) : (
                          <p className="py-6 text-center text-xs text-zinc-500">
                            Menunggu lawan masuk…
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Pick Fighter inside Room */}
                <div className="rounded-lg border border-white/12 bg-zinc-950 p-3">
                  <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                    Pilih Fighter Kamu
                  </p>
                  <div className="mt-2 grid grid-cols-4 gap-1.5">
                    {ARENA_CHAR_ORDER.map((cid) => {
                      const mine = pvpRoom.players.find((x) => x.side === pvpRoom.localSide);
                      const active = (mine?.charId || settings.selectedChar) === cid;
                      return (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => {
                            updateSettings({ selectedChar: cid });
                            void sendPvp({ type: "pick_char", charId: cid });
                          }}
                          className={`rounded-md border py-2 text-xs font-black uppercase transition ${
                            active
                              ? "border-white bg-white text-zinc-950"
                              : "border-white/12 bg-black text-zinc-300"
                          }`}
                        >
                          {ARENA_CHARS[cid].name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void sendPvp({ type: "leave_room" });
                      setPvpRoom(null);
                    }}
                    className="h-11 rounded-lg border border-white/15 bg-zinc-950 text-xs font-bold text-zinc-300"
                  >
                    Keluar Room
                  </button>
                  <button
                    type="button"
                    disabled={pvpRoom.players.length < 2}
                    onClick={() => {
                      const mine = pvpRoom.players.find((x) => x.side === pvpRoom.localSide);
                      void sendPvp({ type: "set_ready", ready: !mine?.ready });
                    }}
                    className="col-span-2 h-11 rounded-lg bg-white text-xs font-black uppercase tracking-wider text-zinc-950 disabled:opacity-40"
                  >
                    {pvpRoom.players.length < 2
                      ? "Menunggu Lawan…"
                      : pvpRoom.players.find((x) => x.side === pvpRoom.localSide)?.ready
                        ? "Batal Siap"
                        : "Siap Bertarung!"}
                  </button>
                </div>
              </div>
            ) : (
              /* ── PVP MODE PICKER (QUICK MATCH / CREATE / JOIN) ── */
              <div className="mt-4 space-y-3">
                {/* Quick Matchmaking */}
                <div className="rounded-lg border border-white/15 bg-zinc-950 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-black text-white">Quick Match (Ranked)</p>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        Cari lawan online otomatis · Fighter: <b>{activeCharDef.name}</b>
                      </p>
                    </div>
                    <FaCrown className="text-amber-400" size={18} />
                  </div>
                  <div className="mt-3 flex gap-1.5">
                    {ARENA_CHAR_ORDER.map((cid) => (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => updateSettings({ selectedChar: cid })}
                        className={`flex-1 rounded-md border py-1.5 text-[11px] font-black uppercase ${
                          settings.selectedChar === cid
                            ? "border-white bg-white text-zinc-950"
                            : "border-white/12 bg-black text-zinc-400"
                        }`}
                      >
                        {ARENA_CHARS[cid].name}
                      </button>
                    ))}
                  </div>
                  {pvpSearching ? (
                    <button
                      type="button"
                      onClick={() => {
                        void sendPvp({ type: "cancel_queue" });
                        setPvpSearching(false);
                      }}
                      className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/15 text-xs font-black text-rose-300"
                    >
                      <FiRefreshCw size={13} className="animate-spin" />
                      <span>Mencari Lawan ({pvpSearchSec}d) · Batalkan</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void sendPvp({ type: "join_queue", charId: settings.selectedChar })
                      }
                      className="mt-3 h-11 w-full rounded-lg bg-white text-xs font-black uppercase tracking-wider text-zinc-950 transition hover:bg-zinc-200"
                    >
                      Cari Lawan Sekarang
                    </button>
                  )}
                </div>

                {/* Room Code */}
                <div className="rounded-lg border border-white/12 bg-zinc-950 p-4 space-y-3">
                  <div>
                    <p className="text-sm font-black text-white">Main Bareng Teman (Room Code)</p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      Buat room kode 6 karakter lalu kirim ke teman Ryukomik.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void sendPvp({ type: "create_room", charId: settings.selectedChar })
                    }
                    className="h-10 w-full rounded-lg border border-white/25 bg-black text-xs font-black uppercase tracking-wider text-white transition hover:border-white"
                  >
                    + Buat Room Baru
                  </button>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={8}
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="Masukkan kode room…"
                      className="h-10 flex-1 rounded-lg border border-white/15 bg-black px-3 text-xs font-black tracking-widest text-white placeholder:font-normal placeholder:tracking-normal placeholder:text-zinc-500 focus:border-white focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={joinCodeInput.trim().length < 4}
                      onClick={() =>
                        void sendPvp({
                          type: "join_room",
                          code: joinCodeInput.trim().toUpperCase(),
                          charId: settings.selectedChar,
                        })
                      }
                      className="h-10 rounded-lg bg-white px-4 text-xs font-black uppercase text-zinc-950 disabled:opacity-40"
                    >
                      Gabung
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── SCREEN: VERSUS LOADING ── */}
      {screen === "versus" && versusInfo && (
        <div className="fixed inset-0 z-30 flex flex-col justify-between bg-black px-4 py-6">
          <div className="text-center">
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-zinc-400">
              {versusInfo.subtitle}
            </p>
          </div>

          <div className="mx-auto grid w-full max-w-lg grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex flex-col items-center text-center">
              <div className="h-52 w-full overflow-hidden rounded-lg border border-white/15 bg-zinc-950 sm:h-64">
                <img
                  src={ARENA_CHARS[versusInfo.p1Char].splash}
                  alt={ARENA_CHARS[versusInfo.p1Char].name}
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <p className="mt-2 text-lg font-black uppercase text-white">
                {ARENA_CHARS[versusInfo.p1Char].name}
              </p>
              <p className="text-[11px] font-bold text-zinc-400">{versusInfo.p1Label}</p>
            </div>

            <div className="px-1 text-2xl font-black italic text-white sm:text-4xl">VS</div>

            <div className="flex flex-col items-center text-center">
              <div className="h-52 w-full overflow-hidden rounded-lg border border-white/15 bg-zinc-950 sm:h-64">
                <img
                  src={ARENA_CHARS[versusInfo.p2Char].splash}
                  alt={ARENA_CHARS[versusInfo.p2Char].name}
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <p className="mt-2 text-lg font-black uppercase text-white">
                {ARENA_CHARS[versusInfo.p2Char].name}
              </p>
              <p className="text-[11px] font-bold text-zinc-400">{versusInfo.p2Label}</p>
            </div>
          </div>

          <div className="mx-auto w-full max-w-md space-y-2 pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center justify-between text-[11px] font-bold text-zinc-300">
              <span>Memuat animasi &amp; atlas GPU…</span>
              <span className="tabular-nums">{versusInfo.progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-900">
              <div
                className="h-full bg-white transition-all duration-150"
                style={{ width: `${Math.max(8, versusInfo.progress)}%` }}
              />
            </div>
            <p className="rounded-md border border-white/10 bg-zinc-950 px-3 py-2 text-[11px] text-zinc-400">
              <b className="text-white">Tips:</b> {versusInfo.tip}
            </p>
          </div>
        </div>
      )}

      {/* ── SCREEN: LEADERBOARD ── */}
      {screen === "leaderboard" && (
        <div className="fixed inset-0 z-20 flex flex-col overflow-y-auto bg-black px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-md">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setScreen("lobby")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-zinc-950 px-3 text-xs font-bold text-zinc-200"
              >
                <FiArrowLeft size={14} />
                <span>Lobby</span>
              </button>
              <h2 className="text-base font-black text-white">Leaderboard Arena</h2>
              <button
                type="button"
                onClick={() => void loadLeaderboard()}
                className="grid h-9 w-9 place-items-center rounded-lg border border-white/12 bg-zinc-950 text-zinc-300"
              >
                <FiRefreshCw size={14} className={lbLoading ? "animate-spin" : ""} />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {lbLoading && leaderboard.length === 0 ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-16 animate-pulse rounded-lg bg-zinc-900" />
                ))
              ) : leaderboard.length === 0 ? (
                <div className="rounded-lg border border-white/12 bg-zinc-950 p-6 text-center text-xs text-zinc-400">
                  Belum ada petarung tercatat. Jadilah yang pertama menang di Arena!
                </div>
              ) : (
                leaderboard.map((row) => (
                  <div
                    key={row.userId}
                    className="flex items-center justify-between gap-2.5 rounded-lg border border-white/10 bg-zinc-950 p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`w-6 text-center text-xs font-black tabular-nums ${
                          row.position === 1
                            ? "text-amber-400"
                            : row.position === 2
                              ? "text-zinc-300"
                              : row.position === 3
                                ? "text-amber-600"
                                : "text-zinc-500"
                        }`}
                      >
                        #{row.position}
                      </span>
                      <UserAvatar
                        src={row.avatarUrl}
                        name={row.username}
                        size={36}
                        border={row.avatarBorder ?? undefined}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-black text-white">
                            {row.username}
                          </span>
                          {row.isVip && (
                            <span className="rounded bg-amber-500/20 px-1 text-[9px] font-black text-amber-400">
                              VIP
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-zinc-400">
                          <span className={row.rank.colorClass}>{row.rank.label}</span> ·{" "}
                          {ARENA_CHARS[row.favoriteChar]?.name} · Best {row.bestCombo} hit
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-black tabular-nums text-white">{row.elo}</p>
                      <p className="text-[10px] tabular-nums text-zinc-500">
                        {row.pvpWins + row.arcadeWins}W / {row.pvpLosses}L
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── SCREEN: HOW TO PLAY ── */}
      {screen === "howto" && (
        <div className="fixed inset-0 z-20 flex flex-col overflow-y-auto bg-black px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-md space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setScreen("lobby")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-zinc-950 px-3 text-xs font-bold text-zinc-200"
              >
                <FiArrowLeft size={14} />
                <span>Lobby</span>
              </button>
              <h2 className="text-base font-black text-white">How to Play</h2>
            </div>

            <div className="rounded-lg border border-white/12 bg-zinc-950 p-4 text-xs leading-relaxed text-zinc-300 space-y-2.5">
              <p>
                <b className="text-white">Kontrol HP (Portrait Utama):</b> Joystick 8 arah kiri bawah
                (tahan mundur = Block, bawah-mundur = Block rendah, flick 2× = Dash). Cluster tombol
                kanan untuk Pukul, Tendang (Launcher), Skill, Ultimate, Block, Dash.
              </p>
              <p>
                <b className="text-cyan-300">Perfect Guard (≤ 8 frame):</b> Tekan Block/mundur tepat
                saat serangan masuk → <b>0 chip damage</b>, <b>-3 frame blockstun</b>, dan{" "}
                <b>+24 meter</b> untuk langsung punish!
              </p>
              <p>
                <b className="text-white">Anti-Spam &amp; Keluar Tekanan:</b> Setelah block serangan
                berat, balas dengan Pukul ×3 → Tendang (Launcher) → Pukul udara → Skill. Saat
                blockstun tekan <b>Skill</b> = Guard Cancel (1 bar). Saat kena combo tekan{" "}
                <b>Block</b> = Burst (2 bar). Saat jatuh arahkan joystick = Tech Roll.
              </p>
              <p>
                <b className="text-white">Keyboard Desktop:</b> A/D jalan · W lompat · S crouch ·
                Shift dash · J pukul · K tendang · J+K throw · U skill · O ultimate · I block ·
                P/Esc jeda · M mute.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── SCREEN: SETTINGS ── */}
      {screen === "settings" && (
        <div className="fixed inset-0 z-30 flex flex-col overflow-y-auto bg-black px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-md space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setScreen(settingsReturn === "pause" ? "fight" : "lobby")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-zinc-950 px-3 text-xs font-bold text-zinc-200"
              >
                <FiArrowLeft size={14} />
                <span>Kembali</span>
              </button>
              <h2 className="text-base font-black text-white">Pengaturan Arena</h2>
            </div>

            <div className="space-y-4 rounded-lg border border-white/12 bg-zinc-950 p-4">
              {(
                [
                  [
                    "Kualitas Grafis",
                    [
                      ["auto", "Otomatis"],
                      ["tinggi", "Tinggi"],
                      ["ringan", "Ringan"],
                    ],
                    settings.qualityMode,
                    (v: string) => updateSettings({ qualityMode: v as ArenaQuality }),
                  ],
                  [
                    "Ukuran Kontrol Sentuh",
                    [
                      ["0.82", "Kecil"],
                      ["1", "Sedang"],
                      ["1.16", "Besar"],
                    ],
                    settings.ctlSize,
                    (v: string) => updateSettings({ ctlSize: v }),
                  ],
                  [
                    "Transparansi Kontrol",
                    [
                      ["0.55", "Tipis"],
                      ["0.78", "Sedang"],
                      ["0.94", "Jelas"],
                    ],
                    settings.ctlOpacity,
                    (v: string) => updateSettings({ ctlOpacity: v }),
                  ],
                  [
                    "Volume SFX",
                    [
                      ["0", "Mati"],
                      ["0.25", "Kecil"],
                      ["0.46", "Sedang"],
                      ["0.7", "Besar"],
                    ],
                    String(settings.volume),
                    (v: string) => updateSettings({ volume: Number(v) }),
                  ],
                  [
                    "Screen Shake",
                    [
                      ["1", "Nyala"],
                      ["0", "Mati"],
                    ],
                    String(settings.shake),
                    (v: string) => updateSettings({ shake: Number(v) }),
                  ],
                  [
                    "Getar / Haptic",
                    [
                      ["1", "Nyala"],
                      ["0", "Mati"],
                    ],
                    String(settings.vibrate),
                    (v: string) => updateSettings({ vibrate: Number(v) }),
                  ],
                ] as Array<[string, Array<[string, string]>, string, (v: string) => void]>
              ).map(([label, opts, current, onPick]) => (
                <div key={label}>
                  <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                    {label}
                  </p>
                  <div className="mt-1.5 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${opts.length}, minmax(0, 1fr))` }}>
                    {opts.map(([val, text]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          engineRef.current?.sfx("ui");
                          onPick(val);
                        }}
                        className={`rounded-md border py-2 text-xs font-bold transition ${
                          current === val
                            ? "border-white bg-white text-zinc-950"
                            : "border-white/12 bg-black text-zinc-300 hover:border-white/30"
                        }`}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => {
                  updateSettings({ ...DEFAULT_ARENA_SETTINGS });
                  showToast("Pengaturan direset ke default.");
                }}
                className="w-full rounded-lg border border-white/14 bg-black py-2.5 text-xs font-bold text-zinc-300 hover:border-white/35"
              >
                Reset Default
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: PAUSE ── */}
      {screen === "fight" && paused && !matchResult && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm">
          <div className="w-full max-w-xs space-y-2 rounded-lg border border-white/15 bg-zinc-950 p-4">
            <h3 className="text-center text-lg font-black uppercase text-white">Pause</h3>
            <button
              type="button"
              onClick={() => {
                setPaused(false);
                engineRef.current?.setPaused(false);
              }}
              className="h-11 w-full rounded-lg bg-white text-xs font-black uppercase text-zinc-950"
            >
              Lanjut Bertarung
            </button>
            <button
              type="button"
              onClick={() => {
                setMoveListChar(settings.selectedChar);
                setMoveListOpen(true);
              }}
              className="h-10 w-full rounded-lg border border-white/14 bg-black text-xs font-bold text-zinc-200"
            >
              Move List &amp; Combo
            </button>
            <button
              type="button"
              onClick={() => {
                setSettingsReturn("pause");
                setScreen("settings");
              }}
              className="h-10 w-full rounded-lg border border-white/14 bg-black text-xs font-bold text-zinc-200"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !muted;
                setMuted(next);
                engineRef.current?.applySettings({ muted: next });
              }}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-white/14 bg-black text-xs font-bold text-zinc-200"
            >
              {muted ? <FiVolumeX size={14} /> : <FiVolume2 size={14} />}
              <span>Suara: {muted ? "Mati" : "Nyala"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (pvpRoom) {
                  void sendPvp({ type: "leave_room" });
                  setPvpRoom(null);
                }
                engineRef.current?.stopMatch();
                setPaused(false);
                setScreen("lobby");
              }}
              className="h-10 w-full rounded-lg border border-rose-500/35 bg-rose-500/10 text-xs font-bold text-rose-300"
            >
              Keluar ke Lobby
            </button>
          </div>
        </div>
      )}

      {/* ── MODAL: MATCH RESULT ── */}
      {matchResult && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/85 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-lg border border-white/15 bg-zinc-950 p-5 text-center">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
              {matchResult.mode === "pvp"
                ? "PVP Online Result"
                : matchResult.stageTotal > 0
                  ? `Ladder Stage ${matchResult.stageIndex + 1}/${matchResult.stageTotal}`
                  : "Arcade Result"}
            </p>
            <h3
              className={`mt-1 text-3xl font-black uppercase ${
                matchResult.isChampion
                  ? "text-amber-400"
                  : matchResult.won
                    ? "text-white"
                    : "text-rose-400"
              }`}
            >
              {matchResult.isChampion
                ? "ARENA CHAMPION"
                : matchResult.won
                  ? "YOU WIN"
                  : "YOU LOSE"}
            </h3>

            <div className="mt-3 flex items-center justify-center gap-3 rounded-md border border-white/10 bg-black py-2 text-sm font-black">
              <span>
                {ARENA_CHARS[matchResult.p1Char].name} {matchResult.p1Wins}
              </span>
              <span className="text-zinc-600">—</span>
              <span>
                {matchResult.p2Wins} {ARENA_CHARS[matchResult.p2Char].name}
              </span>
            </div>

            {/* Shards & ELO Reward Box */}
            <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5">
              <div className="flex items-center justify-center gap-4">
                <div className="inline-flex items-center gap-1.5 text-sm font-black text-amber-400">
                  <ShardIcon size={15} />
                  <span>+{matchResult.shardsAwarded} Shards</span>
                </div>
                {matchResult.xpAwarded > 0 && (
                  <span className="text-xs font-black text-emerald-400">
                    +{matchResult.xpAwarded} XP
                  </span>
                )}
                {matchResult.eloDelta !== 0 && (
                  <span
                    className={`text-xs font-black ${
                      matchResult.eloDelta > 0 ? "text-cyan-300" : "text-rose-400"
                    }`}
                  >
                    {matchResult.eloDelta > 0
                      ? `+${matchResult.eloDelta}`
                      : matchResult.eloDelta}{" "}
                    ELO
                  </span>
                )}
              </div>
              {matchResult.rewardNote && (
                <p className="mt-1 text-[11px] text-zinc-300">{matchResult.rewardNote}</p>
              )}
            </div>

            {/* Combat Stats */}
            <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
              {[
                ["Damage", String(matchResult.damageDealt)],
                ["Combo", `${matchResult.maxCombo} hit`],
                ["Max Dmg", String(matchResult.maxComboDamage)],
                ["P.Guard", String(matchResult.perfectGuards)],
              ].map(([lbl, val]) => (
                <div key={lbl} className="rounded-md border border-white/10 bg-black py-2">
                  <p className="text-xs font-black tabular-nums text-white">{val}</p>
                  <p className="mt-0.5 text-[9px] font-bold uppercase text-zinc-500">{lbl}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-2">
              {matchResult.hasNextStage && matchResult.nextStageChar && (
                <button
                  type="button"
                  onClick={() => {
                    ladderStageRef.current += 1;
                    void launchOfflineMatch("arcade", { keepLadder: true });
                  }}
                  className="h-11 w-full rounded-lg bg-amber-400 text-xs font-black uppercase text-zinc-950"
                >
                  Lanjut Stage {matchResult.stageIndex + 2}/{matchResult.stageTotal} (
                  {ARENA_CHARS[matchResult.nextStageChar].name})
                </button>
              )}

              {matchResult.mode === "pvp" ? (
                <button
                  type="button"
                  onClick={() => {
                    setMatchResult(null);
                    engineRef.current?.stopMatch();
                    setScreen("pvpLobby");
                  }}
                  className="h-11 w-full rounded-lg bg-white text-xs font-black uppercase text-zinc-950"
                >
                  Kembali ke Room PVP / Rematch
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    void launchOfflineMatch("arcade", {
                      keepLadder: settings.format === "ladder" && !matchResult.isChampion,
                    })
                  }
                  className={`h-11 w-full rounded-lg text-xs font-black uppercase ${
                    matchResult.hasNextStage
                      ? "border border-white/15 bg-black text-zinc-200"
                      : "bg-white text-zinc-950"
                  }`}
                >
                  Rematch
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMatchResult(null);
                  engineRef.current?.stopMatch();
                  setScreen("lobby");
                }}
                className="h-10 w-full rounded-lg border border-white/14 bg-black text-xs font-bold text-zinc-300"
              >
                Kembali ke Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: MOVE LIST ── */}
      {moveListOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm">
          <div className="flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-lg border border-white/15 bg-zinc-950">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                  Move List &amp; Combo
                </p>
                <h3 className="text-sm font-black text-white">
                  {ARENA_CHARS[moveListChar].name} · {ARENA_CHARS[moveListChar].role}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMoveListOpen(false);
                  if (screen === "fight" && !paused) engineRef.current?.setPaused(false);
                }}
                className="grid h-8 w-8 place-items-center rounded-md border border-white/15 bg-black text-zinc-300"
              >
                <FiX size={16} />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5 border-b border-white/10 p-2.5">
              {ARENA_CHAR_ORDER.map((cid) => (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setMoveListChar(cid)}
                  className={`rounded-md py-1.5 text-xs font-black uppercase ${
                    moveListChar === cid
                      ? "bg-white text-zinc-950"
                      : "border border-white/10 bg-black text-zinc-400"
                  }`}
                >
                  {ARENA_CHARS[cid].name}
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
              <div>
                <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-zinc-400">
                  Daftar Jurus
                </p>
                <div className="space-y-1.5">
                  {ARENA_CHARS[moveListChar].moves.map((m) => (
                    <div
                      key={m.name}
                      className="rounded-md border border-white/10 bg-black p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-white">{m.name}</span>
                        <span className="rounded bg-zinc-900 px-2 py-0.5 text-[10px] font-black text-zinc-200">
                          {m.input}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-400">{m.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-zinc-400">
                  Rute Combo Rekomendasi
                </p>
                <div className="space-y-1.5">
                  {ARENA_CHARS[moveListChar].combos.map((cb) => (
                    <div
                      key={cb.name}
                      className="rounded-md border border-white/10 bg-black p-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{cb.name}</span>
                        <span className="text-[11px] font-black text-amber-400">{cb.dmg}</span>
                      </div>
                      <p className="mt-1 text-[11px] font-medium text-zinc-300">{cb.route}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-lg border border-white/20 bg-zinc-950/95 px-4 py-2 text-xs font-bold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
