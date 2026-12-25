/* Ryukomik Arena Core Engine v2.0 — Native Modular 60Hz WebGL + Deterministic PVP */
(function (global) {
  "use strict";

  var STAGE_HTML = '' +
    '<div class="app">' +
      '<div class="topbar">' +
        '<span class="spacer"></span>' +
        '<button class="icon-btn" id="topMoveBtn" type="button">Move List</button>' +
        '<button class="icon-btn" id="muteBtn" type="button" aria-label="Matikan suara">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path id="muteWaves" d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12"/></svg>' +
          '<span id="muteLabel">Suara</span>' +
        '</button>' +
        '<button class="icon-btn" id="fsBtn" type="button" aria-label="Layar penuh">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>' +
          '<span>Full</span>' +
        '</button>' +
        '<button class="icon-btn" id="pauseBtn" type="button" aria-label="Jeda">' +
          '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>' +
          '<span>Jeda</span>' +
        '</button>' +
      '</div>' +
      '<div class="stage-wrap" id="stageWrap">' +
        '<div class="stage-box" id="stageBox">' +
          '<canvas id="game" width="1280" height="720" aria-label="Arena pertarungan Ryukomik"></canvas>' +
          '<div class="crt" aria-hidden="true"></div>' +
          '<div class="hud" id="hud">' +
            '<div class="hud-side left">' +
              '<div class="hud-name"><span id="nameP">YUKI</span><span class="pips" id="pipsP"><span class="pip"></span><span class="pip"></span></span><span class="hud-role" id="roleP">Kamu</span></div>' +
              '<div class="health-shell" id="hpBarP"><div class="ghost" id="hpGhostP"></div><div class="fill" id="hpFillP"></div></div>' +
              '<div class="meter-row"><span class="meter-label">METER</span><div class="meter" id="meterP"><span class="meter-seg"><i></i></span><span class="meter-seg"><i></i></span><span class="meter-seg"><i></i></span></div></div>' +
            '</div>' +
            '<div class="timer-wrap">' +
              '<div class="timer" id="timer">60</div>' +
              '<div class="round-label" id="roundLabel">Round 1</div>' +
              '<div class="pvp-ping" id="pvpPing">0 ms</div>' +
            '</div>' +
            '<div class="hud-side right">' +
              '<div class="hud-name"><span id="nameA">HAN</span><span class="pips" id="pipsA"><span class="pip"></span><span class="pip"></span></span><span class="hud-role" id="roleA">AI</span></div>' +
              '<div class="health-shell" id="hpBarA"><div class="ghost" id="hpGhostA"></div><div class="fill" id="hpFillA"></div></div>' +
              '<div class="meter-row"><span class="meter-label">METER</span><div class="meter" id="meterA"><span class="meter-seg"><i></i></span><span class="meter-seg"><i></i></span><span class="meter-seg"><i></i></span></div></div>' +
            '</div>' +
          '</div>' +
          '<div class="combo left" id="comboP"><div class="combo-rank" id="comboRankP">RANK C</div><div class="combo-main"><span class="combo-num" id="comboNumP">2</span><span class="combo-hits">HITS</span></div><div class="combo-damage" id="comboDamageP">0 DAMAGE</div><div class="combo-tag" id="comboTagP"></div></div>' +
          '<div class="combo right" id="comboA"><div class="combo-rank" id="comboRankA">RANK C</div><div class="combo-main"><span class="combo-num" id="comboNumA">2</span><span class="combo-hits">HITS</span></div><div class="combo-damage" id="comboDamageA">0 DAMAGE</div><div class="combo-tag" id="comboTagA"></div></div>' +
          '<div class="hit-tag" id="hitTag"></div>' +
          '<div class="pvp-wait" id="pvpWait">Menyelaraskan koneksi lawan…</div>' +
          '<div class="ult-cutin" id="ultCutin"><img id="ultImg" alt="" aria-hidden="true"><div class="ult-char" id="ultChar">YUKI</div><div class="ult-name" id="ultName">BLIZZARD CHAPTER</div></div>' +
          '<div class="banner" id="banner"><div class="banner-inner"><div class="banner-main" id="bannerMain">ROUND 1</div><div class="banner-rule"></div><div class="banner-sub" id="bannerSub"></div></div></div>' +
          '<div class="prompt" id="prompt" role="note"></div>' +
          '<div class="training-bar" id="trainingBar" role="note">' +
            '<div><b>TRAINING</b> · <span id="trainingInfo">Input: — · Frame advantage: —</span></div>' +
            '<div class="seg" id="dummySeg">' +
              '<button type="button" data-dummy="diam" class="selected">Diam</button>' +
              '<button type="button" data-dummy="block">Block</button>' +
              '<button type="button" data-dummy="serang">Serang</button>' +
              '<button type="button" id="trainingResetBtn">Reset HP</button>' +
              '<button type="button" id="trainingExitBtn">Keluar</button>' +
            '</div>' +
          '</div>' +
          '<div class="deck" id="deck" aria-label="Kontrol sentuh">' +
            '<div class="joy-zone" id="joyZone" aria-label="Joystick gerakan">' +
              '<div class="joy-hint" id="joyHint">GERAK</div>' +
              '<div class="joy-base" id="joyBase"><div class="joy-thumb" id="joyThumb"></div><div class="joy-dir" id="joyDir"></div></div>' +
            '</div>' +
            '<div class="cluster" aria-label="Tombol serangan">' +
              '<button class="pad-btn" type="button" data-action="ult" aria-label="Ultimate"><span class="ring"></span><span class="key-hint">O</span><span class="glyph">★</span><span class="lbl">Ult</span><span class="cost">3 BAR</span></button>' +
              '<button class="pad-btn" type="button" data-action="block" aria-label="Block"><span class="key-hint">I</span><span class="glyph">▣</span><span class="lbl">Block</span></button>' +
              '<button class="pad-btn" type="button" data-action="skill" aria-label="Skill"><span class="key-hint">U</span><span class="glyph">✦</span><span class="lbl">Skill</span><span class="cost">1 BAR</span></button>' +
              '<button class="pad-btn" type="button" data-action="dash" aria-label="Dash"><span class="key-hint">⇧</span><span class="glyph">»</span><span class="lbl">Dash</span></button>' +
              '<button class="pad-btn" type="button" data-action="heavy" aria-label="Tendangan"><span class="key-hint">K</span><span class="glyph">K</span><span class="lbl">Tendang</span></button>' +
              '<button class="pad-btn" type="button" data-action="light" aria-label="Pukulan"><span class="key-hint">J</span><span class="glyph">J</span><span class="lbl">Pukul</span></button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';

  global.createRyukomikArenaEngine = function createRyukomikArenaEngine(rootEl, hooks) {
    hooks = hooks || {};
    var ASSET_BASE = hooks.assetBase || "/games/arena/assets/";
    rootEl.classList.add("rk-arena-root", "overlay-open");
    rootEl.innerHTML = STAGE_HTML;

    var winListeners = [];
    function addWinListener(type, fn, opts) {
      window.addEventListener(type, fn, opts);
      winListeners.push([type, fn, opts]);
    }

    var overlayOpen = true;
    var pvp = {
      active: false,
      localSide: 0,
      delay: 5,
      simFrame: 0,
      inputFrame: 0,
      highestRemoteFrame: -1,
      waitFrames: 0,
      seed: 20261224,
      matchId: null,
      localBuf: {},
      remoteBuf: {},
      onSendInput: null
    };

    function packCmd(c) {
      var m = (c.move < 0 ? 1 : c.move > 0 ? 2 : 0);
      if (c.up) m |= (1 << 2);
      if (c.down) m |= (1 << 3);
      if (c.block) m |= (1 << 4);
      if (c.blockPressed) m |= (1 << 5);
      if (c.jump) m |= (1 << 6);
      if (c.dash) m |= (1 << 7);
      if (c.light) m |= (1 << 8);
      if (c.heavy) m |= (1 << 9);
      if (c.skill) m |= (1 << 10);
      if (c.ult) m |= (1 << 11);
      if (c.throwMove) m |= (1 << 12);
      return m;
    }

    function unpackCmd(m) {
      var mvBits = m & 3;
      return {
        move: mvBits === 1 ? -1 : mvBits === 2 ? 1 : 0,
        up: !!(m & (1 << 2)),
        down: !!(m & (1 << 3)),
        block: !!(m & (1 << 4)),
        blockPressed: !!(m & (1 << 5)),
        jump: !!(m & (1 << 6)),
        dash: !!(m & (1 << 7)),
        light: !!(m & (1 << 8)),
        heavy: !!(m & (1 << 9)),
        skill: !!(m & (1 << 10)),
        ult: !!(m & (1 << 11)),
        throwMove: !!(m & (1 << 12))
      };
    }

    function toggleMute() {
      muted = !muted;
      if (masterGain) masterGain.gain.value = muted ? 0 : settings.volume;
      var lbl = $("muteLabel"); if (lbl) lbl.textContent = muted ? "Bisu" : "Suara";
      var wv = $("muteWaves"); if (wv) wv.style.opacity = muted ? ".25" : "1";
      if (!muted) { initAudio(); sfx("ui"); }
      if (hooks.onMuteChange) hooks.onMuteChange(muted);
    }


/* =====================================================================
   RYUKOMIK ARENA — arcade fighting VS AI, fondasi PVP.
   Simulasi fixed-timestep 60 Hz. Input manusia, sentuh, dan AI semuanya
   menjadi command per frame; renderer hanya membaca state simulasi.
   ===================================================================== */

var W = 1280, H = 720, FLOOR = 612;
var WALL_L = 70, WALL_R = 1210;
var STEP = 1000 / 60;
var METER_MAX = 300, SKILL_COST = 100, ULT_COST = 300, SUPER_CANCEL_COST = 200;
var GUARD_CANCEL_COST = 100, BURST_COST = 200;

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function sign(v) { return v < 0 ? -1 : 1; }
function lerp(a, b, t) { return a + (b - a) * t; }
function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
function easeInOut(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function $(id) { return rootEl.querySelector("#" + id); }

function mulberry32(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
var rng = mulberry32(20261224);
function rand(a, b) { return a + rng() * (b - a); }

/* ---------------- definisi jurus ---------------- */
function mv(o) {
  return Object.assign({
    startup: 8, active: 4, recovery: 16, dmg: 50, range: 128,
    y1: -238, y2: -118, hitstun: 20, blockstun: 12, push: 4.2,
    launch: 0, knockdown: false, pose: "punch1", cancelTo: [],
    cancelStart: 8, cancelEnd: 20, meterGain: 16, hitstop: 3,
    travel: 0, projectile: null, armor: false, invuln: null,
    groundOnly: false, airOk: true, skill: false, ult: false, throwMove: false,
    low: false, overhead: false
  }, o);
}

/* Balance patokan: HP 950/1000/1100, pukulan 34-48, tendangan 56-64,
   launcher 75-86, skill 90-115 (1 bar), ultimate maks ±215 (3 bar).
   Combo optimal realistis 260-340; scaling mulai hit ke-4. */
function buildMoves(cfg) {
  var dm = cfg.dmgMul, sa = cfg.startupAdj, ra = cfg.rangeAdj, n = cfg.moveNames;
  function d(v) { return Math.round(v * dm); }
  function st(v) { return Math.max(4, v + sa); }
  var SK = ["skillN", "skillF", "skillU"];
  return {
    light1: mv({ id:"light1", label:n.light1, input:"Pukul", startup:st(6), active:4, recovery:12, dmg:d(38), range:132+ra, hitstun:19, blockstun:12, push:3.4, pose:"punch1", cancelTo:["light2","heavy","fKick","dKick"].concat(SK), cancelStart:6, cancelEnd:17, meterGain:11 }),
    light2: mv({ id:"light2", label:n.light2, input:"Pukul → Pukul", startup:st(7), active:4, recovery:13, dmg:d(40), range:138+ra, hitstun:20, blockstun:12, push:3.8, pose:"punch2", cancelTo:["light3","heavy","fKick"].concat(SK), cancelStart:7, cancelEnd:18, meterGain:11 }),
    light3: mv({ id:"light3", label:n.light3, input:"Pukul x3", startup:st(10), active:5, recovery:20, dmg:d(58), range:148+ra, hitstun:27, blockstun:15, push:7, knockdown:true, pose:"punch2", cancelTo:SK, cancelStart:11, cancelEnd:27, meterGain:14, hitstop:4 }),
    fPunch: mv({ id:"fPunch", label:n.fPunch, input:"→ + Pukul", startup:st(9), active:5, recovery:16, dmg:d(48), range:140+ra, hitstun:22, blockstun:13, push:4.4, pose:"punch1", travel:8.6, cancelTo:["light1","light2","heavy"].concat(SK), cancelStart:10, cancelEnd:22, meterGain:13, hitstop:4 }),
    dPunch: mv({ id:"dPunch", label:n.dPunch, input:"↓ + Pukul", startup:st(6), active:4, recovery:12, dmg:d(34), range:130+ra, y1:-118, y2:-16, hitstun:18, blockstun:11, push:3, low:true, pose:"crouch", cancelTo:["dKick","heavy","light1"].concat(SK), cancelStart:6, cancelEnd:17, meterGain:10 }),
    airPunch: mv({ id:"airPunch", label:n.airPunch, input:"Udara + Pukul", startup:st(6), active:5, recovery:14, dmg:d(38), range:138+ra, y1:-262, y2:-84, hitstun:20, blockstun:11, push:3.6, overhead:true, pose:"jump", cancelTo:["airPunch","airKick","skillN"], cancelStart:7, cancelEnd:19, meterGain:11 }),
    heavy: mv({ id:"heavy", label:n.heavy, input:"Tendang", startup:st(14), active:5, recovery:22, dmg:d(80), range:142+ra, y1:-300, y2:-96, hitstun:34, blockstun:15, push:5.2, launch:-16.6, pose:"launcher", cancelTo:["light1","airPunch"].concat(SK), cancelStart:15, cancelEnd:34, meterGain:16, hitstop:6 }),
    fKick: mv({ id:"fKick", label:n.fKick, input:"→ + Tendang", startup:st(11), active:5, recovery:20, dmg:d(56), range:142+ra, hitstun:23, blockstun:13, push:5, pose:"kick", travel:8, cancelTo:["light1","light2","heavy"].concat(SK), cancelStart:12, cancelEnd:26, meterGain:13, hitstop:4 }),
    dKick: mv({ id:"dKick", label:n.dKick, input:"↓ + Tendang", startup:st(11), active:5, recovery:24, dmg:d(60), range:156+ra, y1:-96, y2:-8, hitstun:28, blockstun:15, push:7, knockdown:true, low:true, pose:"crouch", cancelTo:SK, cancelStart:13, cancelEnd:30, meterGain:14, hitstop:4 }),
    airKick: mv({ id:"airKick", label:n.airKick, input:"Udara + Tendang", startup:st(9), active:6, recovery:20, dmg:d(62), range:146+ra, y1:-252, y2:-60, hitstun:26, blockstun:14, push:6, knockdown:true, overhead:true, pose:"kick", cancelTo:["skillN"], cancelStart:11, cancelEnd:26, meterGain:13, hitstop:5 }),
    skillN: mv({ id:"skillN", label:n.skillN, input:"Skill", startup:st(cfg.skillNStartup), active:3, recovery:26, dmg:cfg.skillNDmg, range:0, hitstun:22, blockstun:13, push:5, pose:"skill", projectile:cfg.projN, skill:true, cancelTo:["ult"], cancelStart:16, cancelEnd:36, meterGain:5 }),
    skillF: mv({ id:"skillF", label:n.skillF, input:"→ + Skill", startup:st(cfg.skillFStartup), active:7, recovery:24, dmg:cfg.skillFDmg, range:150+ra, hitstun:30, blockstun:15, push:8, knockdown:true, pose:"dash", travel:cfg.skillFTravel, armor:!!cfg.skillFArmor, skill:true, cancelTo:["ult"], cancelStart:15, cancelEnd:34, meterGain:6, hitstop:5, invuln:cfg.skillFInvuln || null }),
    skillU: mv({ id:"skillU", label:n.skillU, input:"↑/↓ + Skill", startup:st(9), active:8, recovery:26, dmg:cfg.skillUDmg, range:132+ra, y1:-352, y2:-92, hitstun:35, blockstun:16, push:5.4, launch:-15.8, overhead:true, pose:"launcher", skill:true, cancelTo:["ult"], cancelStart:14, cancelEnd:34, meterGain:6, hitstop:5, invuln:[3,15] }),
    ult: mv({ id:"ult", label:n.ult, input:"Ultimate", startup:st(23), active:8, recovery:38, dmg:cfg.ultDmg, range:cfg.ultRange, y1:-340, y2:-16, hitstun:34, blockstun:18, push:6.4, knockdown:cfg.ultRange > 0, overhead:cfg.ultRange > 0, pose:"skill", projectile:cfg.projUlt, ult:true, meterGain:0, hitstop:8, groundOnly:true }),
    throwMove: mv({ id:"throwMove", label:n.throwMove, input:"Pukul + Tendang", startup:st(10), active:3, recovery:30, dmg:cfg.throwDmg, range:94, y1:-250, y2:-66, hitstun:0, blockstun:0, push:8, knockdown:true, pose:"punch2", throwMove:true, meterGain:12, hitstop:5, groundOnly:true }),
    getupKick: mv({ id:"getupKick", label:n.getupKick, input:"Tendang saat bangun", startup:st(10), active:5, recovery:22, dmg:d(55), range:142+ra, y1:-190, y2:-30, hitstun:26, blockstun:13, push:6.4, knockdown:true, pose:"kick", meterGain:10, hitstop:4, groundOnly:true })
  };
}

var CHARS = {
  yuki: {
    id:"yuki", name:"YUKI", role:"Frost Palm",
    style:"Rushdown tercepat: palm strike beruntun, tendangan es, dan juggle lincah. HP paling kecil, jadi menang dengan tekanan dan kecepatan.",
    desc:"Gadis anime rambut navy lurus berponi rata, mata teal, hoodie hitam longgar. Dingin, presisi, dan tidak memberi lawan ruang bernapas.",
    hp:950, speed:5.7, backSpeed:4.7, jump:-16.8, dashSpeed:13.6, height:368, width:0.92, selectScale:.98,
    dmgMul:.96, startupAdj:-1, rangeAdj:0,
    skillNStartup:13, skillNDmg:30, projN:"shard", skillFStartup:11, skillFDmg:96, skillFTravel:12.2,
    skillUDmg:92, ultDmg:42, ultRange:0, projUlt:"blizzard", throwDmg:105,
    stats:{ power:6, speed:10, range:6, technique:9 },
    colors:{ hair:"#1d2b5c", skin:"#e8c7ae", eye:"#2f7f86", accent:"#4f8f96", top:"#32343e", inner:"#454a58", weapon:"#b9d9dc" },
    moveNames:{ light1:"Frost Palm", light2:"Cross Palm", light3:"Glacier Finisher", fPunch:"Sliding Palm", dPunch:"Low Frost Jab", airPunch:"Falling Palm", heavy:"Rising Frost Kick", fKick:"Glacier Knee", dKick:"Glacier Sweep", airKick:"Icicle Drop Kick", skillN:"Ice Shard x3", skillF:"Glacier Dash", skillU:"Rising Frost", ult:"Blizzard Chapter", throwMove:"Frost Clinch", getupKick:"Wakeup Frost Kick" }
  },
  caramel: {
    id:"caramel", name:"CARAMEL", role:"Ink Translator",
    style:"Mid-range elegan: kuas tinta, halaman berputar, teleport strike. Seimbang di semua jarak, mengontrol ruang lalu menghukum.",
    desc:"Perempuan anime dewasa berambut karamel panjang bergelombang, coat hitam-krem berlapis, talisman halaman di pinggang, kuas tinta besar di tangan.",
    hp:1000, speed:5.0, backSpeed:4.2, jump:-16.2, dashSpeed:12.2, height:378, width:0.98, selectScale:.92,
    dmgMul:1, startupAdj:0, rangeAdj:8,
    skillNStartup:14, skillNDmg:100, projN:"page", skillFStartup:16, skillFDmg:98, skillFTravel:0, skillFInvuln:[4,15],
    skillUDmg:94, ultDmg:35, ultRange:0, projUlt:"storm", throwDmg:110,
    stats:{ power:7, speed:7, range:9, technique:8 },
    colors:{ hair:"#9a5a2e", skin:"#e9c39f", eye:"#6e3d1d", accent:"#b7793f", top:"#28232c", inner:"#d8c7a8", weapon:"#e8dfca" },
    moveNames:{ light1:"Page Jab", light2:"Ink Slash", light3:"Manuscript Finisher", fPunch:"Advancing Brush", dPunch:"Low Ink Jab", airPunch:"Falling Page", heavy:"Rising Manuscript Kick", fKick:"Talisman Knee", dKick:"Talisman Sweep", airKick:"Page Drop Kick", skillN:"Page Cutter", skillF:"Translation Step", skillU:"Rising Manuscript", ult:"Chapter Storm", throwMove:"Binding Script", getupKick:"Wakeup Page Kick" }
  },
  han: {
    id:"han", name:"HAN", role:"Final Typesetter",
    style:"Powerhouse: HP dan damage terbesar, palu hitam, armored rush. Startup dan recovery paling lama, jadi whiff-nya mudah dihukum.",
    desc:"Pria anime tinggi atletis, rambut ungu gelap diikat, coat hitam-putih typesetter berlapis, palu hitam besar berglyph putih.",
    hp:1100, speed:4.35, backSpeed:3.65, jump:-15.4, dashSpeed:10.8, height:404, width:1.13, selectScale:.97,
    dmgMul:1.08, startupAdj:2, rangeAdj:10,
    skillNStartup:16, skillNDmg:108, projN:"wave", skillFStartup:14, skillFDmg:110, skillFTravel:8.8, skillFArmor:true,
    skillUDmg:106, ultDmg:215, ultRange:208, projUlt:null, throwDmg:120,
    stats:{ power:10, speed:5, range:8, technique:6 },
    colors:{ hair:"#342257", skin:"#dfb294", eye:"#4b2f78", accent:"#7c5cc4", top:"#22222c", inner:"#e6e0d2", weapon:"#17171d" },
    moveNames:{ light1:"Glyph Jab", light2:"Shoulder Check", light3:"Deadlock Finisher", fPunch:"Typeset Palm", dPunch:"Low Glyph Jab", airPunch:"Falling Glyph Fist", heavy:"Final Launcher", fKick:"Typeset Knee", dKick:"Hammer Sweep", airKick:"Deadlock Drop Kick", skillN:"Glyph Shockwave", skillF:"Typeset Rush", skillU:"Rising Hammer", ult:"Final Typeset", throwMove:"Deadlock Slam", getupKick:"Wakeup Hammer Kick" }
  },
  ren: {
    id:"ren", name:"REN", role:"Raw Cleaner",
    style:"Iai Counter presisi: tebasan katana mata pena cepat, iai dash penembus celah, dan hukuman counter kritikal.",
    desc:"Pria anime rambut abu-perak, coat panjang hitam gelap, syal pinggang merah tua, katana mata pena hitam matte.",
    hp:980, speed:5.4, backSpeed:4.5, jump:-16.5, dashSpeed:13.0, height:390, width:0.96, selectScale:.94,
    dmgMul:1.02, startupAdj:-1, rangeAdj:12,
    skillNStartup:12, skillNDmg:98, projN:"wave", skillFStartup:10, skillFDmg:104, skillFTravel:13.4,
    skillUDmg:98, ultDmg:205, ultRange:235, projUlt:null, throwDmg:112,
    stats:{ power:8, speed:8, range:8, technique:10 },
    colors:{ hair:"#d4d4d8", skin:"#e9cbb3", eye:"#991b1b", accent:"#dc2626", top:"#1e1e24", inner:"#27272a", weapon:"#ef4444" },
    moveNames:{ light1:"Iai Draw", light2:"Cross Sever", light3:"Crimson Edge", fPunch:"Lunge Cut", dPunch:"Low Nib Poke", airPunch:"Falling Slash", heavy:"Crescent Cut", fKick:"Snap Heel", dKick:"Low Bleed Sweep", airKick:"Drop Fang", skillN:"Ink Margin Wave", skillF:"Redraw Iai Dash", skillU:"Rising Nib", ult:"Margin Sever", throwMove:"Hilt Break", getupKick:"Wakeup Sever" }
  }
};
var CHAR_ORDER = ["yuki", "caramel", "han", "ren"];
CHAR_ORDER.forEach(function (id) { CHARS[id].moves = buildMoves(CHARS[id]); });
var DIFFS = {
  mudah:  { label:"Mudah", reaction:34, aggression:.26, blockChance:.3, comboChance:.38, comboCap:3, punishChance:.16, antiAirChance:.18, techChance:.14, mistake:.38, skillCd:520, dmgMul:.8, cooldown:[84,118], stringBudget:2, guardChance:.012, burstChance:.008, throwCd:520 },
  normal: { label:"Normal", reaction:19, aggression:.44, blockChance:.52, comboChance:.62, comboCap:4, punishChance:.42, antiAirChance:.46, techChance:.36, mistake:.18, skillCd:360, dmgMul:.9, cooldown:[48,72], stringBudget:3, guardChance:.028, burstChance:.02, throwCd:440 },
  sulit:  { label:"Sulit", reaction:11, aggression:.66, blockChance:.68, comboChance:.88, comboCap:7, punishChance:.74, antiAirChance:.72, techChance:.58, mistake:.06, skillCd:260, dmgMul:1, cooldown:[26,44], stringBudget:5, guardChance:.055, burstChance:.04, throwCd:320 }
};

/* ---------------- audio prosedural ---------------- */
var canvas = $("game"), ctx = canvas.getContext("2d");
var stageWrap = $("stageWrap"), stageBox = $("stageBox");
var audioCtx = null, masterGain = null, muted = false;
function initAudio() {
  if (audioCtx) { if (audioCtx.state === "suspended") audioCtx.resume(); return; }
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = muted ? 0 : settings.volume;
    masterGain.connect(audioCtx.destination);
  } catch (e) { audioCtx = null; }
}
function tone(freq, dur, type, vol, slideTo, delay) {
  if (!audioCtx || muted) return;
  var t0 = audioCtx.currentTime + (delay || 0);
  var o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type || "sine";
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol || .16, t0);
  g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
  o.connect(g); g.connect(masterGain);
  o.start(t0); o.stop(t0 + dur + .03);
}
function noiseHit(dur, vol, filterFreq, delay, type) {
  if (!audioCtx || muted) return;
  var t0 = audioCtx.currentTime + (delay || 0);
  var len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
  var buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  var data = buf.getChannelData(0);
  for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  var src = audioCtx.createBufferSource(); src.buffer = buf;
  var f = audioCtx.createBiquadFilter();
  f.type = type || "lowpass"; f.frequency.value = filterFreq || 1000;
  var g = audioCtx.createGain(); g.gain.value = vol || .22;
  src.connect(f); f.connect(g); g.connect(masterGain);
  src.start(t0);
}
function sfx(name) {
  if (!audioCtx || muted) return;
  switch (name) {
    case "ui": tone(220, .055, "square", .055, 180); break;
    case "select": tone(196, .09, "square", .09); tone(392, .13, "square", .08, null, .065); break;
    case "swing": noiseHit(.09, .075, 2400, 0, "bandpass"); break;
    case "swingHeavy": noiseHit(.17, .11, 1250, 0, "bandpass"); tone(92, .13, "sine", .07, 58); break;
    case "hit": noiseHit(.085, .27, 780); tone(118, .11, "sine", .24, 52); break;
    case "hitHeavy": noiseHit(.19, .38, 520); tone(82, .24, "sine", .34, 36); break;
    case "counter": noiseHit(.13, .34, 950); tone(156, .16, "square", .13, 64); tone(622, .1, "square", .07, 466, .015); break;
    case "block": tone(246, .075, "square", .11, 174); noiseHit(.045, .09, 3100, 0, "highpass"); break;
    case "perfectBlock": tone(587, .09, "triangle", .16, 880); tone(1174, .11, "sine", .1, 1568, .02); noiseHit(.04, .08, 4200, 0, "highpass"); break;
    case "armor": tone(164, .12, "square", .14, 110); noiseHit(.08, .16, 900); break;
    case "jump": noiseHit(.1, .045, 1500, 0, "bandpass"); break;
    case "dash": noiseHit(.15, .085, 1900, 0, "bandpass"); break;
    case "skill": tone(330, .18, "sawtooth", .055, 660); noiseHit(.14, .07, 2600, 0, "bandpass"); break;
    case "teleport": tone(880, .16, "sine", .08, 220); noiseHit(.12, .05, 3400, 0, "highpass"); break;
    case "launcher": noiseHit(.16, .25, 720); tone(98, .22, "sine", .28, 220); break;
    case "wall": noiseHit(.24, .4, 430); tone(64, .3, "sine", .36, 32); break;
    case "throw": noiseHit(.12, .18, 700); tone(110, .16, "sine", .18, 58); break;
    case "tech": tone(392, .08, "square", .1, 523); noiseHit(.06, .1, 2400, 0, "bandpass"); break;
    case "ult": tone(98, .42, "sawtooth", .13, 196); tone(196, .38, "sawtooth", .1, 392, .08); noiseHit(.42, .13, 900, .04); break;
    case "ko": tone(196, .55, "square", .16, 49); noiseHit(.52, .36, 420); tone(392, .3, "square", .09, null, .28); break;
    case "fight": tone(262, .11, "square", .13); tone(523, .22, "square", .15, null, .09); break;
    case "round": tone(196, .16, "square", .11); tone(196, .16, "square", .11, null, .2); break;
    case "deny": tone(147, .1, "square", .08, 110); break;
  }
}

/* ---------------- input -> command ---------------- */
var held = {};
var pressedQueue = {};
var KEYMAP = {
  KeyA:"left", ArrowLeft:"left",
  KeyD:"right", ArrowRight:"right",
  KeyW:"jump", ArrowUp:"jump",
  ShiftLeft:"dash", ShiftRight:"dash", KeyL:"dash",
  KeyJ:"light", KeyK:"heavy",
  KeyS:"down", ArrowDown:"down", KeyI:"block",
  KeyU:"skill", KeyO:"ult"
};
addWinListener("keydown", function (e) {
  if (e.code === "KeyP" || e.code === "Escape") { if (!overlayOpen && hooks.onPauseToggle) hooks.onPauseToggle(); return; }
  if (e.code === "KeyM") { toggleMute(); return; }
  if (overlayOpen) return;
  var action = KEYMAP[e.code];
  if (!action) return;
  e.preventDefault();
  initAudio();
  if (!e.repeat) pressedQueue[action] = true;
  held[action] = true;
  markPad(action, true);
});
addWinListener("keyup", function (e) {
  var action = KEYMAP[e.code];
  if (!action) return;
  e.preventDefault();
  held[action] = false;
  markPad(action, false);
});
addWinListener("blur", function () {
  held = {}; pressedQueue = {};
  rootEl.querySelectorAll(".pad-btn.pressed").forEach(function (b) { b.classList.remove("pressed"); });
});

var padButtons = {};
rootEl.querySelectorAll(".pad-btn").forEach(function (btn) {
  var action = btn.getAttribute("data-action");
  padButtons[action] = btn;
  function down(e) {
    e.preventDefault(); initAudio();
    if (settings.vibrate && navigator.vibrate) { try { navigator.vibrate(7); } catch (err) {} }
    try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    if (!held[action]) pressedQueue[action] = true;
    held[action] = true;
    btn.classList.add("pressed");
  }
  function up(e) {
    e.preventDefault();
    held[action] = false;
    btn.classList.remove("pressed");
  }
  btn.addEventListener("pointerdown", down);
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointercancel", up);
  btn.addEventListener("lostpointercapture", function () {
    held[action] = false; btn.classList.remove("pressed");
  });
  btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
});
/* ---- floating virtual joystick: 8 arah, deadzone, double-flick dash ---- */
var joy = { id:null, cx:0, cy:0, dirX:0, dirY:0, lastFlickDir:0, lastFlickT:0, flickArmed:false };
(function initJoystick() {
  var zone = $("joyZone"), base = $("joyBase"), thumb = $("joyThumb"),
      hint = $("joyHint"), dirLabel = $("joyDir");
  function setHeld(dx, dy) {
    var wasUp = held.jump;
    held.left = dx < 0; held.right = dx > 0;
    held.down = dy > 0; held.jump = dy < 0;
    if (dy < 0 && !wasUp) pressedQueue.jump = true;
    joy.dirX = dx; joy.dirY = dy;
    var me = fighters[pvp.active ? pvp.localSide : 0], foe = fighters[pvp.active ? (1 - pvp.localSide) : 1];
    var away = dx !== 0 && dx !== sign(foe.x - me.x);
    base.classList.toggle("guard", away);
    dirLabel.textContent = dy > 0 ? (away ? "Block↓" : "Crouch") : dy < 0 ? "Lompat" : away ? "Block" : dx !== 0 ? "Jalan" : "";
  }
  function clearHeld() {
    held.left = held.right = held.down = held.jump = false;
    joy.dirX = 0; joy.dirY = 0; dirLabel.textContent = "";
  }
  function update(e) {
    var rect = zone.getBoundingClientRect();
    var dx = e.clientX - joy.cx, dy = e.clientY - joy.cy;
    var radius = 58 * (parseFloat(getComputedStyle(rootEl).getPropertyValue("--ctl-scale")) || 1);
    var dist = Math.hypot(dx, dy);
    var cl = Math.min(dist, radius);
    var ang = Math.atan2(dy, dx);
    thumb.style.transform = "translate(" + Math.cos(ang) * cl + "px," + Math.sin(ang) * cl + "px)";
    if (dist < 11) { setHeld(0, 0); joy.flickArmed = true; return; }
    var sector = Math.round(ang / (Math.PI / 4));
    var dirs = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
    var d = dirs[((sector % 8) + 8) % 8];
    var prevX = joy.dirX;
    setHeld(d[0], d[1]);
    // double-flick: dorong jauh ke arah sama dua kali cepat = dash/backdash
    if (d[0] !== 0 && dist > radius * .78 && prevX !== d[0]) {
      var now = performance.now();
      if (joy.flickArmed && joy.lastFlickDir === d[0] && now - joy.lastFlickT < 320) {
        pressedQueue.dash = true;
        dirLabel.textContent = "Dash!";
        joy.lastFlickDir = 0;
      } else {
        joy.lastFlickDir = d[0]; joy.lastFlickT = now;
      }
      joy.flickArmed = false;
    }
    if (d[0] === 0) joy.flickArmed = true;
  }
  zone.addEventListener("pointerdown", function (e) {
    if (joy.id !== null) return;
    e.preventDefault(); initAudio();
    joy.id = e.pointerId;
    try { zone.setPointerCapture(e.pointerId); } catch (err) {}
    var rect = zone.getBoundingClientRect();
    var sc = parseFloat(getComputedStyle(rootEl).getPropertyValue("--ctl-scale")) || 1;
    var padM = Math.min(54 * sc, rect.width * .38, rect.height * .38);
    joy.cx = clamp(e.clientX, rect.left + padM, rect.right - padM);
    joy.cy = clamp(e.clientY, rect.top + padM, rect.bottom - padM);
    base.style.left = (joy.cx - rect.left) + "px";
    base.style.top = (joy.cy - rect.top) + "px";
    base.classList.add("on");
    hint.style.opacity = "0";
    joy.flickArmed = true;
    update(e);
  });
  zone.addEventListener("pointermove", function (e) {
    if (e.pointerId !== joy.id) return;
    e.preventDefault();
    update(e);
  });
  function end(e) {
    if (e.pointerId !== joy.id) return;
    joy.id = null;
    base.classList.remove("on");
    hint.style.opacity = "1";
    thumb.style.transform = "";
    clearHeld();
    joy.flickArmed = true;
  }
  zone.addEventListener("pointerup", end);
  zone.addEventListener("pointercancel", end);
  zone.addEventListener("contextmenu", function (e) { e.preventDefault(); });
})();

function markPad(action, on) {
  var b = padButtons[action];
  if (b) b.classList.toggle("pressed", !!on);
}
function emptyCommand() {
  return {
    move:0, up:false, down:false, block:false, blockPressed:false,
    jump:false, dash:false, light:false, heavy:false,
    skill:false, ult:false, throwMove:false
  };
}
var lastLightFrame = -99, lastHeavyFrame = -99;
function playerCommand() {
  var c = emptyCommand();
  c.move = (held.right ? 1 : 0) - (held.left ? 1 : 0);
  c.up = !!held.jump;
  c.down = !!held.down;
  c.block = !!held.block;
  c.blockPressed = !!pressedQueue.block;
  c.jump = !!pressedQueue.jump;
  c.dash = !!pressedQueue.dash;
  c.light = !!pressedQueue.light;
  c.heavy = !!pressedQueue.heavy;
  c.skill = !!pressedQueue.skill;
  c.ult = !!pressedQueue.ult;
  if (c.light) lastLightFrame = game.frame;
  if (c.heavy) lastHeavyFrame = game.frame;
  var nearSimultaneous = (c.light && (held.heavy || game.frame - lastHeavyFrame <= 6)) ||
    (c.heavy && (held.light || game.frame - lastLightFrame <= 6));
  if (nearSimultaneous) {
    c.throwMove = true; c.light = false; c.heavy = false;
    lastLightFrame = -99; lastHeavyFrame = -99;
  }
  return c;
}

/* ---------------- state pertandingan ---------------- */
var game = {
  mode:"menu", paused:false, difficulty:"normal",
  playerChar:"yuki", aiChar:"han",
  round:1, timerFrames:3600, phaseT:0, seed:1,
  roundWinner:null, endReason:"", bannerT:0, hitTagT:0, promptT:0, seenPrompts:{},
  frame:0, hitstop:0, shake:0, firstMatch:true, training:false, timerSetting:3600
};
var particles = [], dmgNumbers = [], projectiles = [], ghosts = [];
var settings = { volume:.46, shake:1, vibrate:1 };
var dummyMode = "diam", flowMode = "arcade", settingsReturn = "mainMenuOverlay";
function dummyCommand(me, foe) {
  var cmd = emptyCommand();
  if (dummyMode === "block") { cmd.block = true; cmd.move = -sign(foe.x - me.x); }
  else if (dummyMode === "serang") {
    var dist = Math.abs(foe.x - me.x);
    if (dist > 150) cmd.move = sign(foe.x - me.x);
    else if (game.frame % 95 === 0) cmd.light = true;
    else if (game.frame % 95 === 48) cmd.heavy = true;
  }
  return cmd;
}
var ghostHp = [1, 1];

function freshCombo() {
  return { hits:0, damage:0, active:false, wallUsed:false, juggle:0, endT:0, tag:"", lastHitFrame:-999 };
}
function makeFighter(charId, x, facing, isAI, index) {
  var c = CHARS[charId];
  return {
    index:index || 0, charId:charId, cfg:c, isAI:!!isAI,
    x:x, y:FLOOR, px:x, py:FLOOR, vx:0, vy:0, facing:facing,
    hp:c.hp, maxHp:c.hp, meter:100,
    state:"idle", stateT:0, attack:null, grounded:true,
    blockHeld:false, backHeld:false, downHeld:false, moveHeld:0, dashDir:facing, dashCd:0, airDashUsed:false, airSkillUsed:false,
    blockBufferT:0, guardCd:0, burstCd:0, techRollDir:0,
    flash:0, walkPhase:0, animT:Math.floor(rand(0, 80)),
    stunLeft:0, knockdownT:0, wakeupChoice:null, wakeupDir:0,
    invulnT:0, armorUsed:false, buffer:null, bufferT:0,
    combo:freshCombo(), maxCombo:0, maxComboDamage:0, damageDealt:0,
    counterHits:0, punishes:0, wins:0, throwData:null, thrownBy:null,
    lastActionFrame:-999, hurtFlash:0,
    renderPose:null, prevPose:null, poseBlend:1, leanCur:0
  };
}
var fighters = [makeFighter("yuki", 320, 1, false, 0), makeFighter("han", 960, -1, true, 1)];

function isAttacking(f) { return f.state === "attack" && !!f.attack; }
function isActionable(f) {
  return f.state === "idle" || f.state === "walk" || f.state === "block" ||
    f.state === "crouch" || (!f.grounded && f.state === "jump");
}
function isGroundedActionable(f) {
  return f.grounded && (f.state === "idle" || f.state === "walk" ||
    f.state === "block" || f.state === "crouch");
}
function attackPhase(f) {
  if (!isAttacking(f)) return "none";
  var m = f.attack.move, t = f.attack.t;
  if (t < m.startup) return "startup";
  if (t < m.startup + m.active) return "active";
  return "recovery";
}
function hurtBox(f) {
  var h = f.cfg.height;
  if (f.state === "knockdown" || f.state === "ko") {
    return { x1:f.x - 100, x2:f.x + 80, y1:f.y - 58, y2:f.y };
  }
  if (f.state === "crouch") h *= .64;
  else if (f.state === "techRoll") h *= .45;
  else if (f.state === "land") h *= .72;
  else if (f.state === "block" || f.state === "blockstun" || f.state === "guardCancel") h *= .96;
  var half = f.charId === "han" ? 43 : f.charId === "caramel" ? 35 : 33;
  return { x1:f.x - half, x2:f.x + half, y1:f.y - h, y2:f.y };
}
function hitBox(f) {
  var m = f.attack.move;
  var start = 24;
  var range = m.range + (f.isAI ? 0 : 8); // pukulan pemain sedikit lebih pemaaf
  var x1 = f.facing > 0 ? f.x + start : f.x - start - range;
  var x2 = f.facing > 0 ? f.x + start + range : f.x - start;
  return { x1:x1, x2:x2, y1:f.y + m.y1, y2:f.y + m.y2 };
}
function boxesOverlap(a, b) {
  return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
}
function comboRank(combo) {
  if (combo.hits >= 8 || combo.damage >= 460) return "SS";
  if (combo.hits >= 6 || combo.damage >= 380) return "S";
  if (combo.hits >= 5 || combo.damage >= 300) return "A";
  if (combo.hits >= 4 || combo.damage >= 220) return "B";
  if (combo.hits >= 3 || combo.damage >= 140) return "C";
  return "D";
}

/* ---------------- partikel ---------------- */
var particleCap = 300;
function spawnParticle(p) { if (particles.length < particleCap) particles.push(p); }
function burst(x, y, n, color, speed, kind) {
  for (var i = 0; i < n; i++) {
    var a = rand(0, Math.PI * 2), s = rand(speed * .28, speed);
    spawnParticle({
      type:kind || "spark", x:x, y:y,
      vx:Math.cos(a) * s, vy:Math.sin(a) * s - .8,
      life:rand(13, 30), maxLife:30, color:color,
      size:rand(2, 5), rot:rand(0, 6.28), vr:rand(-.32, .32)
    });
  }
}
function slashBurst(x, y, dir, color, big) {
  for (var i = 0; i < (big ? 18 : 11); i++) {
    spawnParticle({
      type:"spark", x:x, y:y + rand(-28, 28),
      vx:dir * rand(2.5, big ? 8.5 : 6), vy:rand(-3.4, 3.4),
      life:rand(10, 22), maxLife:22, color:i % 3 ? color : "#f2eee5",
      size:rand(2, big ? 5 : 3.6), rot:0, vr:0
    });
  }
}
function ring(x, y, color, size) {
  spawnParticle({ type:"ring", x:x, y:y, vx:0, vy:0, life:20, maxLife:20, color:color, size:size || 16 });
}
function dust(x, y, n, spread) {
  for (var i = 0; i < n; i++) {
    spawnParticle({
      type:"dust", x:x + rand(-(spread || 24), spread || 24), y:y - rand(0, 7),
      vx:rand(-2, 2), vy:rand(-1.5, -.15),
      life:rand(18, 38), maxLife:38, color:"rgba(190,184,205,.5)", size:rand(5, 12)
    });
  }
}
function addDmgNumber(x, y, text, color, big) {
  if (dmgNumbers.length > 24) dmgNumbers.shift();
  dmgNumbers.push({ x:x + rand(-7, 7), y:y, vy:-1.55, life:42, text:text, color:color, big:!!big });
}
function addGhost(f, color) {
  if (ghosts.length > 26) ghosts.shift();
  if (ghosts.length > 26) ghosts.shift();
  ghosts.push({
    charId:f.charId, x:f.x, y:f.y, facing:f.facing,
    clip:clipFor(f).name, ff:clipFor(f).ff, life:13, maxLife:13, color:color || f.cfg.colors.accent
  });
}
function updateParticles() {
  var i, p;
  for (i = particles.length - 1; i >= 0; i--) {
    p = particles[i]; p.life--;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx; p.y += p.vy;
    if (p.type === "spark" || p.type === "shard" || p.type === "page" || p.type === "ink") p.vy += .2;
    if (p.type === "ring") p.size += 4.6;
    if (p.rot !== undefined) p.rot += p.vr || 0;
  }
  for (i = ghosts.length - 1; i >= 0; i--) {
    ghosts[i].life--;
    if (ghosts[i].life <= 0) ghosts.splice(i, 1);
  }
  for (i = dmgNumbers.length - 1; i >= 0; i--) {
    p = dmgNumbers[i]; p.life--; p.y += p.vy; p.vy *= .94;
    if (p.life <= 0) dmgNumbers.splice(i, 1);
  }
  if (game.shake > 0) game.shake = Math.max(0, game.shake - .55);
}

/* ---------------- serangan, cancel, meter ---------------- */
function skillVariant(f, foe, input) {
  if (input.up || input.down) return "skillU";
  if (input.move !== 0 && input.move === sign(foe.x - f.x)) return "skillF";
  return "skillN";
}
function captureBuffer(f, foe, cmd) {
  var action = null;
  var forward = cmd.move !== 0 && cmd.move === sign(foe.x - f.x);
  if (cmd.throwMove) action = "throwMove";
  else if (cmd.ult) action = "ult";
  else if (cmd.skill) action = skillVariant(f, foe, cmd);
  else if (cmd.heavy) {
    if (!f.grounded) action = "airKick";
    else if (isAttacking(f)) action = (f.attack.move.id === "dPunch" && cmd.down) ? "dKick" : "heavy";
    else if (cmd.down) action = "dKick";
    else if (forward) action = "fKick";
    else action = "heavy";
  } else if (cmd.light) {
    if (!f.grounded) action = "airPunch";
    else if (isAttacking(f)) {
      var cur = f.attack.move.id;
      action = cur === "light1" ? "light2"
        : cur === "light2" ? "light3"
        : (cur === "fPunch" || cur === "fKick" || cur === "heavy" || cur === "dPunch") ? "light1"
        : "light1";
    }
    else if (cmd.down) action = "dPunch";
    else if (forward) action = "fPunch";
    else action = "light1";
  }
  if (action) {
    f.buffer = { action:action, move:cmd.move, up:cmd.up, down:cmd.down, frame:game.frame };
    f.bufferT = 22;
  } else if (f.bufferT > 0) {
    f.bufferT--;
    if (f.bufferT <= 0) f.buffer = null;
  }
}
var CHAIN_PAIRS = {
  "light1>light2":1, "light1>heavy":1, "light2>light3":1, "light2>heavy":1,
  "fPunch>light1":1, "fKick>light1":1, "dPunch>dKick":1, "heavy>light1":1,
  "airPunch>airPunch":1
};
function canCancelInto(f, action) {
  if (!isAttacking(f)) return false;
  var a = f.attack, m = a.move;
  if (a.t < m.cancelStart || a.t > m.cancelEnd) return false;
  if (m.cancelTo.indexOf(action) < 0) return false;
  if (a.hasHit) {
    if (CHAIN_PAIRS[m.id + ">" + action]) return a.t >= m.startup;
    return true;
  }
  if (a.hasBlocked) {
    // string yang diblock tidak rapat: cancel telat 7 frame, defender bisa menyela/punish.
    // Super cancel skill -> ult tetap boleh dari block.
    if (m.skill && action === "ult") return true;
    return a.t >= m.cancelStart + 7 && !!CHAIN_PAIRS[m.id + ">" + action];
  }
  return false;
}
function denyMeter(f, text) {
  if (!f.isAI) {
    addDmgNumber(f.x, f.y - f.cfg.height - 28, text, "#9b6cf0", false);
    sfx("deny");
  }
}
function startAttack(f, foe, action, opts) {
  opts = opts || {};
  var move = f.cfg.moves[action];
  if (!move) return false;
  var superCancel = !!opts.superCancel;
  if (move.groundOnly && !f.grounded) return false;
  if (move.skill) {
    if (f.meter < SKILL_COST) { denyMeter(f, "BUTUH 1 BAR"); return false; }
    if (!f.grounded && f.airSkillUsed) return false;
    f.meter -= SKILL_COST;
    if (!f.grounded) f.airSkillUsed = true;
  }
  if (move.ult) {
    var cost = superCancel ? SUPER_CANCEL_COST : ULT_COST;
    if (f.meter < cost) { denyMeter(f, superCancel ? "SUPER CANCEL BUTUH 2 BAR LAGI" : "BUTUH 3 BAR"); return false; }
    f.meter -= cost;
    showUltCutin(f, move);
    game.hitstop = Math.max(game.hitstop, 11);
    game.shake = Math.max(game.shake, 4);
    burst(f.x, f.y - 150, 24, f.cfg.colors.accent, 5.5, f.charId === "caramel" ? "page" : "spark");
    ring(f.x, f.y - 120, f.cfg.colors.accent, 24);
    sfx("ult");
  }
  f.state = "attack";
  f.stateT = 0;
  f.attack = {
    move:move, t:0, hasHit:false, hasBlocked:false, spawned:false,
    armorUsed:false, teleported:false, superCancel:superCancel,
    startedFrame:game.frame, whiffChecked:false
  };
  f.armorUsed = false;
  f.lastActionFrame = game.frame;
  if (f.grounded) {
    if (action === "light1" || action === "light2") f.vx = f.facing * 3.1;
    else if (action === "light3") f.vx = f.facing * 3.4;
    else if (action === "heavy") f.vx = f.facing * 2.7;
    else if (!move.travel) f.vx *= .35;
  }
  if (f.isAI) {
    ai.stringActive = true;
    ai.stringCount++;
    ai.stringResetT = 200;
    if (ai.lastMoveId === action) ai.sameMoveCount++;
    else { ai.lastMoveId = action; ai.sameMoveCount = 1; }
    if (move.skill || move.ult) ai.skillCd = DIFFS[game.difficulty].skillCd;
    if (move.ult) ai.ultCd = 840;
    if (move.throwMove) ai.lastThrowFrame = game.frame;
  }
  if (action === "skillU") {
    f.vy = -11.4;
    f.grounded = false;
    f.vx = f.facing * 2.2;
    dust(f.x, FLOOR, 8, 30);
  }
  if (move.skill) sfx("skill");
  else if (action === "heavy" || action === "light3") sfx("swingHeavy");
  else if (!move.throwMove) sfx("swing");
  return true;
}
function tryBufferedAction(f, foe) {
  if (!f.buffer || game.mode !== "fight") return false;
  var action = f.buffer.action;
  var earlyThrowKara = action === "throwMove" && f.grounded && isAttacking(f) &&
    !f.attack.hasHit && !f.attack.hasBlocked && f.attack.t <= 5 &&
    (f.attack.move.id === "light1" || f.attack.move.id === "heavy" || f.attack.move.id === "fPunch" || f.attack.move.id === "fKick");
  var actionable = isActionable(f) || earlyThrowKara ||
    (f.state === "dash" && f.stateT >= 5 && action !== "throwMove");
  var cancel = canCancelInto(f, action);
  if (!actionable && !cancel) return false;
  if (action === "throwMove" && !f.grounded) { f.buffer = null; return false; }
  var superCancel = cancel && isAttacking(f) && f.attack.move.skill && action === "ult";
  if (startAttack(f, foe, action, { superCancel:superCancel })) {
    f.buffer = null; f.bufferT = 0;
    return true;
  }
  if ((f.cfg.moves[action].skill && f.meter < SKILL_COST) ||
      (action === "ult" && f.meter < (superCancel ? SUPER_CANCEL_COST : ULT_COST))) {
    f.buffer = null; f.bufferT = 0;
  }
  return false;
}

/* ---------------- hit, block, combo ---------------- */
function showPrompt(key, html, dur) {
  if (key) {
    if (game.seenPrompts[key]) return;
    game.seenPrompts[key] = true;
  }
  var el = $("prompt");
  el.innerHTML = html;
  el.classList.add("show");
  game.promptT = dur || 210;
}
function showHitTag(text, cls) {
  var el = $("hitTag");
  el.textContent = text;
  el.classList.toggle("perfect", cls === "perfect");
  el.classList.add("show");
  game.hitTagT = 46;
}
function resetCombo(attacker) {
  attacker.combo = freshCombo();
}
function scheduleComboEnd(attacker, delay) {
  if (attacker.combo.active && attacker.combo.endT <= 0) attacker.combo.endT = delay;
}
function gainMeter(f, amount) {
  f.meter = clamp(f.meter + amount, 0, METER_MAX);
}
function isBlocking(defender, attacker, opts) {
  opts = opts || {};
  if (!defender.grounded) return false;
  if ((attacker.x - defender.x) * defender.facing <= 0) return false;
  var st = defender.state;
  if (st !== "block" && st !== "crouch" && st !== "idle" && st !== "walk" && st !== "blockstun") return false;
  var guarding = defender.blockHeld || defender.backHeld || defender.blockBufferT > 0;
  if (!guarding) return false;
  var crouchGuard = defender.downHeld || st === "crouch";
  if (opts.low) return crouchGuard;          // serangan rendah: wajib bawah-mundur
  if (opts.overhead) return !crouchGuard;    // overhead/udara: wajib block berdiri
  return true;                                // serangan tengah: dua-duanya bisa
}
function isInvulnerable(f, sourceKind) {
  if (f.invulnT > 0) return true;
  if (isAttacking(f) && f.attack.move.invuln) {
    var inv = f.attack.move.invuln;
    if (f.attack.t >= inv[0] && f.attack.t <= inv[1]) return true;
  }
  if (f.state === "dash" && f.stateT < 8 && sourceKind === "projectile") return true;
  if (f.state === "wakeup" && f.stateT < 14) return true;
  if (f.state === "techRoll" && f.stateT < 16) return true;
  if (f.state === "guardCancel") return true;
  return false;
}
var lastFrameAdvantage = null;
function applyHit(attacker, defender, rawDmg, opts) {
  if (game.training && attacker.index === 0 && attacker.attack) {
    var mAdv = attacker.attack.move;
    var remain = (mAdv.startup + mAdv.active + mAdv.recovery) - attacker.attack.t;
    lastFrameAdvantage = Math.round((opts.blockstun || opts.hitstun || 0) - remain);
  }
  opts = opts || {};
  if (game.mode !== "fight" || defender.state === "ko") return "none";
  var move = opts.move || null;
  var dir = sign(defender.x - attacker.x) || attacker.facing;
  var airborne = !defender.grounded || defender.state === "airborneHit" || defender.state === "wallSplat";
  var counter = isAttacking(defender) && attackPhase(defender) === "startup";
  var punish = isAttacking(defender) && attackPhase(defender) === "recovery" && !defender.attack.hasHit;
  var tag = counter ? "COUNTER HIT" : punish ? "PUNISH" : "";
  if (attacker.isAI) rawDmg = rawDmg * DIFFS[game.difficulty].dmgMul;

  if (!opts.unblockable && isBlocking(defender, attacker, opts) && !airborne) {
    var isPerfectGuard = defender.state !== "blockstun" &&
      typeof defender.guardStartFrame === "number" &&
      (game.frame - defender.guardStartFrame) <= 8;
    var chip = isPerfectGuard ? 0 : Math.max(2, Math.round(rawDmg * .06));
    defender.hp = Math.max(1, defender.hp - chip);
    defender.state = "blockstun"; defender.stateT = 0; defender.attack = null;
    defender.stunLeft = isPerfectGuard
      ? Math.max(5, (opts.blockstun || 13) - 3)
      : (opts.blockstun || 13);
    // pushback block jauh + recoil penyerang: string berikutnya whiff tanpa dash masuk.
    // Di corner defender tidak bisa mundur, penyerang yang terdorong keluar.
    var pushV = (opts.push || 5) * 1.35;
    var cornered = defender.x <= WALL_L + 46 || defender.x >= WALL_R - 46;
    defender.vx = dir * pushV;
    attacker.vx -= dir * (opts.push || 5) * (cornered ? 1.15 : .55);
    if (attacker.isAI) {
      ai.blockedStreak++;
      if (ai.blockedStreak >= 2) {
        ai.blockedStreak = 0;
        ai.cooldownT = Math.max(ai.cooldownT, Math.floor(rand(54, 78)));
        ai.intent = "retreat"; ai.intentT = 30;
      }
    }
    if (!defender.isAI) {
      showPrompt("punish", "Block berhasil! Sekarang <b>giliranmu</b> — tekan <b>PUKULAN</b> untuk punish.");
      if (defender.meter >= GUARD_CANCEL_COST)
        showPrompt("guardcancel", "Terlalu ditekan? Saat blockstun tekan <b>SKILL</b> = Guard Cancel (1 bar), musuh terdorong jauh.");
    }
    if (isPerfectGuard) {
      defender.perfectGuards = (defender.perfectGuards || 0) + 1;
      gainMeter(defender, 24); gainMeter(attacker, 4);
      cameraZoomPunch = Math.max(cameraZoomPunch, 0.045);
      if (defender.charId === "han") {
        attacker.hp = Math.max(1, attacker.hp - 20);
        attacker.vx -= dir * 9.5;
        ring(defender.x - dir * 20, defender.y - 148, "#a78bfa", 26);
        addDmgNumber(attacker.x, attacker.y - attacker.cfg.height - 16, "IRON PRESS -20", "#c4b5fd", false);
      }
      slashBurst(defender.x - dir * 38, defender.y - 150, -dir, "#67e8f9", true);
      ring(defender.x - dir * 24, defender.y - 148, "#67e8f9", 18);
      addDmgNumber(defender.x, defender.y - defender.cfg.height - 20, "PERFECT GUARD", "#67e8f9", true);
      showHitTag("PERFECT GUARD", "perfect");
      game.hitstop = Math.max(game.hitstop, 5);
      sfx("perfectBlock");
    } else {
      gainMeter(defender, 14); gainMeter(attacker, 6);
      slashBurst(defender.x - dir * 38, defender.y - 150, -dir, "#9b6cf0", false);
      addDmgNumber(defender.x, defender.y - defender.cfg.height - 18, "BLOCK -" + chip, "#c9b8ff", false);
      game.hitstop = Math.max(game.hitstop, 2);
      sfx("block");
    }
    return "block";
  }

  var armorBreak = move && (move.ult || move.id === "heavy");
  var armored = isAttacking(defender) && defender.attack.move.armor &&
    defender.attack.t >= 5 && defender.attack.t <= defender.attack.move.startup + defender.attack.move.active &&
    !defender.attack.armorUsed && !armorBreak && !opts.unblockable;
  if (armored) {
    defender.attack.armorUsed = true;
    var armorDmg = Math.max(8, Math.round(rawDmg * .35));
    defender.hp = Math.max(1, defender.hp - armorDmg);
    defender.flash = 4;
    gainMeter(defender, armorDmg * .14); gainMeter(attacker, 7);
    slashBurst(defender.x - dir * 34, defender.y - 160, -dir, "#f2eee5", true);
    addDmgNumber(defender.x, defender.y - defender.cfg.height - 18, "ARMOR -" + armorDmg, "#f2eee5", false);
    game.hitstop = Math.max(game.hitstop, 3);
    sfx("armor");
    return "armor";
  }

  if (attacker.isAI) ai.blockedStreak = 0;
  var combo = attacker.combo;
  if (!combo.active || game.frame - combo.lastHitFrame > 110) {
    combo = freshCombo(); attacker.combo = combo;
  }
  combo.active = true; combo.endT = 0; combo.lastHitFrame = game.frame;
  // scaling baru mulai hit ke-4; juggle dibatasi agar tidak infinite
  var scaling = combo.hits < 3 ? 1 : Math.max(.35, 1 - (combo.hits - 2) * .09);
  if (airborne) scaling *= Math.max(.6, 1 - combo.juggle * .05);
  var passiveBonus = attacker.charId === "ren" && (counter || punish) ? 1.18 : (attacker.charId === "caramel" && (counter || punish) ? 1.12 : 1);
  if (attacker.charId === "ren" && (counter || punish)) { tag = "CLEAN CUT!"; }
  var multiplier = (counter ? 1.25 : punish ? 1.1 : 1) * passiveBonus;
  var dmg = Math.max(5, Math.round(rawDmg * scaling * multiplier));
  defender.hp = Math.max(0, defender.hp - dmg);
  attacker.damageDealt += dmg;
  combo.hits++; combo.damage += dmg; combo.tag = tag;
  if (combo.hits > attacker.maxCombo) attacker.maxCombo = combo.hits;
  if (combo.damage > attacker.maxComboDamage) attacker.maxComboDamage = combo.damage;
  if (counter) attacker.counterHits++;
  if (punish) attacker.punishes++;
  var baseGain = opts.meterGain !== undefined ? opts.meterGain : 11;
  if (attacker.charId === "yuki" && combo.hits >= 3) baseGain = Math.round(baseGain * 1.22);
  gainMeter(attacker, baseGain);
  if (counter || (opts.launch && opts.launch < -10)) cameraZoomPunch = Math.max(cameraZoomPunch, 0.048);
  gainMeter(defender, dmg * .09);
  defender.flash = 6; defender.hurtFlash = 8;
  defender.attack = null; defender.throwData = null; defender.thrownBy = null;

  var big = !!opts.big || (move && (move.id === "heavy" || move.ult));
  var hx = defender.x - dir * 30;
  var hy = defender.y - Math.min(defender.cfg.height * .68, 205);
  slashBurst(hx, hy, dir, attacker.cfg.colors.accent, big);
  burst(hx, hy, big ? 20 : 11, counter ? "#ff3542" : "#f2eee5", big ? 6.4 : 4.5,
    attacker.charId === "yuki" ? "shard" : attacker.charId === "caramel" ? "ink" : "spark");
  if (big) ring(hx, hy, attacker.cfg.colors.accent, 18);
  addDmgNumber(defender.x, defender.y - defender.cfg.height - 22, "-" + dmg,
    counter ? "#ff3542" : big ? "#ffffff" : "#e8e2d4", big || counter);
  if (tag) showHitTag(tag);
  if (!defender.isAI && combo.hits >= 3 && defender.meter >= BURST_COST)
    showPrompt("burst", "Kena combo! Tekan <b>BLOCK</b> sekarang untuk <b>Burst</b> (2 bar) dan putus tekanan musuh.");
  game.shake = Math.max(game.shake, big ? 7.5 : 3.6);
  game.hitstop = Math.max(game.hitstop, opts.hitstop || (big ? 6 : 3));
  sfx(counter ? "counter" : opts.launch ? "launcher" : big ? "hitHeavy" : "hit");

  if (defender.hp <= 0) {
    defender.state = "ko"; defender.stateT = 0;
    defender.x = clamp(defender.x, 196, W - 196);
    defender.vx = dir * 7.5; defender.vy = -6.2; defender.grounded = false;
    scheduleComboEnd(attacker, 90);
    endRound(attacker, "ko");
    return "ko";
  }

  if (opts.launch && !airborne) {
    defender.state = "airborneHit"; defender.stateT = 0;
    defender.grounded = false; defender.vy = opts.launch;
    defender.vx = dir * Math.min(opts.push || 2, 2.0);
    defender.stunLeft = 999;
    combo.juggle = 0;
  } else if (airborne) {
    combo.juggle++;
    defender.state = "airborneHit"; defender.stateT = 0; defender.grounded = false;
    if (opts.slam || (move && move.id === "heavy")) {
      defender.vy = 11.5; defender.vx = dir * 5.5;
    } else {
      defender.vy = combo.juggle > 5 ? 5.5 : -(8.9 - Math.min(3.2, combo.juggle * .55));
      defender.vx = dir * Math.max(1.35, (opts.push || 4.2) * .42);
    }
    defender.stunLeft = 999;
  } else if (opts.knockdown) {
    defender.state = "airborneHit"; defender.stateT = 0;
    defender.grounded = false; defender.vy = -5.8;
    defender.vx = dir * (opts.push || 6.5);
    defender.stunLeft = 999;
  } else {
    defender.state = "hitstun"; defender.stateT = 0;
    defender.stunLeft = (opts.hitstun || 20) + (counter ? 7 : 0);
    defender.vx = dir * (opts.push || 4.2);
    if (defender.x <= WALL_L + 3 || defender.x >= WALL_R - 3) attacker.vx -= dir * 2.2;
  }
  return "hit";
}

function doGuardCancel(f, foe) {
  if (f.meter < GUARD_CANCEL_COST || f.guardCd > 0) return false;
  f.meter -= GUARD_CANCEL_COST;
  f.guardCd = 240;
  f.state = "guardCancel"; f.stateT = 0; f.attack = null; f.buffer = null;
  f.invulnT = Math.max(f.invulnT, 16);
  var dir = sign(f.x - foe.x) || -f.facing;
  f.vx = dir * 5.5;
  foe.vx = -dir * 12.5; // musuh terdorong jauh, tekanan reset
  ring(f.x, f.y - 150, "#9b6cf0", 30);
  burst(f.x - dir * 30, f.y - 155, 16, "#9b6cf0", 5);
  addDmgNumber(f.x, f.y - f.cfg.height - 22, "GUARD CANCEL", "#c9b8ff", true);
  showHitTag("GUARD CANCEL");
  if (foe.isAI) ai.cooldownT = Math.max(ai.cooldownT, 46);
  game.hitstop = Math.max(game.hitstop, 3);
  sfx("tech");
  return true;
}
function doBurst(f, foe) {
  if (f.meter < BURST_COST || f.burstCd > 0) return false;
  f.meter -= BURST_COST;
  f.burstCd = 600;
  var dir = sign(foe.x - f.x) || f.facing;
  foe.attack = null;
  foe.vx = dir * 13.5;
  if (foe.grounded) { foe.state = "blockstun"; foe.stateT = 0; foe.stunLeft = 17; }
  else foe.vy = Math.min(foe.vy, -3.5);
  scheduleComboEnd(foe, 24);
  f.attack = null; f.buffer = null;
  f.invulnT = Math.max(f.invulnT, 30);
  if (f.grounded) { setState(f, "idle"); f.vx = -dir * 4; }
  else { setState(f, "jump"); f.vy = -7.2; f.vx = -dir * 3.4; }
  ring(f.x, f.y - 150, "#f2eee5", 42);
  burst(f.x, f.y - 155, 26, "#f2eee5", 6.4);
  addDmgNumber(f.x, f.y - f.cfg.height - 22, "BURST!", "#ffffff", true);
  showHitTag("BURST");
  if (foe.isAI) ai.cooldownT = Math.max(ai.cooldownT, 60);
  game.shake = Math.max(game.shake, 5);
  game.hitstop = Math.max(game.hitstop, 4);
  sfx("ult");
  return true;
}
function startThrow(attacker, defender) {
  attacker.state = "throw"; attacker.stateT = 0; attacker.attack = null;
  defender.state = "thrown"; defender.stateT = 0; defender.attack = null;
  defender.thrownBy = attacker;
  attacker.throwData = { defender:defender, t:0, teched:false, done:false };
  defender.x = clamp(attacker.x + attacker.facing * 76, WALL_L, WALL_R);
  defender.px = defender.x;
  defender.facing = -attacker.facing;
  defender.vx = 0; defender.vy = 0;
  attacker.vx = 0;
  sfx("throw");
}
function techThrow(attacker, defender) {
  var dir = sign(defender.x - attacker.x) || attacker.facing;
  attacker.state = "blockstun"; attacker.stateT = 0; attacker.stunLeft = 13;
  defender.state = "blockstun"; defender.stateT = 0; defender.stunLeft = 13;
  attacker.vx = -dir * 6.5; defender.vx = dir * 6.5;
  attacker.throwData = null; defender.thrownBy = null;
  burst((attacker.x + defender.x) / 2, attacker.y - 165, 14, "#f2eee5", 4.4);
  addDmgNumber(defender.x, defender.y - defender.cfg.height - 20, "THROW TECH", "#f2eee5", false);
  showHitTag("THROW TECH");
  sfx("tech");
}
function updateThrow(f, foe, cmd) {
  if (f.state !== "throw" || !f.throwData) return;
  var data = f.throwData, defender = data.defender;
  data.t++;
  defender.x = clamp(f.x + f.facing * 76, WALL_L, WALL_R);
  defender.y = FLOOR;
  if (data.t <= 20 && foe === defender &&
      (cmd.throwMove || cmd.light || cmd.heavy || cmd.blockPressed)) {
    techThrow(f, defender);
    return;
  }
  if (data.t === 17 && !data.done) {
    data.done = true;
    var move = f.cfg.moves.throwMove;
    f.state = "attack";
    f.attack = { move:move, t:move.startup + move.active, hasHit:true, hasBlocked:false, spawned:true, armorUsed:false, teleported:false, superCancel:false, startedFrame:game.frame, whiffChecked:true };
    f.stateT = 0;
    defender.thrownBy = null;
    f.throwData = null;
    applyHit(f, defender, move.dmg, {
      move:move, hitstun:0, blockstun:0, push:move.push,
      knockdown:true, unblockable:true, meterGain:move.meterGain, hitstop:move.hitstop, big:true
    });
  }
}

/* ---------------- proyektil ---------------- */
function spawnProjectile(owner, kind) {
  var dir = owner.facing, c = owner.cfg;
  var base = { owner:owner, kind:kind, dir:dir, rot:0, life:150, hitDone:false, tickT:0, hitsLeft:1 };
  if (kind === "shard") {
    [-212, -178, -144].forEach(function (dy, i) {
      projectiles.push(Object.assign({}, base, {
        x:owner.x + dir * 58, y:owner.y + dy,
        vx:dir * 11.4, vy:(i - 1) * .42, r:17,
        dmg:c.moves.skillN.dmg, hitstun:20, blockstun:12, push:3.8, meterGain:6
      }));
    });
  } else if (kind === "page") {
    projectiles.push(Object.assign({}, base, {
      x:owner.x + dir * 58, y:owner.y - 184, vx:dir * 9.4, vy:0, r:30,
      dmg:c.moves.skillN.dmg, hitstun:26, blockstun:14, push:6, meterGain:8, age:0
    }));
  } else if (kind === "wave") {
    projectiles.push(Object.assign({}, base, {
      x:owner.x + dir * 72, y:FLOOR - 34, vx:dir * 7.6, vy:0, r:46,
      dmg:c.moves.skillN.dmg, hitstun:28, blockstun:15, push:7, meterGain:8, ground:true, low:true
    }));
    dust(owner.x + dir * 72, FLOOR, 14, 34);
  } else if (kind === "blizzard") {
    projectiles.push(Object.assign({}, base, {
      x:owner.x + dir * 82, y:owner.y - 158, vx:dir * 6.7, vy:0, r:104,
      dmg:c.moves.ult.dmg, hitstun:30, blockstun:18, push:4.6, meterGain:0,
      life:118, hitsLeft:5, tickT:0, big:true, vortex:true
    }));
  } else if (kind === "storm") {
    projectiles.push(Object.assign({}, base, {
      x:owner.x + dir * 96, y:owner.y - 164, vx:dir * 4.9, vy:0, r:98,
      dmg:c.moves.ult.dmg, hitstun:28, blockstun:17, push:3.8, meterGain:0,
      life:132, hitsLeft:6, tickT:0, big:true, vortex:true
    }));
  }
  sfx("skill");
}
function projectileHitTest(p, target) {
  var hb = hurtBox(target);
  var nx = clamp(p.x, hb.x1, hb.x2), ny = clamp(p.y, hb.y1, hb.y2);
  var dx = p.x - nx, dy = p.y - ny;
  return dx * dx + dy * dy < p.r * p.r;
}
function updateProjectiles() {
  var i, j, p, q;
  // proyektil lawan saling meniadakan
  for (i = projectiles.length - 1; i >= 0; i--) {
    p = projectiles[i];
    if (p.vortex) continue;
    for (j = i - 1; j >= 0; j--) {
      q = projectiles[j];
      if (q.owner === p.owner || q.vortex) continue;
      var dx = p.x - q.x, dy = p.y - q.y;
      if (dx * dx + dy * dy < Math.pow(p.r + q.r, 2)) {
        burst((p.x + q.x) / 2, (p.y + q.y) / 2, 18, "#f2eee5", 4.8);
        projectiles.splice(i, 1); projectiles.splice(j, 1);
        i--;
        break;
      }
    }
  }
  for (i = projectiles.length - 1; i >= 0; i--) {
    p = projectiles[i];
    p.life--; p.rot += .34 * p.dir; p.tickT--;
    if (p.kind === "page") {
      p.age++;
      if (p.age === 44) p.vx *= -.82;
      if (p.age > 44) p.vy += (p.owner.y - 184 - p.y) * .004;
    }
    p.x += p.vx; p.y += p.vy;
    if (p.kind === "blizzard" && rng() < .85) {
      spawnParticle({ type:"shard", x:p.x + rand(-82, 82), y:p.y + rand(-92, 92), vx:-p.dir * rand(1, 3.4), vy:rand(-1, 1.8), life:rand(12, 24), maxLife:24, color:"#b9d9dc", size:rand(3, 7), rot:rand(0, 6), vr:rand(-.3, .3) });
    }
    if (p.kind === "storm" && rng() < .75) {
      spawnParticle({ type:"page", x:p.x + rand(-78, 78), y:p.y + rand(-88, 88), vx:rand(-2.4, 2.4), vy:rand(-2, 1), life:rand(16, 30), maxLife:30, color:"#e8dfca", size:rand(5, 9), rot:rand(0, 6), vr:rand(-.35, .35) });
    }
    if (p.ground && rng() < .8) dust(p.x, FLOOR, 1, 18);
    var dead = p.life <= 0 || p.x < -120 || p.x > W + 120 || p.hitsLeft <= 0;
    if (!dead && game.mode === "fight" && p.tickT <= 0) {
      var target = p.owner === fighters[0] ? fighters[1] : fighters[0];
      if (target.state !== "ko" && target.state !== "knockdown" &&
          !isInvulnerable(target, "projectile") && projectileHitTest(p, target)) {
        var result = applyHit(p.owner, target, p.dmg, {
          low:!!p.low,
          hitstun:p.hitstun, blockstun:p.blockstun, push:p.push,
          meterGain:p.meterGain, big:p.big, hitstop:p.big ? 5 : 3,
          launch:p.vortex && !target.grounded ? -7.6 : 0
        });
        if (result !== "none") {
          if (isAttacking(p.owner) && p.owner.attack.move.skill) {
            if (result === "block") p.owner.attack.hasBlocked = true;
            else p.owner.attack.hasHit = true;
          }
          p.hitsLeft--;
          p.tickT = p.vortex ? 9 : 999;
          if (p.vortex && result === "hit") {
            target.vx += sign(p.x - target.x) * 1.7;
            if (!target.grounded) target.vy = Math.min(target.vy, -6.8);
          }
          if (!p.vortex) dead = true;
        }
      }
    }
    if (dead) projectiles.splice(i, 1);
  }
}

/* ---------------- update fighter ---------------- */
function setState(f, state) {
  if (f.state !== state) { f.state = state; f.stateT = 0; }
}
function updateFighter(f, foe, cmd) {
  f.animT++; f.stateT++;
  if (f.flash > 0) f.flash--;
  if (f.hurtFlash > 0) f.hurtFlash--;
  if (f.dashCd > 0) f.dashCd--;
  if (f.invulnT > 0) f.invulnT--;
  if (f.guardCd > 0) f.guardCd--;
  if (f.burstCd > 0) f.burstCd--;
  var wasGuarding = !!(f.blockHeld || f.backHeld);
  f.blockHeld = !!cmd.block;
  f.downHeld = !!cmd.down;
  f.backHeld = cmd.move !== 0 && cmd.move !== f.facing;
  f.moveHeld = cmd.move;
  var nowGuarding = !!(f.blockHeld || f.backHeld);
  if ((nowGuarding && !wasGuarding) || cmd.blockPressed) f.guardStartFrame = game.frame;
  // block buffer: input block/mundur tidak hilang walau ditekan saat recovery/stun
  if (cmd.block || f.backHeld) f.blockBufferT = 12;
  else if (f.blockBufferT > 0) f.blockBufferT--;

  if (f.combo.active && f.combo.endT > 0) {
    f.combo.endT--;
    if (f.combo.endT <= 0) resetCombo(f);
  }

  if (game.mode === "fight") {
    // Guard Cancel & Burst memotong stun, dicek sebelum buffer serangan biasa.
    // Inputnya dikonsumsi penuh agar tidak berubah jadi serangan skill sesudahnya.
    var consumed = false;
    if (f.state === "blockstun" && cmd.skill) { doGuardCancel(f, foe); consumed = true; }
    else if (cmd.blockPressed && foe.combo.hits >= 2 &&
             (f.state === "hitstun" || f.state === "airborneHit" || f.state === "wallSplat")) {
      doBurst(f, foe); consumed = true;
    }
    if (consumed) { f.buffer = null; f.bufferT = 0; }
    else captureBuffer(f, foe, cmd);
    if (f.grounded && isGroundedActionable(f)) f.facing = foe.x >= f.x ? 1 : -1;

    // tech roll: arah ditahan saat mau menyentuh tanah / awal knockdown
    if (cmd.move !== 0 && ((f.state === "airborneHit" && f.vy > 4 && f.y > FLOOR - 170) ||
        (f.state === "knockdown" && f.stateT < 16))) {
      f.techRollDir = cmd.move;
    }
    // pilihan wakeup disimpan selama knockdown
    if (f.state === "knockdown" || f.state === "wakeup") {
      if (cmd.dash) { f.wakeupChoice = "dash"; f.wakeupDir = cmd.move || -f.facing; }
      else if (cmd.heavy) f.wakeupChoice = "attackHeavy";
      else if (cmd.light) f.wakeupChoice = "attackLight";
      else if (cmd.jump || cmd.up) { f.wakeupChoice = "quick"; if (f.state === "knockdown") f.knockdownT = Math.min(f.knockdownT, 8); }
      else if (cmd.block || f.backHeld) f.wakeupChoice = "block";
    }

    if (f.state === "thrown") {
      // tech ditangani updateThrow dari command lawan
    } else if (f.state !== "knockdown" && f.state !== "wakeup" &&
               f.state !== "hitstun" && f.state !== "blockstun" &&
               f.state !== "airborneHit" && f.state !== "wallSplat" &&
               f.state !== "ko" && f.state !== "throw" &&
               f.state !== "techRoll" && f.state !== "guardCancel" && f.state !== "land") {
      tryBufferedAction(f, foe);
    }

    if (isActionable(f) && !isAttacking(f)) {
      if (cmd.dash && f.dashCd <= 0 && (f.grounded || !f.airDashUsed)) {
        f.dashDir = cmd.move !== 0 ? cmd.move : f.facing;
        setState(f, "dash");
        f.vx = f.dashDir * f.cfg.dashSpeed;
        if (!f.grounded) { f.vy = Math.min(f.vy, 0); f.airDashUsed = true; }
        f.dashCd = f.charId === "yuki" ? 22 : 28;
        addGhost(f);
        dust(f.x, f.y, 6, 24);
        sfx("dash");
      } else if (cmd.jump && f.grounded && !cmd.block && !cmd.down) {
        f.vy = f.cfg.jump;
        f.grounded = false;
        setState(f, "jump");
        if (cmd.move !== 0) f.vx = cmd.move * f.cfg.speed * .94;
        dust(f.x, FLOOR, 6, 26);
        sfx("jump");
      }
    }
  } else {
    f.blockHeld = false;
    f.buffer = null;
  }

  switch (f.state) {
    case "idle": case "walk": case "block": case "crouch": {
      if (!f.grounded) { setState(f, "jump"); break; }
      var foeThreat = game.mode === "fight" && (isAttacking(foe) ||
        projectiles.some(function (pr) { return pr.owner === foe && Math.abs(pr.x - f.x) < 320; }));
      if (game.mode === "fight" && cmd.down && (cmd.block || f.backHeld || foeThreat)) {
        setState(f, "crouch"); f.vx *= .5; // crouch block
      } else if (game.mode === "fight" && cmd.down) {
        setState(f, "crouch"); f.vx *= .5;
      } else if (game.mode === "fight" && (cmd.block || (f.backHeld && foeThreat))) {
        setState(f, "block"); f.vx *= .55;
      } else if (game.mode === "fight" && cmd.move !== 0) {
        setState(f, "walk");
        var forward = cmd.move === f.facing;
        f.vx = cmd.move * (forward ? f.cfg.speed : f.cfg.backSpeed);
        f.walkPhase += f.vx * .052; // langkah kaki mengikuti kecepatan, tidak meluncur
      } else {
        setState(f, "idle"); f.vx *= .52;
      }
      break;
    }
    case "techRoll": {
      f.vx *= .93;
      if (f.stateT % 3 === 0) dust(f.x, FLOOR, 2, 22);
      if (f.stateT >= 20) {
        setState(f, "idle");
        f.facing = foe.x >= f.x ? 1 : -1;
      }
      break;
    }
    case "guardCancel": {
      f.vx *= .86;
      if (f.stateT >= 18) setState(f, "idle");
      break;
    }
    case "land": {
      f.vx *= .68;
      if (f.stateT >= 9) setState(f, "idle");
      break;
    }
    case "jump": {
      if (game.mode === "fight" && cmd.move !== 0) {
        f.vx = clamp(f.vx + cmd.move * .52, -f.cfg.speed, f.cfg.speed);
      }
      break;
    }
    case "dash": {
      f.vx = f.dashDir * f.cfg.dashSpeed * (f.stateT > 8 ? .52 : 1);
      if (f.stateT % 2 === 0) addGhost(f);
      if (f.stateT >= 13) setState(f, f.grounded ? "idle" : "jump");
      break;
    }
    case "attack": {
      var a = f.attack;
      if (!a) { setState(f, f.grounded ? "idle" : "jump"); break; }
      a.t++;
      var m = a.move;
      if (f.grounded && m.travel && a.t >= Math.max(2, m.startup - 5) && a.t < m.startup + m.active) {
        f.vx = f.facing * m.travel;
        if (a.t % 2 === 0) addGhost(f);
      } else if (f.grounded) {
        f.vx *= .82;
      }
      if (m.id === "skillF" && f.charId === "caramel" && !a.teleported && a.t >= 8) {
        a.teleported = true;
        addGhost(f, "#b7793f");
        burst(f.x, f.y - 150, 18, "#e8dfca", 4.4, "page");
        f.facing = foe.x >= f.x ? 1 : -1;
        f.x = clamp(foe.x - f.facing * 122, WALL_L, WALL_R);
        f.px = f.x; f.py = f.y;
        f.facing = foe.x >= f.x ? 1 : -1;
        addGhost(f, "#b7793f");
        burst(f.x, f.y - 150, 18, "#e8dfca", 4.4, "page");
        sfx("teleport");
      }
      if (!a.spawned && a.t >= m.startup) {
        a.spawned = true;
        if (m.projectile) spawnProjectile(f, m.projectile);
        if (m.id === "skillN" && f.charId === "han") {
          game.shake = Math.max(game.shake, 4);
          ring(f.x + f.facing * 72, FLOOR - 18, f.cfg.colors.accent, 20);
        }
        if (m.ult && f.charId === "han") {
          game.shake = Math.max(game.shake, 9);
          dust(f.x + f.facing * 150, FLOOR, 24, 58);
          burst(f.x + f.facing * 150, FLOOR - 42, 26, "#9b6cf0", 6.4);
          ring(f.x + f.facing * 150, FLOOR - 28, "#9b6cf0", 28);
          sfx("hitHeavy");
        }
      }
      if (a.t >= m.startup + m.active + m.recovery) {
        f.attack = null;
        setState(f, f.grounded ? "idle" : "jump");
      }
      break;
    }
    case "hitstun": case "blockstun": {
      if (f.grounded) f.vx *= .84;
      f.stunLeft--;
      if (f.stunLeft <= 0 && f.grounded) setState(f, "idle");
      break;
    }
    case "airborneHit": {
      f.vx *= .984;
      break;
    }
    case "wallSplat": {
      f.vx = 0; f.vy = 0;
      f.stunLeft--;
      if (f.stunLeft <= 0) {
        setState(f, "airborneHit");
        f.vy = 2.2;
        f.vx = -f.facing * 1.4;
      }
      break;
    }
    case "knockdown": {
      f.vx *= .82;
      if (f.techRollDir && f.stateT >= 6 && f.stateT < 20 && game.mode === "fight" && f.hp > 0) {
        setState(f, "techRoll");
        f.vx = f.techRollDir * 10;
        f.techRollDir = 0;
        f.invulnT = Math.max(f.invulnT, 16);
        dust(f.x, FLOOR, 10, 36);
        if (!f.isAI) showHitTag("TECH ROLL");
        sfx("dash");
        break;
      }
      f.knockdownT--;
      if (f.knockdownT <= 0) {
        setState(f, "wakeup");
        f.invulnT = Math.max(f.invulnT, 14);
      }
      break;
    }
    case "wakeup": {
      f.vx *= .72;
      if (f.stateT >= 16) {
        var choice = f.wakeupChoice;
        f.wakeupChoice = null;
        f.techRollDir = 0;
        setState(f, "idle");
        f.facing = foe.x >= f.x ? 1 : -1;
        if (game.mode === "fight" && choice === "dash" && f.dashCd <= 0) {
          f.dashDir = f.wakeupDir || -f.facing;
          setState(f, "dash");
          f.vx = f.dashDir * f.cfg.dashSpeed;
          f.dashCd = 28;
          addGhost(f); sfx("dash");
        } else if (game.mode === "fight" && choice === "attackHeavy") {
          f.invulnT = Math.max(f.invulnT, 9);
          startAttack(f, foe, "getupKick");
        } else if (game.mode === "fight" && choice === "attackLight") {
          f.invulnT = Math.max(f.invulnT, 7);
          startAttack(f, foe, "light1");
        } else if (game.mode === "fight" && cmd.down) {
          setState(f, "crouch");
        } else if (game.mode === "fight" && (choice === "block" || cmd.block || f.backHeld)) {
          setState(f, cmd.down ? "crouch" : "block");
        }
      }
      break;
    }
    case "throw": case "thrown": {
      f.vx = 0;
      break;
    }
    case "ko": {
      if (f.grounded) f.vx *= .86;
      break;
    }
    case "win": {
      f.vx *= .68;
      break;
    }
  }

  // fisika
  if (!f.grounded && f.state !== "wallSplat") {
    var gravity = f.state === "airborneHit" ? .72
      : (f.state === "attack" && f.attack && f.attack.move.id.indexOf("air") === 0) ? .34
      : .82;
    f.vy += gravity;
    if (f.vy > 16.5) f.vy = 16.5;
  }
  var prevX = f.x;
  f.x += f.vx;
  f.y += f.vy;

  // wall splat sekali per combo
  if ((f.x <= WALL_L || f.x >= WALL_R) && game.mode === "fight" &&
      (f.state === "airborneHit" || f.state === "hitstun")) {
    var attacker = fighters[1 - f.index];
    var combo = attacker.combo;
    if (combo.active && combo.hits >= 2 && !combo.wallUsed && Math.abs(f.vx) > 1.15) {
      combo.wallUsed = true;
      f.x = clamp(f.x, WALL_L, WALL_R);
      f.y = Math.min(f.y, FLOOR - 92);
      f.grounded = false;
      setState(f, "wallSplat");
      f.stunLeft = 34;
      f.vx = 0; f.vy = 0; f.flash = 7;
      burst(f.x, f.y - 150, 24, "#f2eee5", 5.8);
      dust(f.x, FLOOR, 16, 30);
      addDmgNumber(f.x, f.y - f.cfg.height - 24, "WALL SPLAT", "#ffffff", true);
      showHitTag("WALL SPLAT");
      game.shake = Math.max(game.shake, 8);
      game.hitstop = Math.max(game.hitstop, 6);
      sfx("wall");
    }
  }
  f.x = clamp(f.x, WALL_L, WALL_R);
  if (f.state === "knockdown" || f.state === "ko") f.x = clamp(f.x, 196, W - 196);
  if (prevX !== f.x && (f.x === WALL_L || f.x === WALL_R) && f.state === "dash") {
    f.vx = 0;
  }

  if (f.y >= FLOOR) {
    var landingSpeed = f.vy;
    f.y = FLOOR; f.vy = 0;
    if (!f.grounded) {
      f.grounded = true;
      f.airDashUsed = false; f.airSkillUsed = false;
      if (landingSpeed > 6) dust(f.x, FLOOR, 8, 34);
      if (f.state === "jump") setState(f, landingSpeed > 9 ? "land" : "idle");
      else if (f.state === "attack" && f.attack && !f.attack.move.groundOnly &&
               f.attack.move.id !== "skillU") {
        // landing lag: serangan udara tidak bisa di-spam lompat-pukul tanpa celah
        var wasAirMove = f.attack.move.id.indexOf("air") === 0;
        f.attack = null;
        setState(f, wasAirMove ? "land" : "idle");
      }
      else if (f.state === "airborneHit") {
        if (game.mode === "fight" && f.hp > 0 && f.techRollDir) {
          setState(f, "techRoll");
          f.vx = f.techRollDir * 10;
          f.techRollDir = 0;
          f.wakeupChoice = null;
          f.invulnT = Math.max(f.invulnT, 16);
          dust(f.x, FLOOR, 12, 40);
          if (!f.isAI) showHitTag("TECH ROLL");
          scheduleComboEnd(fighters[1 - f.index], 30);
          sfx("dash");
        } else if (game.mode === "fight" && f.hp > 0) {
          setState(f, "knockdown");
          f.x = clamp(f.x, 196, W - 196); // tubuh rebah tetap di dalam arena
          f.knockdownT = 36;
          f.wakeupChoice = null;
          f.vx *= .35;
          dust(f.x, FLOOR, 14, 44);
          game.shake = Math.max(game.shake, 3.5);
          scheduleComboEnd(fighters[1 - f.index], 52);
          if (!f.isAI) showPrompt("wakeup",
            "Jatuh! Tahan <b>joystick kiri/kanan</b> = tech roll, <b>TENDANG</b> saat bangun = get-up kick, tahan <b>mundur</b> = block.");
        } else if (f.hp <= 0) {
          setState(f, "ko");
        }
      } else if ((f.state === "hitstun" || f.state === "blockstun") && f.stunLeft <= 0) {
        setState(f, "idle");
      }
    }
  } else {
    f.grounded = false;
  }
  f.meter = clamp(f.meter, 0, METER_MAX);
}

function separateBodies(a, b) {
  if (a.state === "ko" || b.state === "ko" || a.state === "throw" || b.state === "throw" ||
      a.state === "thrown" || b.state === "thrown" ||
      a.state === "techRoll" || b.state === "techRoll") return;
  var minDist = a.charId === "han" || b.charId === "han" ? 82 : 72;
  var dx = b.x - a.x;
  if (Math.abs(dx) < minDist && Math.abs(a.y - b.y) < 190) {
    var push = (minDist - Math.abs(dx)) / 2;
    var dir = dx >= 0 ? 1 : -1;
    a.x = clamp(a.x - dir * push, WALL_L, WALL_R);
    b.x = clamp(b.x + dir * push, WALL_L, WALL_R);
  }
}

function resolveMeleeHits() {
  if (game.mode !== "fight") return;
  var pending = [];
  fighters.forEach(function (attacker) {
    var defender = fighters[1 - attacker.index];
    if (!isAttacking(attacker) || attacker.attack.hasHit || attacker.attack.hasBlocked) return;
    var m = attacker.attack.move;
    if (m.range <= 0) return;
    if (attacker.attack.t < m.startup || attacker.attack.t >= m.startup + m.active) return;
    if (defender.state === "ko" || defender.state === "knockdown" || defender.state === "thrown") return;
    if (isInvulnerable(defender, "melee")) return;
    if (!boxesOverlap(hitBox(attacker), hurtBox(defender))) return;
    pending.push({ attacker:attacker, defender:defender, move:m });
  });
  pending.forEach(function (hit) {
    var attacker = hit.attacker, defender = hit.defender, m = hit.move;
    if (game.mode !== "fight" && defender.hp > 0) return;
    if (m.throwMove) {
      var canThrow = defender.grounded &&
        (defender.state === "idle" || defender.state === "walk" || defender.state === "block" ||
         defender.state === "blockstun" || (isAttacking(defender) && attackPhase(defender) === "startup"));
      if (canThrow) {
        attacker.attack.hasHit = true;
        gainMeter(attacker, 8);
        startThrow(attacker, defender);
      }
      return;
    }
    var result = applyHit(attacker, defender, m.dmg, {
      move:m, low:m.low, overhead:m.overhead,
      hitstun:m.hitstun, blockstun:m.blockstun, push:m.push,
      launch:m.launch, knockdown:m.knockdown, meterGain:m.meterGain,
      hitstop:m.hitstop, big:m.id === "heavy" || m.ult,
      slam:!defender.grounded && m.id === "heavy"
    });
    // trade: penyerang bisa saja sudah kena hit lawan pada frame yang sama
    if (attacker.attack && attacker.attack.move === m) {
      if (result === "block") attacker.attack.hasBlocked = true;
      else if (result !== "none") attacker.attack.hasHit = true;
    }
  });
}

function updateComboEndStates() {
  fighters.forEach(function (defender) {
    var attacker = fighters[1 - defender.index];
    if (!attacker.combo.active) return;
    if (defender.grounded && isGroundedActionable(defender)) {
      scheduleComboEnd(attacker, 34);
    }
  });
}

/* ---------------- AI ---------------- */
var ai = {
  intent:"approach", intentT:0, decisionT:24, wakeupDecided:false, wakeupChoice:"block",
  lastThrowFrame:-999, skillCd:0, ultCd:0, route:null,
  cooldownT:0, stringActive:false, stringCount:0, stringResetT:0,
  blockedStreak:0, lastMoveId:null, sameMoveCount:0, airAttacked:false
};
function aiReset() {
  ai.intent = "approach"; ai.intentT = 0; ai.decisionT = 30;
  ai.wakeupDecided = false; ai.wakeupChoice = "block"; ai.lastThrowFrame = -999;
  ai.skillCd = 0; ai.ultCd = 0; ai.route = null;
  ai.cooldownT = 0; ai.stringActive = false; ai.stringCount = 0; ai.stringResetT = 0;
  ai.blockedStreak = 0; ai.lastMoveId = null; ai.sameMoveCount = 0; ai.airAttacked = false;
}
function aiCanSkill(me) { return me.meter >= SKILL_COST && ai.skillCd <= 0; }
function aiPress(cmd, action, me, foe) {
  if (action === "light") cmd.light = true;
  else if (action === "heavy") cmd.heavy = true;
  else if (action === "ult") cmd.ult = true;
  else if (action === "throwMove") cmd.throwMove = true;
  else if (action === "skillN") cmd.skill = true;
  else if (action === "skillF") { cmd.skill = true; cmd.move = foe.x >= me.x ? 1 : -1; }
  else if (action === "skillU") { cmd.skill = true; cmd.down = true; }
  else if (action === "fPunch") { cmd.light = true; cmd.move = foe.x >= me.x ? 1 : -1; }
  else if (action === "fKick") { cmd.heavy = true; cmd.move = foe.x >= me.x ? 1 : -1; }
  else if (action === "dKick") { cmd.heavy = true; cmd.down = true; }
  else if (action === "dPunch") { cmd.light = true; cmd.down = true; }
  return cmd;
}
var AI_ROUTES = [
  ["light2", "light3"],
  ["light2", "heavy", "light1", "skillN"],
  ["heavy", "light1", "light1", "skillN"],
  ["light2", "skillF"],
  ["fKick", "light1", "heavy", "skillN"],
  ["light2", "heavy", "skillU"]
];
function aiComboCommand(me, foe, diff) {
  if (!isAttacking(me)) { ai.route = null; return null; }
  var a = me.attack, id = a.move.id;
  if (!(a.hasHit || a.hasBlocked)) return null;
  if (me.combo.hits >= diff.comboCap) return null;
  if (a.t < a.move.cancelStart - 2 || a.t > a.move.cancelEnd) return null;
  if (a.aiDecided) return a.aiNext ? aiPress(emptyCommand(), a.aiNext, me, foe) : null;
  a.aiDecided = true;
  a.aiNext = null;
  if (rng() > diff.comboChance + .22) return null;
  var cmd = emptyCommand();
  if (a.move.skill && me.meter >= SUPER_CANCEL_COST && ai.ultCd <= 0 && rng() < .6) {
    a.aiNext = "ult";
    return aiPress(cmd, "ult", me, foe);
  }
  if (!ai.route) ai.route = AI_ROUTES[Math.floor(rng() * AI_ROUTES.length)].slice();
  var next = ai.route.shift();
  if (!next) return null;
  if ((next === "skillN" || next === "skillF" || next === "skillU") && !aiCanSkill(me)) return null;
  a.aiNext = next === "light2" || next === "light3" || next === "light1" ? "light"
    : next === "heavy" ? "heavy" : next;
  if (next === "light1" && id === "heavy") return aiPress(cmd, "light", me, foe);
  if (next === "light2" && id === "fKick") return aiPress(cmd, "light", me, foe);
  if (next === "light2" || next === "light3") return aiPress(cmd, "light", me, foe);
  if (next === "heavy") return aiPress(cmd, "heavy", me, foe);
  if (next === "fKick") return aiPress(cmd, "fKick", me, foe);
  return aiPress(cmd, next, me, foe);
}
function aiDecide(me, foe, diff) {
  var dist = Math.abs(foe.x - me.x);
  var r = rng();
  var foeAttacking = isAttacking(foe) && attackPhase(foe) === "startup";
  var foeWhiff = isAttacking(foe) && attackPhase(foe) === "recovery" && !foe.attack.hasHit && !foe.attack.hasBlocked;
  var projectileNear = projectiles.some(function (p) {
    return p.owner === foe && !p.vortex && Math.abs(p.x - me.x) < 255 &&
      sign(p.vx) === sign(me.x - p.x);
  });

  if (foe.state === "knockdown" || foe.state === "wakeup" || foe.state === "techRoll") {
    // beri ruang bangun: mundur ke jarak aman, tidak menempel memukul saat wakeup
    if (game.difficulty === "sulit" && foe.state === "wakeup" && dist < 190 && rng() < .4) {
      ai.intent = "meaty"; ai.intentT = 10;
    } else {
      ai.intent = dist < 225 ? "retreat" : "wait";
      ai.intentT = 22;
    }
    return;
  }
  if (!foe.grounded && foe.state === "jump" && dist < 300 && foe.vy > -5) {
    if (r < diff.antiAirChance && aiCanSkill(me)) { ai.intent = "skillU"; ai.intentT = 4; return; }
    if (r < diff.antiAirChance + .18) { ai.intent = "light"; ai.intentT = 4; return; }
    if (r < diff.antiAirChance + .34) { ai.intent = "block"; ai.intentT = 20; return; }
  }
  if ((foeAttacking && dist < 225) || projectileNear) {
    if (r < diff.blockChance) { ai.intent = "block"; ai.intentT = Math.floor(rand(18, 34)); return; }
    if (r < diff.blockChance + .13 && me.dashCd <= 0) { ai.intent = "dashBack"; ai.intentT = 12; return; }
    if (r < diff.blockChance + .2) { ai.intent = "jumpBack"; ai.intentT = 6; return; }
  }
  if (foeWhiff && rng() < diff.punishChance) {
    if (dist < 178) { ai.intent = rng() < .68 ? "heavy" : "light"; ai.intentT = 4; return; }
    if (dist < 430 && aiCanSkill(me)) { ai.intent = "skillN"; ai.intentT = 4; return; }
    if (dist < 360) { ai.intent = "dashIn"; ai.intentT = 12; return; }
  }
  if (me.meter >= ULT_COST && ai.ultCd <= 0 && me.grounded && dist < 560 &&
      (foeWhiff || foeAttacking || dist < 300) && rng() < .78) {
    ai.intent = "ult"; ai.intentT = 4; return;
  }
  if (r < diff.mistake) {
    ai.intent = rng() < .55 ? "retreat" : "wait";
    ai.intentT = Math.floor(rand(16, 34));
    return;
  }
  if (dist > 520) {
    var farRoll = rng();
    if (aiCanSkill(me) && farRoll < diff.aggression * .42) { ai.intent = "skillN"; ai.intentT = 4; }
    else if (farRoll < .58) { ai.intent = "dashIn"; ai.intentT = 12; }
    else if (farRoll < .68) { ai.intent = "jumpIn"; ai.intentT = 6; }
    else { ai.intent = "approach"; ai.intentT = Math.floor(rand(26, 48)); }
  } else if (dist > 210) {
    var midRoll = rng();
    if (aiCanSkill(me) && midRoll < .2) { ai.intent = rng() < .62 ? "skillN" : "skillF"; ai.intentT = 4; }
    else if (midRoll < .48) { ai.intent = "dashIn"; ai.intentT = 12; }
    else if (midRoll < .6) { ai.intent = "jumpIn"; ai.intentT = 6; }
    else if (midRoll > .93) { ai.intent = "retreat"; ai.intentT = 24; }
    else { ai.intent = "approach"; ai.intentT = Math.floor(rand(20, 40)); }
  } else if (dist > 132) {
    var nearRoll = rng();
    if (nearRoll < diff.aggression * .42) { ai.intent = "dashIn"; ai.intentT = 12; }
    else if (nearRoll < diff.aggression * .42 + .16) { ai.intent = "light"; ai.intentT = 4; }
    else if (nearRoll < diff.aggression * .42 + .28 && aiCanSkill(me)) { ai.intent = "skillF"; ai.intentT = 4; }
    else if (nearRoll > .9) { ai.intent = "block"; ai.intentT = 22; }
    else { ai.intent = "approach"; ai.intentT = Math.floor(rand(16, 32)); }
  } else {
    var closeRoll = rng();
    if ((foe.blockHeld || foe.backHeld) && game.frame - ai.lastThrowFrame > diff.throwCd &&
        closeRoll < .14 + diff.aggression * .12) { ai.intent = "throwMove"; ai.intentT = 4; }
    else if (closeRoll < diff.aggression * .42) { ai.intent = "light"; ai.intentT = 4; }
    else if (closeRoll < diff.aggression * .42 + .13) { ai.intent = "fPunch"; ai.intentT = 4; }
    else if (closeRoll < diff.aggression * .42 + .24) { ai.intent = "heavy"; ai.intentT = 4; }
    else if (closeRoll < diff.aggression * .42 + .33) { ai.intent = rng() < .5 ? "fKick" : "dKick"; ai.intentT = 4; }
    else if (closeRoll < diff.aggression * .58 + .32) { ai.intent = "block"; ai.intentT = Math.floor(rand(16, 30)); }
    else if (closeRoll < .94) { ai.intent = "retreat"; ai.intentT = Math.floor(rand(14, 28)); }
    else { ai.intent = "jumpIn"; ai.intentT = 6; }
  }
}
function aiCommand(me, foe) {
  var diff = DIFFS[game.difficulty];
  var cmd = emptyCommand();
  if (ai.skillCd > 0) ai.skillCd--;
  if (ai.ultCd > 0) ai.ultCd--;
  if (game.mode !== "fight" || game.testPassive) return cmd;
  if (me.grounded) ai.airAttacked = false;
  if (me.state === "blockstun" && me.meter >= GUARD_CANCEL_COST && me.guardCd <= 0 &&
      rng() < diff.guardChance) { cmd.skill = true; return cmd; }
  if ((me.state === "hitstun" || me.state === "airborneHit") && foe.combo.hits >= 3 &&
      me.meter >= BURST_COST && me.burstCd <= 0 && rng() < diff.burstChance) {
    cmd.block = true; cmd.blockPressed = true; return cmd;
  }

  if (me.state === "thrown") {
    if (game.frame - ai.lastThrowFrame > 18 && rng() < diff.techChance * .16) {
      cmd.throwMove = true;
      ai.lastThrowFrame = game.frame;
    }
    return cmd;
  }
  if (me.state === "knockdown" || me.state === "wakeup" ||
      (me.state === "airborneHit" && me.vy > 4 && me.y > FLOOR - 170)) {
    if (!ai.wakeupDecided) {
      ai.wakeupDecided = true;
      var roll = rng();
      ai.wakeupChoice = roll < .38 ? "block" : roll < .62 ? "roll" : roll < .8 ? "dash" : "getup";
    }
    if (ai.wakeupChoice === "block") { cmd.block = true; cmd.move = foe.x >= me.x ? -1 : 1; }
    else if (ai.wakeupChoice === "roll") cmd.move = foe.x >= me.x ? -1 : 1;
    else if (ai.wakeupChoice === "dash") {
      cmd.move = foe.x >= me.x ? -1 : 1;
      cmd.dash = me.state === "wakeup" && me.stateT < 3;
    } else if (me.state === "wakeup" && me.stateT < 3) cmd.heavy = true;
    return cmd;
  }
  if (isGroundedActionable(me)) ai.wakeupDecided = false;

  // string selesai (AI kembali actionable, lawan tidak lagi kena hit) -> jeda wajib
  if (ai.stringResetT > 0) {
    ai.stringResetT--;
    if (ai.stringResetT <= 0) ai.stringCount = 0;
  }
  if (ai.stringActive && isGroundedActionable(me) &&
      foe.state !== "hitstun" && foe.state !== "airborneHit" && foe.state !== "wallSplat") {
    ai.stringActive = false;
    ai.route = null;
    var foeDown = foe.state === "knockdown" || foe.state === "wakeup" || foe.state === "techRoll";
    if (foeDown || ai.stringCount >= diff.stringBudget) {
      ai.cooldownT = Math.max(ai.cooldownT,
        Math.floor(rand(diff.cooldown[0], diff.cooldown[1])));
      ai.stringCount = 0;
    } else {
      // jeda pendek antar serangan tunggal: tidak bisa menekan tombol tanpa henti
      ai.cooldownT = Math.max(ai.cooldownT, Math.floor(rand(13, 22)));
    }
    ai.intent = "retreat"; ai.intentT = 26;
  }
  if (foe.state === "knockdown" || foe.state === "wakeup") {
    ai.cooldownT = Math.max(ai.cooldownT, 34);
  }

  var comboCmd = aiComboCommand(me, foe, diff);
  if (comboCmd) return comboCmd;

  // batas combo per kesulitan: berhenti menyerang, beri celah napas
  if (me.combo.active && me.combo.hits >= diff.comboCap &&
      (foe.state === "hitstun" || foe.state === "airborneHit" || foe.state === "wallSplat")) {
    cmd.move = foe.x >= me.x ? -1 : 1;
    return cmd;
  }
  // juggle: kejar lawan yang melayang, pukul saat masuk jangkauan
  if ((foe.state === "airborneHit" || foe.state === "wallSplat") && me.grounded && !isAttacking(me)) {
    var juggleDist = Math.abs(foe.x - me.x);
    var toFoe = foe.x >= me.x ? 1 : -1;
    if (juggleDist > 168) {
      cmd.move = toFoe;
      if (juggleDist > 300 && me.dashCd <= 0 && rng() < .08) cmd.dash = true;
      return cmd;
    }
    if (foe.y > FLOOR - 275) {
      if (me.combo.hits >= 4 && aiCanSkill(me) && rng() < diff.comboChance) {
        return aiPress(cmd, "skillN", me, foe);
      }
      cmd.light = true;
      return cmd;
    }
    cmd.move = toFoe;
    return cmd;
  }

  if (ai.cooldownT > 0 && isGroundedActionable(me)) {
    var foeWhiffCd = isAttacking(foe) && attackPhase(foe) === "recovery" && !foe.attack.hasHit;
    if (!(game.difficulty === "sulit" && foeWhiffCd && Math.abs(foe.x - me.x) < 175)) {
      ai.cooldownT--;
      var cdDist = Math.abs(foe.x - me.x);
      var cdDir = foe.x >= me.x ? 1 : -1;
      var threat = (isAttacking(foe) && attackPhase(foe) === "startup" && cdDist < 260) ||
        projectiles.some(function (pr) { return pr.owner === foe && Math.abs(pr.x - me.x) < 280; });
      if (ai.cooldownT <= 1) ai.decisionT = Math.min(ai.decisionT, 7);
      if (threat) {
        cmd.block = true;
        if (isAttacking(foe) && foe.attack.move.low) cmd.down = true;
      } else if (cdDist < 175) cmd.move = -cdDir;       // mundur, beri napas
      else if (cdDist > 300 || ai.cooldownT < 18) cmd.move = cdDir; // masuk lagi di akhir jeda
      else cmd.block = true;                            // jaga jarak sambil block
      return cmd;
    }
    ai.cooldownT = 0;
  }

  ai.decisionT--; ai.intentT--;
  if ((ai.decisionT <= 0 || ai.intentT <= 0) && isGroundedActionable(me)) {
    aiDecide(me, foe, diff);
    var attackIntents = { light:1, heavy:1, fPunch:1, fKick:1, dKick:1, skillN:1, skillF:1, skillU:1, throwMove:1 };
    if (attackIntents[ai.intent] && ai.lastMoveId === ai.intent && ai.sameMoveCount >= 2) {
      ai.intent = rng() < .55 ? "retreat" : "block";
      ai.intentT = 24;
    }
    ai.decisionT = Math.floor(diff.reaction * rand(.85, 1.3));
  }
  var dir = foe.x >= me.x ? 1 : -1;
  switch (ai.intent) {
    case "approach": cmd.move = dir; break;
    case "retreat": cmd.move = -dir; break;
    case "block":
      cmd.block = true;
      if (isAttacking(foe) && foe.attack.move.low) cmd.down = true;
      break;
    case "dashIn": cmd.move = dir; cmd.dash = true; ai.intent = "approach"; ai.intentT = 24; break;
    case "dashBack": cmd.move = -dir; cmd.dash = true; ai.intent = "wait"; ai.intentT = 16; break;
    case "jumpIn": cmd.move = dir; cmd.jump = true; cmd.up = true; ai.intent = "approach"; ai.intentT = 30; break;
    case "jumpBack": cmd.move = -dir; cmd.jump = true; cmd.up = true; ai.intent = "wait"; ai.intentT = 22; break;
    case "light": cmd.light = true; ai.intent = "wait"; ai.intentT = Math.floor(rand(18, 34)); break;
    case "heavy": cmd.heavy = true; ai.intent = "wait"; ai.intentT = Math.floor(rand(24, 40)); break;
    case "fPunch": aiPress(cmd, "fPunch", me, foe); ai.intent = "wait"; ai.intentT = Math.floor(rand(20, 36)); break;
    case "fKick": aiPress(cmd, "fKick", me, foe); ai.intent = "wait"; ai.intentT = Math.floor(rand(22, 38)); break;
    case "dKick": aiPress(cmd, "dKick", me, foe); ai.intent = "wait"; ai.intentT = Math.floor(rand(26, 42)); break;
    case "throwMove": cmd.throwMove = true; ai.intent = "wait"; ai.intentT = 30; break;
    case "skillN": aiPress(cmd, "skillN", me, foe); ai.intent = "approach"; ai.intentT = 34; break;
    case "skillF": aiPress(cmd, "skillF", me, foe); ai.intent = "approach"; ai.intentT = 34; break;
    case "skillU": aiPress(cmd, "skillU", me, foe); ai.intent = "approach"; ai.intentT = 36; break;
    case "ult": cmd.ult = true; ai.intent = "approach"; ai.intentT = 42; break;
    case "meaty":
      if (Math.abs(foe.x - me.x) < 150 && foe.state === "wakeup" && foe.stateT >= 12) cmd.light = true;
      else if (Math.abs(foe.x - me.x) >= 150) cmd.move = dir;
      break;
    default: break;
  }
  if (!me.grounded && me.state === "jump") {
    cmd.move = dir;
    if (!ai.airAttacked && Math.abs(foe.x - me.x) < 140 && me.vy > -2 &&
        rng() < .05 + diff.aggression * .06) {
      cmd.light = true;
      ai.airAttacked = true;
    }
  }
  return cmd;
}

/* ---------------- alur match ---------------- */
function resetFighterForRound(f, x, facing) {
  var fresh = makeFighter(f.charId, x, facing, f.isAI, f.index);
  fresh.wins = f.wins;
  fresh.damageDealt = f.damageDealt;
  fresh.maxCombo = f.maxCombo;
  fresh.maxComboDamage = f.maxComboDamage;
  fresh.counterHits = f.counterHits;
  fresh.punishes = f.punishes;
  fresh.meter = clamp(100 + f.wins * 25, 100, 175);
  return fresh;
}
function startMatch() {
  game.seed = (Date.now() % 2147483647) || 1;
  rng = mulberry32(game.seed);
  fighters = [
    makeFighter(game.playerChar, 320, 1, false, 0),
    makeFighter(game.aiChar, 960, -1, true, 1)
  ];
  game.round = 1;
  game.seenPrompts = {};
  game.hitstop = 0; game.shake = 0;
  projectiles = []; particles = []; dmgNumbers = []; ghosts = [];
  aiReset();
  updateHudNames();
  game.mode = "versus";
  game.phaseT = 0;
  showBanner(fighters[0].cfg.name + " VS " + fighters[1].cfg.name,
    "AI " + DIFFS[game.difficulty].label + " · Best of 3", false, 76);
  sfx("round");
}
function startRound() {
  fighters[0] = resetFighterForRound(fighters[0], 320, 1);
  fighters[1] = resetFighterForRound(fighters[1], 960, -1);
  projectiles = []; dmgNumbers = []; ghosts = [];
  ghostHp = [1, 1];
  game.timerFrames = game.training ? 359999 : game.timerSetting;
  game.mode = "intro";
  game.phaseT = 0;
  game.roundWinner = null;
  game.hitstop = 0;
  aiReset();
  updateHudNames();
  showBanner("ROUND " + game.round, game.round === 3 ? "Final round" : "First to 2", false, 66);
  sfx("round");
}
function endRound(winner, reason) {
  if (game.mode !== "fight") return;
  game.mode = "roundEnd";
  game.phaseT = 0;
  game.roundWinner = winner;
  game.endReason = reason;
  if (winner) {
    winner.wins++;
    if (winner.state !== "ko") { winner.state = "win"; winner.stateT = 0; winner.attack = null; }
  }
  if (reason === "ko") {
    showBanner("K.O.", winner ? winner.cfg.name + " wins the round" : "", true, 112);
    game.shake = Math.max(game.shake, 11);
    game.hitstop = Math.max(game.hitstop, 9);
    sfx("ko");
  } else if (reason === "time") {
    showBanner("TIME UP", winner ? winner.cfg.name + " unggul HP" : "HP sama · ronde diulang", false, 104);
    sfx("ko");
  } else {
    showBanner("DRAW", "Ronde diulang", false, 96);
  }
}
function finishMatch() {
  if (game.mode === "matchEnd") return;
  game.mode = "matchEnd";
  var p = fighters[0], a = fighters[1];
  var localIdx = pvp.active ? pvp.localSide : 0;
  var me = fighters[localIdx], foe = fighters[1 - localIdx];
  var won = me.wins > foe.wins;
  sfx(won ? "fight" : "ko");
  var waitEl = $("pvpWait");
  if (waitEl) waitEl.classList.remove("show");
  if (hooks.onMatchEnd) {
    hooks.onMatchEnd({
      mode: pvp.active ? "pvp" : (game.training ? "training" : "arcade"),
      won: won,
      p1Wins: p.wins,
      p2Wins: a.wins,
      p1Char: p.charId,
      p2Char: a.charId,
      localSide: localIdx,
      damageDealt: Math.round(me.damageDealt),
      maxCombo: me.maxCombo,
      maxComboDamage: Math.round(me.maxComboDamage),
      perfectGuards: me.perfectGuards || 0,
      rounds: game.round,
      difficulty: game.difficulty,
      pvpMatchId: pvp.active ? pvp.matchId : null
    });
  }
}

function pumpPvpLocalInput() {
  var cap = pvp.waitFrames > 0 ? (pvp.simFrame + pvp.delay + 2) : (pvp.simFrame + pvp.delay);
  while (pvp.inputFrame <= cap) {
    var localCmd = playerCommand();
    pressedQueue = {};
    var packed = packCmd(localCmd);
    pvp.localBuf[pvp.inputFrame] = packed;
    if (pvp.onSendInput) pvp.onSendInput(pvp.inputFrame, packed);
    pvp.inputFrame++;
  }
}

function stepSim() {
  if (game.paused) return false;

  // In PVP fight mode (outside hitstop), gate lockstep BEFORE mutating f.px or game.frame
  // so transient network waits never cause visual freeze-jump jitter or game.frame desync.
  var pvpCmdP = null, pvpCmdA = null;
  if (pvp.active && game.mode === "fight" && game.hitstop <= 0) {
    pumpPvpLocalInput();
    var curF = pvp.simFrame;
    var lMask = pvp.localBuf[curF];
    var rMask = pvp.remoteBuf[curF];
    if (lMask === undefined || rMask === undefined) {
      pvp.waitFrames++;
      if (pvp.waitFrames > 30) {
        var wEl = $("pvpWait");
        if (wEl) wEl.classList.add("show");
      }
      return false;
    }
    if (pvp.waitFrames > 0) {
      pvp.waitFrames = 0;
      var wEl2 = $("pvpWait");
      if (wEl2) wEl2.classList.remove("show");
    }
    var lCmd = unpackCmd(lMask);
    var rCmd = unpackCmd(rMask);
    pvpCmdP = pvp.localSide === 0 ? lCmd : rCmd;
    pvpCmdA = pvp.localSide === 0 ? rCmd : lCmd;
    delete pvp.localBuf[curF - 120];
    delete pvp.remoteBuf[curF - 120];
    pvp.simFrame++;
  }

  fighters.forEach(function (f) { f.px = f.x; f.py = f.y; });
  game.frame++;
  if (game.promptT > 0) {
    game.promptT--;
    if (game.promptT === 0) $("prompt").classList.remove("show");
  }
  if (game.bannerT > 0) {
    game.bannerT--;
    if (game.bannerT === 0) $("banner").classList.remove("show");
  }
  if (game.hitTagT > 0) {
    game.hitTagT--;
    if (game.hitTagT === 0) $("hitTag").classList.remove("show");
  }
  if (game.hitstop > 0 && (game.mode === "fight" || game.mode === "roundEnd")) {
    game.hitstop--;
    updateParticles();
    return true;
  }

  var p = fighters[0], a = fighters[1];
  var empty = emptyCommand();

  if (game.mode === "menu" || game.mode === "matchEnd") {
    updateFighter(p, a, empty);
    updateFighter(a, p, empty);
    separateBodies(p, a);
    updateParticles();
    pressedQueue = {};
    return true;
  }
  if (game.mode === "versus") {
    game.phaseT++;
    updateFighter(p, a, empty);
    updateFighter(a, p, empty);
    updateParticles();
    if (game.phaseT >= 82) startRound();
    pressedQueue = {};
    return true;
  }
  if (game.mode === "intro") {
    game.phaseT++;
    updateFighter(p, a, empty);
    updateFighter(a, p, empty);
    separateBodies(p, a);
    updateParticles();
    if (game.phaseT === 64) { showBanner("FIGHT", "", false, 42); sfx("fight"); }
    if (game.phaseT >= 88) game.mode = "fight";
    pressedQueue = {};
    return true;
  }
  if (game.mode === "roundEnd") {
    game.phaseT++;
    updateFighter(p, a, empty);
    updateFighter(a, p, empty);
    separateBodies(p, a);
    updateProjectiles();
    updateParticles();
    if (game.phaseT >= 168) {
      if (p.wins >= 2 || a.wins >= 2) finishMatch();
      else {
        if (game.roundWinner) game.round++;
        startRound();
      }
    }
    pressedQueue = {};
    return true;
  }

  // fight
  var cmdP, cmdA;
  if (pvp.active) {
    cmdP = pvpCmdP || empty;
    cmdA = pvpCmdA || empty;
  } else {
    cmdP = game.testCmd ? game.testCmd() : playerCommand();
    cmdA = game.training ? dummyCommand(a, p) : aiCommand(a, p);
    pressedQueue = {};
  }
  updateFighter(p, a, cmdP);
  updateFighter(a, p, cmdA);
  updateThrow(p, a, cmdA);
  updateThrow(a, p, cmdP);
  resolveMeleeHits();
  separateBodies(p, a);
  updateProjectiles();
  updateComboEndStates();
  updateParticles();

  if (game.mode === "fight") {
    game.timerFrames--;
    if (game.timerFrames <= 0) {
      game.timerFrames = 0;
      var pPct = p.hp / p.maxHp, aPct = a.hp / a.maxHp;
      if (Math.abs(pPct - aPct) < .001) endRound(null, "draw");
      else endRound(pPct > aPct ? p : a, "time");
    }
  }
}

/* ---------------- sprite anime raster (sistem lama dipulihkan) ----------------
   Pose per state + sequence frame per gerakan dari versi sebelum rig:
   idle/walk 8 frame, pukulan 6, tendangan/launcher/sweep 8, skill 10,
   ultimate 16, hurt 5, knockdown 8, KO 10 — gambar berganti tiap frame,
   bukan satu gambar statis dan bukan rig potongan badan.
   Aset pose digenerate khusus per karakter (12 pose, desain konsisten),
   dipotong + chroma-key menjadi WebP transparan di assets/.
   Renderer: anchor per pose, squash-stretch, lean, bob, flash, ghost. */
var SPRITE_POSES = ["idle","walk","punch1","punch2","kick","launcher","crouch","block","jump","dash","skill","hurt"];
/* Normalisasi ukuran: tiap pose [faktorSkala, anchorX, anchorKakiY] dalam frame 448.
   Pose lebar (pukulan/tendangan/skill) aslinya tergambar lebih kecil karena harus
   muat selebar frame; faktor >1 mengembalikan ukuran tubuh ke tinggi kanonis
   karakter (Yuki 350, Caramel 361 = 1.03x, Han 392 = 1.12x) sehingga perpindahan
   idle/walk/attack/block/hurt/skill tidak membuat badan membesar-mengecil.
   Crouch/jump/dash memang pose lebih pendek, tetapi skala badannya tetap sama. */
/* BODY_PX = tinggi bbox pose idle terukur di sumber (alpha>12).
   Dulu Han 384 padahal bbox idle-nya 416-420, dan faktor norm pose
   tidak cocok dengan bbox pose aslinya: launcher Han tampil 1,25x
   tinggi kanonis, skill/launcher Caramel 1,13x, jump Han 1,18x —
   itulah bug "karakter kadang membesar gede banget" saat ganti pose.
   Tabel baru dihitung dari bbox terukur tiap pose: pose berdiri
   (idle/walk/punch/kick/launcher/block) tampil 0,995-1,02x cfg.height
   sehingga rasio Yuki/Caramel/Han tetap 1,00/1,03/1,12 dan lompatan
   antarpose berdiri <3%. Renderer menambah pengaman clamp ±7%. */
var SPRITE_BODY_PX = { yuki:423, caramel:394, han:416, ren:418 };
var SPRITE_NORM = {
  yuki:    { idle:[1,222,448], walk:[1.012,220,442], punch1:[1.027,205,448], punch2:[1.032,185,448], kick:[1.019,205,445], launcher:[1.01,200,444], crouch:[1.015,195,446], block:[.993,197,448], jump:[1.052,205,373], dash:[1.055,205,422], skill:[1.055,190,435], hurt:[1.063,185,429] },
  caramel: { idle:[1,250,444], walk:[1.04,205,433], punch1:[1.167,155,438], punch2:[1.16,150,429], kick:[1.015,235,437], launcher:[.924,215,448], crouch:[1.039,175,425], block:[.938,130,436], jump:[1.2,235,326], dash:[1.089,215,407], skill:[1,195,428], hurt:[.97,150,425] },
  han:     { idle:[1,235,436], walk:[1.166,185,430], punch1:[1.298,175,408], punch2:[1.2,180,437], kick:[1.137,200,435], launcher:[.971,205,439], crouch:[1.192,195,435], block:[1.053,180,439], jump:[.874,210,421], dash:[1.213,180,421], skill:[1.18,180,416], hurt:[1.187,195,424] },
  ren:     {"idle":[1,218,442],"walk":[1,219,442],"punch1":[1.184,215,442],"punch2":[1,216,442],"kick":[1,217,442],"launcher":[1,220,442],"crouch":[1.04,217,442],"block":[1.005,215,442],"jump":[1.04,219,410],"dash":[1.04,216,442],"skill":[1.184,215,442],"hurt":[1.04,219,442]}
};
var sprites = {};
/* stance = jarak telapak depan/belakang dari titik tumpu (bayangan kontak) */
var SPRITE_META = {
  yuki:    { stance:58 },
  caramel: { stance:52 },
  han:     { stance:55 },
  ren:     { stance:54 }
};
/* Preload terpadu: pose fighter + keyart/splash/title art versi sekarang.
   Sequence frame per gerakan dimuat lazy per fighter di loadSeqFor(). */
var PRELOAD = {};          // path -> img
function preloadImage(path) {
  if (PRELOAD[path]) return PRELOAD[path];
  var img = new Image();
  img.decoding = "async";
  PRELOAD[path] = img;
  img.src = path;
  return img;
}
function tintSprite(img, color) {
  var cv = document.createElement("canvas");
  cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  var c = cv.getContext("2d");
  c.drawImage(img, 0, 0);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = color;
  c.fillRect(0, 0, cv.width, cv.height);
  return cv;
}
var spriteLoadTotal = 0, spriteLoadDone = 0;
function updatePreloadGate() {
  var btn = rootEl.querySelector('#' + "fightBtn");
  if (!btn) return;
  if (spriteLoadDone >= spriteLoadTotal) {
    btn.disabled = false; btn.textContent = "Fight";
  } else {
    btn.disabled = true;
    btn.textContent = "Memuat " + spriteLoadDone + "/" + spriteLoadTotal + "…";
  }
}
setTimeout(function () { // jangan kunci pemain selamanya bila satu aset gagal
  spriteLoadDone = spriteLoadTotal; updatePreloadGate();
}, 6000);
CHAR_ORDER.forEach(function (charId) {
  sprites[charId] = {};
  SPRITE_POSES.forEach(function (pose) {
    var img = preloadImage(ASSET_BASE + "" + charId + "-" + pose + ".webp");
    var entry = { img:img, white:null, tint:{} };
    spriteLoadTotal++;
    function ready() {
      if (img.naturalWidth && !entry.white) entry.white = tintSprite(img, "#ffffff");
    }
    img.addEventListener("load", function () { ready(); spriteLoadDone++; updatePreloadGate(); });
    img.addEventListener("error", function () { spriteLoadDone++; updatePreloadGate(); });
    ready();
    if (img.complete && img.naturalWidth) spriteLoadDone++;
    sprites[charId][pose] = entry;
  });
  preloadImage(ASSET_BASE + "" + charId + "-keyart.webp");
  preloadImage(ASSET_BASE + "splash-" + charId + ".webp");
});
preloadImage(ASSET_BASE + "title-art.webp");
preloadImage(ASSET_BASE + "title-art-wide.webp");
updatePreloadGate();
/* Fraksi aset termuat. Tanpa charIds: semua preload dasar (pose+keyart+
   splash+title) untuk loading screen. Dengan charIds: pose+keyart+splash
   dua fighter + seluruh sequence frame mereka untuk versus screen. */
function spriteLoadFraction(charIds, includeSeq) {
  var paths = [];
  if (charIds && charIds.length) {
    charIds.forEach(function (id) {
      paths.push(ASSET_BASE + "" + id + "-keyart.webp");
      paths.push(ASSET_BASE + "splash-" + id + ".webp");
      SPRITE_POSES.forEach(function (pose) { paths.push(ASSET_BASE + "" + id + "-" + pose + ".webp"); });
    });
  } else {
    paths = Object.keys(PRELOAD);
  }
  var done = 0, total = paths.length;
  paths.forEach(function (p) {
    var img = PRELOAD[p];
    if (img && img.complete && img.naturalWidth) done++;
  });
  if (charIds && includeSeq !== false && typeof seqLoadCounts === "function") {
    var sc = seqLoadCounts(charIds);
    done += sc.done; total += sc.total;
  }
  return total ? done / total : 1;
}
function retrySpriteLoad() {
  Object.keys(PRELOAD).forEach(function (path) {
    var img = PRELOAD[path];
    if (!img.complete || !img.naturalWidth) {
      var fresh = new Image();
      fresh.decoding = "async";
      PRELOAD[path] = fresh;
      CHAR_ORDER.forEach(function (id) {
        SPRITE_POSES.forEach(function (pose) {
          if (path === ASSET_BASE + "" + id + "-" + pose + ".webp") {
            var entry = sprites[id][pose];
            entry.img = fresh; entry.white = null; entry.tint = {};
            fresh.addEventListener("load", function () {
              if (fresh.naturalWidth) entry.white = tintSprite(fresh, "#ffffff");
            });
          }
        });
      });
      fresh.src = path + "?retry=" + Date.now();
    }
  });
  Object.keys(atlasState).forEach(function (charId) {
    if (atlasState[charId].failed > 0) {
      delete atlasState[charId];
      loadSeqFor(charId);
    }
  });
}
/* =====================================================================
   ANIMASI FRAME-BY-FRAME MULTI-FRAME (12 fps, simulasi tetap 60 Hz)
   Setiap gerakan adalah clip dengan jumlah frame nyata di atlas:
   tiap frame adalah gambar sprite UTUH yang berbeda (pose kunci +
   in-between), digambar utuh tanpa dipotong menjadi bagian tubuh dan
   tanpa rig sendi. Frame 960x448 diregenerasi dari pose asli 448px
   (frame lama 288px diperbesar saat tampil = blur), hard cut antarframe
   + interpolasi posisi. Telapak tetap terplanted di
   garis lantai saat grounded: tidak mengambang, tidak meluncur.
   ===================================================================== */
var ANIM_CLIPS = {
  idle:        { frames:8,  loop:true,  poses:["idle","idle","idle","idle","idle","idle","idle","idle"] },
  walkF:       { frames:8,  loop:true,  poses:["walk","idle","walk","idle","walk","idle","walk","idle"] },
  walkB:       { frames:8,  loop:true,  poses:["idle","walk","idle","walk","idle","walk","idle","walk"] },
  crouch:      { frames:4,  loop:false, poses:["idle","crouch","crouch","crouch"] },
  block:       { frames:4,  loop:false, poses:["idle","block","block","block"] },
  blockImpact: { frames:3,  loop:false, poses:["block","block","block"] },
  jump:        { frames:6,  loop:false, poses:["crouch","jump","jump","jump","jump","crouch"] },
  land:        { frames:4,  loop:false, poses:["crouch","crouch","idle","idle"] },
  dash:        { frames:6,  loop:false, poses:["crouch","dash","dash","dash","walk","idle"] },
  backdash:    { frames:6,  loop:false, poses:["block","dash","dash","dash","walk","idle"] },
  light1:      { frames:6,  poses:["idle","idle","punch1","punch1","punch1","idle"] },
  light2:      { frames:6,  poses:["punch1","idle","punch2","punch2","punch2","idle"] },
  light3:      { frames:6,  poses:["punch2","idle","punch2","punch2","punch1","idle"] },
  fPunch:      { frames:6,  poses:["idle","dash","punch1","punch1","punch1","idle"] },
  dPunch:      { frames:6,  poses:["crouch","crouch","crouch","crouch","crouch","crouch"] },
  airPunch:    { frames:6,  poses:["jump","jump","punch1","punch1","jump","jump"] },
  heavy:       { frames:8,  poses:["idle","crouch","crouch","launcher","launcher","launcher","kick","idle"] },
  fKick:       { frames:8,  poses:["idle","walk","kick","kick","kick","kick","walk","idle"] },
  dKick:       { frames:8,  poses:["idle","crouch","crouch","kick","kick","crouch","crouch","idle"] },
  airKick:     { frames:8,  poses:["jump","jump","kick","kick","kick","kick","jump","jump"] },
  skillN:      { frames:10, poses:["idle","idle","skill","skill","skill","skill","skill","skill","idle","idle"] },
  skillF:      { frames:10, poses:["idle","crouch","dash","dash","skill","skill","skill","dash","walk","idle"] },
  skillU:      { frames:10, poses:["idle","crouch","crouch","launcher","launcher","launcher","launcher","kick","idle","idle"] },
  ult:         { frames:16, poses:["idle","idle","crouch","crouch","skill","skill","skill","skill","skill","skill","skill","skill","skill","skill","idle","idle"] },
  throwMove:   { frames:8,  poses:["idle","walk","punch2","punch2","punch2","punch1","walk","idle"] },
  getupKick:   { frames:8,  poses:["crouch","crouch","kick","kick","kick","kick","crouch","idle"] },
  hurt:        { frames:5,  poses:["hurt","hurt","hurt","hurt","idle"] },
  hurtAir:     { frames:6,  poses:["hurt","hurt","hurt","hurt","hurt","hurt"] },
  knockdown:   { frames:8,  poses:["hurt","hurt","hurt","hurt","hurt","hurt","hurt","hurt"] },
  wakeup:      { frames:7,  poses:["hurt","crouch","crouch","crouch","idle","idle","idle"] },
  techRoll:    { frames:7,  poses:["crouch","crouch","dash","dash","dash","crouch","idle"] },
  ko:          { frames:10, poses:["hurt","hurt","hurt","hurt","hurt","hurt","hurt","hurt","hurt","hurt"] },
  win:         { frames:8,  loop:true,  poses:["skill","skill","idle","idle","skill","skill","idle","idle"] }
};
function clipFor(f) {
  var name = "idle", ff = (f.animT || 0) / 5; // 60Hz sim -> frame animasi tiap 5 tick = 12 fps
  switch (f.state) {
    case "walk": {
      var fwd = (f.vx || 0) * f.facing >= 0;
      name = fwd ? "walkF" : "walkB";
      ff = Math.abs(f.walkPhase || 0) / (Math.PI * 2) * 8;
      break;
    }
    case "crouch": name = "crouch"; ff = Math.min(f.stateT / 3, 3.99); break;
    case "block": case "guardCancel": name = "block"; ff = Math.min(f.stateT / 3, 3.99); break;
    case "blockstun": name = f.downHeld ? "crouch" : "blockImpact"; ff = Math.min(f.stateT / 3, 2.99); break;
    case "jump": {
      name = "jump";
      if (!f.grounded) ff = f.vy < -6 ? 1.5 : (f.vy < 2 ? 2.5 : 3.5);
      else ff = Math.min(f.stateT / 2, 0.99);
      break;
    }
    case "land": name = "land"; ff = Math.min(f.stateT / 2, 3.99); break;
    case "dash": name = (f.dashDir || f.facing) === f.facing ? "dash" : "backdash"; ff = f.stateT / 13 * 6; break;
    case "techRoll": name = "techRoll"; ff = f.stateT / 20 * 7; break;
    case "wakeup": name = "wakeup"; ff = f.stateT / 18 * 7; break;
    case "knockdown": name = "knockdown"; ff = Math.min(f.stateT / 4, 7.99); break;
    case "ko": name = "ko"; ff = Math.min(f.stateT / 6, 9.99); break;
    case "hitstun": case "wallSplat": case "thrown": name = "hurt"; ff = Math.min(f.stateT / 3, 4.99); break;
    case "airborneHit": name = "hurtAir"; ff = Math.min(f.stateT / 4, 5.99); break;
    case "win": name = "win"; ff = (f.animT || 0) / 6; break;
    case "throw": name = "throwMove"; ff = f.stateT / 22 * 8; break;
    case "attack": {
      if (f.attack) {
        var m = f.attack.move;
        name = ANIM_CLIPS[m.id] ? m.id : "light1";
        var framesN = ANIM_CLIPS[name].frames;
        var st = Math.max(1, m.startup), ac = Math.max(1, m.active), rec = Math.max(1, m.recovery);
        var t = f.attack.t, normP = 0;
        if (t < st) normP = easeOut(t / st) * 0.32;
        else if (t < st + ac) normP = 0.34 + ((t - st) / ac) * 0.34;
        else normP = 0.68 + clamp((t - st - ac) / rec, 0, 1) * 0.319;
        ff = clamp(normP, 0, .999) * framesN;
      }
      break;
    }
    default: name = "idle"; ff = (f.animT || 0) / 5;
  }
  var clip = ANIM_CLIPS[name];
  if (clip.loop) ff = ((ff % clip.frames) + clip.frames) % clip.frames;
  else ff = clamp(ff, 0, clip.frames - .001);
  f.animClip = name; f.animFrame = Math.floor(ff); f.animFrameCount = clip.frames;
  return { name:name, clip:clip, ff:ff };
}
/* Parameter badan per frame: [lean, reach, hip, bobAtas, squashY, lagBawah, ayunKaki]
   lean/reach/hip/bob dalam px dunia; lag = secondary motion rambut/coat/senjata. */
function frameParams(name, frame, frames) {
  var u = frames > 1 ? frame / (frames - 1) : 0;
  var p = { lean:0, reach:0, hip:0, bob:0, squashY:1, lag:0, leg:0, rot:0 };
  var s = Math.sin(u * Math.PI * 2), c = Math.cos(u * Math.PI * 2);
  switch (name) {
    case "idle": // napas: bahu naik-turun, berat badan geser, rambut/coat ikut terlambat
      p.bob = s * 3.2; p.lean = s * 2.4; p.hip = c * 2.2; p.squashY = 1 + s * .008; p.lag = -c * 3.4; break;
    case "walkF": case "walkB": { // langkah: pinggul bergeser, kaki mengayun bergantian
      var dir = name === "walkF" ? 1 : -1;
      p.bob = -Math.abs(Math.sin(u * Math.PI * 2)) * 3.4; p.lean = dir * (3.5 + s * 1.6);
      p.hip = s * 3.4; p.leg = Math.sin(u * Math.PI * 2) * 9; p.lag = -dir * 4 - c * 2.6; break;
    }
    case "crouch": p.bob = u * 7; p.squashY = 1 - u * .045; p.lean = u * 3; p.hip = -u * 3; break;
    case "block": p.lean = -u * 4; p.hip = -u * 3.5; p.bob = u * 2.4; p.squashY = 1 - u * .02; p.lag = u * 2; break;
    case "blockImpact": { var hit = Math.sin(u * Math.PI); p.lean = -7 * hit; p.hip = -6 * hit; p.bob = 3 * hit; p.lag = 6 * hit; break; }
    case "jump": p.lean = [2,-2,-4,0,4,3][frame] || 0; p.bob = [7,-3,-5,-2,2,6][frame] || 0;
      p.squashY = [.95,1.03,1.01,.99,.97,.95][frame] || 1; p.lag = [0,-5,-7,-3,3,5][frame] || 0;
      p.leg = [0,5,2,-3,-5,0][frame] || 0; break;
    case "land": p.bob = Math.sin(u * Math.PI) * 8; p.squashY = 1 - Math.sin(u * Math.PI) * .06; p.lag = Math.sin(u * Math.PI) * 5; break;
    case "dash": case "backdash": { var d = name === "dash" ? 1 : -1, env = Math.sin(u * Math.PI);
      p.lean = d * 11 * env; p.hip = d * 6 * env; p.bob = 4 * env; p.squashY = 1 - .035 * env;
      p.lag = -d * 11 * env; p.leg = d * 8 * env; break; }
    case "hurt": case "hurtAir": { var h = Math.sin(Math.min(u * 1.15, 1) * Math.PI);
      p.lean = -11 * h; p.hip = -8 * h; p.bob = 4 * h; p.lag = 9 * h; p.rot = -.05 * h; break; }
    case "knockdown": case "ko": { var k = easeOut(Math.min(u * 1.6, 1));
      p.rot = -1.32 * k; p.bob = 6 * k; p.lag = 8 * Math.sin(u * Math.PI); break; }
    case "wakeup": p.bob = (1 - u) * 9; p.squashY = 1 - (1 - u) * .05; p.lean = (1 - u) * 4; break;
    case "techRoll": p.rot = -Math.sin(u * Math.PI) * .5; p.bob = Math.sin(u * Math.PI) * 5; p.lag = -8 * Math.sin(u * Math.PI); break;
    case "win": p.bob = s * 2.6; p.lean = s * 2; p.lag = -c * 3; break;
    default: { // semua serangan: anticipation -> active -> follow-through -> recovery
      var ant = u < .3 ? Math.sin(u / .3 * Math.PI * .5) : 0;
      var act = u >= .3 && u < .62 ? Math.sin((u - .3) / .32 * Math.PI) : 0;
      var rec = u >= .62 ? 1 - (u - .62) / .38 : 0;
      var power = name === "ult" ? 1.7 : (name.indexOf("skill") === 0 ? 1.35 :
        (name === "heavy" || name === "dKick" || name === "airKick" ? 1.25 : 1));
      p.lean = (-6 * ant + 13 * act + 4 * rec) * power;
      p.reach = (-7 * ant + 17 * act + 5 * rec) * power;
      p.hip = (-4 * ant + 7 * act + 2 * rec) * power;
      p.bob = (5 * ant - 2 * act + 2 * rec) * power;
      p.squashY = 1 - .03 * ant * power + .012 * act;
      p.lag = (7 * ant - 12 * act - 4 * rec) * power;
      p.leg = (name.indexOf("Kick") > 0 || name === "heavy" || name === "dKick") ? 10 * act * power : 3 * act;
    }
  }
  return p;
}
function spritePoseFor(f) {
  var c = clipFor(f);
  return c.clip.poses[c.clip.poses.length ? Math.min(f.animFrame, c.clip.poses.length - 1) : 0] || "idle";
}
/* Sequence frame sungguhan per gerakan, dipacking menjadi texture
   atlas per karakter: 6 halaman WebP 2048px berisi 238 frame
   ter-trim (skala 0,85) + metadata [halaman,x,y,w,h,anchorX,anchorY,
   pose]. Dulu 238 file terpisah per fighter di-decode/di-upload saat
   pertama kali digambar di tengah fight — sumber utama patah-patah.
   Sekarang atlas di-preload + decode saat versus dan teksturnya
   di-upload ke GPU sebelum fight dimulai (warmAtlasTextures). */
var ATLAS_SCALE = .85;
var ATLAS_META={yuki:{pages:6,clips:{idle:[[0,1404,374,167,360,79.0,359.6,0],[0,554,374,167,361,79.0,361.2,0],[0,725,374,167,361,79.0,361.2,0],[0,1575,374,167,360,79.0,360.4,0],[1,1712,2,167,359,79.0,358.7,0],[1,344,366,167,358,79.0,357.8,0],[1,2,366,167,359,79.0,358.7,0],[0,1746,374,167,360,79.0,359.6,0]],walkF:[[1,1431,729,204,354,95.2,355.3,1],[0,2,740,167,360,79.0,360.4,0],[1,1639,729,202,354,93.5,356.1,1],[0,173,740,167,360,79.0,360.4,0],[1,2,1089,204,354,96.0,355.3,1],[0,896,374,167,361,79.0,361.2,0],[1,210,1089,205,354,96.9,356.1,1],[0,344,740,167,360,79.0,359.6,0]],walkB:[[0,515,740,167,360,79.0,359.6,0],[1,419,1089,202,354,94.3,356.1,1],[0,1067,374,167,361,79.0,361.2,0],[1,625,1089,203,354,95.2,355.3,1],[0,686,740,167,360,79.0,360.4,0],[1,832,1089,205,354,96.9,356.1,1],[0,857,740,167,360,79.0,360.4,0],[1,1207,1089,204,353,96.0,354.4,1]],crouch:[[0,1028,740,167,360,79.0,359.6,0],[5,903,2,192,284,87.5,285.6,6],[5,582,294,192,279,87.5,280.5,6],[5,2,578,191,274,87.5,275.4,6]],block:[[0,1199,740,167,360,79.0,359.6,0],[0,1370,740,162,360,81.6,359.6,7],[1,1771,366,162,357,81.6,357.0,7],[1,1041,1089,162,354,81.6,354.4,7]],blockImpact:[[0,1382,2,162,362,81.6,362.1,7],[0,1238,374,162,361,81.6,361.2,7],[0,1548,2,162,362,81.6,362.1,7]],jump:[[5,583,578,194,272,87.5,273.7,6],[4,293,656,156,311,70.5,312.8,8],[4,453,656,156,305,72.2,306.8,8],[4,479,980,155,298,68.8,300.1,8],[4,1626,980,154,292,64.6,293.2,8],[5,383,578,196,273,87.5,274.6,6]],land:[[4,512,1581,193,288,87.5,289.8,6],[5,781,578,194,272,87.5,273.7,6],[3,317,1404,167,339,79.0,339.1,0],[0,1536,740,167,360,79.0,359.6,0]],dash:[[4,709,1581,193,288,87.5,289.8,6],[4,996,980,314,294,160.7,295.8,9],[4,840,1285,317,291,159.8,292.4,9],[4,1161,1285,317,291,159.8,292.4,9],[3,1069,705,203,345,94.3,346.8,1],[0,1707,740,167,360,79.0,359.6,0]],backdash:[[0,1714,2,162,362,81.6,362.1,7],[4,1314,980,308,294,163.2,295.8,9],[4,1482,1285,306,291,164.9,292.4,9],[4,2,1581,306,291,164.9,292.4,9],[3,1276,705,205,345,96.9,346.8,1],[0,1878,740,167,360,79.0,359.6,0]],light1:[[0,2,1104,167,360,79.0,359.6,0],[2,757,715,167,349,79.9,349.3,0],[1,1415,1089,361,353,140.2,352.8,2],[2,928,715,361,349,151.3,349.3,2],[2,1432,1070,361,348,152.2,348.5,2],[0,173,1104,167,360,79.0,359.6,0]],light2:[[2,2,1423,362,348,155.5,348.5,2],[2,1293,715,167,349,79.9,349.3,0],[2,337,359,328,351,134.3,351.9,3],[2,368,1423,318,348,135.2,348.5,3],[3,1455,2,317,347,135.2,347.6,3],[0,344,1104,167,360,79.0,359.6,0]],light3:[[3,2,354,314,347,135.2,347.6,3],[2,1464,715,167,349,79.9,349.3,0],[2,669,359,328,351,134.3,351.9,3],[2,690,1423,318,348,135.2,348.5,3],[2,1012,1423,361,348,152.2,348.5,2],[0,515,1104,167,360,79.0,359.6,0]],fPunch:[[0,686,1104,167,360,79.0,359.6,0],[4,2,1285,306,292,163.2,294.1,9],[1,2,1447,361,353,140.2,352.8,2],[2,1635,715,361,349,151.3,349.3,2],[2,1377,1423,361,348,152.2,348.5,2],[0,857,1104,167,360,79.0,359.6,0]],dPunch:[[4,906,1581,193,288,87.5,289.8,6],[5,1675,2,187,280,88.4,281.3,6],[4,312,1285,206,292,85.8,293.2,6],[4,312,1581,196,289,87.5,290.7,6],[4,1103,1581,196,288,87.5,289.8,6],[4,1303,1581,193,288,87.5,289.8,6]],airPunch:[[4,1223,656,155,301,67.1,302.6,8],[4,522,1285,155,292,74.0,293.2,8],[1,367,1447,361,353,140.2,352.8,2],[2,2,1070,361,349,151.3,349.3,2],[4,1382,656,155,301,64.6,302.6,8],[4,1541,656,155,301,67.1,302.6,8]],heavy:[[0,1028,1104,167,360,79.0,359.6,0],[5,2,294,187,280,88.4,281.3,6],[5,1165,294,184,276,88.4,277.9,6],[0,2,2,272,368,90.1,369.8,5],[0,555,2,272,366,101.1,367.2,5],[0,2,374,272,362,106.2,363.8,5],[1,732,1447,310,353,104.5,354.4,4],[0,1199,1104,167,360,79.0,359.6,0]],fKick:[[0,1370,1104,167,360,79.0,359.6,0],[3,1485,705,205,345,96.9,346.8,1],[3,1656,1055,311,341,114.8,342.6,4],[1,515,366,310,358,90.1,359.6,4],[1,173,729,311,355,99.5,357.0,4],[1,1046,1447,311,353,103.7,354.4,4],[1,1361,1447,204,353,95.2,354.4,1],[0,1541,1104,167,360,79.0,359.6,0]],dKick:[[0,1712,1104,167,360,79.0,359.6,0],[5,193,294,187,280,88.4,281.3,6],[5,1353,294,184,276,88.4,277.9,6],[1,829,366,310,358,85.8,359.6,4],[1,488,729,310,355,96.9,357.0,4],[4,1500,1581,196,288,86.7,289.8,6],[4,1700,1581,195,288,87.5,289.8,6],[0,2,1468,167,360,79.0,359.6,0]],airKick:[[4,1700,656,155,301,67.1,302.6,8],[4,681,1285,155,292,74.0,294.1,8],[3,488,1404,311,337,116.5,339.1,4],[1,1143,366,310,358,85.8,359.6,4],[1,802,729,310,355,96.9,357.0,4],[1,1569,1447,311,353,102.8,354.4,4],[4,1859,656,155,301,65.5,302.6,8],[4,2,980,155,301,67.1,302.6,8]],skillN:[[0,173,1468,167,360,79.0,359.6,0],[2,1001,359,167,351,79.9,351.1,0],[3,1116,1404,343,332,131.8,333.2,10],[3,2,2,359,348,130.9,349.3,10],[2,1172,359,373,351,130.0,352.8,10],[2,367,1070,365,349,130.9,351.1,10],[3,2,1055,357,345,130.9,346.8,10],[3,1030,354,354,346,130.9,347.6,10],[0,344,1468,167,360,79.0,359.6,0],[0,515,1468,167,360,79.0,359.6,0]],skillF:[[0,686,1468,167,360,79.0,359.6,0],[5,1099,2,188,281,88.4,283.1,6],[5,2,2,304,288,164.0,289.8,9],[4,613,656,317,303,160.7,304.3,9],[2,1549,359,373,351,130.0,352.8,10],[2,736,1070,365,349,130.9,351.1,10],[3,363,1055,357,345,130.9,346.8,10],[4,161,980,314,301,160.7,302.6,9],[2,2,2,204,353,95.2,354.4,1],[0,857,1468,167,360,79.0,359.6,0]],skillU:[[0,1028,1468,167,360,79.0,359.6,0],[5,1291,2,188,281,88.4,283.1,6],[5,1541,294,184,276,88.4,277.9,6],[0,1107,2,271,365,102.8,366.3,5],[0,278,2,273,368,88.4,369.8,5],[0,831,2,272,366,96.9,368.1,5],[0,278,374,272,362,105.4,363.8,5],[2,210,2,311,353,103.7,354.4,4],[0,1199,1468,167,360,79.0,359.6,0],[0,1370,1468,167,360,79.0,359.6,0]],ult:[[0,1541,1468,167,360,79.0,359.6,0],[2,525,2,167,353,79.0,352.8,0],[5,778,294,185,278,88.4,279.6,6],[5,197,578,182,274,88.4,275.4,6],[3,1463,1404,339,326,131.8,328.1,10],[3,365,2,360,348,130.9,349.3,10],[2,2,715,375,351,130.0,352.8,10],[2,1390,2,380,352,130.0,353.6,10],[2,381,715,372,350,130.0,351.9,10],[3,729,2,356,348,130.9,349.3,10],[3,724,1055,358,345,130.9,346.8,10],[3,1086,1055,357,345,130.9,346.8,10],[3,1388,354,355,346,130.9,347.6,10],[3,2,705,354,346,130.9,347.6,10],[0,1712,1468,167,360,79.0,359.6,0],[1,2,2,167,360,79.0,359.6,0]],throwMove:[[1,173,2,167,360,79.0,359.6,0],[3,1447,1055,205,345,96.9,346.8,1],[3,803,1404,309,335,136.0,335.8,3],[2,2,359,331,352,134.3,352.8,3],[2,1105,1070,323,349,135.2,350.2,3],[3,1089,2,362,348,151.3,348.5,2],[2,696,2,204,353,95.2,354.4,1],[1,344,2,167,360,79.0,359.6,0]],getupKick:[[5,310,2,193,288,87.5,289.8,6],[5,1483,2,188,281,88.4,283.1,6],[3,2,1404,311,341,114.8,342.6,4],[1,1457,366,310,358,90.1,359.6,4],[1,1116,729,311,355,99.5,357.0,4],[2,904,2,311,353,103.7,354.4,4],[5,507,2,195,288,87.5,289.8,6],[1,515,2,167,360,79.0,359.6,0]],hurt:[[4,220,2,285,321,120.7,323.0,11],[4,291,331,292,320,131.8,320.4,11],[4,587,331,294,320,134.3,319.6,11],[4,509,2,289,321,126.6,322.1,11],[1,686,2,167,360,79.0,359.6,0]],hurtAir:[[4,802,2,285,321,120.7,323.0,11],[4,885,331,292,320,130.0,320.4,11],[4,1181,331,294,320,134.3,319.6,11],[4,1479,331,293,320,132.6,320.4,11],[4,2,656,287,320,124.1,322.1,11],[4,1091,2,285,321,120.7,323.0,11]],knockdown:[[4,1380,2,285,321,120.7,323.0,11],[5,1344,578,368,241,269.4,225.2,11],[5,1060,1235,358,182,312.8,165.8,11],[5,372,856,348,185,323.0,169.2,11],[5,724,856,344,185,323.8,169.2,11],[5,1072,856,345,185,324.7,169.2,11],[5,1421,856,345,185,324.7,169.2,11],[5,2,1046,346,185,325.6,169.2,11]],wakeup:[[4,934,656,285,303,119.8,304.3,11],[5,1729,294,195,275,87.5,276.2,6],[5,967,294,194,277,87.5,278.8,6],[5,384,294,194,280,87.5,282.2,6],[2,1219,2,167,353,79.0,352.8,0],[1,2,729,167,356,79.0,356.1,0],[1,857,2,167,360,79.0,359.6,0]],techRoll:[[5,706,2,193,288,87.5,289.8,6],[4,638,980,175,296,109.6,294.1,6],[3,1806,1404,214,325,164.0,302.6,9],[4,1669,2,206,321,171.7,299.2,9],[4,2,2,214,325,164.0,302.6,9],[4,817,980,175,296,109.6,294.1,6],[1,1028,2,167,360,79.0,359.6,0]],ko:[[4,2,331,285,321,120.7,323.0,11],[5,979,578,361,268,246.5,251.6,11],[5,2,856,366,186,302.6,170.0,11],[5,702,1235,354,184,317.9,168.3,11],[5,352,1046,348,185,323.0,169.2,11],[5,704,1046,344,185,323.8,169.2,11],[5,1052,1046,345,185,324.7,169.2,11],[5,1401,1046,345,185,324.7,169.2,11],[5,2,1235,346,185,325.6,169.2,11],[5,352,1235,346,185,325.6,169.2,11]],win:[[3,360,705,350,346,131.8,347.6,10],[3,714,705,351,346,130.9,347.6,10],[1,173,366,167,359,79.0,358.7,0],[1,1199,2,167,360,79.0,359.6,0],[3,320,354,352,347,131.8,348.5,10],[3,676,354,350,347,131.8,348.5,10],[1,1370,2,167,360,79.0,360.4,0],[1,1541,2,167,360,79.0,359.6,0]]}},caramel:{pages:6,clips:{idle:[[1,2,343,229,335,88.4,336.6,0],[0,1490,1477,230,337,88.4,338.3,0],[0,1724,1477,231,337,89.2,338.3,0],[1,470,2,231,336,90.1,337.4,0],[2,471,2,230,334,90.1,335.8,0],[2,2,341,230,333,90.1,334.9,0],[2,705,2,229,334,89.2,335.8,0],[1,235,343,229,335,88.4,336.6,0]],walkF:[[3,267,2,262,320,135.2,322.1,1],[1,705,2,227,336,84.1,337.4,0],[2,695,1678,264,321,127.5,323.0,1],[1,936,2,230,336,85.8,337.4,0],[2,963,1678,262,321,137.7,323.0,1],[1,2,2,235,337,96.0,338.3,0],[2,1229,1678,261,321,140.2,323.0,1],[1,468,343,230,335,89.2,336.6,0]],walkB:[[1,702,343,230,335,90.1,336.6,0],[2,1494,1678,263,321,130.9,323.0,1],[1,241,2,225,337,84.1,338.3,0],[2,1761,1678,263,321,132.6,323.0,1],[1,1170,2,234,336,92.6,337.4,0],[3,2,2,261,321,141.9,323.0,1],[1,1408,2,234,336,95.2,337.4,0],[3,533,2,262,320,136.0,322.1,1]],crouch:[[1,936,343,230,335,89.2,336.6,0],[4,646,1570,298,237,120.7,238.8,6],[5,1210,2,298,234,120.7,235.4,6],[5,1210,241,298,230,121.5,231.2,6]],block:[[1,1170,343,230,335,89.2,336.6,0],[0,489,1477,157,354,85.8,356.1,7],[0,650,1477,157,352,86.7,353.6,7],[0,811,1477,159,349,88.4,351.1,7]],blockImpact:[[0,1812,1112,157,357,85.0,358.7,7],[0,324,1477,161,356,90.1,357.8,7],[0,2,1477,157,357,85.0,358.7,7]],jump:[[5,606,477,298,228,120.7,229.5,6],[4,657,558,318,254,134.3,255.8,8],[4,979,558,317,249,136.0,250.8,8],[4,1591,829,317,244,137.7,245.7,8],[4,324,1570,318,238,138.5,239.7,8],[5,304,477,298,229,120.7,230.3,6]],land:[[4,304,1079,298,241,120.7,243.1,6],[5,908,477,298,228,120.7,229.5,6],[3,646,327,232,315,89.2,317.1,0],[1,1404,343,230,335,89.2,336.6,0]],dash:[[4,606,1079,298,241,120.7,243.1,6],[4,1033,2,324,271,131.8,272.8,9],[4,909,285,322,267,128.3,268.6,9],[4,1235,285,322,267,128.3,268.6,9],[3,882,327,264,314,130.0,315.3,1],[1,1638,343,230,335,89.2,336.6,0]],backdash:[[0,163,1477,157,357,85.0,358.7,7],[4,1361,2,326,271,141.9,272.8,9],[4,1561,285,326,267,144.5,268.6,9],[4,2,558,326,267,144.5,268.6,9],[3,1150,327,261,314,140.2,315.3,1],[1,2,682,230,335,89.2,336.6,0]],light1:[[1,236,682,230,335,89.2,336.6,0],[2,2,1678,227,325,92.6,326.4,0],[3,1624,650,364,289,125.8,290.7,2],[3,744,1256,359,286,130.0,288.1,2],[3,1107,1256,359,286,130.9,287.3,2],[1,470,682,230,335,89.2,336.6,0]],light2:[[3,1470,1256,357,286,131.8,287.3,2],[2,233,1678,227,325,92.6,326.4,0],[3,862,650,377,291,126.6,292.4,3],[3,1114,963,369,288,127.5,289.8,3],[3,2,1256,368,287,127.5,289.0,3],[1,704,682,230,335,89.2,336.6,0]],light3:[[3,374,1256,366,287,127.5,289.0,3],[2,464,1678,227,325,92.6,326.4,0],[3,1243,650,377,291,126.6,292.4,3],[3,1487,963,369,288,127.5,289.8,3],[3,2,1547,359,286,130.9,287.3,2],[1,938,682,230,335,89.2,336.6,0]],fPunch:[[1,1172,682,230,335,89.2,336.6,0],[4,2,285,323,269,140.2,270.3,9],[3,2,963,364,289,125.8,290.7,2],[3,365,1547,359,286,130.0,288.1,2],[3,728,1547,359,286,130.9,287.3,2],[1,1406,682,230,335,89.2,336.6,0]],dPunch:[[4,908,1079,298,241,120.7,243.1,6],[4,1250,1570,298,235,122.4,236.3,6],[4,1287,829,300,245,117.3,246.5,6],[4,2,1079,298,242,119.8,243.9,6],[4,1210,1079,299,241,120.7,243.1,6],[4,1513,1079,298,241,120.7,243.1,6]],airPunch:[[4,1300,558,317,246,136.0,247.3,8],[4,1513,1325,318,239,139.4,240.5,8],[3,370,963,364,289,125.8,290.7,2],[3,1091,1547,359,286,130.0,288.1,2],[4,1621,558,318,246,135.2,247.3,8],[4,2,829,317,246,136.0,247.3,8]],heavy:[[1,1640,682,230,335,89.2,336.6,0],[4,1552,1570,298,235,122.4,236.3,6],[5,304,241,298,231,123.2,232.9,6],[0,266,2,259,375,97.8,375.7,5],[0,793,2,259,372,108.0,373.1,5],[0,1319,2,258,370,112.2,370.6,5],[2,2,678,318,330,134.3,331.5,4],[1,2,1021,230,335,89.2,336.6,0]],fKick:[[1,236,1021,230,335,89.2,336.6,0],[3,1415,327,261,313,137.7,314.5,1],[3,1600,2,318,319,142.8,320.4,4],[2,938,2,319,334,121.5,335.8,4],[2,236,341,318,332,129.2,334.1,4],[2,324,678,318,330,132.6,331.5,4],[3,799,2,263,320,134.3,322.1,1],[1,470,1021,230,335,89.2,336.6,0]],dKick:[[1,704,1021,230,335,89.2,336.6,0],[5,2,2,298,235,122.4,236.3,6],[5,606,241,298,231,123.2,232.9,6],[1,938,1021,318,335,117.3,336.6,4],[2,558,341,318,332,127.5,334.1,4],[4,2,1325,298,241,119.8,243.1,6],[4,304,1325,299,241,120.7,243.1,6],[1,1260,1021,230,335,89.2,336.6,0]],airKick:[[4,323,829,317,246,136.0,247.3,8],[4,2,1570,318,239,139.4,240.5,8],[3,324,327,318,317,144.5,317.9,4],[1,1494,1021,318,335,117.3,336.6,4],[2,880,341,318,332,127.5,334.1,4],[2,646,678,318,330,131.8,331.5,4],[4,644,829,318,246,135.2,247.3,8],[4,966,829,317,246,136.0,247.3,8]],skillN:[[1,1816,1021,230,335,89.2,336.6,0],[2,1746,1346,228,326,92.6,328.1,0],[0,974,1477,254,347,125.8,348.5,10],[0,2,382,255,361,111.3,363.8,10],[0,261,382,255,361,97.8,363.8,10],[0,520,382,255,361,105.4,363.8,10],[0,779,382,255,361,113.0,363.8,10],[0,1038,382,255,361,114.8,363.8,10],[1,2,1360,231,335,88.4,336.6,0],[1,237,1360,230,335,89.2,336.6,0]],skillF:[[1,471,1360,230,335,89.2,336.6,0],[5,304,2,298,235,122.4,237.2,6],[4,332,558,321,265,141.1,266.9,9],[4,2,2,327,279,132.6,280.5,9],[0,1297,382,255,361,97.8,363.8,10],[0,1556,382,255,361,105.4,363.8,10],[0,2,747,255,361,113.0,363.8,10],[4,703,2,326,276,134.3,277.9,9],[3,1066,2,263,320,134.3,322.1,1],[1,705,1360,230,335,89.2,336.6,0]],skillU:[[1,939,1360,230,335,89.2,336.6,0],[5,606,2,298,235,122.4,237.2,6],[5,908,241,298,231,123.2,232.9,6],[0,1056,2,259,371,109.6,372.3,5],[0,2,2,260,376,96.0,376.6,5],[0,529,2,260,373,104.5,374.0,5],[0,1581,2,259,369,111.3,369.8,5],[2,968,678,318,330,132.6,331.5,4],[1,1173,1360,231,335,88.4,336.6,0],[1,1408,1360,230,335,89.2,336.6,0]],ult:[[1,1642,1360,230,335,89.2,336.6,0],[2,1585,1012,229,328,91.8,329.8,0],[5,1512,2,298,233,123.2,234.6,6],[5,1512,241,298,230,123.2,231.2,6],[0,1232,1477,254,342,128.3,343.4,10],[0,261,747,255,361,109.6,363.8,10],[0,520,747,256,361,96.9,363.8,10],[0,780,747,256,361,92.6,363.8,10],[0,1040,747,255,361,98.6,363.8,10],[0,1299,747,255,361,113.0,363.8,10],[0,1553,1112,255,360,111.3,362.9,10],[0,1558,747,255,361,113.0,363.8,10],[0,2,1112,255,361,113.9,363.8,10],[0,261,1112,255,361,115.6,363.8,10],[1,2,1699,231,335,89.2,336.6,0],[1,237,1699,230,335,89.2,336.6,0]],throwMove:[[1,471,1699,230,335,89.2,336.6,0],[3,1680,327,261,313,137.7,314.5,1],[4,333,2,366,279,134.3,279.6,3],[3,480,650,378,292,126.6,293.2,3],[3,738,963,372,289,127.5,290.7,3],[3,1454,1547,359,286,130.0,287.3,2],[3,1333,2,263,320,134.3,322.1,1],[1,705,1699,230,335,89.2,336.6,0]],getupKick:[[4,607,1325,298,241,120.7,243.1,6],[4,948,1570,298,236,122.4,238.0,6],[3,2,327,318,319,142.8,320.4,4],[2,1261,2,319,334,121.5,335.8,4],[2,1202,341,318,332,129.2,334.1,4],[2,1290,678,318,330,132.6,331.5,4],[4,909,1325,298,241,120.7,243.1,6],[1,939,1699,230,335,89.2,336.6,0]],hurt:[[2,1818,1012,223,328,127.5,329.8,11],[2,1612,678,220,330,139.4,328.1,11],[2,2,1012,219,330,141.9,327.2,11],[2,673,1012,222,329,134.3,328.9,11],[1,1173,1699,230,335,89.2,336.6,0]],hurtAir:[[2,2,1346,223,328,127.5,329.8,11],[2,899,1012,221,329,137.7,328.1,11],[2,225,1012,220,330,142.8,327.2,11],[2,449,1012,220,330,140.2,328.1,11],[2,1124,1012,223,329,131.8,329.8,11],[2,229,1346,223,328,127.5,329.8,11]],knockdown:[[2,456,1346,223,328,127.5,329.8,11],[4,1691,2,257,271,256.7,251.6,11],[5,1480,477,278,195,299.2,175.1,11],[5,293,711,297,169,317.1,149.6,11],[5,896,711,301,162,320.4,142.8,11],[5,1201,711,301,162,320.4,141.9,11],[5,1506,711,302,162,321.3,141.9,11],[5,918,899,303,161,322.1,141.1,11]],wakeup:[[3,2,650,224,309,126.6,311.1,11],[5,2,477,298,230,120.7,232.0,6],[5,2,241,298,232,120.7,233.8,6],[5,908,2,298,235,120.7,236.3,6],[2,1351,1012,230,329,89.2,330.6,0],[2,1524,341,230,332,89.2,333.2,0],[1,1407,1699,230,335,89.2,336.6,0]],techRoll:[[4,1211,1325,298,241,120.7,243.1,6],[4,329,285,286,268,130.9,248.2,6],[2,683,1346,278,328,195.5,293.2,9],[2,965,1346,268,328,202.3,293.2,9],[2,1237,1346,278,328,195.5,293.2,9],[4,619,285,286,268,130.9,248.2,6],[1,1641,1699,230,335,89.2,336.6,0]],ko:[[2,1519,1346,223,328,127.5,329.8,11],[3,230,650,246,294,236.3,274.6,11],[5,1210,477,266,223,285.6,203.2,11],[5,2,711,287,184,308.6,164.0,11],[5,594,711,298,167,317.9,147.9,11],[5,2,899,301,162,320.4,142.8,11],[5,307,899,301,162,320.4,141.9,11],[5,612,899,302,162,321.3,141.9,11],[5,1225,899,302,161,321.3,141.1,11],[5,1531,899,303,161,322.1,141.1,11]],win:[[0,520,1112,254,361,118.1,363.8,10],[0,778,1112,254,361,117.3,363.8,10],[2,1584,2,231,334,89.2,335.8,0],[2,2,2,231,335,89.2,336.6,0],[0,1036,1112,255,361,117.3,363.8,10],[0,1295,1112,254,361,118.1,363.8,10],[1,1646,2,229,336,90.1,337.4,0],[2,237,2,230,335,90.1,336.6,0]]}},han:{pages:6,clips:{idle:[[0,829,737,204,354,84.1,355.3,0],[0,2,737,203,355,82.5,357.0,0],[0,209,737,202,355,81.6,357.0,0],[0,1037,737,201,354,82.5,356.1,0],[1,1244,718,201,353,83.3,354.4,0],[1,2,1076,203,352,85.0,353.6,0],[1,1449,718,204,353,85.0,354.4,0],[0,1242,737,204,354,84.1,355.3,0]],walkF:[[2,1031,971,254,302,136.8,303.4,1],[0,1450,737,204,354,81.6,356.1,0],[2,1482,656,257,303,132.6,304.3,1],[0,1658,737,203,354,80.8,356.1,0],[2,1743,656,253,303,138.5,304.3,1],[0,415,737,201,355,85.0,357.0,0],[2,2,971,252,303,140.2,304.3,1],[0,2,1096,203,354,84.1,355.3,0]],walkB:[[0,209,1096,203,354,85.0,355.3,0],[2,258,971,255,303,134.3,304.3,1],[0,620,737,205,355,83.3,357.0,0],[2,517,971,254,303,135.2,304.3,1],[0,416,1096,202,354,83.3,356.1,0],[2,775,971,252,303,141.1,304.3,1],[0,622,1096,202,354,85.0,356.1,0],[2,1289,971,254,302,137.7,303.4,1]],crouch:[[0,828,1096,203,354,83.3,355.3,0],[4,1208,1230,293,231,141.1,232.9,6],[4,1191,1704,293,228,141.1,229.5,6],[5,893,234,294,224,141.9,225.2,6]],block:[[0,1035,1096,203,354,83.3,355.3,0],[1,1619,1432,246,333,119.8,334.9,7],[2,2,2,245,332,119.8,333.2,7],[2,251,2,245,329,120.7,330.6,7]],blockImpact:[[1,414,1432,246,336,119.0,337.4,7],[1,1164,1432,245,335,121.5,336.6,7],[1,664,1432,246,336,119.0,337.4,7]],jump:[[5,300,463,294,223,141.1,224.4,6],[0,2,377,232,356,114.8,357.8,8],[0,238,377,231,356,116.5,357.8,8],[0,1242,1096,237,354,118.1,355.3,8],[1,1306,1076,243,345,118.1,346.8,8],[5,598,463,294,223,141.1,224.4,6]],land:[[4,1210,746,293,235,141.1,237.2,6],[5,896,463,294,222,141.1,223.5,6],[1,1413,1432,202,334,81.6,334.9,0],[0,1483,1096,203,354,83.3,355.3,0]],dash:[[4,1507,746,293,235,141.1,237.2,6],[4,1505,1230,290,231,148.8,232.9,9],[4,1488,1704,290,228,146.2,229.5,9],[5,2,2,290,228,146.2,229.5,9],[2,1098,1584,255,295,133.4,296.6,1],[0,1690,1096,203,354,83.3,355.3,0]],backdash:[[1,914,1432,246,336,119.0,337.4,7],[4,2,1469,292,231,158.1,232.9,9],[5,296,2,293,228,161.5,229.5,9],[5,593,2,293,228,161.5,229.5,9],[2,1357,1584,252,295,140.2,296.6,1],[0,2,1454,203,354,83.3,355.3,0]],light1:[[0,209,1454,203,354,83.3,355.3,0],[1,1760,1076,202,344,88.4,345.1,0],[3,873,876,367,275,147.9,276.2,2],[3,2,1163,360,272,148.8,273.7,2],[3,1094,1163,360,271,148.8,272.8,2],[0,416,1454,203,354,83.3,355.3,0]],light2:[[3,1458,1163,358,271,148.8,272.8,2],[1,2,1432,202,344,88.4,345.1,0],[2,2,1584,363,297,153.0,298.3,3],[3,258,2,354,294,153.0,295.8,3],[3,974,2,354,293,153.0,294.9,3],[0,623,1454,203,354,83.3,355.3,0]],light3:[[3,1332,2,352,293,153.0,294.9,3],[1,208,1432,202,344,88.4,345.1,0],[2,369,1584,363,297,153.0,298.3,3],[3,616,2,354,294,153.0,295.8,3],[3,2,1439,360,271,148.8,272.8,2],[0,830,1454,203,354,83.3,355.3,0]],fPunch:[[0,1037,1454,203,354,83.3,355.3,0],[4,298,1469,291,230,158.1,231.2,9],[3,1244,876,367,275,147.9,276.2,2],[3,366,1163,360,272,148.8,273.7,2],[3,366,1439,360,271,148.8,272.8,2],[0,1244,1454,203,354,83.3,355.3,0]],dPunch:[[4,2,991,293,235,141.1,237.2,6],[4,2,1704,293,229,142.8,230.3,6],[4,614,746,296,237,137.7,239.7,6],[4,299,991,294,235,140.2,238.0,6],[4,597,991,293,235,140.2,237.2,6],[4,894,991,293,235,141.1,237.2,6]],airPunch:[[0,473,377,237,356,116.5,357.8,8],[1,828,1076,235,346,119.0,347.6,8],[3,1615,876,367,275,147.9,276.2,2],[3,730,1163,360,272,148.8,273.7,2],[0,714,377,239,356,115.6,357.8,8],[0,957,377,237,356,116.5,357.8,8]],heavy:[[0,1451,1454,203,354,83.3,355.3,0],[4,299,1704,293,229,142.8,230.3,6],[5,2,234,293,225,143.7,226.9,6],[0,2,2,282,371,130.9,373.1,5],[0,288,2,274,371,130.9,373.1,5],[0,566,2,269,371,130.9,373.1,5],[2,1482,338,366,311,152.2,312.8,4],[0,1658,1454,203,354,83.3,355.3,0]],fKick:[[1,2,2,203,354,83.3,355.3,0],[2,1613,1584,252,295,138.5,296.6,1],[2,520,1278,366,301,159.8,302.6,4],[2,500,2,366,315,141.1,317.1,4],[2,2,338,366,314,147.9,315.3,4],[2,2,656,366,311,151.3,312.8,4],[2,1547,971,255,302,136.8,303.4,1],[1,209,2,203,354,83.3,355.3,0]],dKick:[[1,416,2,203,354,83.3,355.3,0],[4,596,1704,293,229,142.8,230.3,6],[5,299,234,293,225,143.7,226.9,6],[2,870,2,365,315,137.7,317.1,4],[2,372,338,366,314,146.2,315.3,4],[4,1191,991,294,235,140.2,237.2,6],[4,1489,991,294,235,141.1,237.2,6],[1,623,2,203,354,83.3,355.3,0]],airKick:[[0,1198,377,237,356,116.5,357.8,8],[1,1067,1076,235,346,119.0,347.6,8],[2,1260,1278,366,298,161.5,300.1,4],[2,1239,2,365,315,137.7,317.1,4],[2,742,338,366,314,146.2,315.3,4],[2,372,656,366,311,150.4,312.8,4],[0,1439,377,238,356,115.6,357.8,8],[0,1681,377,237,356,116.5,357.8,8]],skillN:[[1,830,2,203,354,83.3,355.3,0],[1,1553,1076,203,345,88.4,346.8,0],[4,894,1230,310,232,158.9,233.8,10],[4,1606,2,311,244,153.0,245.7,10],[3,1206,1714,318,246,153.0,247.3,10],[4,649,2,314,245,153.0,246.5,10],[4,945,252,310,242,153.0,243.9,10],[4,1259,252,309,242,153.0,243.9,10],[1,1037,2,203,354,81.6,355.3,0],[1,1244,2,203,354,83.3,355.3,0]],skillF:[[1,1451,2,203,354,83.3,355.3,0],[4,593,1469,293,230,142.8,231.2,6],[5,1187,2,291,226,159.8,227.8,9],[4,317,746,293,238,149.6,239.7,9],[3,1528,1714,318,246,153.0,247.3,10],[4,967,2,314,245,153.0,246.5,10],[4,1572,252,310,242,153.0,243.9,10],[4,914,746,292,236,151.3,238.0,9],[2,2,1278,255,302,136.8,303.4,1],[1,1658,2,203,354,83.3,355.3,0]],skillU:[[1,2,360,203,354,83.3,355.3,0],[4,890,1469,293,230,142.8,231.2,6],[5,596,234,293,225,143.7,226.9,6],[0,839,2,272,371,130.9,373.1,5],[0,1115,2,284,371,130.9,373.1,5],[0,1403,2,276,371,130.9,373.1,5],[0,1683,2,270,371,130.9,373.1,5],[2,742,656,366,311,151.3,312.8,4],[1,209,360,203,354,81.6,355.3,0],[1,416,360,203,354,83.3,355.3,0]],ult:[[1,623,360,203,354,83.3,355.3,0],[1,416,1076,202,347,86.7,348.5,0],[5,890,2,293,227,143.7,228.7,6],[5,1191,234,293,224,144.5,225.2,6],[4,1187,1469,311,230,160.7,230.3,10],[4,2,252,312,244,153.0,245.7,10],[4,2,2,319,246,153.0,247.3,10],[4,325,2,320,246,153.0,248.2,10],[4,1285,2,317,245,153.0,246.5,10],[4,318,252,310,243,153.0,244.8,10],[4,2,746,311,241,153.0,243.1,10],[4,2,500,310,242,153.0,243.9,10],[4,316,500,309,242,153.0,243.9,10],[4,629,500,309,242,153.0,243.9,10],[1,830,360,203,354,82.5,355.3,0],[1,1037,360,203,354,83.3,355.3,0]],throwMove:[[1,1244,360,203,354,83.3,355.3,0],[3,2,2,252,295,138.5,296.6,1],[3,991,301,351,283,157.2,284.8,3],[2,1630,1278,365,298,153.0,299.2,3],[2,736,1584,358,296,153.0,297.5,3],[3,730,1439,360,271,148.8,272.8,2],[2,261,1278,255,302,136.8,303.4,1],[1,1451,360,203,354,83.3,355.3,0]],getupKick:[[4,2,1230,293,235,141.1,237.2,6],[4,1502,1469,293,230,142.8,232.0,6],[2,890,1278,366,301,159.8,302.6,4],[2,1608,2,366,315,141.1,317.1,4],[2,1112,338,366,314,147.9,315.3,4],[2,1112,656,366,311,151.3,312.8,4],[4,299,1230,294,235,141.1,237.2,6],[1,1658,360,203,354,83.3,355.3,0]],hurt:[[3,1346,301,321,283,165.8,284.8,11],[3,1688,2,326,284,180.2,286.4,11],[3,1671,301,328,283,183.6,286.4,11],[3,2,589,325,283,173.4,285.6,11],[1,2,718,203,354,83.3,355.3,0]],hurtAir:[[3,331,589,321,283,165.8,284.8,11],[3,2,301,326,284,177.7,286.4,11],[3,656,589,328,283,183.6,286.4,11],[3,332,301,327,284,181.0,286.4,11],[3,663,301,324,284,170.8,285.6,11],[3,988,589,321,283,165.8,284.8,11]],knockdown:[[3,1313,589,321,283,165.8,284.8,11],[3,1094,1439,319,269,271.1,266.1,11],[5,1488,234,294,224,277.9,203.2,11],[5,1490,463,281,207,272.0,187.0,11],[5,286,691,275,203,267.8,182.8,11],[5,565,691,275,203,267.8,182.8,11],[5,844,691,275,203,267.8,182.8,11],[5,1123,691,276,203,268.6,182.8,11]],wakeup:[[3,2,1714,321,267,164.9,268.6,11],[5,2,463,294,224,141.1,226.1,6],[5,1482,2,294,226,141.1,227.8,6],[4,893,1704,294,229,141.1,230.3,6],[1,622,1076,202,347,82.5,348.5,0],[1,209,1076,203,350,83.3,351.9,0],[1,209,718,203,354,83.3,355.3,0]],techRoll:[[4,597,1230,293,235,141.1,237.2,6],[3,634,1714,282,247,153.8,236.3,6],[3,327,876,269,282,212.5,259.2,9],[3,1638,589,271,283,222.7,260.1,9],[3,600,876,269,282,212.5,259.2,9],[3,920,1714,282,247,153.8,236.3,6],[1,416,718,203,354,83.3,355.3,0]],ko:[[3,2,876,321,283,165.8,284.8,11],[3,1417,1439,325,269,261.8,278.8,11],[3,327,1714,303,250,280.5,229.5,11],[5,1194,463,292,214,277.9,193.8,11],[5,2,691,280,207,271.1,186.2,11],[5,1403,691,275,203,267.8,182.8,11],[5,1682,691,275,203,267.8,182.8,11],[5,2,902,275,203,267.8,182.8,11],[5,281,902,276,203,268.6,182.8,11],[5,561,902,276,203,268.6,182.8,11]],win:[[4,942,500,309,242,153.8,243.9,10],[4,1255,500,308,242,153.0,243.9,10],[1,1657,718,202,353,81.6,354.4,0],[1,623,718,202,354,81.6,355.3,0],[4,1567,500,308,242,153.0,243.9,10],[4,632,252,309,243,153.8,244.8,10],[1,829,718,203,354,85.0,356.1,0],[1,1036,718,204,354,85.0,355.3,0]]}},ren:{"pages":1,"clips":{"idle":[[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0]],"walkF":[[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0],[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0],[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0],[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0]],"walkB":[[0,6,6,267,355,128.2,354,0],[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0],[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0],[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0],[0,279,6,229,355,109.9,354,1]],"crouch":[[0,6,6,267,355,128.2,354,0],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6]],"block":[[0,6,6,267,355,128.2,354,0],[0,1373,6,367,354,176.2,353,7],[0,1373,6,367,354,176.2,353,7],[0,1373,6,367,354,176.2,353,7]],"blockImpact":[[0,1373,6,367,354,176.2,353,7],[0,1373,6,367,354,176.2,353,7],[0,1373,6,367,354,176.2,353,7]],"jump":[[0,267,679,299,264,143.5,263,6],[0,6,367,220,306,105.6,305,8],[0,6,367,220,306,105.6,305,8],[0,6,367,220,306,105.6,305,8],[0,6,367,220,306,105.6,305,8],[0,267,679,299,264,143.5,263,6]],"land":[[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0]],"dash":[[0,267,679,299,264,143.5,263,6],[0,978,367,323,281,155,280,9],[0,978,367,323,281,155,280,9],[0,978,367,323,281,155,280,9],[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0]],"backdash":[[0,1373,6,367,354,176.2,353,7],[0,978,367,323,281,155,280,9],[0,978,367,323,281,155,280,9],[0,978,367,323,281,155,280,9],[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0]],"light1":[[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0],[0,232,367,367,300,176.2,299,2],[0,232,367,367,300,176.2,299,2],[0,232,367,367,300,176.2,299,2],[0,6,6,267,355,128.2,354,0]],"light2":[[0,232,367,367,300,176.2,299,2],[0,6,6,267,355,128.2,354,0],[0,514,6,333,355,159.8,354,3],[0,514,6,333,355,159.8,354,3],[0,514,6,333,355,159.8,354,3],[0,6,6,267,355,128.2,354,0]],"light3":[[0,514,6,333,355,159.8,354,3],[0,6,6,267,355,128.2,354,0],[0,514,6,333,355,159.8,354,3],[0,514,6,333,355,159.8,354,3],[0,232,367,367,300,176.2,299,2],[0,6,6,267,355,128.2,354,0]],"fPunch":[[0,6,6,267,355,128.2,354,0],[0,978,367,323,281,155,280,9],[0,232,367,367,300,176.2,299,2],[0,232,367,367,300,176.2,299,2],[0,232,367,367,300,176.2,299,2],[0,6,6,267,355,128.2,354,0]],"dPunch":[[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6]],"airPunch":[[0,6,367,220,306,105.6,305,8],[0,6,367,220,306,105.6,305,8],[0,232,367,367,300,176.2,299,2],[0,232,367,367,300,176.2,299,2],[0,6,367,220,306,105.6,305,8],[0,6,367,220,306,105.6,305,8]],"heavy":[[0,6,6,267,355,128.2,354,0],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,1155,6,212,355,101.8,354,5],[0,1155,6,212,355,101.8,354,5],[0,1155,6,212,355,101.8,354,5],[0,853,6,296,355,142.1,354,4],[0,6,6,267,355,128.2,354,0]],"fKick":[[0,6,6,267,355,128.2,354,0],[0,279,6,229,355,109.9,354,1],[0,853,6,296,355,142.1,354,4],[0,853,6,296,355,142.1,354,4],[0,853,6,296,355,142.1,354,4],[0,853,6,296,355,142.1,354,4],[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0]],"dKick":[[0,6,6,267,355,128.2,354,0],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,853,6,296,355,142.1,354,4],[0,853,6,296,355,142.1,354,4],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,6,6,267,355,128.2,354,0]],"airKick":[[0,6,367,220,306,105.6,305,8],[0,6,367,220,306,105.6,305,8],[0,853,6,296,355,142.1,354,4],[0,853,6,296,355,142.1,354,4],[0,853,6,296,355,142.1,354,4],[0,853,6,296,355,142.1,354,4],[0,6,367,220,306,105.6,305,8],[0,6,367,220,306,105.6,305,8]],"skillN":[[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0]],"skillF":[[0,6,6,267,355,128.2,354,0],[0,267,679,299,264,143.5,263,6],[0,978,367,323,281,155,280,9],[0,978,367,323,281,155,280,9],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,978,367,323,281,155,280,9],[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0]],"skillU":[[0,6,6,267,355,128.2,354,0],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,1155,6,212,355,101.8,354,5],[0,1155,6,212,355,101.8,354,5],[0,1155,6,212,355,101.8,354,5],[0,1155,6,212,355,101.8,354,5],[0,853,6,296,355,142.1,354,4],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0]],"ult":[[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0]],"throwMove":[[0,6,6,267,355,128.2,354,0],[0,279,6,229,355,109.9,354,1],[0,514,6,333,355,159.8,354,3],[0,514,6,333,355,159.8,354,3],[0,514,6,333,355,159.8,354,3],[0,232,367,367,300,176.2,299,2],[0,279,6,229,355,109.9,354,1],[0,6,6,267,355,128.2,354,0]],"getupKick":[[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,853,6,296,355,142.1,354,4],[0,853,6,296,355,142.1,354,4],[0,853,6,296,355,142.1,354,4],[0,853,6,296,355,142.1,354,4],[0,267,679,299,264,143.5,263,6],[0,6,6,267,355,128.2,354,0]],"hurt":[[0,1746,6,232,327,111.4,326,11],[0,1746,6,232,327,111.4,326,11],[0,1746,6,232,327,111.4,326,11],[0,1746,6,232,327,111.4,326,11],[0,6,6,267,355,128.2,354,0]],"hurtAir":[[0,1746,6,232,327,111.4,326,11],[0,1746,6,232,327,111.4,326,11],[0,1746,6,232,327,111.4,326,11],[0,1746,6,232,327,111.4,326,11],[0,1746,6,232,327,111.4,326,11],[0,1746,6,232,327,111.4,326,11]],"knockdown":[[0,1746,6,232,327,111.4,326,11],[0,6,679,255,275,140.3,273,11],[0,859,679,298,219,163.9,217,11],[0,1163,679,286,202,157.3,200,11],[0,1163,679,286,202,157.3,200,11],[0,1163,679,286,202,157.3,200,11],[0,1163,679,286,202,157.3,200,11],[0,1163,679,286,202,157.3,200,11]],"wakeup":[[0,1746,6,232,327,111.4,326,11],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0]],"techRoll":[[0,267,679,299,264,143.5,263,6],[0,267,679,299,264,143.5,263,6],[0,1307,367,260,281,143,279,9],[0,572,679,281,260,154.6,258,9],[0,1573,367,260,281,143,279,9],[0,267,679,299,264,143.5,263,6],[0,6,6,267,355,128.2,354,0]],"ko":[[0,1746,6,232,327,111.4,326,11],[0,6,679,255,275,140.3,273,11],[0,859,679,298,219,163.9,217,11],[0,859,679,298,219,163.9,217,11],[0,1163,679,286,202,157.3,200,11],[0,1163,679,286,202,157.3,200,11],[0,1163,679,286,202,157.3,200,11],[0,1163,679,286,202,157.3,200,11],[0,1163,679,286,202,157.3,200,11],[0,1163,679,286,202,157.3,200,11]],"win":[[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0],[0,605,367,367,300,176.2,299,10],[0,605,367,367,300,176.2,299,10],[0,6,6,267,355,128.2,354,0],[0,6,6,267,355,128.2,354,0]]}}};
var atlasState = {}; // charId -> {pages:[img], loaded, failed, ready, textures, baseTextures}
function loadSeqFor(charId) {
  if (atlasState[charId]) return;
  var st = { pages:[], loaded:0, failed:0, ready:false, textures:null, baseTextures:null };
  atlasState[charId] = st;
  var total = ATLAS_META[charId].pages;
  function settle() {
    if (st.loaded + st.failed >= total) {
      st.ready = st.failed === 0;
      if (st.ready && typeof buildAtlasTextures === "function") buildAtlasTextures(charId);
    }
  }
  for (var i = 0; i < total; i++) {
    (function (idx) {
      var img = new Image();
      img.decoding = "async";
      st.pages[idx] = img;
      img.onload = function () {
        if (img.decode) img.decode().then(function () { st.loaded++; settle(); },
          function () { st.loaded++; settle(); });
        else { st.loaded++; settle(); }
      };
      img.onerror = function () { st.failed++; settle(); };
      img.src = ASSET_BASE + "atlas/" + charId + "-" + idx + ".webp";
    })(i);
  }
}
function seqLoadCounts(charIds) {
  var done = 0, total = 0;
  charIds.forEach(function (charId) {
    var st = atlasState[charId];
    if (!st) return;
    total += st.pages.length;
    done += st.loaded;
  });
  return { done:done, total:total };
}
function seqLoadFraction(charIds) {
  var sc = seqLoadCounts(charIds);
  return sc.total ? sc.done / sc.total : 1;
}
function poly(c, points, fill, stroke, lineWidth) {
  c.beginPath();
  points.forEach(function (pt, i) {
    if (i === 0) c.moveTo(pt[0], pt[1]); else c.lineTo(pt[0], pt[1]);
  });
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lineWidth || 2; c.stroke(); }
}
function drawPageProp(c, x, y, rot, scale, pc) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(scale, scale);
  c.fillStyle = pc("#e8dfca"); c.fillRect(-15, -21, 30, 42);
  c.strokeStyle = "rgba(0,0,0,.62)"; c.lineWidth = 2; c.strokeRect(-15, -21, 30, 42);
  c.strokeStyle = "#5a4a38"; c.lineWidth = 1.5;
  c.strokeRect(-11, -17, 22, 14); c.strokeRect(-11, 1, 9, 16); c.strokeRect(2, 1, 9, 16);
  c.fillStyle = pc("#b7793f"); c.beginPath(); c.arc(0, -10, 4.2, 0, 6.29); c.fill();
  c.restore();
}
var renderAlpha = 1;
function interpX(f) {
  if (f.px === undefined || Math.abs(f.x - f.px) > 90) return f.x;
  return lerp(f.px, f.x, renderAlpha);
}
function interpY(f) {
  if (f.py === undefined || Math.abs(f.y - f.py) > 90) return f.y;
  return lerp(f.py, f.y, renderAlpha);
}
function leanTargetFor(f) { return 0; }
function updatePoseBlend(f, dtMs) {
  var c = clipFor(f);
  f.renderPose = c.clip.poses[Math.min(f.animFrame, c.clip.poses.length - 1)];
  f.poseBlend = 1;
  /* posisi telapak untuk bayangan kontak tepat di bawah kaki sprite */
  var meta = SPRITE_META[f.charId] || { stance:55 };
  var airLift = clamp((FLOOR - interpY(f)) / f.cfg.height, 0, 1);
  var liftF = airLift, liftB = airLift;
  if (c.name === "walkF" || c.name === "walkB") {
    var ph = c.ff / 8 * Math.PI * 2;
    liftF += Math.max(0, Math.sin(ph)) * .05;
    liftB += Math.max(0, -Math.sin(ph)) * .05;
  }
  f.spriteFeet = [
    { x:interpX(f) + f.facing * meta.stance, lift:liftF },
    { x:interpX(f) - f.facing * meta.stance, lift:liftB }
  ];
}
/* Gambar satu pose UTUH (fallback selagi sequence frame dimuat, dan
   untuk ghost): badan tidak dipotong; hanya offset/rotasi/squash halus
   mengelilingi titik tumpu kaki dari parameter frame. */
