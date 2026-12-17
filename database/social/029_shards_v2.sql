-- Sistem Hadiah & Toko Kosmetik Ryukomik — Shards Fase 2
-- 2A: Tukar Shards -> VIP Trial (3 hari, 2.000 Shards, cooldown 30 hari, min Level 5, khusus non-VIP / sisa < 24 jam)
-- 2D: Tip Shards ke Scanlator (10/25/50 Shards, anti-abuse harian & per pasangan)

-- ============================================================================
-- 1. Penukaran VIP Trial (reward_redemptions + RPC reward_redeem_vip_trial)
-- ============================================================================

create table if not exists reward_redemptions (
  id bigserial primary key,
  user_id uuid not null references social_profiles(user_id) on delete cascade,
  kind text not null,
  cost_shards integer not null check (cost_shards > 0),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists reward_redemptions_user_kind_idx
  on reward_redemptions (user_id, kind, created_at desc);

create or replace function reward_redeem_vip_trial(p_user uuid)
returns table (
  ok boolean,
  message text,
  balance int,
  premium_until timestamptz,
  next_available_at timestamptz
)
language plpgsql
as $$
declare
  v_today date := wib_today();
  v_cost int := 2000;
  v_days int := 3;
  v_min_level int := 5;
  v_cooldown interval := interval '30 days';
  v_level int := 1;
  v_banned boolean := false;
  v_is_admin boolean := false;
  v_is_premium boolean := false;
  v_curr_until timestamptz;
  v_last_redeem timestamptz;
  v_balance int := 0;
  v_redemption_id bigint;
  v_new_until timestamptz;
begin
  select
    coalesce(sp.level, 1),
    coalesce(sp.is_banned, false),
    (sp.role = 'admin'),
    coalesce(sp.is_premium, false),
    sp.premium_until
    into v_level, v_banned, v_is_admin, v_is_premium, v_curr_until
    from social_profiles sp
   where sp.user_id = p_user
   for update;

  if not found then
    return query select false, 'Profil tidak ditemukan.', 0, null::timestamptz, null::timestamptz;
    return;
  end if;

  if v_banned then
    return query select false, 'Akun sedang diblokir.', 0, v_curr_until, null::timestamptz;
    return;
  end if;

  insert into reward_wallets (user_id) values (p_user) on conflict do nothing;

  select w.balance into v_balance
    from reward_wallets w
   where w.user_id = p_user
   for update;

  if v_level < v_min_level and not v_is_admin then
    return query select false, format('Butuh minimal Level %s (Disciple) untuk tukar VIP Trial.', v_min_level), v_balance, v_curr_until, null::timestamptz;
    return;
  end if;

  -- Khusus non-VIP atau VIP yang sisa masa aktifnya < 24 jam (admin dibebaskan untuk pengujian)
  if not v_is_admin and v_is_premium and (v_curr_until is null or v_curr_until > now() + interval '24 hours') then
    return query select false, 'Khusus member Non-VIP (atau VIP dengan sisa kurang dari 24 jam).', v_balance, v_curr_until, null::timestamptz;
    return;
  end if;

  select r.created_at into v_last_redeem
    from reward_redemptions r
   where r.user_id = p_user and r.kind = 'vip_trial_3d'
   order by r.created_at desc
   limit 1;

  if v_last_redeem is not null and v_last_redeem + v_cooldown > now() and not v_is_admin then
    return query select
      false,
      'Penukaran VIP Trial hanya bisa dilakukan 1x setiap 30 hari.',
      v_balance,
      v_curr_until,
      v_last_redeem + v_cooldown;
    return;
  end if;

  if v_balance < v_cost then
    return query select false, format('Shards tidak cukup (butuh %s Shards).', v_cost), v_balance, v_curr_until, null::timestamptz;
    return;
  end if;

  v_new_until := greatest(coalesce(v_curr_until, now()), now()) + (v_days * interval '1 day');

  insert into reward_redemptions (user_id, kind, cost_shards, meta)
  values (
    p_user,
    'vip_trial_3d',
    v_cost,
    jsonb_build_object('days', v_days, 'premium_until', v_new_until)
  )
  returning id into v_redemption_id;

  update reward_wallets
     set balance = reward_wallets.balance - v_cost,
         lifetime_spent = reward_wallets.lifetime_spent + v_cost,
         updated_at = now()
   where user_id = p_user
   returning reward_wallets.balance into v_balance;

  insert into reward_ledger (user_id, delta, reason, ref_type, ref_id, idempotency_key)
  values (
    p_user,
    -v_cost,
    'vip_trial',
    'redemption',
    v_redemption_id::text,
    'vip_trial:' || p_user::text || ':' || v_redemption_id::text
  )
  on conflict (idempotency_key) do nothing;

  insert into reward_daily (user_id, day, spent_total)
  values (p_user, v_today, v_cost)
  on conflict (user_id, day) do update
    set spent_total = reward_daily.spent_total + v_cost,
        updated_at = now();

  update social_profiles
     set is_premium = true,
         premium_until = v_new_until,
         premium_source = 'shards_trial',
         updated_at = now()
   where user_id = p_user;

  return query select true, 'VIP Trial 3 hari berhasil diaktifkan!', v_balance, v_new_until, now() + v_cooldown;
end;
$$;

-- ============================================================================
-- 2. Tip Shards ke Scanlator (scanlator_tips + RPC reward_tip_scanlator)
-- ============================================================================

create table if not exists scanlator_tips (
  id bigserial primary key,
  sender_user_id uuid not null references social_profiles(user_id) on delete cascade,
  scanlator_handle text not null,
  recipient_user_id uuid not null references social_profiles(user_id) on delete cascade,
  amount integer not null check (amount in (10, 25, 50)),
  message text,
  created_at timestamptz not null default now()
);

create index if not exists scanlator_tips_recipient_idx
  on scanlator_tips (recipient_user_id, created_at desc);

create index if not exists scanlator_tips_sender_idx
  on scanlator_tips (sender_user_id, created_at desc);

create index if not exists scanlator_tips_handle_idx
  on scanlator_tips (scanlator_handle, created_at desc);

create or replace function reward_tip_scanlator(
  p_sender uuid,
  p_handle text,
  p_amount int,
  p_message text default null
)
returns table (
  ok boolean,
  message text,
  sender_balance int,
  tip_id bigint,
  recipient_user_id uuid,
  team_name text
)
language plpgsql
as $$
declare
  v_today date := wib_today();
  v_day_start timestamptz := (wib_today()::timestamp at time zone 'Asia/Jakarta');
  v_handle text := lower(trim(coalesce(p_handle, '')));
  v_clean_msg text := nullif(left(trim(coalesce(p_message, '')), 120), '');
  v_recipient uuid;
  v_team_name text;
  v_sender_level int := 1;
  v_sender_banned boolean := false;
  v_sender_admin boolean := false;
  v_sender_balance int := 0;
  v_sent_today_total int := 0;
  v_sent_today_pair int := 0;
  v_tip_id bigint;
begin
  if p_amount not in (10, 25, 50) then
    return query select false, 'Nominal tip harus 10, 25, atau 50 Shards.', 0, null::bigint, null::uuid, null::text;
    return;
  end if;

  if v_handle = '' then
    return query select false, 'Scanlator tidak valid.', 0, null::bigint, null::uuid, null::text;
    return;
  end if;

  select s.user_id, s.team_name
    into v_recipient, v_team_name
    from scanlator_profiles s
   where lower(s.handle) = v_handle
     and s.status not in ('revoked', 'suspended')
   limit 1;

  if v_recipient is null then
    return query select false, 'Tim scanlator aktif tidak ditemukan.', 0, null::bigint, null::uuid, null::text;
    return;
  end if;

  if v_recipient = p_sender then
    return query select false, 'Kamu tidak bisa mengirim tip ke tim scanlator sendiri.', 0, null::bigint, v_recipient, v_team_name;
    return;
  end if;

  select
    coalesce(sp.level, 1),
    coalesce(sp.is_banned, false),
    (sp.role = 'admin')
    into v_sender_level, v_sender_banned, v_sender_admin
    from social_profiles sp
   where sp.user_id = p_sender;

  if not found then
    return query select false, 'Profil pengirim tidak ditemukan.', 0, null::bigint, v_recipient, v_team_name;
    return;
  end if;

  if v_sender_banned then
    return query select false, 'Akun sedang diblokir.', 0, null::bigint, v_recipient, v_team_name;
    return;
  end if;

  -- Pastikan kedua wallet ada lalu lock berurutan (anti deadlock)
  insert into reward_wallets (user_id) values (p_sender) on conflict do nothing;
  insert into reward_wallets (user_id) values (v_recipient) on conflict do nothing;

  perform 1 from reward_wallets
   where user_id in (p_sender, v_recipient)
   order by user_id asc
   for update;

  select w.balance into v_sender_balance
    from reward_wallets w
   where w.user_id = p_sender;

  if v_sender_level < 3 and not v_sender_admin then
    return query select false, 'Butuh minimal Level 3 untuk mengirim dukungan Shards.', v_sender_balance, null::bigint, v_recipient, v_team_name;
    return;
  end if;

  select
    coalesce(sum(t.amount), 0)::int,
    coalesce(sum(case when t.scanlator_handle = v_handle then t.amount else 0 end), 0)::int
    into v_sent_today_total, v_sent_today_pair
    from scanlator_tips t
   where t.sender_user_id = p_sender
     and t.created_at >= v_day_start;

  if not v_sender_admin and v_sent_today_total + p_amount > 100 then
    return query select false, 'Batas kirim dukungan harian (100 Shards/hari) tercapai.', v_sender_balance, null::bigint, v_recipient, v_team_name;
    return;
  end if;

  if not v_sender_admin and v_sent_today_pair + p_amount > 50 then
    return query select false, 'Maksimal 50 Shards/hari untuk tim scanlator yang sama.', v_sender_balance, null::bigint, v_recipient, v_team_name;
    return;
  end if;

  if v_sender_balance < p_amount then
    return query select false, 'Shards tidak cukup.', v_sender_balance, null::bigint, v_recipient, v_team_name;
    return;
  end if;

  insert into scanlator_tips (sender_user_id, scanlator_handle, recipient_user_id, amount, message)
  values (p_sender, v_handle, v_recipient, p_amount, v_clean_msg)
  returning id into v_tip_id;

  update reward_wallets
     set balance = reward_wallets.balance - p_amount,
         lifetime_spent = reward_wallets.lifetime_spent + p_amount,
         updated_at = now()
   where user_id = p_sender
   returning reward_wallets.balance into v_sender_balance;

  update reward_wallets
     set balance = reward_wallets.balance + p_amount,
         lifetime_earned = reward_wallets.lifetime_earned + p_amount,
         updated_at = now()
   where user_id = v_recipient;

  insert into reward_ledger (user_id, delta, reason, ref_type, ref_id, idempotency_key)
  values (p_sender, -p_amount, 'tip_sent', 'scanlator', v_handle, 'tip_sent:' || v_tip_id::text)
  on conflict (idempotency_key) do nothing;

  insert into reward_ledger (user_id, delta, reason, ref_type, ref_id, idempotency_key)
  values (v_recipient, p_amount, 'tip_received', 'scanlator_tip', v_tip_id::text, 'tip_recv:' || v_tip_id::text)
  on conflict (idempotency_key) do nothing;

  insert into reward_daily (user_id, day, spent_total)
  values (p_sender, v_today, p_amount)
  on conflict (user_id, day) do update
    set spent_total = reward_daily.spent_total + p_amount,
        updated_at = now();

  return query select true, format('Berhasil mengirim %s Shards ke %s!', p_amount, v_team_name), v_sender_balance, v_tip_id, v_recipient, v_team_name;
end;
$$;
