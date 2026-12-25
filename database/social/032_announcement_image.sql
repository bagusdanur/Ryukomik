begin;

alter table social_announcements
  add column if not exists image_url text check (image_url is null or char_length(image_url) <= 1000),
  add column if not exists show_home_banner boolean not null default false;

create index if not exists social_announcements_home_banner_idx
  on social_announcements (show_home_banner, is_active, published_at desc)
  where show_home_banner and is_active;

commit;