function drawSpritePose(c, f, pose, alphaMul, options, transform) {
  var entry = sprites[f.charId] && sprites[f.charId][pose];
  if (!entry || !entry.img.complete || !entry.img.naturalWidth) return;
  var norm = SPRITE_NORM[f.charId][pose] || [1, 224, 448];
  var sc = f.cfg.height / SPRITE_BODY_PX[f.charId] * norm[0] * (options.scale || 1);
  var prm = transform.params || { lean:0, reach:0, hip:0, bob:0, squashY:1, lag:0, leg:0, rot:0 };
  var dx = (prm.lean + prm.reach) * .55 + prm.hip * .4 + prm.lag * .3;
  var dy = f.grounded ? Math.max(0, prm.bob) * .35 : prm.bob * .6;
  c.save();
  c.translate(transform.x + f.facing * dx, transform.y + dy);
  c.scale(f.facing, 1);
  c.rotate(transform.rot + (prm.rot || 0));
  c.scale(sc, sc * (prm.squashY || 1));
  var baseAlpha = options.alpha !== undefined ? options.alpha : 1;
  var src = entry.img;
  if (options.ghostColor) {
    if (!entry.tint[options.ghostColor]) entry.tint[options.ghostColor] = tintSprite(entry.img, options.ghostColor);
    src = entry.tint[options.ghostColor];
  }
  var rim = !options.ghostColor && reflectionOn &&
    (f.flash > 0 || (f.state === "attack" && f.attack && (f.attack.move.skill || f.attack.move.ult)));
  if (rim) { c.shadowColor = f.cfg.colors.accent; c.shadowBlur = 12 / sc; }
  c.globalAlpha = baseAlpha * alphaMul;
  c.drawImage(src, -norm[1], -norm[2], 448, 448);
  if (f.flash > 0 && entry.white && !options.ghostColor) {
    c.globalAlpha = baseAlpha * alphaMul * clamp(f.flash / 7, 0, .85);
    c.drawImage(entry.white, -norm[1], -norm[2], 448, 448);
  }
  c.restore();
}
/* Arc serangan sebagai layer terpisah, tidak menutupi tubuh */
function drawAttackArc(c, f) {
  if (f.state !== "attack" || !f.attack) return;
  var m = f.attack.move, at = f.attack.t;
  if (at < m.startup - 2 || at > m.startup + m.active + 3) return;
  var u = clamp((at - (m.startup - 2)) / (m.active + 5), 0, 1);
  var kick = m.id.indexOf("Kick") > 0 || m.id === "heavy" || m.id === "dKick" || m.id === "getupKick";
  var cx = interpX(f) + f.facing * (kick ? 66 : 58);
  var cy = interpY(f) - (kick ? 128 : 205);
  var r = kick ? 118 : 92;
  c.save();
  c.translate(cx, cy); c.scale(f.facing, 1);
  c.globalAlpha = Math.sin(u * Math.PI) * .8;
  c.strokeStyle = m.skill || m.ult ? f.cfg.colors.accent : "#f2eee5";
  c.lineCap = "round";
  for (var i = 0; i < 3; i++) {
    c.lineWidth = 7 - i * 2;
    c.globalAlpha = Math.sin(u * Math.PI) * (.75 - i * .2);
    c.beginPath();
    c.arc(0, 0, r - i * 16, -1.15 + u * 1.5, -.25 + u * 1.5);
    c.stroke();
  }
  c.restore();
}
function drawSeqFrame(c, f, fr, pose, alphaMul, options, transform) {
  /* Fallback Canvas2D: gambar sub-rect atlas. fr = metadata frame. */
  var st = atlasState[f.charId];
  var img = st && st.pages[fr[0]];
  if (!img || !img.complete || !img.naturalWidth) return false;
  var norm = SPRITE_NORM[f.charId][pose] || [1, 224, 448];
  var sc = f.cfg.height / SPRITE_BODY_PX[f.charId] * norm[0] * (options.scale || 1);
  c.save();
  c.translate(transform.x, transform.y);
  c.scale(f.facing, 1);
  c.scale(sc, sc);
  var baseAlpha = options.alpha !== undefined ? options.alpha : 1;
  c.globalAlpha = baseAlpha * alphaMul;
  c.drawImage(img, fr[1], fr[2], fr[3], fr[4],
    -fr[5] / ATLAS_SCALE, -fr[6] / ATLAS_SCALE, fr[3] / ATLAS_SCALE, fr[4] / ATLAS_SCALE);
  if (f.flash > 0 && !options.ghostColor) {
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = baseAlpha * alphaMul * clamp(f.flash / 7, 0, .6);
    c.drawImage(img, fr[1], fr[2], fr[3], fr[4],
      -fr[5] / ATLAS_SCALE, -fr[6] / ATLAS_SCALE, fr[3] / ATLAS_SCALE, fr[4] / ATLAS_SCALE);
  }
  c.restore();
  return true;
}
function drawFighter(c, f, options) {
  options = options || {};
  var clip = clipFor(f);
  if (options.clip && ANIM_CLIPS[options.clip]) {
    clip = { name:options.clip, clip:ANIM_CLIPS[options.clip],
      ff:clamp(options.ff || 0, 0, ANIM_CLIPS[options.clip].frames - .001) };
  }
  var i0 = Math.floor(clip.ff), frac = clip.ff - i0;
  var i1 = clip.clip.loop ? (i0 + 1) % clip.clip.frames : Math.min(i0 + 1, clip.clip.frames - 1);
  var p0 = frameParams(clip.name, i0, clip.clip.frames);
  var p1 = frameParams(clip.name, i1, clip.clip.frames);
  var prm = {};
  ["lean","reach","hip","bob","squashY","lag","leg","rot"].forEach(function (k) {
    prm[k] = lerp(p0[k], p1[k], easeInOut(frac));
  });
  if (options.pose) prm = { lean:0, reach:0, hip:0, bob:0, squashY:1, lag:0, leg:0, rot:0 };
  var transform = {
    x: options.x !== undefined ? options.x : interpX(f),
    y: options.y !== undefined ? options.y : interpY(f), // kaki tepat di FLOOR, tanpa bob utuh
    rot: 0, params: prm
  };
  /* aura skill/ultimate di belakang badan */
  if (!options.ghostColor && !options.pose && f.state === "attack" && f.attack &&
      (f.attack.move.ult || f.attack.move.skill)) {
    var aura = f.attack.move.ult ? 1 : .55;
    var ag = c.createRadialGradient(transform.x, transform.y - f.cfg.height * .52, 20,
      transform.x, transform.y - f.cfg.height * .52, f.cfg.height * .72);
    ag.addColorStop(0, f.cfg.colors.accent);
    ag.addColorStop(1, "rgba(0,0,0,0)");
    c.save();
    c.globalAlpha = (options.alpha !== undefined ? options.alpha : 1) * .30 * aura;
    c.fillStyle = ag;
    c.beginPath();
    c.arc(transform.x, transform.y - f.cfg.height * .52, f.cfg.height * .72, 0, 6.29);
    c.fill();
    c.restore();
  }
  if (options.pose) {
    f.lastDrawnFrame = "pose:" + options.pose;
    drawSpritePose(c, f, options.pose, 1, options, transform);
    return;
  }
  var pose0 = clip.clip.poses[Math.min(i0, clip.clip.poses.length - 1)];
  var pose1 = clip.clip.poses[Math.min(i1, clip.clip.poses.length - 1)];
  var atlasClips = ATLAS_META[f.charId] && ATLAS_META[f.charId].clips[clip.name];
  var seqEntry = atlasClips && atlasClips[i0];
  var seqDrawn = false;
  if (seqEntry && !options.ghostColor) {
    // frame sequence sungguhan dari atlas, hard cut antarframe ala
    // fighting game: crossfade dua pose membuat karakter blur/ghosting.
    // Kehalusan datang dari interpolasi posisi interpX/Y, bukan blend gambar.
    var flat = { x:transform.x, y:transform.y, rot:0,
      params:{ lean:0, reach:0, hip:0, bob:0, squashY:1, lag:0, leg:0, rot:0 } };
    seqDrawn = drawSeqFrame(c, f, seqEntry, pose0, 1, options, flat);
    if (seqDrawn) {
      f.lastDrawnFrame = clip.name + "-" + i0;
      f.lastDrawnSrc = ASSET_BASE + "atlas/" + f.charId + "-" + seqEntry[0] + ".webp";
    }
  }
  if (seqDrawn) {
    /* sudah digambar dari atlas */
  } else if (pose0 !== pose1 && frac > .85) {
    f.lastDrawnFrame = clip.name + "-" + i0 + ">" + pose1;
    f.lastDrawnSrc = ASSET_BASE + "" + f.charId + "-" + pose0 + ".webp";
    drawSpritePose(c, f, pose0, 1, options, transform);
    drawSpritePose(c, f, pose1, (frac - .85) / .15, options, transform);
  } else {
    f.lastDrawnFrame = clip.name + "-" + i0 + ":" + pose0;
    f.lastDrawnSrc = ASSET_BASE + "" + f.charId + "-" + pose0 + ".webp";
    drawSpritePose(c, f, pose0, 1, options, transform);
  }
  if (!options.ghostColor) drawAttackArc(c, f);
}

