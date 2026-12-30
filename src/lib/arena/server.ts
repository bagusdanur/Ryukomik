import { socialQuery, socialTransaction } from "@/lib/social/db";
import { ensureSocialProfile } from "@/lib/social/profileSync";
import { ARENA_REWARDS, resolveArenaRank, type ArenaCharId } from "./constants";

const VALID_CHARS = new Set<ArenaCharId>(["yuki", "caramel", "han", "ren"]);

function wibDateToday(): string {
  const now = new Date(Date.now() + 7 * 3600_000);
  return now.toISOString().slice(0, 10);
}

function sanitizeChar(value: unknown): ArenaCharId {
  return typeof value === "string" && VALID_CHARS.has(value as ArenaCharId)
    ? (value as ArenaCharId)
    : "yuki";
}

function computeEloDelta(ratingA: number, ratingB: number, scoreA: number, k = 32): number {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  return Math.round(k * (scoreA - expectedA));
}

export async function ensureArenaProfile(userId: string) {
  await ensureSocialProfile(userId);
  await socialQuery(
    `insert into arena_profiles (user_id) values ($1) on conflict (user_id) do nothing`,
    [userId],
  );
}

export async function getArenaMe(userId: string) {
  await ensureArenaProfile(userId);
  const today = wibDateToday();

  const [profRes, dailyRes, recentRes] = await Promise.all([
    socialQuery<{
      user_id: string;
      username: string;
      avatar_url: string | null;
      avatar_border: string | null;
      name_color: string | null;
      profile_title: string | null;
      level: number;
      xp: number;
      is_premium: boolean;
      premium_until: string | null;
      balance: number;
      elo: number;
      peak_elo: number;
      pvp_wins: number;
      pvp_losses: number;
      arcade_wins: number;
      arcade_losses: number;
      ladder_clears: number;
      win_streak: number;
      best_streak: number;
      best_combo: number;
      best_combo_damage: number;
      perfect_guards: number;
      favorite_char: string;
      shards_earned_total: number;
    }>(
      `select sp.user_id, sp.username, sp.avatar_url, sp.avatar_border, sp.name_color,
              sp.profile_title, coalesce(sp.level, 1)::int as level, coalesce(sp.xp, 0)::int as xp,
              coalesce(sp.is_premium, false) as is_premium, sp.premium_until,
              coalesce(w.balance, 0)::int as balance,
              ap.elo, ap.peak_elo, ap.pvp_wins, ap.pvp_losses, ap.arcade_wins, ap.arcade_losses,
              ap.ladder_clears, ap.win_streak, ap.best_streak, ap.best_combo, ap.best_combo_damage,
              ap.perfect_guards, ap.favorite_char, ap.shards_earned_total
         from social_profiles sp
         join arena_profiles ap on ap.user_id = sp.user_id
         left join reward_wallets w on w.user_id = sp.user_id
        where sp.user_id = $1
        limit 1`,
      [userId],
    ),
    socialQuery<{ ai_shards: number; pvp_shards: number }>(
      `select ai_shards, pvp_shards from arena_daily_rewards where user_id = $1 and day_wib = $2::date limit 1`,
      [userId, today],
    ),
    socialQuery<{
      id: string;
      mode: string;
      p1_char: string;
      p2_char: string;
      winner_side: number;
      p1_rounds: number;
      p2_rounds: number;
      p1_elo_delta: number;
      p2_elo_delta: number;
      p1_shards: number;
      p2_shards: number;
      player1_id: string;
      created_at: string;
    }>(
      `select id::text, mode, p1_char, p2_char, winner_side, p1_rounds, p2_rounds,
              p1_elo_delta, p2_elo_delta, p1_shards, p2_shards, player1_id, created_at::text
         from arena_matches
        where player1_id = $1 or player2_id = $1
        order by created_at desc
        limit 8`,
      [userId],
    ),
  ]);

  const row = profRes.rows[0];
  const daily = dailyRes.rows[0] ?? { ai_shards: 0, pvp_shards: 0 };
  const isVip = Boolean(
    row?.is_premium && (!row.premium_until || Date.parse(row.premium_until) > Date.now()),
  );
  const elo = row?.elo ?? 1000;
  const rank = resolveArenaRank(elo);

  return {
    today,
    user: {
      id: userId,
      username: row?.username || "Fighter",
      avatar_url: row?.avatar_url ?? null,
      avatar_border: row?.avatar_border ?? null,
      name_color: row?.name_color ?? null,
      profile_title: row?.profile_title ?? null,
      level: row?.level ?? 1,
      xp: row?.xp ?? 0,
      isVip,
      shardsBalance: row?.balance ?? 0,
    },
    arena: {
      elo,
      peakElo: row?.peak_elo ?? 1000,
      rank,
      pvpWins: row?.pvp_wins ?? 0,
      pvpLosses: row?.pvp_losses ?? 0,
      arcadeWins: row?.arcade_wins ?? 0,
      arcadeLosses: row?.arcade_losses ?? 0,
      ladderClears: row?.ladder_clears ?? 0,
      winStreak: row?.win_streak ?? 0,
      bestStreak: row?.best_streak ?? 0,
      bestCombo: row?.best_combo ?? 0,
      bestComboDamage: row?.best_combo_damage ?? 0,
      perfectGuards: row?.perfect_guards ?? 0,
      favoriteChar: sanitizeChar(row?.favorite_char),
      shardsEarnedTotal: row?.shards_earned_total ?? 0,
    },
    daily: {
      aiShards: daily.ai_shards,
      aiCap: ARENA_REWARDS.AI_DAILY_CAP,
      pvpShards: daily.pvp_shards,
      pvpCap: ARENA_REWARDS.PVP_DAILY_CAP,
    },
    recentMatches: recentRes.rows.map((m) => {
      const asP1 = m.player1_id === userId;
      return {
        id: m.id,
        mode: m.mode,
        myChar: asP1 ? m.p1_char : m.p2_char,
        oppChar: asP1 ? m.p2_char : m.p1_char,
        won: (asP1 && m.winner_side === 1) || (!asP1 && m.winner_side === 2),
        score: asP1 ? `${m.p1_rounds}-${m.p2_rounds}` : `${m.p2_rounds}-${m.p1_rounds}`,
        eloDelta: asP1 ? m.p1_elo_delta : m.p2_elo_delta,
        shards: asP1 ? m.p1_shards : m.p2_shards,
        createdAt: m.created_at,
      };
    }),
  };
}

