export type ArenaCharId = "yuki" | "caramel" | "han" | "ren";
export type ArenaDifficulty = "mudah" | "normal" | "sulit";
export type ArenaFormat = "quick" | "ladder";
export type ArenaQuality = "auto" | "tinggi" | "ringan";

export type ArenaMoveInfo = {
  input: string;
  name: string;
  desc: string;
  tag?: string;
};

export type ArenaCharDef = {
  id: ArenaCharId;
  name: string;
  role: string;
  hp: number;
  heightRatio: number;
  accentHex: string;
  accentClass: string;
  styleTag: string;
  passiveName: string;
  passiveDesc: string;
  summary: string;
  ultName: string;
  ultDesc: string;
  stats: { power: number; speed: number; range: number; technique: number };
  /** Exact normalized keyart box height % & bottom offset (measured from opaque pixel bbox) */
  selectBoxHeightPct: number;
  selectBottomOffsetPx: number;
  keyart: string;
  splash: string;
  moves: ArenaMoveInfo[];
  combos: Array<{ name: string; route: string; dmg: string }>;
};

export const ARENA_CHAR_ORDER: ArenaCharId[] = ["yuki", "caramel", "han", "ren"];

export const ARENA_CHARS: Record<ArenaCharId, ArenaCharDef> = {
  yuki: {
    id: "yuki",
    name: "Yuki",
    role: "Frost Palm",
    hp: 950,
    heightRatio: 1.0,
    accentHex: "#38bdf8",
    accentClass: "text-sky-400",
    styleTag: "Rushdown",
    passiveName: "Frost Momentum",
    passiveDesc: "Combo ≥ 3 hit memberi +22% meter ekstra & cooldown dash lebih cepat (22f).",
    summary:
      "Tercepat di arena. Menang lewat tekanan palm strike beruntun, tendangan es, dan juggle udara lincah.",
    ultName: "Blizzard Chapter",
    ultDesc: "Melepaskan badai proyektil es beruntun ke seluruh jalur depan.",
    stats: { power: 6, speed: 10, range: 6, technique: 9 },
    selectBoxHeightPct: 110,
    selectBottomOffsetPx: -2,
    keyart: "/games/arena/assets/yuki-keyart.webp",
    splash: "/games/arena/assets/splash-yuki.webp",
    moves: [
      { input: "J → J → J", name: "Frost Palm Chain", desc: "Kombo 3 pukulan cepat dengan startup tercepat.", tag: "Chain" },
      { input: "K", name: "Glacier Launcher", desc: "Tendangan es peluncur lawan ke udara untuk juggle.", tag: "Launcher" },
      { input: "↓ + K", name: "Frost Sweep", desc: "Serangan rendah yang menjatuhkan lawan.", tag: "Low" },
      { input: "U (Netral)", name: "Ice Shard x3", desc: "3 proyektil pecahan es cepat untuk zoning.", tag: "1 Bar" },
      { input: "→ + U", name: "Glacier Dash", desc: "Serbuan gesit menembus jarak menengah.", tag: "1 Bar" },
      { input: "↑/↓ + U", name: "Rising Frost", desc: "Anti-air es vertikal melawan lawan lompat.", tag: "1 Bar" },
      { input: "O", name: "Blizzard Chapter", desc: "Ultimate badai es jarak jauh berdamage tinggi.", tag: "3 Bar" },
      { input: "J + K", name: "Frost Throw", desc: "Bantingan jarak dekat (bisa di-tech lawan).", tag: "Throw" },
    ],
    combos: [
      { name: "Dasar Punish", route: "Pukul ×3 → Tendang (Launcher)", dmg: "~185" },
      { name: "Juggle Es", route: "Pukul ×2 → Tendang → Lompat → Pukul ×2", dmg: "~230" },
      { name: "Bakar 1 Bar", route: "Pukul ×3 → Tendang → Skill Maju (Glacier Dash)", dmg: "~275" },
      { name: "Anti-Air", route: "Skill Atas (Rising Frost) → Pukul Udara ×2", dmg: "~210" },
      { name: "Super Cancel", route: "Pukul ×3 → Tendang → Skill → Ultimate", dmg: "~340" },
    ],
  },
  caramel: {
    id: "caramel",
    name: "Caramel",
    role: "Ink Translator",
    hp: 1000,
    heightRatio: 1.03,
    accentHex: "#f59e0b",
    accentClass: "text-amber-400",
    styleTag: "Mid-Range",
    passiveName: "Ink Counter",
    passiveDesc: "Counter Hit & Punish menghasilkan +12% damage ekstra untuk menghukum whiff lawan.",
    summary:
      "Elegan dan seimbang di semua jarak. Mengendalikan ruang dengan sapuan kuas tinta, halaman berputar, dan teleport strike.",
    ultName: "Chapter Storm",
    ultDesc: "Menghujani arena dengan badai halaman tinta bertekanan tinggi.",
    stats: { power: 7, speed: 7, range: 9, technique: 8 },
    selectBoxHeightPct: 111,
    selectBottomOffsetPx: -4,
    keyart: "/games/arena/assets/caramel-keyart.webp",
    splash: "/games/arena/assets/splash-caramel.webp",
    moves: [
      { input: "J → J → J", name: "Page Jab Chain", desc: "Sapuan kuas beruntun berjangkauan jauh.", tag: "Chain" },
      { input: "K", name: "Ink Launcher", desc: "Ayunan kuas peluncur lawan ke udara.", tag: "Launcher" },
      { input: "↓ + K", name: "Margin Sweep", desc: "Sapuan bawah dengan jangkauan luas.", tag: "Low" },
      { input: "U (Netral)", name: "Page Cutter", desc: "Melempar halaman berputar jarak jauh.", tag: "1 Bar" },
      { input: "→ + U", name: "Translation Step", desc: "Teleport ke belakang lawan lalu serang.", tag: "1 Bar" },
      { input: "↑/↓ + U", name: "Rising Ink", desc: "Tebasan tinta ke atas anti-air.", tag: "1 Bar" },
      { input: "O", name: "Chapter Storm", desc: "Ultimate badai halaman dari seluruh sisi.", tag: "3 Bar" },
      { input: "J + K", name: "Seal Throw", desc: "Bantingan talisman jarak dekat.", tag: "Throw" },
    ],
    combos: [
      { name: "Dasar Kuas", route: "Pukul ×3 → Tendang (Launcher)", dmg: "~195" },
      { name: "Teleport Ambush", route: "Pukul ×2 → Skill Maju (Teleport) → Pukul ×2", dmg: "~245" },
      { name: "Kontrol Jarak", route: "Maju + Pukul → Pukul → Tendang → Skill Netral", dmg: "~265" },
      { name: "Wall Splat", route: "Pukul ×3 → Tendang (Corner) → Pukul Udara → Skill", dmg: "~295" },
      { name: "Super Cancel", route: "Pukul ×3 → Tendang → Skill → Ultimate", dmg: "~345" },
    ],
  },
  han: {
    id: "han",
    name: "Han",
    role: "Final Typesetter",
    hp: 1100,
    heightRatio: 1.12,
    accentHex: "#a78bfa",
    accentClass: "text-violet-400",
    styleTag: "Powerhouse",
    passiveName: "Iron Press",
    passiveDesc: "Perfect Guard melepaskan gelombang kejut (-20 HP & dorong lawan menjauh).",
    summary:
      "HP dan damage terbesar. Mengandalkan palu glyph dan armored rush untuk menghukum setiap kesalahan lawan.",
    ultName: "Final Typeset",
    ultDesc: "Hantaman palu hitam raksasa jarak dekat dengan damage terbesar.",
    stats: { power: 10, speed: 5, range: 8, technique: 6 },
    selectBoxHeightPct: 98,
    selectBottomOffsetPx: -5,
    keyart: "/games/arena/assets/han-keyart.webp",
    splash: "/games/arena/assets/splash-han.webp",
    moves: [
      { input: "J → J → J", name: "Glyph Jab Chain", desc: "Hantaman berat dengan damage per hit tertinggi.", tag: "Chain" },
      { input: "K", name: "Final Launcher", desc: "Ayunan palu peluncur lawan tinggi ke udara.", tag: "Launcher" },
      { input: "↓ + K", name: "Heavy Sweep", desc: "Hantaman bawah menjatuhkan lawan.", tag: "Low" },
      { input: "U (Netral)", name: "Glyph Shockwave", desc: "Gelombang kejut glyph menyusuri lantai.", tag: "1 Bar" },
      { input: "→ + U", name: "Typeset Rush", desc: "Serbuan berlapis armor yang menabrak serangan ringan.", tag: "Armor · 1 Bar" },
      { input: "↑/↓ + U", name: "Rising Hammer", desc: "Palu vertikal penghancur lawan di udara.", tag: "1 Bar" },
      { input: "O", name: "Final Typeset", desc: "Ultimate hantaman palu maut (±215 damage).", tag: "3 Bar" },
      { input: "J + K", name: "Press Throw", desc: "Bantingan palu jarak dekat.", tag: "Throw" },
    ],
    combos: [
      { name: "Punish Berat", route: "Pukul ×3 → Tendang (Launcher)", dmg: "~220" },
      { name: "Armor Trade", route: "Skill Maju (Typeset Rush) → Pukul ×2", dmg: "~255" },
      { name: "Bakar 1 Bar", route: "Pukul ×2 → Tendang → Skill Atas (Rising Hammer)", dmg: "~290" },
      { name: "Corner Crusher", route: "Pukul ×3 → Tendang → Skill Netral (Shockwave)", dmg: "~310" },
      { name: "Final Blow", route: "Pukul ×2 → Tendang → Skill → Ultimate", dmg: "~365" },
    ],
  },
  ren: {
    id: "ren",
    name: "Ren",
    role: "Raw Cleaner",
    hp: 980,
    heightRatio: 1.07,
    accentHex: "#ef4444",
    accentClass: "text-rose-400",
    styleTag: "Iai Counter",
    passiveName: "Clean Cut",
    passiveDesc: "Counter Hit / Punish memberi +18% bonus damage tebasan tinta merah.",
    summary:
      "Pembersih halaman raw scan dengan katana mata pena. Unggul di jarak menengah cepat, iai dash, dan hukuman counter presisi.",
    ultName: "Margin Sever",
    ultDesc: "Tebasan iaijutsu jarak luas yang memotong panel arena dengan damage kritis.",
    stats: { power: 8, speed: 8, range: 8, technique: 10 },
    selectBoxHeightPct: 103,
    selectBottomOffsetPx: -4,
    keyart: "/games/arena/assets/ren-keyart.webp",
    splash: "/games/arena/assets/splash-ren.webp",
    moves: [
      { input: "J → J → J", name: "Iai Draw Chain", desc: "3 tebasan cepat berjangkauan katana bersih.", tag: "Chain" },
      { input: "K", name: "Crescent Cut", desc: "Tebasan sabit ke atas peluncur lawan ke udara.", tag: "Launcher" },
      { input: "↓ + K", name: "Low Bleed Sweep", desc: "Sabetan bawah cepat menjatuhkan lawan.", tag: "Low" },
      { input: "U (Netral)", name: "Ink Margin Wave", desc: "Gelombang tebasan tinta merah menyusuri lantai.", tag: "1 Bar" },
      { input: "→ + U", name: "Redraw Iai Dash", desc: "Serbuan iaijutsu super cepat menembus celah lawan.", tag: "1 Bar" },
      { input: "↑/↓ + U", name: "Rising Nib", desc: "Tebasan vertikal anti-air presisi tinggi.", tag: "1 Bar" },
      { input: "O", name: "Margin Sever", desc: "Ultimate iaijutsu mematikan berjangkauan luas (±205 damage).", tag: "3 Bar" },
      { input: "J + K", name: "Hilt Break", desc: "Hantaman gagang katana & lemparan cepat.", tag: "Throw" },
    ],
    combos: [
      { name: "Quick Clean", route: "Pukul ×3 → Tendang (Launcher)", dmg: "~195" },
      { name: "Iai Gap Closer", route: "Skill Maju (Redraw Dash) → Pukul ×2", dmg: "~225" },
      { name: "Counter Punish", route: "Whiff Punish → Pukul ×2 → Skill Atas (Rising Nib)", dmg: "~275" },
      { name: "Crimson Juggle", route: "Tendang → Lompat Pukul → Tendang Udara", dmg: "~240" },
      { name: "Final Page", route: "Pukul ×2 → Tendang → Skill → Ultimate", dmg: "~350" },
    ],
  },
};