/* ---------------- arena pure black Ryukomik ----------------
   Gerbang + pilar + banner R + rak/jendela studio samar, spotlight lembut,
   lantai batu/metal berperspektif dengan garis arena ungu-putih dan sheen
   refleksi. Parallax halus mengikuti kamera (lapisan jauh bergerak lambat). */
var bgRng = mulberry32(987654321);
var bgStaticOnly = false; // true saat prerender tekstur arena statis
var bgEmbers = [], bgCracks = [], bgTiles = [];
(function buildArenaDetails() {
  var i;
  for (i = 0; i < 54; i++) {
    bgEmbers.push({
      x:bgRng() * W, y:90 + bgRng() * 500, r:.8 + bgRng() * 2.1,
      speed:.08 + bgRng() * .28, drift:bgRng() * 6.28, purple:bgRng() < .62
    });
  }
  for (i = 0; i < 22; i++) {
    var x = 70 + bgRng() * (W - 140), y = FLOOR + 12 + bgRng() * 82;
    var pts = [[x, y]];
    for (var j = 0; j < 4; j++) {
      x += (bgRng() - .5) * 74; y += bgRng() * 15;
      pts.push([x, y]);
    }
    bgCracks.push(pts);
  }
  for (i = 0; i < 46; i++) bgTiles.push({ x:bgRng(), y:bgRng(), a:.03 + bgRng() * .07 });
})();

