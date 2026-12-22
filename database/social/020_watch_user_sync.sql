-- Sinkronisasi Watchlist (Bookmark Tonton) & Riwayat Tonton antar perangkat.
-- Satu baris per user (JSONB) agar super ringan di PostgreSQL VPS
-- (1 query SELECT saat login, 1 query UPSERT saat perubahan).
begin;

create table if not exists watch_user_sync (
  user_id uuid primary key,
  bookmarks jsonb not null default '[]'::jsonb,
  history jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

commit;