export const ARENA_REWARDS = {
  AI_QUICK_WIN_SHARDS: 5,
  AI_LADDER_CLEAR_SHARDS: 15,
  AI_DAILY_CAP: 40,
  PVP_PLAY_SHARDS: 6,
  PVP_WIN_SHARDS: 18,
  PVP_DAILY_CAP: 60,
  AI_WIN_XP: 12,
  PVP_WIN_XP: 25,
  PVP_LOSS_XP: 10,
} as const;

export type ArenaRankTier = {
  id: string;
  label: string;
  minElo: number;
  colorClass: string;
  borderClass: string;
};

export const ARENA_RANK_TIERS: ArenaRankTier[] = [
  { id: "bronze", label: "Bronze", minElo: 0, colorClass: "text-amber-600", borderClass: "border-amber-700/40" },
  { id: "silver", label: "Silver", minElo: 1050, colorClass: "text-zinc-300", borderClass: "border-zinc-400/40" },
  { id: "gold", label: "Gold", minElo: 1200, colorClass: "text-amber-400", borderClass: "border-amber-400/45" },
  { id: "platinum", label: "Platinum", minElo: 1400, colorClass: "text-cyan-300", borderClass: "border-cyan-400/45" },
  { id: "diamond", label: "Diamond", minElo: 1650, colorClass: "text-sky-400", borderClass: "border-sky-400/50" },
  { id: "grandmaster", label: "Grandmaster", minElo: 1900, colorClass: "text-rose-400", borderClass: "border-rose-400/50" },
  { id: "legend", label: "Ryukomik Legend", minElo: 2200, colorClass: "text-amber-300", borderClass: "border-amber-300/60" },
];