function drawPillar(c, x, width, alpha) {
  c.save();
  c.globalAlpha = alpha;
  var g = c.createLinearGradient(x, 0, x + width, 0);
  g.addColorStop(0, "#0a0912"); g.addColorStop(.72, "#171423"); g.addColorStop(1, "#241b38");
  c.fillStyle = g;
  c.fillRect(x, 92, width, FLOOR - 92);
  c.fillStyle = "#12101a";
  c.fillRect(x - 13, 76, width + 26, 28);
  c.fillRect(x - 13, FLOOR - 34, width + 26, 34);
  c.strokeStyle = "rgba(155,108,240,.5)"; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x + width, 104); c.lineTo(x + width, FLOOR - 34); c.stroke();
  c.strokeStyle = "rgba(242,238,229,.08)";
  for (var i = 1; i < 5; i++) {
    var lx = x + width * i / 5;
    c.beginPath(); c.moveTo(lx, 112); c.lineTo(lx, FLOOR - 42); c.stroke();
  }
  // alas pilar menyatu ke lantai
  var ag = c.createLinearGradient(0, FLOOR - 34, 0, FLOOR + 26);
  ag.addColorStop(0, "rgba(0,0,0,.0)"); ag.addColorStop(1, "rgba(0,0,0,.75)");
  c.fillStyle = ag; c.fillRect(x - 26, FLOOR - 34, width + 52, 60);
  c.restore();
}
function drawBackground(c, t) {
  var par = (camera.x - 640); // offset parallax dari kamera
  var bg = c.createLinearGradient(0, -260, 0, H + 160);
  bg.addColorStop(0, "#07060c");
  bg.addColorStop(.48, "#000000");
  bg.addColorStop(1, "#0a0616");
  c.fillStyle = bg;
  c.fillRect(-1200, -340, W + 2400, H + 680);

  /* lapisan jauh (parallax .25): jendela + rak studio komik samar */
  c.save(); c.translate(-par * .25, 0);
  c.strokeStyle = "rgba(242,238,229,.07)"; c.lineWidth = 2;
  [[118, 112, 250, 330], [410, 82, 460, 390], [912, 112, 250, 330]].forEach(function (r) {
    c.strokeRect(r[0], r[1], r[2], r[3]);
    c.beginPath(); c.moveTo(r[0], r[1] + r[3] * .46); c.lineTo(r[0] + r[2], r[1] + r[3] * .38); c.stroke();
    c.beginPath(); c.moveTo(r[0] + r[2] / 2, r[1]); c.lineTo(r[0] + r[2] / 2, r[1] + r[3]); c.stroke();
  });
  // rak buku/halaman samar di kiri-kanan
  c.fillStyle = "rgba(242,238,229,.05)";
  for (var sh = 0; sh < 3; sh++) {
    c.fillRect(150, 470 + sh * 44, 180, 4); c.fillRect(950, 470 + sh * 44, 180, 4);
    for (var bk = 0; bk < 9; bk++) {
      c.fillRect(158 + bk * 19, 438 + sh * 44, 11, 32);
      c.fillRect(958 + bk * 19, 438 + sh * 44, 11, 32);
    }
  }
  c.restore();

  /* watermark lingkaran R + banner gantung (parallax .45) */
  c.save(); c.translate(W / 2 - par * .45, 318); c.rotate(-.035);
  c.globalAlpha = .10; c.strokeStyle = "#f2eee5"; c.lineCap = "round";
  for (var i = 0; i < 4; i++) {
    c.lineWidth = 15 - i * 2.6;
    c.beginPath(); c.arc(0, 0, 218 - i * 5, -.55 + i * .16, 4.72 - i * .1); c.stroke();
  }
  c.globalAlpha = .16; c.strokeStyle = "#6d28d9"; c.lineWidth = 5;
  c.beginPath(); c.arc(0, 0, 238, .25, 5.35); c.stroke();
  c.globalAlpha = .12; c.fillStyle = "#f2eee5";
  c.font = "italic 800 354px 'Barlow Condensed', sans-serif";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText("R", 4, 18);
  c.restore();
  c.save(); c.translate(-par * .45, 0);
  [300, 980].forEach(function (bx) {
    var sway = Math.sin(t * .012 + bx) * 4;
    c.fillStyle = "#170d2a"; c.fillRect(bx - 34 + sway * .3, 92, 68, 210);
    c.strokeStyle = "rgba(155,108,240,.45)"; c.lineWidth = 2;
    c.strokeRect(bx - 34 + sway * .3, 92, 68, 210);
    c.fillStyle = "rgba(242,238,229,.5)";
    c.font = "italic 800 54px 'Barlow Condensed', sans-serif";
    c.textAlign = "center"; c.fillText("R", bx + sway * .3, 168);
    c.font = "700 13px 'Barlow Condensed', sans-serif";
    c.fillStyle = "rgba(155,108,240,.75)";
    c.fillText("RYUKOMIK", bx + sway * .3, 268);
  });
  c.restore();

  /* gerbang + balok atas + pilar (parallax .65) */
  c.save(); c.translate(-par * .65, 0);
  c.fillStyle = "#08070e"; c.fillRect(-1200, 40, W + 2400, 48);
  c.fillStyle = "rgba(109,40,217,.3)"; c.fillRect(-1200, 88, W + 2400, 2);
  c.strokeStyle = "rgba(155,108,240,.35)"; c.lineWidth = 3;
  c.beginPath(); c.moveTo(330, 92); c.lineTo(430, 150); c.lineTo(850, 150); c.lineTo(950, 92); c.stroke();
  drawPillar(c, 42, 72, .98); drawPillar(c, W - 114, 72, .98);
  drawPillar(c, 238, 44, .55); drawPillar(c, W - 282, 44, .55);
  c.restore();

  /* spotlight lembut di area bertarung + rim light ungu dari belakang */
  var spot = c.createRadialGradient(W / 2, FLOOR - 190, 60, W / 2, FLOOR - 60, 620);
  spot.addColorStop(0, "rgba(190,170,255,.17)");
  spot.addColorStop(.55, "rgba(109,40,217,.10)");
  spot.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = spot; c.fillRect(-400, 0, W + 800, FLOOR + 40);
  c.save();
  c.globalAlpha = .10; c.fillStyle = "#cdbcf5";
  c.beginPath(); c.moveTo(W / 2 - 90, 70); c.lineTo(W / 2 + 90, 70);
  c.lineTo(W / 2 + 470, FLOOR); c.lineTo(W / 2 - 470, FLOOR); c.closePath(); c.fill();
  c.restore();

  /* kabut rendah + ember (lapisan animasi; di-skip di prerender statis) */
  if (!bgStaticOnly) {
  c.save();
  for (var f = 0; f < 5; f++) {
    var fx = ((t * (.12 + f * .025) + f * 310) % (W + 420)) - 210;
    var fy = 500 + f * 24 + Math.sin(t * .008 + f) * 6;
    var fog = c.createRadialGradient(fx, fy, 8, fx, fy, 250);
    fog.addColorStop(0, "rgba(190,184,205,.08)");
    fog.addColorStop(1, "rgba(190,184,205,0)");
    c.fillStyle = fog;
    c.beginPath(); c.ellipse(fx, fy, 250, 30, 0, 0, 6.29); c.fill();
  }
  c.restore();

  /* ember ungu/putih tipis */
  bgEmbers.forEach(function (e) {
    var y = e.y - (t * e.speed) % 560;
    if (y < 52) y += 560;
    var x = e.x + Math.sin(t * .012 + e.drift) * 13 - par * .35;
    c.save();
    c.globalAlpha = .2 + .32 * Math.abs(Math.sin(t * .018 + e.drift));
    c.fillStyle = e.purple ? "#9b6cf0" : "#f2eee5";
    c.beginPath(); c.arc(x, y, e.r, 0, 6.29); c.fill();
    c.restore();
  });

  }
  /* lantai batu/metal gelap berperspektif */
  var floor = c.createLinearGradient(0, FLOOR, 0, H + 160);
  floor.addColorStop(0, "#2a2138");
  floor.addColorStop(.14, "#171222");
  floor.addColorStop(.5, "#07060c");
  floor.addColorStop(1, "#000000");
  c.fillStyle = floor;
  c.fillRect(-1200, FLOOR, W + 2400, H - FLOOR + 420);
  // sheen refleksi spotlight di lantai
  var sheen = c.createRadialGradient(W / 2, FLOOR + 26, 30, W / 2, FLOOR + 26, 560);
  sheen.addColorStop(0, "rgba(205,188,245,.24)");
  sheen.addColorStop(1, "rgba(205,188,245,0)");
  c.save(); c.translate(W / 2, FLOOR + 26); c.scale(1, .16); c.translate(-W / 2, -(FLOOR + 26));
  c.fillStyle = sheen; c.fillRect(W / 2 - 560, FLOOR - 534, 1120, 1120); c.restore();
  // garis perspektif ubin + garis horizontal makin renggang ke depan
  c.strokeStyle = "rgba(242,238,229,.10)"; c.lineWidth = 2;
  for (var li = -8; li <= 8; li++) {
    c.beginPath();
    c.moveTo(W / 2 + li * 86 - par * .12, FLOOR + 2);
    c.lineTo(W / 2 + li * 168 - par * .3, H + 180);
    c.stroke();
  }
  [16, 38, 68, 108, 160].forEach(function (dy) {
    c.strokeStyle = "rgba(242,238,229," + (.13 - dy / 1600) + ")";
    c.beginPath(); c.moveTo(-1200, FLOOR + dy); c.lineTo(W + 1200, FLOOR + dy); c.stroke();
  });
  // noda ubin
  bgTiles.forEach(function (tl) {
    c.save(); c.globalAlpha = tl.a; c.fillStyle = "#f2eee5";
    c.beginPath(); c.ellipse(tl.x * W, FLOOR + 8 + tl.y * 96, 26 + tl.y * 30, 4 + tl.y * 5, 0, 0, 6.29); c.fill();
    c.restore();
  });
  /* emblem ring arena tepat di garis lantai */
  c.save();
  c.strokeStyle = "rgba(155,108,240,.55)"; c.lineWidth = 3;
  c.shadowColor = "#6d28d9"; c.shadowBlur = 14;
  c.beginPath(); c.ellipse(W / 2, FLOOR + 34, 430, 42, 0, 0, 6.29); c.stroke();
  c.strokeStyle = "rgba(242,238,229,.28)"; c.shadowBlur = 0; c.lineWidth = 2;
  c.beginPath(); c.ellipse(W / 2, FLOOR + 34, 170, 17, 0, 0, 6.29); c.stroke();
  c.fillStyle = "rgba(242,238,229,.2)";
  c.font = "italic 800 40px 'Barlow Condensed', sans-serif";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText("R", W / 2, FLOOR + 35);
  c.restore();
  /* garis tepi lantai: titik tumpu kaki, terang ungu-putih */
  var edge = c.createLinearGradient(-400, 0, W + 400, 0);
  edge.addColorStop(0, "rgba(109,40,217,0)");
  edge.addColorStop(.18, "rgba(155,108,240,.85)");
  edge.addColorStop(.5, "rgba(242,238,229,.95)");
  edge.addColorStop(.82, "rgba(155,108,240,.85)");
  edge.addColorStop(1, "rgba(109,40,217,0)");
  c.fillStyle = edge; c.fillRect(-1200, FLOOR - 1, W + 2400, 3);
  c.fillStyle = "rgba(0,0,0,.55)"; c.fillRect(-1200, FLOOR + 2, W + 2400, 5);
  // retakan lantai
  c.strokeStyle = "rgba(242,238,229,.12)"; c.lineWidth = 1.6;
  bgCracks.forEach(function (pts) {
    c.beginPath();
    pts.forEach(function (p, idx) { if (idx === 0) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); });
    c.stroke();
  });
  // batas dinding arena
  [WALL_L, WALL_R].forEach(function (x) {
    c.save();
    c.strokeStyle = "rgba(155,108,240,.3)"; c.lineWidth = 2;
    c.setLineDash([10, 12]);
    c.beginPath(); c.moveTo(x, 132); c.lineTo(x, FLOOR); c.stroke();
    c.restore();
  });
}

