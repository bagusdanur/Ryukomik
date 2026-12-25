begin;

alter table social_announcements
  add column if not exists reward_shards integer not null default 0
  check (reward_shards >= 0 and reward_shards <= 5000);

create table if not exists social_announcement_claims (
  announcement_id uuid not null references social_announcements(id) on delete cascade,
  user_id uuid not null,
  shards_awarded integer not null check (shards_awarded > 0),
  claimed_at timestamptz not null default now(),
  primary key (announcement_id, user_id)
);

create index if not exists social_announcement_claims_user_idx
  on social_announcement_claims (user_id, claimed_at desc);

commit;
