-- Sistem Hadiah & Toko Kosmetik Ryukomik — Shards (v1)
-- 100% sosial & kosmetik: tidak pernah mengunci atau membuka chapter.
-- Semua batas harian & streak menggunakan waktu WIB (Asia/Jakarta).

-- 1. Kolom kosmetik tambahan di profil lokal (tetap nullable & aman rollback)
alter table social_profiles
  add column if not exists name_color text,
  add column if not exists comment_bubble text,
  add column if not exists profile_title text,
  add column if not exists banner_preset text;

-- 2. Wallet & streak per user
create table if not exists reward_wallets (
  user_id uuid primary key references social_profiles(user_id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  lifetime_earned integer not null default 0 check (lifetime_earned >= 0),
  lifetime_spent integer not null default 0 check (lifetime_spent >= 0),
  streak_days integer not null default 0 check (streak_days >= 0),
  best_streak_days integer not null default 0 check (best_streak_days >= 0),
  last_checkin_day date,
  updated_at timestamptz not null default now()
);

-- 3. Ledger append-only untuk audit penuh (saldo wallet = sum(delta))
create table if not exists reward_ledger (
  id bigserial primary key,
  user_id uuid not null references social_profiles(user_id) on delete cascade,
  delta integer not null,
  reason text not null,              -- checkin | streak | quest | achievement | purchase | admin_adjust
  ref_type text,                     -- day | quest | achievement | item | admin
  ref_id text,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);
create index if not exists reward_ledger_user_idx on reward_ledger (user_id, created_at desc);

-- 4. Counter & cap harian WIB (per-reason + total + progres quest)
create table if not exists reward_daily (
  user_id uuid not null references social_profiles(user_id) on delete cascade,
  day date not null,
  earned_total integer not null default 0,
  spent_total integer not null default 0,
  earned_by_reason jsonb not null default '{}'::jsonb,
  counters jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists reward_daily_day_idx on reward_daily (day);

-- 5. Klaim quest harian / mingguan / achievement permanen (idempoten lewat PK)
create table if not exists reward_quest_claims (
  user_id uuid not null references social_profiles(user_id) on delete cascade,
  quest_slug text not null,
  period_key text not null,          -- YYYY-MM-DD | YYYY-W## | once
  shards_awarded integer not null default 0,
  claimed_at timestamptz not null default now(),
  primary key (user_id, quest_slug, period_key)
);

-- 6. Katalog item toko
create table if not exists reward_shop_items (
  slug text primary key,             -- border:shop-105, name:gold, bubble:violet, banner:midnight-grid, title:sky-dragon
  kind text not null,                -- border | name_color | comment_bubble | banner | title
  label text not null,
  description text,
  price integer not null check (price > 0),
  rarity text not null default 'uncommon', -- uncommon | rare | epic | prestige
  payload jsonb not null default '{}'::jsonb,
  min_level integer not null default 0,
  premium_only boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Riwayat pembelian permanen (satu user max beli 1x per item)
create table if not exists reward_purchases (
  user_id uuid not null references social_profiles(user_id) on delete cascade,
  item_slug text not null references reward_shop_items(slug),
  price_paid integer not null,
  created_at timestamptz not null default now(),
  primary key (user_id, item_slug)
);

-- 8. Inventaris kosmetik & status terpasang (maks 1 terpasang per kind)
create table if not exists user_cosmetics (
  user_id uuid not null references social_profiles(user_id) on delete cascade,
  kind text not null,
  item_slug text not null references reward_shop_items(slug),
  equipped boolean not null default false,
  acquired_at timestamptz not null default now(),
  primary key (user_id, kind, item_slug)
);
create unique index if not exists user_cosmetics_one_equipped
  on user_cosmetics (user_id, kind) where equipped;

-- Helper timezone WIB (Asia/Jakarta)
create or replace function wib_today()
returns date
language sql
stable
as $$
  select (now() at time zone 'Asia/Jakarta')::date;
$$;

-- Fungsi atomik: tambah Shards dengan cap per-reason + cap global harian WIB + idempotency
create or replace function reward_award(
  p_user uuid,
  p_amount int,
  p_reason text,
  p_cap_per_reason int default null,
  p_cap_daily_total int default null,
  p_ref_type text default null,
  p_ref_id text default null,
  p_idem text default null
)
returns table (balance int, awarded int)
language plpgsql
as $$
declare
  v_today date := wib_today();
  v_daily_total int := 0;
  v_reason_earned int := 0;
  v_by_reason jsonb := '{}'::jsonb;
  v_awarded int := 0;
  v_balance int := 0;
  v_banned boolean := false;
begin
  if p_amount <= 0 then
    raise exception 'amount must be positive';
  end if;

  select coalesce(is_banned, false) into v_banned
    from social_profiles where user_id = p_user;
  if v_banned then
    select coalesce(w.balance, 0) into v_balance from reward_wallets w where w.user_id = p_user;
    return query select coalesce(v_balance, 0), 0;
    return;
  end if;

  insert into reward_wallets (user_id) values (p_user) on conflict do nothing;
  insert into reward_daily (user_id, day) values (p_user, v_today) on conflict do nothing;

  select earned_total, earned_by_reason
    into v_daily_total, v_by_reason
    from reward_daily
   where user_id = p_user and day = v_today
   for update;

  v_reason_earned := coalesce((v_by_reason ->> p_reason)::int, 0);
  v_awarded := p_amount;

  if p_cap_per_reason is not null then
    v_awarded := least(v_awarded, greatest(0, p_cap_per_reason - v_reason_earned));
  end if;

  if p_cap_daily_total is not null then
    v_awarded := least(v_awarded, greatest(0, p_cap_daily_total - v_daily_total));
  end if;

  if v_awarded <= 0 then
    select w.balance into v_balance from reward_wallets w where w.user_id = p_user;
    return query select coalesce(v_balance, 0), 0;
    return;
  end if;

  insert into reward_ledger (user_id, delta, reason, ref_type, ref_id, idempotency_key)
  values (p_user, v_awarded, p_reason, p_ref_type, p_ref_id, p_idem)
  on conflict (idempotency_key) do nothing;

  if not found then
    select w.balance into v_balance from reward_wallets w where w.user_id = p_user;
    return query select coalesce(v_balance, 0), 0;
    return;
  end if;

  update reward_wallets
     set balance = reward_wallets.balance + v_awarded,
         lifetime_earned = reward_wallets.lifetime_earned + v_awarded,
         updated_at = now()
   where user_id = p_user
   returning reward_wallets.balance into v_balance;

  update reward_daily
     set earned_total = earned_total + v_awarded,
         earned_by_reason = jsonb_set(
           coalesce(earned_by_reason, '{}'::jsonb),
           array[p_reason],
           to_jsonb(v_reason_earned + v_awarded),
           true
         ),
         updated_at = now()
   where user_id = p_user and day = v_today;

  return query select v_balance, v_awarded;
end;
$$;

-- Fungsi atomik: Check-in harian WIB + streak + pengali VIP (Shards x2, XP x1.5)
create or replace function reward_checkin(p_user uuid)
returns table (
  already_checked_in boolean,
  balance int,
  shards_awarded int,
  xp_awarded int,
  streak_days int,
  best_streak_days int,
  streak_bonus int,
  is_vip boolean
)
language plpgsql
as $$
declare
  v_today date := wib_today();
  v_last date;
  v_streak int := 0;
  v_best int := 0;
  v_bal int := 0;
  v_vip boolean := false;
  v_banned boolean := false;
  v_base_shards int := 5;
  v_streak_bonus int := 0;
  v_total_shards int := 0;
  v_xp int := 10;
begin
  select
    coalesce(sp.is_banned, false),
    (coalesce(sp.is_premium, false) and (sp.premium_until is null or sp.premium_until > now()))
    into v_banned, v_vip
    from social_profiles sp
   where sp.user_id = p_user;

  if v_banned then
    raise exception 'BANNED';
  end if;

  insert into reward_wallets (user_id) values (p_user) on conflict do nothing;

  select w.balance, w.streak_days, w.best_streak_days, w.last_checkin_day
    into v_bal, v_streak, v_best, v_last
    from reward_wallets w
   where w.user_id = p_user
   for update;

  if v_last = v_today then
    return query select true, v_bal, 0, 0, v_streak, v_best, 0, v_vip;
    return;
  end if;

  if v_last = v_today - 1 then
    v_streak := v_streak + 1;
  else
    v_streak := 1;
  end if;
  v_best := greatest(v_best, v_streak);

  if v_streak > 0 and (v_streak % 30 = 0) then
    v_streak_bonus := 150;
  elsif v_streak > 0 and (v_streak % 14 = 0) then
    v_streak_bonus := 75;
  elsif v_streak > 0 and (v_streak % 7 = 0) then
    v_streak_bonus := 50;
  end if;

  if v_vip then
    v_base_shards := v_base_shards * 2;
    v_streak_bonus := v_streak_bonus * 2;
    v_xp := 15;
  end if;

  v_total_shards := v_base_shards + v_streak_bonus;

  insert into reward_ledger (user_id, delta, reason, ref_type, ref_id, idempotency_key)
  values (p_user, v_base_shards, 'checkin', 'day', v_today::text, 'checkin:' || p_user::text || ':' || v_today::text)
  on conflict (idempotency_key) do nothing;

  if not found then
    return query select true, v_bal, 0, 0, v_streak, v_best, 0, v_vip;
    return;
  end if;

  if v_streak_bonus > 0 then
    insert into reward_ledger (user_id, delta, reason, ref_type, ref_id, idempotency_key)
    values (p_user, v_streak_bonus, 'streak', 'day', v_streak::text, 'streak:' || p_user::text || ':' || v_today::text)
    on conflict (idempotency_key) do nothing;
  end if;

  update reward_wallets
     set balance = reward_wallets.balance + v_total_shards,
         lifetime_earned = reward_wallets.lifetime_earned + v_total_shards,
         streak_days = v_streak,
         best_streak_days = v_best,
         last_checkin_day = v_today,
         updated_at = now()
   where user_id = p_user
   returning reward_wallets.balance into v_bal;

  insert into reward_daily (user_id, day, earned_total, earned_by_reason, counters)
  values (
    p_user,
    v_today,
    v_total_shards,
    jsonb_build_object('checkin', v_base_shards) ||
      case when v_streak_bonus > 0 then jsonb_build_object('streak', v_streak_bonus) else '{}'::jsonb end,
    jsonb_build_object('checkin', 1)
  )
  on conflict (user_id, day) do update
    set earned_total = reward_daily.earned_total + v_total_shards,
        earned_by_reason = jsonb_set(
          coalesce(reward_daily.earned_by_reason, '{}'::jsonb),
          array['checkin'],
          to_jsonb(coalesce((reward_daily.earned_by_reason ->> 'checkin')::int, 0) + v_base_shards),
          true
        ),
        counters = jsonb_set(
          coalesce(reward_daily.counters, '{}'::jsonb),
          array['checkin'],
          to_jsonb(1),
          true
        ),
        updated_at = now();

  -- Tambah XP check-in ke profil lokal (+10 normal / +15 VIP)
  update social_profiles
     set xp = coalesce(xp, 0) + v_xp,
         level = floor((coalesce(xp, 0) + v_xp)::numeric / 100)::int + 1,
         updated_at = now()
   where user_id = p_user;

  return query select false, v_bal, v_total_shards, v_xp, v_streak, v_best, v_streak_bonus, v_vip;
end;
$$;

-- Fungsi atomik: Beli item toko (cek aktif, ban, saldo, level, premium_only, duplikat)
create or replace function reward_buy_item(p_user uuid, p_item text)
returns table (balance int, ok boolean, message text, kind text)
language plpgsql
as $$
declare
  v_today date := wib_today();
  v_price int;
  v_kind text;
  v_min_level int;
  v_premium_only boolean;
  v_balance int := 0;
  v_level int := 1;
  v_is_vip boolean := false;
  v_is_admin boolean := false;
  v_banned boolean := false;
begin
  select i.price, i.kind, i.min_level, i.premium_only
    into v_price, v_kind, v_min_level, v_premium_only
    from reward_shop_items i
   where i.slug = p_item and i.is_active = true;

  if v_price is null then
    return query select 0, false, 'Item tidak tersedia.', null::text;
    return;
  end if;

  select
    coalesce(sp.level, 1),
    (coalesce(sp.is_premium, false) and (sp.premium_until is null or sp.premium_until > now())),
    (sp.role = 'admin'),
    coalesce(sp.is_banned, false)
    into v_level, v_is_vip, v_is_admin, v_banned
    from social_profiles sp
   where sp.user_id = p_user;

  if v_banned then
    return query select 0, false, 'Akun diblokir.', v_kind;
    return;
  end if;

  insert into reward_wallets (user_id) values (p_user) on conflict do nothing;

  select w.balance into v_balance
    from reward_wallets w
   where w.user_id = p_user
   for update;

  if v_premium_only and not v_is_vip and not v_is_admin then
    return query select v_balance, false, 'Item ini khusus member VIP/Premium.', v_kind;
    return;
  end if;

  if v_level < v_min_level and not v_is_admin then
    return query select v_balance, false, format('Butuh minimal Level %s.', v_min_level), v_kind;
    return;
  end if;

  if v_balance < v_price then
    return query select v_balance, false, 'Shards tidak cukup.', v_kind;
    return;
  end if;

  insert into reward_purchases (user_id, item_slug, price_paid)
  values (p_user, p_item, v_price)
  on conflict do nothing;

  if not found then
    return query select v_balance, false, 'Item ini sudah kamu miliki.', v_kind;
    return;
  end if;

  update reward_wallets
     set balance = reward_wallets.balance - v_price,
         lifetime_spent = reward_wallets.lifetime_spent + v_price,
         updated_at = now()
   where user_id = p_user
   returning reward_wallets.balance into v_balance;

  insert into reward_ledger (user_id, delta, reason, ref_type, ref_id, idempotency_key)
  values (p_user, -v_price, 'purchase', 'item', p_item, 'purchase:' || p_user::text || ':' || p_item)
  on conflict (idempotency_key) do nothing;

  insert into reward_daily (user_id, day, spent_total)
  values (p_user, v_today, v_price)
  on conflict (user_id, day) do update
    set spent_total = reward_daily.spent_total + v_price,
        updated_at = now();

  insert into user_cosmetics (user_id, kind, item_slug)
  values (p_user, v_kind, p_item)
  on conflict do nothing;

  return query select v_balance, true, 'Berhasil dibeli!', v_kind;
end;
$$;

-- Fungsi atomik: Admin adjust saldo (+/-) dengan audit
create or replace function reward_admin_adjust(
  p_user uuid,
  p_delta int,
  p_admin uuid,
  p_note text default ''
)
returns table (balance int, ok boolean, message text)
language plpgsql
as $$
declare
  v_bal int := 0;
  v_next int := 0;
begin
  if p_delta = 0 then
    return query select 0, false, 'Nominal tidak boleh 0.';
    return;
  end if;

  insert into reward_wallets (user_id) values (p_user) on conflict do nothing;

  select w.balance into v_bal
    from reward_wallets w
   where w.user_id = p_user
   for update;

  v_next := v_bal + p_delta;
  if v_next < 0 then
    return query select v_bal, false, 'Saldo tidak boleh menjadi negatif.';
    return;
  end if;

  update reward_wallets
     set balance = v_next,
         lifetime_earned = lifetime_earned + greatest(0, p_delta),
         lifetime_spent = lifetime_spent + greatest(0, -p_delta),
         updated_at = now()
   where user_id = p_user;

  insert into reward_ledger (user_id, delta, reason, ref_type, ref_id)
  values (p_user, p_delta, 'admin_adjust', 'admin', coalesce(nullif(trim(p_note), ''), p_admin::text));

  insert into activity_events (actor_id, event_type, entity_id, entity_label, visibility)
  values (p_admin, 'shards_admin_adjust', p_user::text, format('%s%s Shards: %s', case when p_delta > 0 then '+' else '' end, p_delta, left(coalesce(p_note, ''), 120)), 'private');

  return query select v_next, true, 'Saldo diperbarui.';
end;
$$;

-- Hak akses eksplisit untuk role aplikasi lokal (wajib!)
grant select, insert, update, delete on
  reward_wallets,
  reward_ledger,
  reward_daily,
  reward_quest_claims,
  reward_shop_items,
  reward_purchases,
  user_cosmetics
to ryukomik_social_app;

grant usage, select on sequence reward_ledger_id_seq to ryukomik_social_app;

grant execute on function
  wib_today(),
  reward_award(uuid, int, text, int, int, text, text, text),
  reward_checkin(uuid),
  reward_buy_item(uuid, text),
  reward_admin_adjust(uuid, int, uuid, text)
to ryukomik_social_app;