/* ---------------- proyektil & partikel visual ---------------- */
function drawProjectile(c, p, t) {
  c.save();
  c.translate(p.x, p.y);
  if (p.kind === "shard") {
    c.rotate(p.dir > 0 ? 0 : Math.PI);
    c.shadowColor = "rgba(79,143,150,.8)"; c.shadowBlur = 14;
    poly(c, [[27, 0], [-14, -9], [-6, 0], [-14, 10]], "#dceeed", "#4f8f96", 2);
    poly(c, [[27, 0], [-6, 0], [-14, 10]], "#8fb8bc", null);
  } else if (p.kind === "page") {
    c.shadowColor = "rgba(183,121,63,.65)"; c.shadowBlur = 13;
    drawPageProp(c, 0, 0, p.rot, 1.18, function (color) { return color; });
  } else if (p.kind === "wave") {
    c.shadowColor = "#6d28d9"; c.shadowBlur = 24;
    var g = c.createRadialGradient(0, 8, 5, 0, 8, 54);
    g.addColorStop(0, "rgba(242,238,229,.92)");
    g.addColorStop(.42, "rgba(124,92,196,.78)");
    g.addColorStop(1, "rgba(42,17,82,0)");
    c.fillStyle = g;
    c.beginPath(); c.ellipse(0, 5, 54, 48, 0, 0, 6.29); c.fill();
    c.shadowBlur = 0;
    c.fillStyle = "#f2eee5";
    c.font = "800 22px 'Barlow Condensed', sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    ["A", "a", "!", "#", "?"].forEach(function (glyph, i) {
      var a = t * .2 + i * 1.26;
      c.fillText(glyph, Math.cos(a) * 27, Math.sin(a) * 22);
    });
  } else if (p.kind === "blizzard") {
    var bg = c.createRadialGradient(0, 0, 10, 0, 0, 112);
    bg.addColorStop(0, "rgba(242,238,229,.94)");
    bg.addColorStop(.42, "rgba(185,217,220,.72)");
    bg.addColorStop(.78, "rgba(79,143,150,.34)");
    bg.addColorStop(1, "rgba(79,143,150,0)");
    c.shadowColor = "#4f8f96"; c.shadowBlur = 34;
    c.fillStyle = bg;
    c.beginPath(); c.arc(0, 0, 112, 0, 6.29); c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = "rgba(242,238,229,.82)"; c.lineWidth = 5; c.lineCap = "round";
    for (var i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(0, 0, 36 + i * 25, t * .22 + i * 2.1, t * .22 + i * 2.1 + 2.5);
      c.stroke();
    }
  } else if (p.kind === "storm") {
    var sg = c.createRadialGradient(0, 0, 10, 0, 0, 108);
    sg.addColorStop(0, "rgba(232,223,202,.78)");
    sg.addColorStop(.5, "rgba(183,121,63,.38)");
    sg.addColorStop(1, "rgba(183,121,63,0)");
    c.shadowColor = "#b7793f"; c.shadowBlur = 28;
    c.fillStyle = sg;
    c.beginPath(); c.arc(0, 0, 108, 0, 6.29); c.fill();
    c.shadowBlur = 0;
    for (var j = 0; j < 8; j++) {
      var a = t * .16 + j * .785;
      drawPageProp(c, Math.cos(a) * 72, Math.sin(a) * 64, a + t * .08, .72,
        function (color) { return color; });
    }
  }
  c.restore();
}
function drawParticles(c, behind) {
  particles.forEach(function (p) {
    var isBehind = p.type === "dust";
    if (behind !== isBehind) return;
    var alpha = clamp(p.life / p.maxLife, 0, 1);
    c.save();
    if (p.type === "dust") {
      c.globalAlpha = alpha * .42;
      c.fillStyle = p.color;
      c.beginPath(); c.arc(p.x, p.y, p.size * (1.65 - alpha * .65), 0, 6.29); c.fill();
    } else if (p.type === "spark") {
      c.globalAlpha = alpha;
      c.strokeStyle = p.color; c.lineWidth = p.size * .72; c.lineCap = "round";
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 2.7, p.y - p.vy * 2.7); c.stroke();
    } else if (p.type === "ring") {
      c.globalAlpha = alpha * .78;
      c.strokeStyle = p.color; c.lineWidth = 4;
      c.beginPath(); c.ellipse(p.x, p.y, p.size, p.size * .4, 0, 0, 6.29); c.stroke();
    } else if (p.type === "shard") {
      c.globalAlpha = alpha;
      c.translate(p.x, p.y); c.rotate(p.rot || 0);
      poly(c, [[p.size, 0], [-p.size * .72, -p.size * .48], [-p.size * .72, p.size * .48]], p.color, null);
    } else if (p.type === "page") {
      c.globalAlpha = alpha;
      drawPageProp(c, p.x, p.y, p.rot || 0, p.size / 12, function () { return p.color; });
    } else if (p.type === "ink") {
      c.globalAlpha = alpha;
      c.fillStyle = p.color;
      c.beginPath(); c.ellipse(p.x, p.y, p.size * .72, p.size * 1.25, p.rot || 0, 0, 6.29); c.fill();
    }
    c.restore();
  });
}

