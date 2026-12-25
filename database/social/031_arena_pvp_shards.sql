-- Ryukomik Arena: Profil Rank/ELO, Riwayat Pertandingan, Sesi Anti-Cheat, & Batas Shards Harian
-- Dijalankan idempotent di database ryukomik_social.

create table if not exists arena_profiles (
  user_id uuid primary key references social_profiles(user_id) on delete cascade,
  elo integer not null default 1000,
  peak_elo integer not null default 1000,
  pvp_wins integer not null default 0,
  pvp_losses integer not null default 0,
  arcade_wins integer not null default 0,
  arcade_losses integer not null default 0,
  ladder_clears integer not null default 0,
  win_streak integer not null default 0,
  best_streak integer not null default 0,
  best_combo integer not null default 0,
  best_combo_damage integer not null default 0,
  perfect_guards integer not null default 0,
  favorite_char text not null default 'yuki',
  shards_earned_total integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_arena_profiles_elo
  on arena_profiles (elo desc, pvp_wins desc, arcade_wins desc);

create table if not exists arena_matches (
  id uuid primary key default gen_random_uuid(),
  mode text not null,
  player1_id uuid not null references social_profiles(user_id) on delete cascade,
  player2_id uuid references social_profiles(user_id) on delete set null,
  p1_char text not null,
  p2_char text not null,
  winner_side smallint not null default 0,
  p1_rounds smallint not null default 0,
  p2_rounds smallint not null default 0,
  p1_elo_delta integer not null default 0,
  p2_elo_delta integer not null default 0,
  p1_shards integer not null default 0,
  p2_shards integer not null default 0,
  max_combo integer not null default 0,
  difficulty text,
  created_at timestamptz not null default now()
);

create index if not exists idx_arena_matches_p1
  on arena_matches (player1_id, created_at desc);

create index if not exists idx_arena_matches_p2
  on arena_matches (player2_id, created_at desc)
  where player2_id is not null;

create table if not exists arena_sessions (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null references social_profiles(user_id) on delete cascade,
  mode text not null,
  difficulty text not null default 'normal',
  char_id text not null default 'yuki',
  opponent_id text not null default 'han',
  created_at timestamptz not null default now(),
  consumed_at timestamptz
);

create index if not exists idx_arena_sessions_user
  on arena_sessions (user_id, created_at desc);

create table if not exists arena_daily_rewards (
  user_id uuid not null references social_profiles(user_id) on delete cascade,
  day_wib date not null,
  ai_shards integer not null default 0,
  pvp_shards integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, day_wib)
);

grant select, insert, update, delete on arena_profiles, arena_matches, arena_sessions, arena_daily_rewards to ryukomik_social_app;