export function resolveArenaRank(elo: number): ArenaRankTier {
  let matched = ARENA_RANK_TIERS[0];
  for (const tier of ARENA_RANK_TIERS) {
    if (elo >= tier.minElo) matched = tier;
  }
  return matched;
}

export type ArenaSettings = {
  volume: number;
  shake: number;
  vibrate: number;
  qualityMode: ArenaQuality;
  ctlSize: string;
  ctlOpacity: string;
  selectedChar: ArenaCharId;
  selectedDifficulty: ArenaDifficulty;
  timerSeconds: 60 | 99;
  format: ArenaFormat;
};

export const DEFAULT_ARENA_SETTINGS: ArenaSettings = {
  volume: 0.46,
  shake: 1,
  vibrate: 1,
  qualityMode: "auto",
  ctlSize: "1",
  ctlOpacity: "0.94",
  selectedChar: "yuki",
  selectedDifficulty: "normal",
  timerSeconds: 60,
  format: "quick",
};

const SETTINGS_KEY = "ryukomik_arena_settings_v2";

export function loadArenaSettings(): ArenaSettings {
  if (typeof window === "undefined") return { ...DEFAULT_ARENA_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_ARENA_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ArenaSettings>;
    return {
      volume: typeof parsed.volume === "number" ? parsed.volume : DEFAULT_ARENA_SETTINGS.volume,
      shake: typeof parsed.shake === "number" ? parsed.shake : DEFAULT_ARENA_SETTINGS.shake,
      vibrate: typeof parsed.vibrate === "number" ? parsed.vibrate : DEFAULT_ARENA_SETTINGS.vibrate,
      qualityMode:
        parsed.qualityMode === "auto" || parsed.qualityMode === "tinggi" || parsed.qualityMode === "ringan"
          ? parsed.qualityMode
          : DEFAULT_ARENA_SETTINGS.qualityMode,
      ctlSize: typeof parsed.ctlSize === "string" ? parsed.ctlSize : DEFAULT_ARENA_SETTINGS.ctlSize,
      ctlOpacity: typeof parsed.ctlOpacity === "string" ? parsed.ctlOpacity : DEFAULT_ARENA_SETTINGS.ctlOpacity,
      selectedChar:
        parsed.selectedChar === "yuki" ||
        parsed.selectedChar === "caramel" ||
        parsed.selectedChar === "han" ||
        parsed.selectedChar === "ren"
          ? parsed.selectedChar
          : DEFAULT_ARENA_SETTINGS.selectedChar,
      selectedDifficulty:
        parsed.selectedDifficulty === "mudah" ||
        parsed.selectedDifficulty === "normal" ||
        parsed.selectedDifficulty === "sulit"
          ? parsed.selectedDifficulty
          : DEFAULT_ARENA_SETTINGS.selectedDifficulty,
      timerSeconds: parsed.timerSeconds === 99 ? 99 : 60,
      format: parsed.format === "ladder" ? "ladder" : "quick",
    };
  } catch {
    return { ...DEFAULT_ARENA_SETTINGS };
  }
}

export function saveArenaSettings(next: ArenaSettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  } catch {
    /* ignore storage quota error */
  }
}

export const ARENA_TIPS: string[] = [
  "Tahan mundur atau tombol BLOCK untuk menahan serangan. Bawah-mundur menahan serangan rendah.",
  "Tekan Block tepat saat serangan masuk (≤ 8 frame) untuk PERFECT GUARD: 0 chip damage & +24 meter!",
  "Setelah memblokir serangan berat/skill, lawan recovery lama — segera balas pakai PUKULAN.",
  "Tekan PUKUL + TENDANG bersamaan (jendela 6 frame) untuk Throw jarak dekat.",
  "Terjebak di pojok? Tekan SKILL saat blockstun untuk Guard Cancel (1 bar), atau BLOCK saat kena combo untuk Burst (2 bar).",
  "Saat jatuh ke lantai, arahkan joystick kiri/kanan untuk Tech Roll agar tidak bisa di-spam.",
];