var renderT = 0;
var camera = { x:640, scale:1 };
var reflectionOn = true, reflectionAlpha = .14;
var cameraSnap = true; // snap kamera setelah resize/ganti kualitas
/* Kamera dihitung dalam CSS pixel, bukan backing pixel canvas. Dulu
   skala kamera memakai canvas.width sehingga perubahan DPR (resize,
   rotasi, tier kualitas otomatis) membuat target skala berubah dan
   lerp kamera menampilkan karakter membesar/mengecil sesaat. Sekarang
   DPR hanya mengubah resolusi renderer; ukuran karakter di layar
   tidak berubah, dan resize men-snap kamera tanpa transisi skala. */
var cameraZoomPunch = 0;
function updateCamera(cw, ch, dtMs) {
  var p = fighters[0], a = fighters[1];
  var portrait = cw < ch;
  var px = interpX(p), ax = interpX(a);
  var dist = Math.abs(ax - px);
  var neededW = clamp(dist + 350, 620, 1280);
  var scaleByWidth = cw / neededW;
  var scaleByHeight = ch * (portrait ? .54 : .62) / 392;
  cameraZoomPunch *= Math.exp(-dtMs / 170);
  if (cameraZoomPunch < 0.001) cameraZoomPunch = 0;
  var targetScale = clamp(Math.min(scaleByWidth, scaleByHeight) * (1 + cameraZoomPunch), .2, 1.72);
  var mid = (px + ax) / 2;
  var halfView = cw / targetScale / 2;
  var targetX = halfView >= 760 ? 640 : clamp(mid, halfView - 130, W - halfView + 130);
  if (cameraSnap) {
    var loS = Math.max(px, ax) + 185 - halfView;
    var hiS = Math.min(px, ax) - 185 + halfView;
    if (loS <= hiS) targetX = clamp(targetX, loS, hiS);
    camera.x = targetX;
    camera.scale = targetScale;
    cameraSnap = false;
  } else {
    var diffX = targetX - camera.x;
    if (Math.abs(diffX) < 34) targetX = camera.x;              // deadzone
    else targetX = camera.x + diffX - sign(diffX) * 34;
    var loX = Math.max(px, ax) + 185 - halfView;
    var hiX = Math.min(px, ax) - 185 + halfView;
    if (loX <= hiX) targetX = clamp(targetX, loX, hiX);        // badan tidak terpotong tepi
    camera.x = lerp(camera.x, targetX, 1 - Math.exp(-dtMs / 150));
    camera.scale = lerp(camera.scale, targetScale, 1 - Math.exp(-dtMs / 230));
  }
  return { floorY: ch * (portrait ? .91 : .86), halfView: cw / camera.scale / 2, portrait: portrait };
}
function render(dtMs) {
  renderT++;
  dtMs = dtMs || 16.7;
  updatePoseBlend(fighters[0], dtMs);
  updatePoseBlend(fighters[1], dtMs);
  if (glReady) renderGL(dtMs);
  else render2D(dtMs);
}
function render2D(dtMs) {
  var dpr = stageDpr || 1;
  var cw = stageCssW || (canvas.width / dpr), ch = stageCssH || (canvas.height / dpr);
  if (render2D.lastW !== cw || render2D.lastH !== ch) {
    render2D.lastW = cw; render2D.lastH = ch; cameraSnap = true;
  }
  var view = updateCamera(cw, ch, dtMs);
  var halfView = view.halfView, floorY = view.floorY;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "medium";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, cw, ch);
  var shX = game.shake > .2 ? (Math.random() - .5) * game.shake * 1.7 * settings.shake : 0;
  var shY = game.shake > .2 ? (Math.random() - .5) * game.shake * 1.2 * settings.shake : 0;
  ctx.translate(cw / 2 + shX, floorY + shY);
  ctx.scale(camera.scale, camera.scale);
  ctx.translate(-camera.x, -FLOOR);

  drawBackground(ctx, renderT);

  // refleksi lantai
  if (reflectionOn) {
  ctx.save();
  ctx.beginPath(); ctx.rect(camera.x - halfView - 80, FLOOR + 2, halfView * 2 + 160, H - FLOOR + 200); ctx.clip();
  ctx.translate(0, FLOOR * 2 + 8);
  ctx.scale(1, -1);
  ctx.globalAlpha = .14;
  fighters.forEach(function (f) { drawFighter(ctx, f, {}); });
  ctx.restore();
  var floorFade = ctx.createLinearGradient(0, FLOOR, 0, H + 120);
  floorFade.addColorStop(0, "rgba(0,0,0,.16)");
  floorFade.addColorStop(1, "rgba(0,0,0,.85)");
  ctx.fillStyle = floorFade;
  ctx.fillRect(camera.x - halfView - 80, FLOOR + 2, halfView * 2 + 160, H - FLOOR + 220);
  }

  // rim light ungu dari belakang tiap fighter (menyatu dengan spotlight arena)
  fighters.forEach(function (f) {
    var rg = ctx.createRadialGradient(interpX(f), interpY(f) - 190, 30, interpX(f), interpY(f) - 190, 240);
    rg.addColorStop(0, "rgba(155,108,240,.16)");
    rg.addColorStop(1, "rgba(155,108,240,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(interpX(f) - 240, interpY(f) - 430, 480, 480);
  });
  // bayangan kontak rapat tepat di telapak kaki + ambient occlusion
  fighters.forEach(function (f) {
    var heightAbove = clamp((FLOOR - interpY(f)) / 300, 0, 1);
    var down = f.state === "knockdown" || f.state === "ko";
    var wSoft = (down ? 150 : 92) * (1 - heightAbove * .38);
    ctx.save();
    var sg = ctx.createRadialGradient(interpX(f), FLOOR + 7, 4, interpX(f), FLOOR + 7, wSoft);
    sg.addColorStop(0, "rgba(0,0,0," + (.88 - heightAbove * .45) + ")");
    sg.addColorStop(.55, "rgba(0,0,0," + (.55 - heightAbove * .3) + ")");
    sg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.translate(interpX(f), FLOOR + 7); ctx.scale(1, .13); ctx.translate(-interpX(f), -(FLOOR + 7));
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(interpX(f), FLOOR + 7, wSoft, 0, 6.29); ctx.fill();
    ctx.restore();
    if (!down && f.spriteFeet) { // AO keras tepat di telapak tiap kaki
      f.spriteFeet.forEach(function (foot) {
        var lift = clamp(foot.lift * 3.2, 0, 1);
        ctx.save(); ctx.globalAlpha = .85 * (1 - lift * .75); ctx.fillStyle = "#000";
        ctx.beginPath();
        ctx.ellipse(foot.x, FLOOR + 4, 34 * (1 - lift * .45), 5.5 * (1 - lift * .4), 0, 0, 6.29);
        ctx.fill(); ctx.restore();
      });
    }
  });

  drawParticles(ctx, true);
  ghosts.forEach(function (g) {
    var fake = {
      charId:g.charId, cfg:CHARS[g.charId], x:g.x, y:g.y, facing:g.facing,
      state:"dash", stateT:5, animT:0, flash:0, walkPhase:0, grounded:true,
      attack:null, vx:0, vy:0
    };
    drawFighter(ctx, fake, {
      clip:g.clip, ff:g.ff, ghostColor:g.color, alpha:clamp(g.life / g.maxLife, 0, 1) * .32
    });
  });
  var order = fighters.slice().sort(function (x, y) {
    return (x.state === "ko" || x.state === "knockdown" ? 0 : 1) -
      (y.state === "ko" || y.state === "knockdown" ? 0 : 1);
  });
  order.forEach(function (f) { drawFighter(ctx, f, {}); });
  projectiles.forEach(function (pr) { drawProjectile(ctx, pr, renderT); });
  drawParticles(ctx, false);

  dmgNumbers.forEach(function (d) {
    ctx.save();
    ctx.globalAlpha = clamp(d.life / 30, 0, 1);
    ctx.font = "italic 800 " + (d.big ? 36 : 25) + "px 'Barlow Condensed', sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(0,0,0,.92)";
    ctx.strokeText(d.text, d.x, d.y);
    ctx.fillStyle = d.color;
    ctx.fillText(d.text, d.x, d.y);
    ctx.restore();
  });

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  var vg = ctx.createRadialGradient(cw / 2, ch / 2, ch * .42, cw / 2, ch / 2, cw * .72);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,.48)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, cw, ch);
}