export async function createArenaSession(input: {
  userId: string;
  mode: "arcade_quick" | "arcade_ladder";
  difficulty: string;
  charId: string;
  opponentId: string;
}) {
  await ensureArenaProfile(input.userId);
  const { rows } = await socialQuery<{ token: string }>(
    `insert into arena_sessions (user_id, mode, difficulty, char_id, opponent_id)
     values ($1, $2, $3, $4, $5)
     returning token::text as token`,
    [
      input.userId,
      input.mode,
      ["mudah", "normal", "sulit"].includes(input.difficulty) ? input.difficulty : "normal",
      sanitizeChar(input.charId),
      sanitizeChar(input.opponentId),
    ],
  );
  return rows[0]?.token ?? null;
}

export async function finishArcadeMatch(input: {
  userId: string;
  sessionToken: string;
  won: boolean;
  isChampion: boolean;
  p1Char: string;
  p2Char: string;
  p1Rounds: number;
  p2Rounds: number;
  maxCombo: number;
  maxComboDamage: number;
  perfectGuards: number;
  difficulty: string;
}) {
  await ensureArenaProfile(input.userId);
  const today = wibDateToday();
  const p1Char = sanitizeChar(input.p1Char);
  const p2Char = sanitizeChar(input.p2Char);

  return socialTransaction(async (client) => {
    const sessRes = await client.query<{
      token: string;
      mode: string;
      created_at: string;
      consumed_at: string | null;
    }>(
      `select token::text, mode, created_at::text, consumed_at::text
         from arena_sessions
        where token = $1::uuid and user_id = $2
        for update`,
      [input.sessionToken, input.userId],
    );
    const sess = sessRes.rows[0];
    if (!sess) {
      return { ok: false, message: "Sesi pertandingan tidak ditemukan." };
    }
    if (sess.consumed_at) {
      return { ok: false, message: "Sesi pertandingan sudah dicatat." };
    }
    const elapsedMs = Date.now() - Date.parse(sess.created_at);
    // Anti-cheat dasar: pertandingan minimal 6 detik untuk mendapat hadiah Shards
    const eligibleForShards = input.won && elapsedMs >= 6000;

    await client.query(`update arena_sessions set consumed_at = now() where token = $1::uuid`, [
      input.sessionToken,
    ]);

    const profRes = await client.query<{
      is_premium: boolean;
      premium_until: string | null;
    }>(`select is_premium, premium_until from social_profiles where user_id = $1`, [input.userId]);
    const isVip = Boolean(
      profRes.rows[0]?.is_premium &&
        (!profRes.rows[0]?.premium_until || Date.parse(profRes.rows[0].premium_until) > Date.now()),
    );

    const dailyRes = await client.query<{ ai_shards: number }>(
      `insert into arena_daily_rewards (user_id, day_wib, ai_shards, pvp_shards)
       values ($1, $2::date, 0, 0)
       on conflict (user_id, day_wib) do update set updated_at = now()
       returning ai_shards`,
      [input.userId, today],
    );
    const currentAiShards = Number(dailyRes.rows[0]?.ai_shards ?? 0);
    const aiRemaining = Math.max(0, ARENA_REWARDS.AI_DAILY_CAP - currentAiShards);

    let baseShards = 0;
    if (eligibleForShards) {
      baseShards = input.isChampion
        ? ARENA_REWARDS.AI_LADDER_CLEAR_SHARDS
        : ARENA_REWARDS.AI_QUICK_WIN_SHARDS;
      if (isVip) baseShards = Math.round(baseShards * 1.5);
    }
    const shardsToGrant = Math.min(baseShards, aiRemaining);

    let newBalance = 0;
    let shardsAwarded = 0;
    if (shardsToGrant > 0) {
      const awardRes = await client.query<{ balance: number; awarded: number }>(
        `select * from reward_award($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          input.userId,
          shardsToGrant,
          "arena_arcade",
          null,
          null,
          "arena_match",
          input.sessionToken,
          `arena:arcade:${input.sessionToken}`,
        ],
      );
      newBalance = Number(awardRes.rows[0]?.balance ?? 0);
      shardsAwarded = Number(awardRes.rows[0]?.awarded ?? 0);
      await client.query(
        `update arena_daily_rewards set ai_shards = ai_shards + $3, updated_at = now()
          where user_id = $1 and day_wib = $2::date`,
        [input.userId, today, shardsAwarded],
      );
    } else {
      const wRes = await client.query<{ balance: number }>(
        `select coalesce(balance, 0)::int as balance from reward_wallets where user_id = $1`,
        [input.userId],
      );
      newBalance = Number(wRes.rows[0]?.balance ?? 0);
    }

    const xpAwarded = eligibleForShards ? ARENA_REWARDS.AI_WIN_XP : 0;
    if (xpAwarded > 0) {
      await client.query(
        `update social_profiles
            set xp = coalesce(xp, 0) + $2,
                level = greatest(coalesce(level, 1), floor((coalesce(xp, 0) + $2) / 100)::int + 1),
                updated_at = now()
          where user_id = $1`,
        [input.userId, xpAwarded],
      );
    }

    const comboClean = Math.max(0, Math.min(40, Math.trunc(input.maxCombo || 0)));
    const comboDmgClean = Math.max(0, Math.min(1200, Math.trunc(input.maxComboDamage || 0)));
    const pgClean = Math.max(0, Math.min(50, Math.trunc(input.perfectGuards || 0)));

    await client.query(
      `update arena_profiles
          set arcade_wins = arcade_wins + $2,
              arcade_losses = arcade_losses + $3,
              ladder_clears = ladder_clears + $4,
              win_streak = case when $2 > 0 then win_streak + 1 else 0 end,
              best_streak = greatest(best_streak, case when $2 > 0 then win_streak + 1 else best_streak end),
              best_combo = greatest(best_combo, $5),
              best_combo_damage = greatest(best_combo_damage, $6),
              perfect_guards = perfect_guards + $7,
              favorite_char = $8,
              shards_earned_total = shards_earned_total + $9,
              updated_at = now()
        where user_id = $1`,
      [
        input.userId,
        input.won ? 1 : 0,
        input.won ? 0 : 1,
        input.isChampion ? 1 : 0,
        comboClean,
        comboDmgClean,
        pgClean,
        p1Char,
        shardsAwarded,
      ],
    );

    await client.query(
      `insert into arena_matches (
         mode, player1_id, player2_id, p1_char, p2_char, winner_side,
         p1_rounds, p2_rounds, p1_shards, max_combo, difficulty
       ) values ($1, $2, null, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        sess.mode,
        input.userId,
        p1Char,
        p2Char,
        input.won ? 1 : 2,
        Math.max(0, Math.min(2, Math.trunc(input.p1Rounds || 0))),
        Math.max(0, Math.min(2, Math.trunc(input.p2Rounds || 0))),
        shardsAwarded,
        comboClean,
        input.difficulty || "normal",
      ],
    );

    return {
      ok: true,
      shardsAwarded,
      xpAwarded,
      newBalance,
      dailyAiRemaining: Math.max(0, aiRemaining - shardsAwarded),
      dailyAiCap: ARENA_REWARDS.AI_DAILY_CAP,
      eloDelta: 0,
    };
  });
}

export async function finishPvpMatchServer(input: {
  matchId: string;
  mode: "pvp_room" | "pvp_ranked";
  p1UserId: string;
  p2UserId: string;
  p1Char: string;
  p2Char: string;
  winnerSide: 1 | 2;
  p1Rounds: number;
  p2Rounds: number;
  p1MaxCombo: number;
  p2MaxCombo: number;
  p1MaxComboDamage: number;
  p2MaxComboDamage: number;
}) {
  await Promise.all([ensureArenaProfile(input.p1UserId), ensureArenaProfile(input.p2UserId)]);
  const today = wibDateToday();
  const p1Char = sanitizeChar(input.p1Char);
  const p2Char = sanitizeChar(input.p2Char);

  return socialTransaction(async (client) => {
    const [r1, r2] = await Promise.all([
      client.query<{ elo: number; is_premium: boolean; premium_until: string | null }>(
        `select ap.elo, sp.is_premium, sp.premium_until
           from arena_profiles ap
           join social_profiles sp on sp.user_id = ap.user_id
          where ap.user_id = $1 for update`,
        [input.p1UserId],
      ),
      client.query<{ elo: number; is_premium: boolean; premium_until: string | null }>(
        `select ap.elo, sp.is_premium, sp.premium_until
           from arena_profiles ap
           join social_profiles sp on sp.user_id = ap.user_id
          where ap.user_id = $1 for update`,
        [input.p2UserId],
      ),
    ]);

    const elo1 = r1.rows[0]?.elo ?? 1000;
    const elo2 = r2.rows[0]?.elo ?? 1000;
    const p1Won = input.winnerSide === 1;

    // ELO berubah di semua PVP (K=32 untuk ranked matchmaking, K=20 untuk room code)
    const kFactor = input.mode === "pvp_ranked" ? 32 : 20;
    const rawDelta1 = computeEloDelta(elo1, elo2, p1Won ? 1 : 0, kFactor);
    const nextElo1 = Math.max(600, elo1 + rawDelta1);
    const nextElo2 = Math.max(600, elo2 - rawDelta1);
    const delta1 = nextElo1 - elo1;
    const delta2 = nextElo2 - elo2;

    const grantForPlayer = async (
      uid: string,
      won: boolean,
      isVip: boolean,
      eloAfter: number,
      maxCombo: number,
      maxComboDmg: number,
      charId: ArenaCharId,
    ) => {
      const dRes = await client.query<{ pvp_shards: number }>(
        `insert into arena_daily_rewards (user_id, day_wib, ai_shards, pvp_shards)
         values ($1, $2::date, 0, 0)
         on conflict (user_id, day_wib) do update set updated_at = now()
         returning pvp_shards`,
        [uid, today],
      );
      const used = Number(dRes.rows[0]?.pvp_shards ?? 0);
      const remaining = Math.max(0, ARENA_REWARDS.PVP_DAILY_CAP - used);
      let base: number = won ? ARENA_REWARDS.PVP_WIN_SHARDS : ARENA_REWARDS.PVP_PLAY_SHARDS;
      if (isVip) base = Math.round(base * 1.5);
      const toGrant = Math.min(base, remaining);

      let awarded = 0;
      let balance = 0;
      if (toGrant > 0) {
        const aw = await client.query<{ balance: number; awarded: number }>(
          `select * from reward_award($1, $2, $3, $4, $5, $6, $7, $8)`,
          [uid, toGrant, "arena_pvp", null, null, "arena_pvp", input.matchId, `arena:pvp:${input.matchId}:${uid}`],
        );
        balance = Number(aw.rows[0]?.balance ?? 0);
        awarded = Number(aw.rows[0]?.awarded ?? 0);
        await client.query(
          `update arena_daily_rewards set pvp_shards = pvp_shards + $3, updated_at = now()
            where user_id = $1 and day_wib = $2::date`,
          [uid, today, awarded],
        );
      } else {
        const w = await client.query<{ balance: number }>(
          `select coalesce(balance, 0)::int as balance from reward_wallets where user_id = $1`,
          [uid],
        );
        balance = Number(w.rows[0]?.balance ?? 0);
      }

      const xpGain = won ? ARENA_REWARDS.PVP_WIN_XP : ARENA_REWARDS.PVP_LOSS_XP;
      await client.query(
        `update social_profiles
            set xp = coalesce(xp, 0) + $2,
                level = greatest(coalesce(level, 1), floor((coalesce(xp, 0) + $2) / 100)::int + 1),
                updated_at = now()
          where user_id = $1`,
        [uid, xpGain],
      );

      await client.query(
        `update arena_profiles
            set elo = $2,
                peak_elo = greatest(peak_elo, $2),
                pvp_wins = pvp_wins + $3,
                pvp_losses = pvp_losses + $4,
                win_streak = case when $3 > 0 then win_streak + 1 else 0 end,
                best_streak = greatest(best_streak, case when $3 > 0 then win_streak + 1 else best_streak end),
                best_combo = greatest(best_combo, $5),
                best_combo_damage = greatest(best_combo_damage, $6),
                favorite_char = $7,
                shards_earned_total = shards_earned_total + $8,
                updated_at = now()
          where user_id = $1`,
        [uid, eloAfter, won ? 1 : 0, won ? 0 : 1, Math.min(40, maxCombo), Math.min(1200, maxComboDmg), charId, awarded],
      );

      return { shardsAwarded: awarded, xpAwarded: xpGain, newBalance: balance, eloAfter, rank: resolveArenaRank(eloAfter) };
    };

    const isVip1 = Boolean(r1.rows[0]?.is_premium && (!r1.rows[0]?.premium_until || Date.parse(r1.rows[0].premium_until) > Date.now()));
    const isVip2 = Boolean(r2.rows[0]?.is_premium && (!r2.rows[0]?.premium_until || Date.parse(r2.rows[0].premium_until) > Date.now()));

    const res1 = await grantForPlayer(input.p1UserId, p1Won, isVip1, nextElo1, input.p1MaxCombo, input.p1MaxComboDamage, p1Char);
    const res2 = await grantForPlayer(input.p2UserId, !p1Won, isVip2, nextElo2, input.p2MaxCombo, input.p2MaxComboDamage, p2Char);

    await client.query(
      `insert into arena_matches (
         mode, player1_id, player2_id, p1_char, p2_char, winner_side,
         p1_rounds, p2_rounds, p1_elo_delta, p2_elo_delta, p1_shards, p2_shards, max_combo
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        input.mode,
        input.p1UserId,
        input.p2UserId,
        p1Char,
        p2Char,
        input.winnerSide,
        input.p1Rounds,
        input.p2Rounds,
        delta1,
        delta2,
        res1.shardsAwarded,
        res2.shardsAwarded,
        Math.max(input.p1MaxCombo, input.p2MaxCombo),
      ],
    );

    return {
      ok: true,
      p1: { ...res1, eloDelta: delta1 },
      p2: { ...res2, eloDelta: delta2 },
    };
  });
}

export async function getArenaLeaderboard(limit = 30) {
  const { rows } = await socialQuery<{
    user_id: string;
    username: string;
    avatar_url: string | null;
    avatar_border: string | null;
    name_color: string | null;
    profile_title: string | null;
    level: number;
    is_premium: boolean;
    premium_until: string | null;
    elo: number;
    pvp_wins: number;
    pvp_losses: number;
    arcade_wins: number;
    ladder_clears: number;
    best_streak: number;
    best_combo: number;
    favorite_char: string;
  }>(
    `select ap.user_id, sp.username, sp.avatar_url, sp.avatar_border, sp.name_color,
            sp.profile_title, coalesce(sp.level, 1)::int as level,
            coalesce(sp.is_premium, false) as is_premium, sp.premium_until,
            ap.elo, ap.pvp_wins, ap.pvp_losses, ap.arcade_wins, ap.ladder_clears,
            ap.best_streak, ap.best_combo, ap.favorite_char
       from arena_profiles ap
       join social_profiles sp on sp.user_id = ap.user_id
      where (ap.pvp_wins + ap.pvp_losses + ap.arcade_wins) > 0
        and coalesce(sp.role, '') <> 'admin'
      order by ap.elo desc, ap.pvp_wins desc, ap.arcade_wins desc, ap.best_combo desc
      limit $1`,
    [Math.max(5, Math.min(50, limit))],
  );

  return rows.map((row, idx) => ({
    position: idx + 1,
    userId: row.user_id,
    username: row.username || "Fighter",
    avatarUrl: row.avatar_url,
    avatarBorder: row.avatar_border,
    nameColor: row.name_color,
    profileTitle: row.profile_title,
    level: row.level,
    isVip: Boolean(row.is_premium && (!row.premium_until || Date.parse(row.premium_until) > Date.now())),
    elo: row.elo,
    rank: resolveArenaRank(row.elo),
    pvpWins: row.pvp_wins,
    pvpLosses: row.pvp_losses,
    arcadeWins: row.arcade_wins,
    ladderClears: row.ladder_clears,
    bestStreak: row.best_streak,
    bestCombo: row.best_combo,
    favoriteChar: sanitizeChar(row.favorite_char),
  }));
}
