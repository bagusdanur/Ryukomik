begin;

alter table social_posts
  add column if not exists is_community_pinned boolean not null default false,
  add column if not exists community_pinned_at timestamptz,
  add column if not exists community_pinned_by uuid;

create index if not exists social_posts_community_pin_idx
  on social_posts (is_community_pinned, community_pinned_at desc)
  where is_community_pinned;

commit;