/* =====================================================================
   RENDERER FIGHT WEBGL (batched sprite renderer, tanpa eval).
   PixiJS/Phaser tidak bisa dipakai di sini: bundle keduanya memakai
   Function() untuk code generation dan ditolak private rendering.
   Renderer ini khusus game sprite 2D: satu shader, quad dibatch per
   tekstur/blend mode, vertex buffer preallocated, object pool untuk
   partikel/ghost/proyektil/damage number — tidak ada alokasi display
   object per frame. Frame animasi dari texture atlas per karakter
   (6 halaman, 238 frame) yang di-preload + decode + upload ke GPU
   saat versus, bukan 476 file WebP yang di-decode saat serangan
   pertama. Latar arena prosedural di-prerender sekali jadi tekstur.
   UI/menu tetap HTML. Bila WebGL gagal, fallback Canvas2D (render2D).
   ===================================================================== */
var glReady = false, gl = null, glCanvas = null, glProgram = null;
var glBuffer = null, glDrawCalls = 0, glIsWebGL2 = false;
var stageCssW = 1280, stageCssH = 720, stageDpr = 1;
var pxBg = null, pxVignette = null, pxFloorFade = null;
var pxFog = [], pxEmbers = [], pxFighters = [];
var pxPartBehind = [], pxPartFront = [], pxGhosts = [], pxProjs = [], pxDmgs = [];
var pxTex = {};
var colorCache = {};
var ghostFake = { charId:"yuki", cfg:null, x:0, y:0, px:0, py:0, facing:1,
  state:"dash", stateT:5, animT:0, flash:0, walkPhase:0, grounded:true, attack:null, vx:0, vy:0 };
function parseColor(color) {
  if (colorCache[color] !== undefined) return colorCache[color];
  var v = 0xffffff;
  if (typeof color === "number") v = color;
  else if (color && color[0] === "#") v = parseInt(color.slice(1), 16);
  else if (color) {
    var m = color.match(/(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
    if (m) v = (parseInt(m[1], 10) << 16) | (parseInt(m[2], 10) << 8) | parseInt(m[3], 10);
  }
  colorCache[color] = v;
  return v;
}
/* ---- tekstur ---- */
function uploadTexture(source) {
  var tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  var w = source.naturalWidth || source.width, h = source.naturalHeight || source.height;
  var pot = (w & (w - 1)) === 0 && (h & (h - 1)) === 0;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER,
    (pot || glIsWebGL2) ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  if (pot || glIsWebGL2) gl.generateMipmap(gl.TEXTURE_2D);
  return { glTex:tex, w:w, h:h, u0:0, v0:0, u1:1, v1:1 };
}
function canvasTexture(w, h, drawFn) {
  var cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  drawFn(cv.getContext("2d"), w, h);
  return uploadTexture(cv);
}
function radialTexture(stops) {
  return canvasTexture(128, 128, function (c) {
    var g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    stops.forEach(function (s) { g.addColorStop(s[0], s[1]); });
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
}
var BG_X = -560, BG_Y = -720, BG_W = 2400, BG_H = 1660, BG_SCALE = 1.15;
function buildBackgroundTexture() {
  var cv = document.createElement("canvas");
  cv.width = Math.round(BG_W * BG_SCALE); cv.height = Math.round(BG_H * BG_SCALE);
  var c = cv.getContext("2d");
  c.scale(BG_SCALE, BG_SCALE);
  c.translate(-BG_X, -BG_Y);
  var savedCamX = camera.x;
  camera.x = 640; bgStaticOnly = true;
  drawBackground(c, 0);
  bgStaticOnly = false; camera.x = savedCamX;
  var tex = uploadTexture(cv);
  if (pxBg) {
    if (pxBg.tex && pxBg.tex.glTex) gl.deleteTexture(pxBg.tex.glTex);
    pxBg.tex = tex;
  }
  return tex;
}
function buildAtlasTextures(charId) {
  var st = atlasState[charId];
  if (!glReady || !st || !st.ready || st.textures) return;
  var bases = st.pages.map(function (img) { return uploadTexture(img); });
  st.baseTextures = bases;
  st.textures = {};
  var meta = ATLAS_META[charId].clips;
  Object.keys(meta).forEach(function (clipName) {
    st.textures[clipName] = meta[clipName].map(function (fr) {
      var base = bases[fr[0]];
      return {
        tex: { glTex:base.glTex, w:fr[3], h:fr[4],
          u0:fr[1] / base.w, v0:fr[2] / base.h,
          u1:(fr[1] + fr[3]) / base.w, v1:(fr[2] + fr[4]) / base.h },
        ax: fr[5], ay: fr[6], w: fr[3], h: fr[4], pose: SPRITE_POSES[fr[7]]
      };
    });
  });
}
function atlasFrame(charId, clipName, index) {
  var st = atlasState[charId];
  if (!st || !st.textures || !st.textures[clipName]) return null;
  return st.textures[clipName][index] || null;
}
/* Upload tekstur atlas ke GPU saat versus agar serangan pertama tidak
   memicu upload/decode di tengah fight. */
function warmAtlasTextures(charIds) {
  if (!glReady) return;
  charIds.forEach(buildAtlasTextures);
}
var poseTextures = {};
function poseTexture(charId, pose) {
  var key = charId + "-" + pose;
  if (poseTextures[key]) return poseTextures[key];
  var entry = sprites[charId] && sprites[charId][pose];
  if (!entry || !entry.img.complete || !entry.img.naturalWidth) return null;
  poseTextures[key] = uploadTexture(entry.img);
  return poseTextures[key];
}
var STANDING_POSES = { idle:1, walk:1, punch1:1, punch2:1, kick:1, launcher:1, block:1 };
var scaleWarned = {};
/* Skala sprite dari invariant: tinggi tubuh pose berdiri harus sama
   dengan cfg.height (rasio Yuki/Caramel/Han 1,00/1,03/1,12). Faktor
   koreksi dibatasi ±7% sebagai pengaman agar metadata yang salah tidak
   pernah membuat karakter membesar mendadak lagi. */
function spriteScaleFor(f, pose, frameH) {
  var norm = SPRITE_NORM[f.charId][pose] || [1, 224, 448];
  var sc = f.cfg.height / SPRITE_BODY_PX[f.charId] * norm[0];
  if (frameH && STANDING_POSES[pose]) {
    var ratio = (frameH / ATLAS_SCALE) * norm[0] / SPRITE_BODY_PX[f.charId];
    if (ratio > 0) {
      var corr = clamp(1 / ratio, .93, 1.07);
      if ((ratio < .94 || ratio > 1.06) && !scaleWarned[f.charId + pose]) {
        scaleWarned[f.charId + pose] = 1;
        if (window.console) console.warn("Skala sprite di luar invariant:", f.charId, pose, ratio.toFixed(3));
      }
      sc *= corr;
    }
  }
  return sc;
}
/* ---- sprite pool object (plain object, dipakai ulang) ---- */
function makeSprite(tex) {
  return { tex:tex || null, x:0, y:0, sx:1, sy:1, ax:.5, ay:.5, rot:0,
    alpha:1, tint:0xffffff, visible:true, blend:0, mode:0, screen:false };
}
var GL_MAX_QUADS = 2600;
var glVerts = new Float32Array(GL_MAX_QUADS * 6 * 9);
var glVertCount = 0, glCurTex = null, glCurBlend = -1;
var glLoc = {};
function glFlush() {
  if (!glVertCount) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, glBuffer);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, glVerts.subarray(0, glVertCount * 9));
  gl.drawArrays(gl.TRIANGLES, 0, glVertCount);
  glDrawCalls++;
  glVertCount = 0;
}
function glSetState(tex, blend) {
  if (tex !== glCurTex || blend !== glCurBlend) {
    glFlush();
    glCurTex = tex; glCurBlend = blend;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (blend === 1) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
}
function glQuad(tex, blend, mode, tint, alpha,
                x0, y0, u0, v0, x1, y1, u1, v1, x2, y2, u2, v2, x3, y3, u3, v3) {
  glSetState(tex, blend);
  if (glVertCount + 6 > GL_MAX_QUADS * 6) glFlush();
  var r = ((tint >> 16) & 255) / 255, g = ((tint >> 8) & 255) / 255, b = (tint & 255) / 255;
  var o = glVertCount * 9;
  var vs = glVerts;
  vs[o] = x0; vs[o+1] = y0; vs[o+2] = u0; vs[o+3] = v0; vs[o+4] = r; vs[o+5] = g; vs[o+6] = b; vs[o+7] = alpha; vs[o+8] = mode;
  vs[o+9] = x1; vs[o+10] = y1; vs[o+11] = u1; vs[o+12] = v1; vs[o+13] = r; vs[o+14] = g; vs[o+15] = b; vs[o+16] = alpha; vs[o+17] = mode;
  vs[o+18] = x2; vs[o+19] = y2; vs[o+20] = u2; vs[o+21] = v2; vs[o+22] = r; vs[o+23] = g; vs[o+24] = b; vs[o+25] = alpha; vs[o+26] = mode;
  vs[o+27] = x0; vs[o+28] = y0; vs[o+29] = u0; vs[o+30] = v0; vs[o+31] = r; vs[o+32] = g; vs[o+33] = b; vs[o+34] = alpha; vs[o+35] = mode;
  vs[o+36] = x2; vs[o+37] = y2; vs[o+38] = u2; vs[o+39] = v2; vs[o+40] = r; vs[o+41] = g; vs[o+42] = b; vs[o+43] = alpha; vs[o+44] = mode;
  vs[o+45] = x3; vs[o+46] = y3; vs[o+47] = u3; vs[o+48] = v3; vs[o+49] = r; vs[o+50] = g; vs[o+51] = b; vs[o+52] = alpha; vs[o+53] = mode;
  glVertCount += 6;
}
/* transform dunia -> layar (CSS px) untuk frame ini */
var viewScale = 1, viewOffX = 0, viewOffY = 0;
function drawSpriteGL(s) {
  if (!s.visible || !s.tex || s.alpha <= 0) return;
  var t = s.tex;
  var w = t.w * s.sx, h = t.h * s.sy;
  var lx0 = -s.ax * w, lx1 = (1 - s.ax) * w;
  var ly0 = -s.ay * h, ly1 = (1 - s.ay) * h;
  var cx, cy, k;
  if (s.screen) { cx = s.x; cy = s.y; k = 1; }
  else {
    cx = (s.x - camera.x) * viewScale + viewOffX;
    cy = (s.y - FLOOR) * viewScale + viewOffY;
    k = viewScale;
  }
  var cos = Math.cos(s.rot) * k, sin = Math.sin(s.rot) * k;
  glQuad(t.glTex, s.blend, s.mode, s.tint, s.alpha,
    cx + lx0 * cos - ly0 * sin, cy + lx0 * sin + ly0 * cos, t.u0, t.v0,
    cx + lx1 * cos - ly0 * sin, cy + lx1 * sin + ly0 * cos, t.u1, t.v0,
    cx + lx1 * cos - ly1 * sin, cy + lx1 * sin + ly1 * cos, t.u1, t.v1,
    cx + lx0 * cos - ly1 * sin, cy + lx0 * sin + ly1 * cos, t.u0, t.v1);
}
function drawArcGL(cx, cy, r, a0, a1, width, tint, alpha) {
  var segs = 14, i;
  var px = (cx - camera.x) * viewScale + viewOffX;
  var py = (cy - FLOOR) * viewScale + viewOffY;
  var rr = r * viewScale, hw = width * viewScale / 2;
  for (i = 0; i < segs; i++) {
    var t0 = a0 + (a1 - a0) * i / segs, t1 = a0 + (a1 - a0) * (i + 1) / segs;
    var c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
    glQuad(pxTex.white.glTex, 0, 0, tint, alpha,
      px + c0 * (rr - hw), py + s0 * (rr - hw), 0, 0,
      px + c1 * (rr - hw), py + s1 * (rr - hw), 1, 0,
      px + c1 * (rr + hw), py + s1 * (rr + hw), 1, 1,
      px + c0 * (rr + hw), py + s0 * (rr + hw), 0, 1);
  }
}
function compileShader(type, src) {
  var sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
  return sh;
}
function initGLRenderer() {
  glCanvas = document.createElement("canvas");
  glCanvas.id = "gl";
  glCanvas.setAttribute("aria-label", "Arena pertarungan Ryukomik");
  var opts = { alpha:false, antialias:false, depth:false, stencil:false,
    powerPreference:"high-performance", failIfMajorPerformanceCaveat:false };
  gl = glCanvas.getContext("webgl2", opts);
  glIsWebGL2 = !!gl;
  if (!gl) gl = glCanvas.getContext("webgl", opts) || glCanvas.getContext("experimental-webgl", opts);
  if (!gl) return false;
  var vs = compileShader(gl.VERTEX_SHADER,
    "attribute vec2 aPos; attribute vec2 aUv; attribute vec4 aColor; attribute float aMode;" +
    "uniform vec2 uRes; varying vec2 vUv; varying vec4 vColor; varying float vMode;" +
    "void main(){ vUv=aUv; vColor=aColor; vMode=aMode;" +
    " vec2 clip=(aPos/uRes)*2.0-1.0; gl_Position=vec4(clip.x,-clip.y,0.0,1.0); }");
  var fs = compileShader(gl.FRAGMENT_SHADER,
    "precision mediump float; uniform sampler2D uTex;" +
    "varying vec2 vUv; varying vec4 vColor; varying float vMode;" +
    "void main(){ vec4 t=texture2D(uTex,vUv);" +
    " if(vMode>0.5) gl_FragColor=vec4(vColor.rgb,t.a*vColor.a);" +
    " else gl_FragColor=t*vColor; }");
  if (!vs || !fs) { gl = null; return false; }
  glProgram = gl.createProgram();
  gl.attachShader(glProgram, vs);
  gl.attachShader(glProgram, fs);
  gl.linkProgram(glProgram);
  if (!gl.getProgramParameter(glProgram, gl.LINK_STATUS)) { gl = null; return false; }
  gl.useProgram(glProgram);
  glLoc.aPos = gl.getAttribLocation(glProgram, "aPos");
  glLoc.aUv = gl.getAttribLocation(glProgram, "aUv");
  glLoc.aColor = gl.getAttribLocation(glProgram, "aColor");
  glLoc.aMode = gl.getAttribLocation(glProgram, "aMode");
  glLoc.uRes = gl.getUniformLocation(glProgram, "uRes");
  glBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, glBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, glVerts.byteLength, gl.DYNAMIC_DRAW);
  var stride = 9 * 4;
  gl.enableVertexAttribArray(glLoc.aPos);
  gl.vertexAttribPointer(glLoc.aPos, 2, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(glLoc.aUv);
  gl.vertexAttribPointer(glLoc.aUv, 2, gl.FLOAT, false, stride, 8);
  gl.enableVertexAttribArray(glLoc.aColor);
  gl.vertexAttribPointer(glLoc.aColor, 4, gl.FLOAT, false, stride, 16);
  gl.enableVertexAttribArray(glLoc.aMode);
  gl.vertexAttribPointer(glLoc.aMode, 1, gl.FLOAT, false, stride, 32);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DEPTH_TEST);
  stageBox.insertBefore(glCanvas, canvas.nextSibling);
  canvas.style.display = "none";
  glCanvas.addEventListener("webglcontextlost", function (e) {
    e.preventDefault();
    glReady = false;
    glCanvas.style.display = "none";
    canvas.style.display = "";
    cameraSnap = true;
    resizeStage();
  });

  /* tekstur prosedural sekali buat */
  pxTex.white = canvasTexture(4, 4, function (c) { c.fillStyle = "#fff"; c.fillRect(0, 0, 4, 4); });
  pxTex.glow = radialTexture([[0, "rgba(255,255,255,.9)"], [.45, "rgba(255,255,255,.34)"], [1, "rgba(255,255,255,0)"]]);
  pxTex.shadow = radialTexture([[0, "rgba(0,0,0,.92)"], [.55, "rgba(0,0,0,.55)"], [1, "rgba(0,0,0,0)"]]);
  pxTex.circle = radialTexture([[0, "rgba(255,255,255,1)"], [.72, "rgba(255,255,255,.92)"], [1, "rgba(255,255,255,0)"]]);
  pxTex.streak = canvasTexture(64, 8, function (c) {
    var g = c.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(.72, "rgba(255,255,255,.72)");
    g.addColorStop(1, "rgba(255,255,255,1)");
    c.fillStyle = g; c.fillRect(0, 0, 64, 8);
  });
  pxTex.ring = canvasTexture(128, 52, function (c) {
    c.strokeStyle = "#ffffff"; c.lineWidth = 5;
    c.beginPath(); c.ellipse(64, 26, 60, 22, 0, 0, 6.29); c.stroke();
  });
  pxTex.shard = canvasTexture(32, 32, function (c) {
    c.fillStyle = "#ffffff";
    c.beginPath(); c.moveTo(30, 16); c.lineTo(4, 5); c.lineTo(4, 27); c.closePath(); c.fill();
  });
  pxTex.page = canvasTexture(64, 88, function (c) {
    drawPageProp(c, 32, 44, 0, 1.9, function (color) { return color; });
  });
  ["shard", "page", "wave", "blizzard", "storm"].forEach(function (kind) {
    pxTex["proj-" + kind] = canvasTexture(300, 300, function (c) {
      drawProjectile(c, { x:150, y:150, kind:kind, dir:1, rot:0 }, 0);
    });
  });
  pxTex.floorFade = canvasTexture(4, 256, function (c) {
    var g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "rgba(0,0,0,.16)");
    g.addColorStop(1, "rgba(0,0,0,.85)");
    c.fillStyle = g; c.fillRect(0, 0, 4, 256);
  });
  pxTex.vignette = canvasTexture(512, 512, function (c) {
    var g = c.createRadialGradient(256, 256, 150, 256, 256, 362);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,.48)");
    c.fillStyle = g; c.fillRect(0, 0, 512, 512);
  });

  pxBg = makeSprite(buildBackgroundTexture());
  pxBg.ax = 0; pxBg.ay = 0;
  pxBg.x = BG_X; pxBg.y = BG_Y;
  pxBg.sx = pxBg.sy = 1 / BG_SCALE;
  var i;
  for (i = 0; i < 4; i++) {
    var fog = makeSprite(pxTex.glow);
    fog.tint = 0xbeb8cd; fog.alpha = .07;
    fog.sx = 500 / 128; fog.sy = 62 / 128;
    pxFog.push(fog);
  }
  bgEmbers.forEach(function (e) {
    var s = makeSprite(pxTex.circle);
    s.tint = e.purple ? 0x9b6cf0 : 0xf2eee5;
    s.sx = s.sy = e.r * 2 / 128;
    pxEmbers.push(s);
  });
  pxFloorFade = makeSprite(pxTex.floorFade);
  pxFloorFade.ax = 0; pxFloorFade.ay = 0;
  for (i = 0; i < 2; i++) {
    var rec = {
      refl: makeSprite(null), rim: makeSprite(pxTex.glow),
      shadow: makeSprite(pxTex.shadow), footA: makeSprite(pxTex.shadow),
      footB: makeSprite(pxTex.shadow), aura: makeSprite(pxTex.glow),
      body: makeSprite(null), flash: makeSprite(null)
    };
    rec.rim.tint = 0x9b6cf0; rec.rim.alpha = .30; rec.rim.sx = rec.rim.sy = 480 / 128;
    rec.aura.blend = 1; rec.aura.visible = false;
    rec.flash.visible = false; rec.flash.mode = 1;
    pxFighters.push(rec);
  }
  for (i = 0; i < 28; i++) {
    var ghost = makeSprite(null);
    ghost.blend = 1; ghost.visible = false;
    pxGhosts.push(ghost);
  }
  for (i = 0; i < 200; i++) {
    var pb = makeSprite(pxTex.circle); pb.visible = false; pxPartBehind.push(pb);
  }
  for (i = 0; i < 360; i++) {
    var pf = makeSprite(pxTex.circle); pf.visible = false; pxPartFront.push(pf);
  }
  for (i = 0; i < 12; i++) {
    var proj = makeSprite(null); proj.visible = false; pxProjs.push(proj);
  }
  for (i = 0; i < 18; i++) {
    var cv = document.createElement("canvas");
    cv.width = 288; cv.height = 80;
    pxDmgs.push({ sprite:makeSprite(null), canvas:cv, text:"", color:"", texW:0 });
  }
  pxVignette = makeSprite(pxTex.vignette);
  pxVignette.ax = 0; pxVignette.ay = 0; pxVignette.screen = true;
  glReady = true;
  Object.keys(atlasState).forEach(buildAtlasTextures);
  return true;
}
function layoutVignette() {
  if (pxVignette) { pxVignette.sx = stageCssW / 512; pxVignette.sy = stageCssH / 512; }
}
/* Atur satu sprite fighter (body/flash/refleksi/ghost) ke frame atlas
   saat ini; fallback pose utuh bila atlas belum siap. */
