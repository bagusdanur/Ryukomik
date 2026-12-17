-- Shards Fase 2 Fixes:
-- 1. Samakan aturan VIP Trial (cooldown 30 hari & cek VIP aktif) untuk semua akun termasuk admin.
-- 2. Daftarkan tipe notifikasi resmi 'vip_trial' dan 'shards_tip' pada social_notifications.

alter table social_notifications
  drop constraint if exists social_notifications_type_check;

alter table social_notifications
  add constraint social_notifications_type_check
  check (type in (
    'new_chapter',
    'comment_reply',
    'reply',
    'new_follower',
    'title_rush_weekly',
    'social_like',
    'social_reply',
    'social_mention',
    'social_collection',
    'premium_activated',
    'premium_reward',
    'marathon_win',
    'scanlator_approved',
    'scanlator_rejected',
    'scanlator_update',
    'vip_trial',
    'shards_tip'
  ));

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
    coalesce(sp.is_premium, false),
    sp.premium_until
    into v_level, v_banned, v_is_premium, v_curr_until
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

  if v_level < v_min_level then
    return query select false, format('Butuh minimal Level %s (Disciple) untuk tukar VIP Trial.', v_min_level), v_balance, v_curr_until, null::timestamptz;
    return;
  end if;

  -- Berlaku seragam untuk semua akun (termasuk admin): khusus Non-VIP atau sisa VIP < 24 jam
  if v_is_premium and (v_curr_until is null or v_curr_until > now() + interval '24 hours') then
    return query select false, 'Khusus member Non-VIP (atau VIP dengan sisa kurang dari 24 jam).', v_balance, v_curr_until, null::timestamptz;
    return;
  end if;

  select r.created_at into v_last_redeem
    from reward_redemptions r
   where r.user_id = p_user and r.kind = 'vip_trial_3d'
   order by r.created_at desc
   limit 1;

  if v_last_redeem is not null and v_last_redeem + v_cooldown > now() then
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