function setFighterSprite(sprite, f, clipName, ff) {
  var clip = ANIM_CLIPS[clipName];
  var i0 = clamp(Math.floor(ff), 0, clip.frames - 1);
  var fr = atlasFrame(f.charId, clipName, i0);
  var x = interpX(f), y = interpY(f);
  if (fr) {
    var sc = spriteScaleFor(f, fr.pose, fr.h) / ATLAS_SCALE;
    var sxMul = 1, syMul = 1, dxOff = 0, dyOff = 0, rotOff = 0;
    if (f.state === "idle") {
      syMul = 1 + Math.sin((f.animT || 0) * 0.085) * 0.008;
      sxMul = 1 / Math.sqrt(syMul);
    } else if (f.state === "walk") {
      dyOff = -Math.abs(Math.sin(f.walkPhase || 0)) * 3.2;
      rotOff = ((f.vx || 0) * f.facing >= 0 ? 0.018 : -0.016);
    } else if (f.state === "jump") {
      if (f.vy < -8) { syMul = 1.045; sxMul = 0.965; }
      else if (f.vy > 7) { syMul = 1.025; sxMul = 0.98; }
    } else if (f.state === "land") {
      var lp = 1 - clamp((f.stateT || 0) / 9, 0, 1);
      syMul = 1 - lp * 0.065; sxMul = 1 + lp * 0.05;
    } else if (f.state === "attack" && f.attack) {
      var am = f.attack.move, at = f.attack.t;
      if (at < am.startup) {
        var wp = at / Math.max(1, am.startup);
        dxOff = -wp * 5; rotOff = -wp * 0.022;
      } else if (at <= am.startup + am.active + 2) {
        var isBig = am.skill || am.ult || am.id === "heavy" || am.id === "light3";
        dxOff = isBig ? 10 : 6;
        sxMul = isBig ? 1.035 : 1.02;
        syMul = isBig ? 0.975 : 0.985;
        rotOff = isBig ? 0.025 : 0.014;
      }
    } else if (f.state === "hitstun" || f.state === "blockstun") {
      var hp2 = 1 - clamp((f.stateT || 0) / 10, 0, 1);
      dxOff = -hp2 * (f.state === "hitstun" ? 8 : 5);
      rotOff = -hp2 * (f.state === "hitstun" ? 0.042 : 0.022);
    }
    sprite.tex = fr.tex;
    sprite.ax = fr.ax / fr.w; sprite.ay = fr.ay / fr.h;
    sprite.sx = f.facing * sc * sxMul; sprite.sy = sc * syMul;
    sprite.x = x + f.facing * dxOff; sprite.y = y + dyOff;
    sprite.rot = f.facing * rotOff;
    f.lastDrawnFrame = clipName + "-" + i0;
    f.lastDrawnSrc = ASSET_BASE + "atlas/" + f.charId + "-*.webp";
    return true;
  }
  var pose = clip.poses[Math.min(i0, clip.poses.length - 1)] || "idle";
  var tex = poseTexture(f.charId, pose);
  if (!tex) { sprite.visible = false; return false; }
  var norm = SPRITE_NORM[f.charId][pose] || [1, 224, 448];
  var prm = frameParams(clipName, i0, clip.frames);
  var dx = (prm.lean + prm.reach) * .55 + prm.hip * .4 + prm.lag * .3;
  var dy = f.grounded ? Math.max(0, prm.bob) * .35 : prm.bob * .6;
  var sc2 = spriteScaleFor(f, pose, 0);
  sprite.tex = tex;
  sprite.ax = norm[1] / 448; sprite.ay = norm[2] / 448;
  sprite.sx = f.facing * sc2; sprite.sy = sc2 * (prm.squashY || 1);
  sprite.x = x + f.facing * dx; sprite.y = y + dy;
  sprite.rot = f.facing * (prm.rot || 0);
  f.lastDrawnFrame = clipName + "-" + i0 + ":" + pose;
  f.lastDrawnSrc = ASSET_BASE + "" + f.charId + "-" + pose + ".webp";
  return true;
}
function updateGLFighter(rec, f) {
  var clip = clipFor(f);
  var x = interpX(f), y = interpY(f);
  var ok = setFighterSprite(rec.body, f, clip.name, clip.ff);
  rec.body.visible = ok; rec.body.alpha = 1; rec.body.tint = 0xffffff; rec.body.blend = 0; rec.body.mode = 0;
  if (ok && f.flash > 0) {
    setFighterSprite(rec.flash, f, clip.name, clip.ff);
    rec.flash.visible = true;
    rec.flash.alpha = clamp(f.flash / 7, 0, .85);
    rec.flash.tint = 0xffffff;
  } else rec.flash.visible = false;
  if (ok && reflectionOn) {
    setFighterSprite(rec.refl, f, clip.name, clip.ff);
    rec.refl.visible = true;
    rec.refl.sy = -Math.abs(rec.refl.sy);
    rec.refl.y = 2 * (FLOOR + 4) - y;
    rec.refl.alpha = reflectionAlpha;
    rec.refl.tint = 0xb8b4cc;
  } else rec.refl.visible = false;
  var auraOn = f.state === "attack" && f.attack && (f.attack.move.ult || f.attack.move.skill);
  rec.aura.visible = !!auraOn;
  if (auraOn) {
    var aura = f.attack.move.ult ? 1 : .55;
    rec.aura.x = x; rec.aura.y = y - f.cfg.height * .52;
    rec.aura.sx = rec.aura.sy = f.cfg.height * 1.44 / 128;
    rec.aura.tint = parseColor(f.cfg.colors.accent);
    rec.aura.alpha = .30 * aura;
  }
  rec.rim.x = x; rec.rim.y = y - 190;
  var heightAbove = clamp((FLOOR - y) / 300, 0, 1);
  var down = f.state === "knockdown" || f.state === "ko";
  var wSoft = (down ? 150 : 92) * (1 - heightAbove * .38);
  rec.shadow.x = x; rec.shadow.y = FLOOR + 7;
  rec.shadow.sx = wSoft * 2 / 128; rec.shadow.sy = wSoft * 2 * .13 / 128;
  rec.shadow.alpha = .95 - heightAbove * .45;
  var feet = [rec.footA, rec.footB];
  for (var i = 0; i < 2; i++) {
    var foot = !down && f.spriteFeet ? f.spriteFeet[i] : null;
    feet[i].visible = !!foot;
    if (foot) {
      var lift = clamp(foot.lift * 3.2, 0, 1);
      feet[i].x = foot.x; feet[i].y = FLOOR + 4;
      feet[i].sx = 68 * (1 - lift * .45) / 128;
      feet[i].sy = 11 * (1 - lift * .4) / 128;
      feet[i].alpha = .9 * (1 - lift * .75);
    }
  }
}
function setParticleSprite(s, p) {
  var alpha = clamp(p.life / p.maxLife, 0, 1);
  s.visible = true;
  s.tint = parseColor(p.color);
  s.rot = 0; s.blend = 0; s.mode = 0; s.ax = .5; s.ay = .5;
  s.x = p.x; s.y = p.y;
  if (p.type === "dust") {
    s.tex = pxTex.circle;
    var r = p.size * (1.65 - alpha * .65);
    s.sx = s.sy = r * 2 / 128; s.alpha = alpha * .42;
  } else if (p.type === "spark") {
    s.tex = pxTex.streak;
    s.ax = 1;
    var len = Math.max(8, Math.sqrt(p.vx * p.vx + p.vy * p.vy) * 2.7);
    s.sx = len / 64; s.sy = Math.max(.6, p.size * .72) / 8;
    s.rot = Math.atan2(p.vy, p.vx);
    s.alpha = alpha;
  } else if (p.type === "ring") {
    s.tex = pxTex.ring;
    s.sx = s.sy = p.size / 60; s.alpha = alpha * .78;
  } else if (p.type === "shard") {
    s.tex = pxTex.shard;
    s.sx = s.sy = p.size / 14; s.rot = p.rot || 0;
    s.alpha = alpha;
  } else if (p.type === "page") {
    s.tex = pxTex.page;
    s.sx = s.sy = p.size / 24; s.rot = p.rot || 0;
    s.alpha = alpha;
  } else { /* ink */
    s.tex = pxTex.circle;
    s.sx = p.size * 1.44 / 128; s.sy = p.size * 2.5 / 128;
    s.rot = p.rot || 0;
    s.alpha = alpha;
  }
}
function updateDmgSprite(slot, d) {
  var s = slot.sprite;
  if (slot.text !== d.text || slot.color !== d.color) {
    slot.text = d.text; slot.color = d.color;
    var c = slot.canvas.getContext("2d");
    c.clearRect(0, 0, 288, 80);
    c.font = "italic 800 52px 'Barlow Condensed', sans-serif";
    c.textAlign = "center"; c.textBaseline = "middle";
    c.lineWidth = 8; c.strokeStyle = "rgba(0,0,0,.92)";
    c.strokeText(d.text, 144, 42);
    c.fillStyle = d.color;
    c.fillText(d.text, 144, 42);
    slot.texW = Math.ceil(c.measureText(d.text).width) + 16;
    if (s.tex && s.tex.glTex) gl.deleteTexture(s.tex.glTex);
    s.tex = uploadTexture(slot.canvas);
  }
  var k = (d.big ? 1 : .7) / 1.45;
  s.visible = true;
  s.x = d.x; s.y = d.y;
  s.sx = k * slot.texW / 288; s.sy = k;
  s.ax = .5; s.ay = .5; s.rot = 0; s.blend = 0; s.mode = 0; s.tint = 0xffffff;
  s.alpha = clamp(d.life / 30, 0, 1);
}
function renderGL(dtMs) {
  var view = updateCamera(stageCssW, stageCssH, dtMs);
  var shX = game.shake > .2 ? (Math.random() - .5) * game.shake * 1.7 * settings.shake : 0;
  var shY = game.shake > .2 ? (Math.random() - .5) * game.shake * 1.2 * settings.shake : 0;
  viewScale = camera.scale;
  viewOffX = stageCssW / 2 + shX;
  viewOffY = view.floorY + shY;
  gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  gl.uniform2f(glLoc.uRes, stageCssW, stageCssH);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  glCurTex = null; glCurBlend = -1; glVertCount = 0; glDrawCalls = 0;

  pxBg.x = BG_X - (camera.x - 640) * .22;
  drawSpriteGL(pxBg);
  var i;
  for (i = 0; i < pxFog.length; i++) {
    var fog = pxFog[i];
    fog.visible = fogOn;
    if (fogOn) {
      fog.x = ((renderT * (.12 + i * .025) + i * 310) % (W + 420)) - 210;
      fog.y = 500 + i * 24 + Math.sin(renderT * .008 + i) * 6;
      drawSpriteGL(fog);
    }
  }
  for (i = 0; i < pxEmbers.length; i++) {
    var e = bgEmbers[i], es = pxEmbers[i];
    es.visible = i < emberCount;
    if (!es.visible) continue;
    var ey = e.y - (renderT * e.speed) % 560;
    if (ey < 52) ey += 560;
    es.x = e.x + Math.sin(renderT * .012 + e.drift) * 13 - (camera.x - 640) * .35;
    es.y = ey;
    es.alpha = .2 + .32 * Math.abs(Math.sin(renderT * .018 + e.drift));
    drawSpriteGL(es);
  }
  updateGLFighter(pxFighters[0], fighters[0]);
  updateGLFighter(pxFighters[1], fighters[1]);
  drawSpriteGL(pxFighters[0].refl);
  drawSpriteGL(pxFighters[1].refl);
  if (reflectionOn) {
    pxFloorFade.visible = true;
    pxFloorFade.x = camera.x - view.halfView - 80;
    pxFloorFade.y = FLOOR + 2;
    pxFloorFade.sx = (view.halfView * 2 + 160) / 4;
    pxFloorFade.sy = (H - FLOOR + 220) / 256;
    drawSpriteGL(pxFloorFade);
  }
  drawSpriteGL(pxFighters[0].rim);
  drawSpriteGL(pxFighters[1].rim);
  for (i = 0; i < 2; i++) {
    drawSpriteGL(pxFighters[i].shadow);
    drawSpriteGL(pxFighters[i].footA);
    drawSpriteGL(pxFighters[i].footB);
  }
  var bi = 0, fi2 = 0;
  for (i = 0; i < particles.length; i++) {
    var p = particles[i];
    if (p.type === "dust" && bi < pxPartBehind.length) setParticleSprite(pxPartBehind[bi++], p);
    else if (p.type !== "dust" && fi2 < pxPartFront.length) setParticleSprite(pxPartFront[fi2++], p);
  }
  for (i = bi; i < pxPartBehind.length; i++) pxPartBehind[i].visible = false;
  for (i = fi2; i < pxPartFront.length; i++) pxPartFront[i].visible = false;
  for (i = 0; i < bi; i++) drawSpriteGL(pxPartBehind[i]);
  drawSpriteGL(pxFighters[0].aura);
  drawSpriteGL(pxFighters[1].aura);
  for (i = 0; i < pxGhosts.length; i++) {
    var g = ghosts[i], gs = pxGhosts[i];
    if (!g) { gs.visible = false; continue; }
    var fake = ghostFake;
    fake.charId = g.charId; fake.cfg = CHARS[g.charId];
    fake.x = g.x; fake.y = g.y; fake.px = g.x; fake.py = g.y; fake.facing = g.facing;
    gs.visible = setFighterSprite(gs, fake, g.clip, g.ff);
    gs.tint = parseColor(g.color);
    gs.alpha = clamp(g.life / g.maxLife, 0, 1) * .32;
    gs.blend = 1; gs.mode = 0;
    drawSpriteGL(gs);
  }
  /* fighter jatuh digambar di belakang yang berdiri */
  var downFirst = (fighters[0].state === "ko" || fighters[0].state === "knockdown") ? 0 : 1;
  drawSpriteGL(pxFighters[downFirst].body);
  drawSpriteGL(pxFighters[downFirst].flash);
  drawSpriteGL(pxFighters[1 - downFirst].body);
  drawSpriteGL(pxFighters[1 - downFirst].flash);
  /* arc serangan */
  fighters.forEach(function (ff2) {
    if (ff2.state !== "attack" || !ff2.attack) return;
    var m = ff2.attack.move, at = ff2.attack.t;
    if (at < m.startup - 2 || at > m.startup + m.active + 3) return;
    var u = clamp((at - (m.startup - 2)) / (m.active + 5), 0, 1);
    var kick = m.id.indexOf("Kick") > 0 || m.id === "heavy" || m.id === "dKick" || m.id === "getupKick";
    var cx = interpX(ff2) + ff2.facing * (kick ? 66 : 58);
    var cy = interpY(ff2) - (kick ? 128 : 205);
    var r = kick ? 118 : 92;
    var col = (m.skill || m.ult) ? parseColor(ff2.cfg.colors.accent) : 0xf2eee5;
    for (var ai = 0; ai < 3; ai++) {
      var a0 = -1.15 + u * 1.5, a1 = -.25 + u * 1.5, rr = r - ai * 16;
      var alpha = Math.sin(u * Math.PI) * (.75 - ai * .2);
      if (ff2.facing > 0) drawArcGL(cx, cy, rr, a0, a1, 7 - ai * 2, col, alpha);
      else drawArcGL(cx, cy, rr, Math.PI - a1, Math.PI - a0, 7 - ai * 2, col, alpha);
    }
  });
  for (i = 0; i < pxProjs.length; i++) {
    var pr = projectiles[i], ps = pxProjs[i];
    if (!pr) { ps.visible = false; continue; }
    ps.visible = true;
    ps.tex = pxTex["proj-" + pr.kind] || pxTex["proj-shard"];
    ps.x = pr.x; ps.y = pr.y;
    ps.alpha = 1; ps.tint = 0xffffff; ps.blend = 0; ps.mode = 0; ps.ax = .5; ps.ay = .5;
    if (pr.kind === "page") { ps.rot = pr.rot || 0; ps.sx = ps.sy = 1; }
    else if (pr.kind === "shard") { ps.rot = 0; ps.sx = pr.dir; ps.sy = 1; }
    else if (pr.kind === "blizzard") { ps.rot = renderT * .045 * pr.dir; ps.sx = ps.sy = 1; }
    else if (pr.kind === "storm") { ps.rot = renderT * .035; ps.sx = ps.sy = 1; }
    else { ps.rot = renderT * .03 * pr.dir; ps.sx = ps.sy = 1; }
    drawSpriteGL(ps);
  }
  for (i = 0; i < fi2; i++) drawSpriteGL(pxPartFront[i]);
  for (i = 0; i < pxDmgs.length; i++) {
    var d = dmgNumbers[i];
    if (!d) { pxDmgs[i].sprite.visible = false; continue; }
    updateDmgSprite(pxDmgs[i], d);
    drawSpriteGL(pxDmgs[i].sprite);
  }
  drawSpriteGL(pxVignette);
  glFlush();
}

/* ---------------- HUD, banner, cut-in ---------------- */
function showBanner(main, sub, isKo, duration) {
  var b = $("banner"), m = $("bannerMain");
  m.textContent = main;
  m.classList.toggle("ko", !!isKo);
  $("bannerSub").textContent = sub || "";
  b.classList.remove("show");
  void b.offsetWidth;
  b.classList.add("show");
  game.bannerT = duration || 72;
}
function showUltCutin(f, move) {
  var el = $("ultCutin");
  var ultImg = $("ultImg");
  ultImg.src = ASSET_BASE + "splash-" + f.charId + ".webp";
  ultImg.style.height = Math.round(250 * f.cfg.height / 361) + "px";
  $("ultChar").textContent = f.cfg.name + " · Ultimate";
  $("ultName").textContent = move.label;
  el.classList.toggle("from-right", f.index === 1);
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
  setTimeout(function () { el.classList.remove("show"); }, 760);
}
var customP1Role = "Kamu";
var customP2Role = "AI · Normal";
function updateHudNames() {
  $("nameP").textContent = fighters[0].cfg.name;
  $("nameA").textContent = fighters[1].cfg.name;
  $("roleP").textContent = customP1Role;
  $("roleA").textContent = customP2Role;
}
var hudEls = null, hudCache = {};
function cacheHud() {
  if (hudEls) return hudEls;
  hudEls = {
    hpFillP:$("hpFillP"), hpFillA:$("hpFillA"), hpGhostP:$("hpGhostP"), hpGhostA:$("hpGhostA"),
    hpBarP:$("hpBarP"), hpBarA:$("hpBarA"), meterP:$("meterP"), meterA:$("meterA"),
    pipsP:$("pipsP"), pipsA:$("pipsA"), timer:$("timer"), roundLabel:$("roundLabel"),
    comboP:$("comboP"), comboA:$("comboA"), comboNumP:$("comboNumP"), comboNumA:$("comboNumA"),
    comboDamageP:$("comboDamageP"), comboDamageA:$("comboDamageA"),
    comboRankP:$("comboRankP"), comboRankA:$("comboRankA"),
    comboTagP:$("comboTagP"), comboTagA:$("comboTagA")
  };
  return hudEls;
}
function setTransformIf(el, key, value) {
  var rounded = Math.round(value * 2000) / 2000;
  if (hudCache[key] !== rounded) {
    hudCache[key] = rounded;
    el.style.transform = "scaleX(" + rounded + ")";
  }
}
function setTextIf(el, key, value) {
  if (hudCache[key] !== value) { hudCache[key] = value; el.textContent = value; }
}
function toggleIf(el, key, cls, on) {
  var k = key + cls;
  if (hudCache[k] !== on) { hudCache[k] = on; el.classList.toggle(cls, on); }
}
function setPips(el, wins) {
  for (var i = 0; i < el.children.length; i++) {
    el.children[i].classList.toggle("on", i < wins);
  }
}
function setMeter(el, meter, key) {
  for (var i = 0; i < 3; i++) {
    var seg = el.children[i];
    var fill = clamp((meter - i * 100) / 100, 0, 1);
    setTransformIf(seg.firstElementChild, key + i, fill);
    toggleIf(seg, key + i, "full", fill >= 1);
  }
}
function updateComboHud(prefix, f) {
  var els = cacheHud();
  var el = prefix === "P" ? els.comboP : els.comboA;
  var show = f.combo.active && f.combo.hits >= 2;
  toggleIf(el, "combo" + prefix, "show", show);
  if (!show) return;
  setTextIf(prefix === "P" ? els.comboNumP : els.comboNumA, "cn" + prefix, String(f.combo.hits));
  setTextIf(prefix === "P" ? els.comboDamageP : els.comboDamageA, "cd" + prefix,
    Math.round(f.combo.damage) + " DAMAGE");
  setTextIf(prefix === "P" ? els.comboRankP : els.comboRankA, "cr" + prefix, "RANK " + comboRank(f.combo));
  setTextIf(prefix === "P" ? els.comboTagP : els.comboTagA, "ct" + prefix,
    f.combo.tag || (f.combo.wallUsed ? "WALL SPLAT" : ""));
}
function updateHud() {
  var els = cacheHud();
  var p = fighters[0], a = fighters[1];
  var pPct = clamp(p.hp / p.maxHp, 0, 1), aPct = clamp(a.hp / a.maxHp, 0, 1);
  ghostHp[0] += (pPct - ghostHp[0]) * (pPct < ghostHp[0] ? .038 : .42);
  ghostHp[1] += (aPct - ghostHp[1]) * (aPct < ghostHp[1] ? .038 : .42);
  setTransformIf(els.hpFillP, "hpP", pPct);
  setTransformIf(els.hpFillA, "hpA", aPct);
  setTransformIf(els.hpGhostP, "hgP", clamp(ghostHp[0], 0, 1));
  setTransformIf(els.hpGhostA, "hgA", clamp(ghostHp[1], 0, 1));
  toggleIf(els.hpBarP, "hbP", "low", pPct <= .3);
  toggleIf(els.hpBarA, "hbA", "low", aPct <= .3);
  setMeter(els.meterP, p.meter, "mP");
  setMeter(els.meterA, a.meter, "mA");
  if (hudCache.pipsP !== p.wins) { hudCache.pipsP = p.wins; setPips(els.pipsP, p.wins); }
  if (hudCache.pipsA !== a.wins) { hudCache.pipsA = a.wins; setPips(els.pipsA, a.wins); }
  var secs = Math.ceil(game.timerFrames / 60);
  setTextIf(els.timer, "timer", game.training ? "∞" : String(secs));
  toggleIf(els.timer, "timer", "urgent", !game.training && game.mode === "fight" && secs <= 10);
  setTextIf(els.roundLabel, "round", "Round " + game.round);
  updateComboHud("P", p);
  updateComboHud("A", a);
  var lp = fighters[pvp.active ? pvp.localSide : 0];
  var canGC = game.mode === "fight" && lp.state === "blockstun" && lp.meter >= GUARD_CANCEL_COST;
  var canBurst = game.mode === "fight" && lp.meter >= BURST_COST &&
    (lp.state === "hitstun" || lp.state === "airborneHit" || lp.state === "wallSplat");
  if (padButtons.skill) {
    toggleIf(padButtons.skill, "padSkill", "ready", lp.meter >= SKILL_COST);
    toggleIf(padButtons.skill, "padSkill", "dim", lp.meter < SKILL_COST);
    toggleIf(padButtons.skill, "padSkillGC", "gc-ready", canGC);
    var skLbl = padButtons.skill.querySelector(".lbl");
    if (skLbl) setTextIf(skLbl, "skLbl", canGC ? "G.Cancel" : "Skill");
  }
  if (padButtons.block) {
    toggleIf(padButtons.block, "padBlockBurst", "burst-ready", canBurst);
    var blLbl = padButtons.block.querySelector(".lbl");
    if (blLbl) setTextIf(blLbl, "blLbl", canBurst ? "Burst!" : "Block");
  }
  var cancelReady = game.mode === "fight" && isAttacking(lp) && lp.attack.hasHit &&
    lp.attack.t >= lp.attack.move.cancelStart && lp.attack.t <= lp.attack.move.cancelEnd;
  ["light", "heavy", "skill"].forEach(function (act) {
    if (padButtons[act]) toggleIf(padButtons[act], "pad" + act, "cancel-ready", !!cancelReady);
  });
  if (padButtons.ult) {
    toggleIf(padButtons.ult, "padUlt", "ready", lp.meter >= ULT_COST);
    toggleIf(padButtons.ult, "padUlt", "dim", lp.meter < ULT_COST);
    var ultPct = Math.round(clamp(lp.meter / ULT_COST, 0, 1) * 100) / 100;
    if (hudCache.ultPct !== ultPct) {
      hudCache.ultPct = ultPct;
      padButtons.ult.style.setProperty("--ult-pct", ultPct);
    }
  }
}

/* ---------------- ukuran stage & kualitas ----------------
   Renderer WebGL bekerja dalam CSS pixel; DPR hanya resolusi backing
   store. Otomatis menurunkan efek dulu (partikel, refleksi, ember,
   kabut) sebelum menurunkan DPR agar karakter tidak cepat blur.
   Tinggi = DPR maks 2,5; sumber sprite 423px tidak punya detail di
   atas itu, DPR lebih tinggi hanya membakar fill-rate. */
var isTouchMobile = !!(window.matchMedia && (window.matchMedia("(pointer:coarse)").matches || window.matchMedia("(max-width:640px)").matches));
var qualityMode = "auto", autoTier = isTouchMobile ? 1 : 0, dprCap = isTouchMobile ? 1.05 : 2, canvasCap = isTouchMobile ? 1280 : 2048;
var emberCount = isTouchMobile ? 12 : 44, fogOn = !isTouchMobile;
function applyQuality() {
  if (qualityMode === "ringan") {
    dprCap = isTouchMobile ? 0.85 : 1.15; canvasCap = 1024; particleCap = 70;
    reflectionOn = false; emberCount = 8; fogOn = false;
  } else if (qualityMode === "tinggi") {
    dprCap = isTouchMobile ? 1.45 : 2.5; canvasCap = isTouchMobile ? 1600 : 2560; particleCap = 260;
    reflectionOn = true; reflectionAlpha = .12; emberCount = 36; fogOn = true;
  } else if (isTouchMobile) {
    // Mobile-first 60 FPS auto ladder: drops fill-rate aggressively so mid-range phones lock at 60 FPS!
    dprCap = [1.2, 1.05, 0.95, 0.85, 0.75][autoTier] || 0.75;
    canvasCap = [1440, 1280, 1120, 960, 840][autoTier] || 840;
    particleCap = [140, 95, 70, 50, 36][autoTier] || 36;
    reflectionOn = autoTier === 0;
    reflectionAlpha = .08;
    emberCount = [18, 12, 8, 4, 0][autoTier] || 0;
    fogOn = autoTier === 0;
  } else {
    dprCap = [2, 1.85, 1.6, 1.35, 1.15][autoTier] || 1.15;
    canvasCap = [2048, 2048, 1920, 1600, 1440][autoTier] || 1440;
    particleCap = [260, 180, 130, 90, 65][autoTier] || 65;
    reflectionOn = autoTier < 2;
    reflectionAlpha = autoTier === 0 ? .14 : .09;
    emberCount = [44, 30, 20, 12, 6][autoTier] || 6;
    fogOn = autoTier < 3;
  }
  resizeStage();
}
function resizeStage() {
  var w = stageBox.clientWidth, h = stageBox.clientHeight;
  if (w < 40 || h < 40) return;
  var dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  var longSide = Math.max(w, h);
  if (longSide * dpr > canvasCap) dpr = canvasCap / longSide;
  if (glReady && glCanvas) {
    if (stageCssW !== w || stageCssH !== h || Math.abs(stageDpr - dpr) > .001) {
      stageCssW = w; stageCssH = h; stageDpr = dpr;
      glCanvas.width = Math.round(w * dpr);
      glCanvas.height = Math.round(h * dpr);
      layoutVignette();
      cameraSnap = true;
    }
  } else {
    stageCssW = w; stageCssH = h; stageDpr = dpr;
    var targetW = Math.round(w * dpr), targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      cameraSnap = true;
    }
  }
}


/* ---------------- loop: simulasi fixed 60 Hz + interpolasi render ---------------- */
var lastTime = performance.now(), accumulator = 0;
var frameEma = 16.7, simMsEma = 0, renderMsEma = 0, qualityCheckT = 0, goodChecks = 0;
var destroyed = false, rafId = 0;
function frame(now) {
  if (destroyed) return;
  rafId = requestAnimationFrame(frame);
  var dt = now - lastTime;
  lastTime = now;
  if (dt > 250) dt = 250;
  if (dt > 0 && dt < 100) frameEma = frameEma * .94 + dt * .06;
  if (qualityMode === "auto" && game.mode === "fight" && !overlayOpen) {
    qualityCheckT += dt;
    if (qualityCheckT > 700) {
      qualityCheckT = 0;
      if (frameEma > 19.0 && autoTier < 4) {
        autoTier++; goodChecks = 0; applyQuality();
      } else if (frameEma < 14.5 && autoTier > (isTouchMobile ? 1 : 0)) {
        if (++goodChecks >= 5) { autoTier--; goodChecks = 0; applyQuality(); }
      } else goodChecks = 0;
    }
  }
  var simStart = performance.now();
  accumulator += dt;
  // PVP Clock Phase Sync & Smooth Catch-Up: keeps both clients locked at 60Hz without stalling
  if (pvp.active && game.mode === "fight" && !game.paused && game.hitstop <= 0) {
    var ahead = pvp.highestRemoteFrame - pvp.simFrame;
    if (ahead >= pvp.delay + 2 && accumulator < STEP * 2) {
      accumulator += STEP;
    } else if (ahead >= pvp.delay + 1 && accumulator < STEP * 1.35) {
      accumulator += STEP * 0.25;
    } else if (pvp.waitFrames === 0 && ahead <= 0 && pvp.simFrame > pvp.delay + 10) {
      accumulator -= Math.min(accumulator * 0.04, 0.7);
    }
  }
  var steps = 0;
  while (accumulator >= STEP && steps < 4) {
    var stepped = stepSim();
    if (stepped === false) {
      accumulator = 0;
      break;
    }
    accumulator -= STEP;
    steps++;
  }
  /* anti spiral-of-death: buang backlog, jangan kejar ketertinggalan */
  if (accumulator >= STEP) accumulator = STEP * .5;
  simMsEma = simMsEma * .92 + (performance.now() - simStart) * .08;
  renderAlpha = clamp(accumulator / STEP, 0, 1); // interpolasi antar langkah simulasi
  if (!overlayOpen) {
    var renderStart = performance.now();
    render(Math.min(dt, 50));
    renderMsEma = renderMsEma * .92 + (performance.now() - renderStart) * .08;
    updateHud();
  }
}
function perfReport() {
  var atlasPages = 0, atlasReady = [];
  Object.keys(atlasState).forEach(function (charId) {
    atlasPages += atlasState[charId].loaded;
    if (atlasState[charId].ready) atlasReady.push(charId);
  });
  return {
    renderer: glReady ? "webgl-batched" : "canvas2d-fallback",
    drawCalls: glDrawCalls,
    fps: Math.round(1000 / Math.max(frameEma, .01)),
    frameMs: Math.round(frameEma * 10) / 10,
    simMs: Math.round(simMsEma * 100) / 100,
    renderMs: Math.round(renderMsEma * 100) / 100,
    qualityMode: qualityMode, autoTier: autoTier,
    dpr: Math.round(stageDpr * 100) / 100,
    stageCss: [stageCssW, stageCssH],
    particles: particles.length, particleCap: particleCap,
    reflectionOn: reflectionOn, emberCount: emberCount,
    atlasPagesLoaded: atlasPages, atlasReady: atlasReady,
    cameraScale: Math.round(camera.scale * 1000) / 1000
  };
}
function scaleReport() {
  var standing = ["idle","walk","punch1","punch2","kick","launcher","block"];
  var out = {};
  CHAR_ORDER.forEach(function (charId) {
    out[charId] = { cfgHeight: CHARS[charId].height, poses: {} };
    standing.forEach(function (pose) {
      /* rasio tinggi tampil pose terhadap cfg.height dari metadata atlas
         frame pertama clip yang memakai pose ini, atau norm tabel */
      var ratio = null;
      var clips = ATLAS_META[charId].clips;
      Object.keys(clips).forEach(function (clipName) {
        if (ratio !== null) return;
        clips[clipName].forEach(function (fr) {
          if (ratio === null && SPRITE_POSES[fr[7]] === pose) {
            ratio = (fr[4] / ATLAS_SCALE) * SPRITE_NORM[charId][pose][0] / SPRITE_BODY_PX[charId];
          }
        });
      });
      out[charId].poses[pose] = ratio === null ? null : Math.round(ratio * 1000) / 1000;
    });
  });
  out.ratios = {
    yuki: 1,
    caramel: Math.round(CHARS.caramel.height / CHARS.yuki.height * 1000) / 1000,
    han: Math.round(CHARS.han.height / CHARS.yuki.height * 1000) / 1000
  };
  return out;
}


    // Wire stage topbar & training bar controls
    $("pauseBtn").addEventListener("click", function () { initAudio(); if (hooks.onPauseToggle) hooks.onPauseToggle(); });
    $("topMoveBtn").addEventListener("click", function () { initAudio(); if (hooks.onOpenMoveList) hooks.onOpenMoveList(); });
    $("muteBtn").addEventListener("click", function () { initAudio(); toggleMute(); });
    $("fsBtn").addEventListener("click", function () {
      initAudio();
      try {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
      } catch (e) {}
    });
    rootEl.querySelectorAll("#dummySeg button[data-dummy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        dummyMode = btn.getAttribute("data-dummy");
        rootEl.querySelectorAll("#dummySeg button[data-dummy]").forEach(function (b) {
          b.classList.toggle("selected", b === btn);
        });
        sfx("ui");
      });
    });
    $("trainingResetBtn").addEventListener("click", function () {
      fighters.forEach(function (f) { f.hp = f.maxHp; f.meter = METER_MAX; });
      ghostHp = [1, 1];
      sfx("select");
    });
    $("trainingExitBtn").addEventListener("click", function () {
      initAudio();
      if (hooks.onExitToMenu) hooks.onExitToMenu();
    });

    var trainingTimer = setInterval(function () {
      if (destroyed || !game.training || game.mode !== "fight" || overlayOpen) return;
      var inputs = [];
      if (held.left) inputs.push("←"); if (held.right) inputs.push("→");
      if (held.down) inputs.push("↓"); if (held.jump) inputs.push("↑");
      ["light","heavy","skill","ult","block","dash"].forEach(function (a) {
        if (held[a]) inputs.push(a.toUpperCase());
      });
      var clip = fighters[0].animClip || "idle";
      var infoEl = $("trainingInfo");
      if (infoEl) {
        infoEl.textContent = "Input: " + (inputs.join(" ") || "—") +
          " · " + clip + " " + ((fighters[0].animFrame || 0) + 1) + "/" + (fighters[0].animFrameCount || 1) +
          " · Adv: " + (lastFrameAdvantage === null ? "—" : (lastFrameAdvantage >= 0 ? "+" : "") + lastFrameAdvantage) +
          " · " + perfReport().fps + " fps (" + perfReport().renderer + ", DPR " + perfReport().dpr + ")";
      }
      if (fighters[1].hp < fighters[1].maxHp * .25) fighters[1].hp = fighters[1].maxHp;
    }, 120);

    var ro = null;
    if (window.ResizeObserver) {
      ro = new ResizeObserver(resizeStage);
      ro.observe(stageWrap);
    }
    addWinListener("resize", resizeStage);
    addWinListener("orientationchange", function () { setTimeout(resizeStage, 60); });

    if ((navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
        (navigator.deviceMemory && navigator.deviceMemory <= 3)) autoTier = 1;
    initGLRenderer();
    applyQuality();
    resizeStage();
    rafId = requestAnimationFrame(frame);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (!destroyed && glReady) buildBackgroundTexture();
      });
    }

    function preloadCharacters(charIds, onProgress) {
      charIds.forEach(function (id) { loadSeqFor(id); });
      return new Promise(function (resolve) {
        var ticks = 0;
        var iv = setInterval(function () {
          if (destroyed) { clearInterval(iv); resolve(false); return; }
          ticks++;
          var pct = spriteLoadFraction(charIds);
          if (onProgress) onProgress(pct);
          if (pct >= 1 || (ticks > 90 && spriteLoadFraction(charIds, false) >= 1) || ticks > 140) {
            clearInterval(iv);
            warmAtlasTextures(charIds);
            if (onProgress) onProgress(1);
            resolve(true);
          }
        }, 70);
      });
    }

    var pvpPumpInterval = 0;
    function stopPvpPump() {
      if (pvpPumpInterval) { clearInterval(pvpPumpInterval); pvpPumpInterval = 0; }
    }
    function startPvpPump() {
      stopPvpPump();
      // Keep 60Hz input packets flowing even if a mobile GPU briefly dips below 60Hz rAF
      pvpPumpInterval = setInterval(function () {
        if (!pvp.active || destroyed) { stopPvpPump(); return; }
        if (game.mode === "fight" && !game.paused && game.hitstop <= 0) {
          if (performance.now() - lastTime > 19) pumpPvpLocalInput();
        }
      }, 16);
    }

    function resetPvpState() {
      stopPvpPump();
      pvp.active = false;
      pvp.simFrame = 0;
      pvp.inputFrame = 0;
      pvp.highestRemoteFrame = -1;
      pvp.waitFrames = 0;
      pvp.localBuf = {};
      pvp.remoteBuf = {};
      pvp.onSendInput = null;
      pvp.matchId = null;
      var pingEl = $("pvpPing"); if (pingEl) pingEl.classList.remove("show");
      var waitEl = $("pvpWait"); if (waitEl) waitEl.classList.remove("show");
    }

    var controller = {
      preloadCharacters: preloadCharacters,
      startArcade: function (cfg) {
        resetPvpState();
        initAudio();
        rng = mulberry32((cfg.seed || Date.now()) >>> 0);
        game.playerChar = cfg.charId || "yuki";
        game.aiChar = cfg.opponentId || "han";
        game.difficulty = cfg.difficulty || "normal";
        game.timerSetting = (cfg.timerSeconds || 60) * 60;
        game.training = false;
        game.paused = false;
        customP1Role = cfg.playerName || "Kamu";
        customP2Role = (cfg.stageLabel ? cfg.stageLabel + " · " : "") + "AI " + DIFFS[game.difficulty].label;
        overlayOpen = false;
        rootEl.classList.remove("overlay-open");
        $("trainingBar").classList.remove("show");
        resizeStage();
        startMatch();
        sfx("select");
      },
      startTraining: function (cfg) {
        resetPvpState();
        initAudio();
        rng = mulberry32(20261224);
        game.playerChar = cfg.charId || "yuki";
        game.aiChar = cfg.opponentId || "han";
        game.difficulty = "normal";
        game.timerSetting = 5940;
        game.training = true;
        game.paused = false;
        customP1Role = cfg.playerName || "Kamu";
        customP2Role = "Dummy · Training";
        overlayOpen = false;
        rootEl.classList.remove("overlay-open");
        $("trainingBar").classList.add("show");
        resizeStage();
        startMatch();
        sfx("select");
      },
      startPvp: function (cfg) {
        resetPvpState();
        initAudio();
        pvp.active = true;
        pvp.localSide = cfg.localSide === 1 ? 1 : 0;
        pvp.delay = clamp(typeof cfg.delayFrames === "number" ? cfg.delayFrames : 5, 3, 12);
        pvp.seed = (cfg.seed || 20261224) >>> 0;
        pvp.matchId = cfg.matchId || null;
        pvp.onSendInput = cfg.onSendInput || null;
        // Pre-seed & pre-send neutral buffer 0..delay-1 during the 1.46s Round 1 intro
        // so the pipeline is 100% full before frame 0 executes!
        for (var pf = 0; pf < pvp.delay; pf++) {
          pvp.localBuf[pf] = 0;
          if (pvp.onSendInput) pvp.onSendInput(pf, 0);
        }
        pvp.inputFrame = pvp.delay;
        rng = mulberry32(pvp.seed);
        game.playerChar = cfg.p1Char || "yuki";
        game.aiChar = cfg.p2Char || "han";
        game.difficulty = "normal";
        game.timerSetting = (cfg.timerSeconds || 60) * 60;
        game.training = false;
        game.paused = false;
        customP1Role = (cfg.p1Name || "Player 1") + (pvp.localSide === 0 ? " (Kamu)" : "");
        customP2Role = (cfg.p2Name || "Player 2") + (pvp.localSide === 1 ? " (Kamu)" : "");
        overlayOpen = false;
        rootEl.classList.remove("overlay-open");
        $("trainingBar").classList.remove("show");
        var pingEl = $("pvpPing"); if (pingEl) pingEl.classList.add("show");
        resizeStage();
        startMatch();
        fighters[0].isAI = false;
        fighters[1].isAI = false;
        startPvpPump();
        sfx("select");
      },
      receiveRemoteInput: function (frameNum, mask) {
        if (!pvp.active) return;
        pvp.remoteBuf[frameNum] = mask;
        if (frameNum > pvp.highestRemoteFrame) pvp.highestRemoteFrame = frameNum;
      },
      setPvpPing: function (ms) {
        var el = $("pvpPing");
        if (!el) return;
        el.textContent = Math.round(ms) + " ms" + (pvp.active ? " · D" + pvp.delay : "");
        el.classList.toggle("warn", ms >= 80 && ms < 150);
        el.classList.toggle("bad", ms >= 150);
      },
      forcePvpResult: function (winnerSide) {
        if (!pvp.active || game.mode === "matchEnd") return;
        fighters[winnerSide].wins = 2;
        fighters[1 - winnerSide].wins = Math.min(fighters[1 - winnerSide].wins, 1);
        finishMatch();
      },
      stopMatch: function () {
        resetPvpState();
        game.mode = "menu";
        game.paused = false;
        game.training = false;
        overlayOpen = true;
        rootEl.classList.add("overlay-open");
        $("trainingBar").classList.remove("show");
        $("banner").classList.remove("show");
        projectiles = []; particles = []; dmgNumbers = []; ghosts = [];
      },
      setOverlayOpen: function (isOpen) {
        overlayOpen = !!isOpen;
        rootEl.classList.toggle("overlay-open", overlayOpen);
        if (!overlayOpen) resizeStage();
      },
      setPaused: function (isPaused) {
        if (pvp.active) return;
        game.paused = !!isPaused;
      },
      applySettings: function (s) {
        if (!s) return;
        if (typeof s.volume === "number") {
          settings.volume = s.volume;
          if (masterGain) masterGain.gain.value = muted ? 0 : settings.volume;
        }
        if (typeof s.shake === "number") settings.shake = s.shake;
        if (typeof s.vibrate === "number") settings.vibrate = s.vibrate;
        if (s.ctlSize) rootEl.style.setProperty("--ctl-scale", String(s.ctlSize));
        if (s.ctlOpacity) rootEl.style.setProperty("--ctl-opacity", String(s.ctlOpacity));
        if (s.qualityMode === "auto" || s.qualityMode === "tinggi" || s.qualityMode === "ringan") {
          qualityMode = s.qualityMode;
          applyQuality();
        }
        if (typeof s.muted === "boolean" && s.muted !== muted) toggleMute();
      },
      sfx: function (name) { initAudio(); sfx(name); },
      getPerf: perfReport,
      getScaleReport: scaleReport,
      getDebugApi: function () {
        return {
          chars: CHARS, diffs: DIFFS, game: game, fighters: function () { return fighters; },
          applyHit: applyHit, stepSim: stepSim, emptyCommand: emptyCommand, packCmd: packCmd, unpackCmd: unpackCmd,
          perf: perfReport, scaleReport: scaleReport
        };
      },
      destroy: function () {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        clearInterval(trainingTimer);
        if (ro) ro.disconnect();
        winListeners.forEach(function (entry) {
          window.removeEventListener(entry[0], entry[1], entry[2]);
        });
        winListeners = [];
        resetPvpState();
        if (gl) {
          try {
            var ext = gl.getExtension("WEBGL_lose_context");
            if (ext) ext.loseContext();
          } catch (e) {}
        }
        rootEl.innerHTML = "";
      }
    };

    global.__RYUKOMIK_ARENA_LIVE__ = controller;
    return controller;
  };
})(window);
